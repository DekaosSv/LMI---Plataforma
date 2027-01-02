/* Controles exclusivos del administrador. No transforma ni borra datos históricos. */
(function () {
  'use strict';
  const app = AdminApp, el = id => document.getElementById(id);
  const escape = value => app.escape(String(value ?? ''));
  const drafts = new Map();
  let activeCompetition = null, syncing = false;
  const originals = {};
  function wrap(name, after) {
    const original = app[name]; originals[name] = original;
    app[name] = function (...args) { const result = original.apply(this, args); after.apply(this, args); return result; };
  }
  function available() {
    if (!app.data) return [];
    const list = [];
    for (const key of ['oro', 'plata']) if (app.data.fixtures?.[key]?.some(r => r.matches?.length)) {
      list.push({ key, label: LMISeason.division(app.data, key) });
    }
    if (app.data.copaEstelarMatches?.length || app.data.fixtures?.estelar?.length) list.push({key:'estelar',label:'Copa Estelar'});
    if (app.data.fixtures?.champions?.length || app.data.championsLeagueMatches?.length) list.push({key:'champions',label:'Champions League'});
    return list;
  }
  function family(key) { return key === 'champions_ko' ? 'champions' : key; }
  function refreshTabs() {
    if (!el('competition-tabs') || !app.data) return;
    const list = available(), current = family(el('match-competition')?.value);
    el('competition-tabs').innerHTML = list.map(item => `<button type="button" role="tab" aria-selected="${current === item.key}" data-competition="${item.key}">${escape(item.label)}</button>`).join('');
    const label = list.find(item => item.key === current)?.label || 'Selecciona un torneo';
    el('competition-live-status').textContent = `${label} · Partidos y resultados`;
    const twelve = typeof LMIChampions12 !== 'undefined' && LMIChampions12.activo(app.data);
    el('competition-champions-phase').hidden = current !== 'champions' || twelve;
    el('competition-champions-phase').value = el('match-competition').value === 'champions_ko' ? 'champions_ko' : 'champions';
    const stages=el('admin-champions-stages'),note=el('admin-champions-format-note');
    const phaseFilter=el('champions-phase-filter-admin');if(phaseFilter){const octavos=phaseFilter.querySelector('option[value="octavos"]');if(octavos){octavos.hidden=twelve;octavos.disabled=twelve;}if(twelve&&phaseFilter.value==='octavos')phaseFilter.value='all';}
    if(stages){stages.hidden=current!=='champions'||!twelve;for(const button of stages.querySelectorAll('[data-champions-stage]'))button.setAttribute('aria-pressed',String(button.dataset.championsStage===el('match-competition').value));}
    if(note){note.hidden=current!=='champions'||!twelve;const pending=(app.data.fixtures?.champions||[]).flatMap(r=>r.matches||[]).filter(m=>!m.played||m.score1==null||m.score2==null).length;
      const started=(app.data.championsLeagueMatches||[]).some(m=>m.played||m.estado==='Finalizado');
      note.innerHTML=`<strong>12 clasificados: los dos primeros de cada grupo.</strong> Cuatro mejores líderes a cuartos; otros ocho a la ronda previa. Sin mejores terceros.<small>Clasificación de líderes: puntos por partido, DG por partido y GF por partido. Partido único en eliminatorias. ${pending?`Faltan ${pending} partidos de grupos.`:started?'Eliminatorias en curso.':'Fase 1 completa: ya puedes confirmar los clasificados.'}</small><button class="btn btn-secondary" type="button" id="btn-confirm-champions12" ${pending||started?'disabled':''}>Confirmar 12 clasificados</button>`;
      el('btn-confirm-champions12').onclick=()=>app.syncDynamicGroupQualifiersToKnockout();
      const apply=el('btn-apply-match');if(apply&&el('match-competition').value==='champions_ko'){const phase=el('match-phase')?.value;const match=(app.data.championsLeagueMatches||[]).find(m=>m.fase===phase);apply.disabled=!match||![match.team1,match.team2].every(name=>app.data.teams.some(t=>t.name===name));}else if(apply)apply.disabled=false;
    }
    const advance=el('btn-advance-match-studio');if(advance)advance.style.setProperty('display',['estelar','champions_ko'].includes(el('match-competition').value)?'inline-flex':'none','important');
    if (activeCompetition === null) activeCompetition = el('match-competition').value;
    const pending = el('pending-filter-competition');
    if (pending) pending.value = current;
    if (el('history-filter-select')) el('history-filter-select').value = el('match-competition').value;
    app.renderMatchHistory();
    app.renderPendingMatchesNotice();
    for (const option of el('match-jornada-select')?.options || []) {
      option.title ||= option.textContent;
      option.textContent = option.textContent.replace(/\s*[•·].*$/, '');
    }
  }
  function snapshot() {
    return {events:JSON.parse(JSON.stringify(app.matchEvents || [])),values:Object.fromEntries(['match-jornada-select','match-fixture-item-select','match-phase','match-team1-select','match-team2-select','match-score1','match-score2'].map(id=>[id,el(id)?.value]))};
  }
  function choose(key) {
    if (activeCompetition) drafts.set(activeCompetition, snapshot());
    const select = el('match-competition');
    select.value = key;
    syncing = true;
    try {
      select.dispatchEvent(new Event('change', {bubbles:true}));
      const draft = drafts.get(key);
      if (draft) {
        for (const id of ['match-jornada-select','match-fixture-item-select','match-phase']) {
          const input = el(id); if (input && [...input.options].some(o=>o.value===draft.values[id])) {input.value=draft.values[id];input.dispatchEvent(new Event('change',{bubbles:true}));}
        }
        for (const id of ['match-team1-select','match-team2-select','match-score1','match-score2']) if (el(id)) el(id).value=draft.values[id];
        app.onMatchTeamChange(1,el('match-team1-select').value);app.onMatchTeamChange(2,el('match-team2-select').value);
        app.matchEvents = draft.events;
      } else {
        app.matchEvents = [];
        const fixtures=el('match-fixture-item-select');
        const first=[...(fixtures?.options || [])].find(o=>o.value && /pendiente/i.test(o.textContent));
        if(first){fixtures.value=first.value;fixtures.dispatchEvent(new Event('change',{bubbles:true}));}
      }
      activeCompetition = key;
      app.renderAdminEventsRows();app.validateAdminEventsVsScores();
      app.onPendingFilterChange();refreshTabs();
      const section=el('view-matches');section.classList.remove('competition-changing');void section.offsetWidth;section.classList.add('competition-changing');
    } finally {syncing=false;}
  }
  function withdrawal() {
    if (!app.data || !el('withdrawal-box')) return;
    const team=app.getTeamById(app.selectedTeamId);const box=el('withdrawal-box');box.hidden=!team;
    if (!team) return;
    const withdrawn=LMISeason.baja(app.data,team.id);
    box.innerHTML=`<div><strong>${escape(team.name)} · ${withdrawn?'Baja de temporada':'Club participante'}</strong><p>La baja lo sitúa al final de la tabla. Conserva plantilla, puntos e historial.</p></div><button type="button" id="btn-season-withdrawal">${withdrawn?'Reactivar esta temporada':'Marcar baja de temporada'}</button>`;
    el('btn-season-withdrawal').onclick=async()=>{
      const button=el('btn-season-withdrawal');button.disabled=true;
      const previous=JSON.parse(JSON.stringify(app.data.seasonConfig || {}));
      app.data.seasonConfig ||= {};
      const ids=new Set(app.data.seasonConfig.withdrawnTeams || []);withdrawn?ids.delete(team.id):ids.add(team.id);
      app.data.seasonConfig.withdrawnTeams=[...ids];app.markDirty();
      try {if(await app.saveData(true)!==true)throw new Error('Guardar falló');withdrawal();app.renderAdminStandings();app.showToast(withdrawn?'Club reactivado.':'Baja de temporada guardada. Publica los cambios para actualizar la web.','success');}
      catch(error){app.data.seasonConfig=previous;withdrawal();app.showToast('No se pudo guardar la baja.','error');}
    };
  }
  app.showPlayerEventDetail = function (playerId, metric='goals', tournament='liga') {
    const player=this.getPlayerById(playerId);if(!player)return;
    let dialog=el('admin-player-event-dialog');
    if(!dialog){dialog=document.createElement('dialog');dialog.id='admin-player-event-dialog';dialog.className='player-detail-dialog';document.body.appendChild(dialog);dialog.addEventListener('click',event=>{if(event.target===dialog){const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();}});}
    const team=this.getTeamById(player.teamId),key=`${metric}_${tournament}`;
    const total=Number(player[key] ?? (tournament==='liga'?player[metric]:0)) || 0;
    const parts=(this.data.teams || []).flatMap(t=>LMIGoles.detalle(this.data,player.id,t.id,key,0).partidos.map(p=>({...p,club:t.name})));
    parts.sort((a,b)=>(Number(a.jornada)||0)-(Number(b.jornada)||0));
    const recorded=parts.reduce((sum,p)=>sum+p.cantidad,0);
    const detail={partidos:parts,totalDetalle:recorded,diferencia:total-recorded};
    const label=metric==='goals'?'goles':'asistencias';
    const date=value=>value && Number.isFinite(Date.parse(value))?new Date(value).toLocaleString('es-MX',{dateStyle:'medium',timeStyle:'short'}):'—';
    dialog.innerHTML=`<header><div><h2>${escape(player.name)}</h2><p>${escape(team?.name)} · ${escape(this.data.season)}</p></div><button class="btn btn-secondary" id="close-player-detail" aria-label="Cerrar detalle">✕</button></header><div class="detail-controls"><select class="form-select" id="detail-metric"><option value="goals">Goles</option><option value="assists">Asistencias</option></select><select class="form-select" id="detail-tournament"><option value="liga">Liga</option><option value="champions">Champions</option><option value="estelar">Copa Estelar</option></select></div><div class="detail-summary"><strong>${total} ${label} ${metric==='goals'?'guardados':'guardadas'}</strong><span>· ${detail.totalDetalle} con partido asociado</span></div>${detail.diferencia?`<div class="detail-difference">${detail.diferencia>0?`${detail.diferencia} ${label} adicionales sin partido asociado. Pueden corresponder a ajustes manuales; no se les asigna una jornada ficticia.`:`Los partidos suman ${-detail.diferencia} ${label} más que el contador guardado. Revisa el ajuste manual o los registros.`}</div>`:''}<div class="detail-table"><table><thead><tr><th>Jornada / fase</th><th>Fecha de registro</th><th>Rival</th><th>Marcador</th><th>${label==='goles'?'Goles':'Asistencias'}</th></tr></thead><tbody>${detail.partidos.map(p=>`<tr><td>${escape(p.jornada)}</td><td>${escape(date(p.fechaRegistro))}</td><td>${escape(p.rival)}</td><td>${escape(p.marcador)}</td><td>${p.cantidad}</td></tr>`).join('')||'<tr><td colspan="5">Sin eventos registrados en partidos para esta selección.</td></tr>'}</tbody></table></div>`;
    el('close-player-detail').onclick=()=>dialog.close();el('detail-metric').value=metric;el('detail-tournament').value=tournament;
    for(const id of ['detail-metric','detail-tournament'])el(id).onchange=()=>this.showPlayerEventDetail(playerId,el('detail-metric').value,el('detail-tournament').value);
    if(!dialog.open)dialog.showModal();
  };
  function installImages() {
    if(el('view-images'))return;
    const section=document.createElement('section');section.id='view-images';section.className='module-view';
    section.innerHTML='<h2>Imágenes oficiales</h2><p>Elige la imagen, revisa la vista previa y descarga el PNG.</p><div class="image-actions" id="image-actions"></div><div class="image-context"><label>Torneo <select class="form-select" id="image-competition"></select></label><label>Jornada <select class="form-select" id="image-jornada"></select></label></div><div id="image-preview"></div>';
    el('view-matches').parentElement.appendChild(section);
    const nav=document.querySelector('.nav-btn[data-view="view-matches"]');const button=document.createElement('button');button.className='nav-btn';button.dataset.view='view-images';button.textContent='▧ Imágenes oficiales';button.onclick=()=>app.switchView('view-images');nav.after(button);
    const actions=[['Jornada','jornada-card-wrapper'],['Tabla de liga','standings-card-wrapper'],['Llaves Copa Estelar','copa-estelar-card-wrapper'],['Llaves Champions','champions-card-wrapper'],['Grupos Champions','groups-image-card']];
    for(const [,id]of actions){const card=el(id);if(card)el('image-preview').appendChild(card);}
    const group=document.createElement('div');group.id='groups-image-card';group.className='card';group.innerHTML='<h3>Grupos Champions</h3><p>Los grupos guardados, con los escudos y la temporada actual.</p>';el('image-preview').appendChild(group);
    const groupButton=el('btn-export-champions-groups');if(groupButton){group.appendChild(groupButton);groupButton.textContent='Descargar grupos (PNG)';}
    el('image-actions').innerHTML=actions.map(([label,id])=>`<button class="btn btn-secondary" type="button" data-image-card="${id}">${label}</button>`).join('');
    el('image-actions').onclick=event=>{const id=event.target.closest('[data-image-card]')?.dataset.imageCard;if(!id)return;
      section.querySelector('.image-context').hidden=['groups-image-card','standings-card-wrapper'].includes(id);
      if(id==='champions-card-wrapper' && el('match-competition').value!=='champions_ko'){choose('champions_ko');syncImageSelectors();}
      if(id==='copa-estelar-card-wrapper' && el('match-competition').value!=='estelar'){choose('estelar');syncImageSelectors();}
      actions.forEach(([,key])=>{if(el(key))el(key).style.display=key===id?'block':'none';});if(id==='groups-image-card')renderGroupsPreview();};
    el('image-competition').onchange=()=>{const key=el('image-competition').value;choose(key);syncImageSelectors();const card=key==='estelar'?'copa-estelar-card-wrapper':key==='champions_ko'?'champions-card-wrapper':'jornada-card-wrapper';el('image-actions').querySelector(`[data-image-card="${card}"]`)?.click();};
    el('image-jornada').onchange=()=>{el('match-jornada-select').value=el('image-jornada').value;el('match-jornada-select').dispatchEvent(new Event('change',{bubbles:true}));};
    el('image-actions').firstElementChild.click();
    // Remove duplicate image shortcuts from the result-entry toolbar.
    for(const id of ['btn-export-standings-oro','btn-export-standings-plata','btn-export-copa-estelar-img-admin','btn-export-champions-img-admin'])if(el(id))el(id).hidden=true;
  }
  async function renderGroupsPreview() {
    const card=el('groups-image-card');let list=el('groups-image-list');if(!list){list=document.createElement('div');list.id='groups-image-list';card.appendChild(list);}
    list.textContent='Generando vista previa…';
    try{const canvas=await app.createChampionsGroupsCanvas();canvas.style.width='100%';canvas.style.height='auto';canvas.setAttribute('role','img');canvas.setAttribute('aria-label',`Grupos de Champions · ${app.data.season}`);list.replaceChildren(canvas);}catch(error){list.textContent=error.message;}
  }
  function syncImageSelectors(){const select=el('image-competition');if(!select||!app.data)return;select.innerHTML=available().flatMap(item=>item.key==='champions'?[item,{key:'champions_ko',label:'Champions · Eliminatorias'}]:[item]).map(item=>`<option value="${item.key}">${escape(item.label)}</option>`).join('');select.value=el('match-competition').value;el('image-jornada').innerHTML=el('match-jornada-select').innerHTML;el('image-jornada').value=el('match-jornada-select').value;
    for(const button of el('image-actions').querySelectorAll('[data-image-card]')){const key=button.dataset.imageCard;button.disabled=key==='groups-image-card'?!Object.keys(app.data.championsGroups||{}).length:key==='copa-estelar-card-wrapper'?!app.data.copaEstelarMatches?.length:key==='champions-card-wrapper'?!app.data.championsLeagueMatches?.length:false;button.title=button.disabled?'Este torneo todavía no tiene datos generados.':'';}
  }
  function mount() {
    if(!el('competition-tabs')){
      const bar=document.createElement('div');bar.innerHTML='<div class="competition-tabs" id="competition-tabs" role="tablist" aria-label="Torneos"></div><select id="competition-champions-phase" class="form-select" style="max-width:260px"><option value="champions">Fase 1 · Grupos</option><option value="champions_ko">Fase 2 · Eliminatorias</option></select><div id="admin-champions-stages" class="champions-stage-switch" hidden><button type="button" data-champions-stage="champions" aria-pressed="true">Fase 1 · Grupos</button><button type="button" data-champions-stage="champions_ko" aria-pressed="false">Fase 2 · Eliminatorias</button></div><div id="admin-champions-format-note" class="champions-format-note" hidden></div><div id="competition-live-status" role="status" aria-live="polite"></div>';
      el('view-matches').prepend(bar);
      el('admin-champions-stages').onclick=e=>{const key=e.target.closest('[data-champions-stage]')?.dataset.championsStage;if(key)choose(key);};
      const notice=el('pending-matches-notice');if(notice)bar.after(notice);el('competition-tabs').onclick=e=>{const key=e.target.closest('[data-competition]')?.dataset.competition;if(key)choose(key);};el('competition-champions-phase').onchange=()=>choose(el('competition-champions-phase').value);
      const box=document.createElement('div');box.id='withdrawal-box';box.className='withdrawal-box';el('team-selector').closest('.card').appendChild(box);
      installImages();
    }
    refreshTabs();withdrawal();syncImageSelectors();
    const fixture=el('match-fixture-item-select');
    if(app.data && fixture && !fixture.value && !app.matchEvents?.length){const first=[...fixture.options].find(o=>o.value && /pendiente/i.test(o.textContent));if(first){fixture.value=first.value;fixture.dispatchEvent(new Event('change',{bubbles:true}));}}
  }
  wrap('initViews',mount);wrap('onTeamSelected',withdrawal);wrap('renderTeamsView',withdrawal);
  wrap('onCompetitionChange',function(){if(!syncing){activeCompetition=el('match-competition')?.value;refreshTabs();app.onPendingFilterChange();}});
  wrap('onPhaseChange',function(){if(!syncing)refreshTabs();});
  wrap('switchView',function(id){if(id==='view-matches')refreshTabs();if(id==='view-images'){el('topbar-page-title').textContent='Imágenes oficiales';syncImageSelectors();}});
  mount();
})();
