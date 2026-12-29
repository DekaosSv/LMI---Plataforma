"""Reglas de actividad y draft. Cada operación devuelve una copia validada."""
import copy
import hashlib
import json
from datetime import datetime, timezone

TIPOS = ('pendiente', 'disputado', 'mesa_local', 'mesa_visitante', 'doble_derrota')
MOTIVOS = ('Ausencia de respuesta durante 48 horas', 'Incumplimiento de horario acordado', 'Incomparecencia', 'Falta de coordinación', 'Abandono', 'Otro motivo')
DEFAULTS = dict(jugado=5, mesaGanada=5, mesaPerdida=-5, dobleDerrota=-5, respuestaHoras=48, toleranciaMinutos=15, protegidos=2, minRecompensa=20, maxSancion=15, minDerrotas=3, maxPlantilla=23, maxEstrellas=3, seleccionesPrimero=2, seleccionesSegundo=2, seleccionesOtros=1)
COMPETENCIAS = ('oro', 'plata', 'champions', 'estelar')

def ahora(): return datetime.now(timezone.utc).isoformat()
def revision(data): return hashlib.sha256(json.dumps(data, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
def configuracion(data): return dict(DEFAULTS, **data.get('actividadConfig', {}).get(data['season'], {}))
def estado(data, comp): return data.get('actividadEstado', {}).get(data['season'], {}).get(comp, {})
def tipo(m):
    return m.get('tipoResolucion') or ('doble_derrota' if m.get('annulled') else 'disputado' if m.get('played') or m.get('estado') == 'Finalizado' else 'pendiente')
def clave(comp, jornada, mid): return json.dumps([comp, str(jornada), str(mid)], separators=(',', ':'))

def encuentros(data, comp):
    result=[]; seen=set()
    for rd in data.get('fixtures', {}).get(comp, []):
        for m in rd.get('matches', []):
            key=clave(comp, rd['jornada'], m['id'])
            if key in seen: continue
            seen.add(key); result.append((key, rd['jornada'], m))
    bracket=data.get('copaEstelarMatches' if comp=='estelar' else 'championsLeagueMatches', []) if comp in ('estelar','champions') else []
    for i,m in enumerate(bracket):
        first=m.get('team1Id') or next((t['id'] for t in data['teams'] if t['name']==m.get('team1')),None)
        second=m.get('team2Id') or next((t['id'] for t in data['teams'] if t['name']==m.get('team2')),None)
        if not first or not second: continue
        key=clave(comp,m.get('fase','Eliminatoria'),m.get('id') or 'llave_'+str(i))
        if key not in seen:
            # IDs can be derived for legacy brackets without mutating their storage.
            item=dict(m,team1Id=first,team2Id=second,id=m.get('id') or 'llave_'+str(i))
            result.append((key,m.get('fase','Eliminatoria'),item));seen.add(key)
    return result

def participantes(data, comp):
    if comp in ('champions','estelar'): return list(dict.fromkeys(i for _,_,m in encuentros(data,comp) for i in (m['team1Id'],m['team2Id'])))
    if comp=='oro' and data.get('seasonConfig',{}).get('format')=='unified': return data['seasonConfig']['participants']
    return [t['id'] for t in data['teams'] if t.get('division')==comp and not t.get('hidden')]

def ranking(data, comp):
    cfg=configuracion(data); rows={i:dict(id=i,PD=0,MAG=0,MAP=0,DDA=0,programados=0) for i in participantes(data,comp)}
    for _,_,m in encuentros(data,comp):
        kind=tipo(m)
        for local,i in ((True,m.get('team1Id')),(False,m.get('team2Id'))):
            if i not in rows: continue
            r=rows[i];r['programados']+=1
            field='PD' if kind=='disputado' else 'DDA' if kind=='doble_derrota' else ('MAG' if (kind=='mesa_local')==local else 'MAP') if kind.startswith('mesa_') else None
            if field:r[field]+=1
    def empate(r): return (-r['ICL'],-r['PD'],r['MAP']+r['DDA'],r['MAG'])
    for r in rows.values():r['ICL']=r['PD']*cfg['jugado']+r['MAG']*cfg['mesaGanada']+r['MAP']*cfg['mesaPerdida']+r['DDA']*cfg['dobleDerrota']
    result=sorted(rows.values(),key=empate)
    orders=estado(data,comp).get('desempates',[])
    if orders: result.sort(key=lambda r:(empate(r),orders.index(r['id']) if r['id'] in orders else len(orders)))
    bajas=set(data.get('seasonConfig',{}).get('withdrawnTeams',[]))
    result.sort(key=lambda r:r['id'] in bajas)
    for i,r in enumerate(result):
        r['baja']=r['id'] in bajas
        tied=[x['id'] for x in result if (x['id'] in bajas)==r['baja'] and empate(x)==empate(r)]
        r['posicion']=i+1;r['empate']=len(tied)>1 and not all(x in orders for x in tied)
    return result

def es_estrella(p): return bool(p.get('isLegend')) or str(p.get('cardType','')).lower() in ('epic','épico','big time','bigtime','legend')
def disponible(p): return not p.get('isLoaned') and not p.get('loanedToTeamId') and p.get('ownerTeamId',p.get('teamId'))==p.get('teamId')
def plan_draft(data,comp):
    cfg=configuracion(data);st=estado(data,comp);rows=ranking(data,comp)
    winners={r['posicion']:r for r in rows if not r.get('baja') and r['posicion']<=5 and r['PD']>=cfg['minRecompensa'] and not (r['MAP']+r['DDA']) and not r['empate']}
    donors=[r for r in rows if r['posicion']>max(5,len(rows)-5) and r['PD']<=cfg['maxSancion'] and r['MAP']+r['DDA']>=cfg['minDerrotas'] and not r['empate']]
    counts={pos:cfg['seleccionesPrimero' if pos==1 else 'seleccionesSegundo' if pos==2 else 'seleccionesOtros'] for pos in range(1,6)}
    positions=[pos for pos in range(1,6) if counts[pos]>0]
    for turn in range(1,max(counts.values(),default=0)): positions.extend(pos for pos in range(5,0,-1) if counts[pos]>turn)
    turns=[winners[pos]['id'] for pos in positions if pos in winners];done=st.get('selecciones',[])
    used={x['jugador'] for x in done};pool=[];caps={}
    for r in donors:
        cap=(2 if r['posicion']>=len(rows)-1 else 1)-sum(x['origen']==r['id'] for x in done)
        players=[p for p in data['players'] if p.get('teamId')==r['id'] and disponible(p) and p['id'] not in used and p['id'] not in st.get('protegidos',{}).get(r['id'],[])]
        caps[r['id']]=max(0,min(cap,len(players)))
        if cap>0:pool.extend(players)
    used_turns={x.get('turnoIndice',i) for i,x in enumerate(done)}
    remaining=[(i,target) for i,target in enumerate(turns) if i not in used_turns];skipped=list(st.get('omitidos',[]));valid_turns=[];detail=[]
    for indice,target in remaining:
        roster=[p for p in data['players'] if p.get('teamId')==target]
        can=[p for p in pool if len(roster)<cfg['maxPlantilla'] and (not es_estrella(p) or sum(es_estrella(x) for x in roster)<cfg['maxEstrellas'])]
        if can:valid_turns.append(target);detail.append({'indice':indice,'equipo':target})
        else:skipped.append(target)
    return dict(turnos=valid_turns[:sum(caps.values())],turnosDetalle=detail[:sum(caps.values())],beneficiarios=list(winners.values()),donantes=donors,jugadores=pool,cupos=caps,omitidos=skipped,ranking=rows)

def _entero(value,label,minimum=0,maximum=1000):
    if not isinstance(value,int) or isinstance(value,bool) or value<minimum or value>maximum:raise ValueError(label+' inválido')
    return value

def _partido(data,comp,key):
    for rd in data.get('fixtures',{}).get(comp,[]):
        for m in rd.get('matches',[]):
            if clave(comp,rd['jornada'],m['id'])==key:return m
    bracket=data.get('copaEstelarMatches' if comp=='estelar' else 'championsLeagueMatches',[]) if comp in ('champions','estelar') else []
    for i,m in enumerate(bracket):
        if clave(comp,m.get('fase','Eliminatoria'),m.get('id') or 'llave_'+str(i))==key:
            for slot in ('team1','team2'):m[slot+'Id']=m.get(slot+'Id') or next((t['id'] for t in data['teams'] if t['name']==m.get(slot)),None)
            m.setdefault('id','llave_'+str(i));return m
    raise ValueError('Partido no encontrado')

def operar(source,private,request,role='admin',actor='Administrador local'):
    if role not in ('admin','auxiliar'):raise PermissionError('Usuario sin permisos')
    if request.get('temporada',source['season'])!=source['season']:raise ValueError('Las temporadas archivadas son de solo consulta')
    if request.get('revision') and request['revision']!=revision(source):raise ValueError('Hay cambios más recientes. Actualiza el módulo antes de guardar.')
    data=copy.deepcopy(source);priv=copy.deepcopy(private);action=request.get('accion');season=data['season'];comp=request.get('competencia','oro');now=ahora()
    if comp not in COMPETENCIAS:raise ValueError('Competición inválida')
    if action in ('configurar','proteger','transferir','reabrir','desempatar') and role!='admin':raise PermissionError('Solo administrador principal')
    st=data.setdefault('actividadEstado',{}).setdefault(season,{}).setdefault(comp,dict(cerrada=False,protegidos={},selecciones=[]))
    cfg=data.setdefault('actividadConfig',{}).setdefault(season,{})
    before=None
    if action=='configurar':
        if any(x.get('cerrada') for x in data['actividadEstado'][season].values()):raise ValueError('Reabre las clasificaciones antes de cambiar los valores')
        for k,v in request['valores'].items():
            if k not in DEFAULTS:raise ValueError('Parámetro desconocido')
            _entero(v,k,-100 if k in ('mesaPerdida','dobleDerrota') else 0,100 if k.startswith('selecciones') else 1000)
            if k in ('mesaPerdida','dobleDerrota') and v>0:raise ValueError('Las penalizaciones deben ser cero o negativas')
            cfg[k]=v
    elif action in ('cerrar','reabrir'):
        if st.get('selecciones'):raise ValueError('El draft ya ejecutado bloquea la reapertura')
        matches=encuentros(data,comp)
        if action=='cerrar' and (not matches or any(tipo(m)=='pendiente' for _,_,m in matches)):raise ValueError('Resuelve todos los encuentros antes de cerrar')
        st['cerrada']=action=='cerrar';st['fechaCierre']=now if st['cerrada'] else None
    elif action=='desempatar':
        if not st['cerrada'] or st.get('selecciones'):raise ValueError('Resuelve empates al cierre y antes del draft')
        ids=request['orden'];rows=ranking(data,comp)
        if len(ids)!=len(set(ids)) or set(ids)!={r['id'] for r in rows}:raise ValueError('El orden debe contener cada participante una sola vez')
        if not str(request.get('motivo','')).strip():raise ValueError('Indica el criterio administrativo del desempate')
        st['desempates']=ids;st['motivoDesempate']=str(request['motivo'])[:1000]
    elif action=='resolver':
        if st['cerrada']:raise ValueError('Reabre la clasificación antes de modificar resultados')
        key=request.get('clave') or clave(comp,request['jornada'],request['partido']);m=_partido(data,comp,key);before=copy.deepcopy(m);kind=request['tipo']
        if kind not in TIPOS:raise ValueError('Resolución inválida')
        ids=data.get('seasonConfig',{}).get('participants') or [t['id'] for t in data['teams'] if t.get('division')!='inactivo']
        if m['team1Id']==m['team2Id'] or any(m.get(k) not in ids for k in ('team1Id','team2Id')):raise ValueError('Club ajeno a la temporada')
        reason=request.get('motivo','') if kind.startswith('mesa_') or kind=='doble_derrota' else ''
        if (kind.startswith('mesa_') or kind=='doble_derrota') and reason not in MOTIVOS:raise ValueError('Selecciona un motivo administrativo')
        s1=_entero(request.get('score1',0),'Marcador local',0,99);s2=_entero(request.get('score2',0),'Marcador visitante',0,99)
        if kind=='mesa_local' and s1<=s2 or kind=='mesa_visitante' and s2<=s1:raise ValueError('El marcador debe favorecer al ganador administrativo')
        events=request.get('eventos',[]) if kind=='disputado' else []
        if not isinstance(events,list):raise ValueError('Eventos inválidos')
        totals={i:0 for i in (m['team1Id'],m['team2Id'])};assists=dict(totals);seen=set()
        for ev in events:
            p=next((p for p in data['players'] if p['id']==ev.get('playerId')),None);team=ev.get('teamId');etype=ev.get('type');count=_entero(ev.get('count',1),'Cantidad de eventos',1,99)
            if not p or p.get('teamId')!=team or team not in totals or etype not in ('gol','asistencia','autogol') or (p['id'],etype) in seen:raise ValueError('Jugador o evento no válido para este partido')
            seen.add((p['id'],etype))
            scoring_team = next(i for i in totals if i != team) if etype == 'autogol' else team
            (totals if etype in ('gol','autogol') else assists)[scoring_team]+=count
        if kind=='disputado' and (totals[m['team1Id']]>s1 or totals[m['team2Id']]>s2 or assists[m['team1Id']]>s1 or assists[m['team2Id']]>s2):raise ValueError('Los eventos superan el marcador')
        suffix='liga' if comp in ('oro','plata') else 'champions' if comp=='champions' else 'estelar'
        def aplicar(eventos,sign):
            for ev in eventos:
                if ev.get('type') == 'autogol':continue
                p=next((p for p in data['players'] if p['id']==ev.get('playerId')),None)
                if not p:continue
                field='goals' if ev['type']=='gol' else 'assists';n=int(ev.get('count',1));team=ev.get('teamId',p.get('teamId'))
                if sign>0:p.setdefault('statsByTeam',{}).setdefault(team,dict(teamId=team))
                for stats in (p,p.get('statsByTeam',{}).get(team,{})):
                    for k in (field,field+'_'+suffix):stats[k]=max(0,stats.get(k,0)+sign*n)
        aplicar(m.get('events',[]),-1);aplicar(events,1)
        old_private=priv.setdefault(season,{}).get(key,{})
        priv[season][key]=dict(evidencias=str(request.get('evidencias',''))[:10000],observaciones=str(request.get('observaciones',''))[:10000],usuario=actor,fecha=now,historial=old_private.get('historial',[])+([dict(fecha=old_private.get('fecha'),usuario=old_private.get('usuario'),evidencias=old_private.get('evidencias',''),observaciones=old_private.get('observaciones',''))] if old_private else []))
        final=kind!='pendiente'
        m.update(tipoResolucion=kind,season=season,competition=comp,events=events,played=final,annulled=kind=='doble_derrota',score1=s1 if final else None,score2=s2 if final else None,motivoResolucion=reason,registeredBy=actor,registeredAt=m.get('registeredAt') or now,updatedAt=now,estado='Finalizado' if final else 'Pendiente')
        if kind=='doble_derrota':m.update(score1=0,score2=0)
        history_comp='champions_ko' if comp=='champions' and not str(request.get('jornada','')).isdigit() else comp
        data['matchHistory']=[h for h in data.get('matchHistory',[]) if not(h.get('competition') in (comp,history_comp) and (h.get('fixtureMatchId')==m['id'] or h.get('id')==m['id']))]
        if final:data['matchHistory'].insert(0,dict(m,id='actividad_'+hashlib.sha256((season+key).encode()).hexdigest()[:20],fixtureMatchId=m['id'],jornada=request.get('jornada'),phase=f"Jornada {request.get('jornada')}" if str(request.get('jornada','')).isdigit() else str(request.get('jornada','')),team1Logo=next((t.get('logo','') for t in data['teams'] if t['id']==m['team1Id']),''),team2Logo=next((t.get('logo','') for t in data['teams'] if t['id']==m['team2Id']),''),competition=history_comp,timestamp=int(datetime.now().timestamp()*1000),date=now,team1Name=next(t['name'] for t in data['teams'] if t['id']==m['team1Id']),team2Name=next(t['name'] for t in data['teams'] if t['id']==m['team2Id'])))
    elif action=='proteger':
        if st.get('selecciones'):raise ValueError('Las protecciones se fijan antes de comenzar el draft')
        ids=request.get('jugadores',[]);team=request['equipo']
        if not isinstance(ids,list) or len(set(ids))!=len(ids) or len(ids)>configuracion(data)['protegidos']:raise ValueError('Máximo de protegidos excedido')
        if any(not any(p['id']==i and p.get('teamId')==team and disponible(p) for p in data['players']) for i in ids):raise ValueError('Jugador ajeno o prestado')
        st['protegidos'][team]=ids
    elif action=='transferir':
        if not st['cerrada'] or comp not in ('oro','plata'):raise ValueError('Cierra la liga antes del draft')
        if request.get('confirmar') is not True:raise ValueError('Confirma la transferencia')
        plan=plan_draft(data,comp)
        if not plan['turnos']:raise ValueError('No quedan selecciones efectivas disponibles')
        target=plan['turnos'][0];p=next((p for p in data['players'] if p['id']==request['jugador']),None)
        if not p or p['id'] not in {x['id'] for x in plan['jugadores']}:raise ValueError('Jugador protegido, ya seleccionado o no disponible')
        cfg=configuracion(data);roster=[x for x in data['players'] if x.get('teamId')==target]
        if len(roster)>=cfg['maxPlantilla'] or es_estrella(p) and sum(es_estrella(x) for x in roster)>=cfg['maxEstrellas']:raise ValueError('Límite de plantilla o estrellas')
        old=p['teamId'];p.update(teamId=target,ownerTeamId=target,isLoaned=False,loanedToTeamId=None)
        movement=dict(id='draft_'+now,jugador=p['id'],playerId=p['id'],player=p['name'],origen=old,destino=target,fromTeamId=old,toTeamId=target,fecha=now,season=season,price=0,amount=0,type='Draft de Compromiso',registeredBy=actor,turnoIndice=plan['turnosDetalle'][0]['indice'])
        st.setdefault('selecciones',[]).append(movement);data.setdefault('marketMovements',[]).append(movement)
    else:raise ValueError('Acción desconocida')
    audit=dict(fecha=now,usuario=actor,accion=action,temporada=season,competencia=comp)
    if before:audit.update(partido=request.get('clave') or clave(comp,request['jornada'],request['partido']),antes=tipo(before),despues=request['tipo'])
    data.setdefault('actividadAuditoria',[]).append(audit)
    return data,priv
