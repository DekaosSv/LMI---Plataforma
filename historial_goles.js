/* Desglose de goles desde los encuentros existentes; no modifica estadísticas. */
(function (root) {
  'use strict';
  const torneos = { goals_liga: ['oro', 'plata', 'liga'], goals_estelar: ['estelar', 'copa'], goals_champions: ['champions', 'champions_ko'] };
  function detalle(data, playerId, teamId, valueKey, totalMostrado) {
    const eventType = valueKey.startsWith('assists_') ? 'asistencia' : 'gol';
    const competencias = torneos[valueKey.replace(/^assists_/, 'goals_')];
    const tournamentKey = valueKey.replace(/^assists_/, 'goals_');
    if (!competencias) throw new Error('Torneo no válido');
    const equipos = data.teams || [];
    const equipoId = name => equipos.find(t => t.name === name)?.id;
    const encuentros = new Map(), referencias = new Map();
    const clave = (comp, m, jornada) => `${comp}:${m.fixtureMatchId || m.id || [jornada || m.fase || m.phase, m.team1Id || m.team1, m.team2Id || m.team2].join(':')}`;
    const agregar = (comp, m, jornada, fuente) => {
      if (!competencias.includes(comp) || (m.season && m.season !== data.season)) return;
      const key = clave(comp, m, jornada);
      const firma = [comp, jornada || m.fase || m.phase, m.team1Id || equipoId(m.team1), m.team2Id || equipoId(m.team2)].join(':');
      if (fuente === 'historial' && (encuentros.has(key) || referencias.has(firma))) {
        const vigente = encuentros.get(key) || encuentros.get(referencias.get(firma));
        // Complementar únicamente la fecha: nunca revivir eventos ni marcadores antiguos.
        if (!vigente.m.registeredAt && !vigente.m.timestamp) vigente.m = { ...vigente.m, registeredAt: m.registeredAt || '', timestamp: m.timestamp || 0 };
        return;
      }
      if (!encuentros.has(key)) {
        encuentros.set(key, { m, comp, jornada, fuente });
        referencias.set(firma, key);
      }
    };
    for (const comp of competencias) {
      for (const round of data.fixtures?.[comp] || []) {
        for (const m of round.matches || []) agregar(comp, m, round.jornada, 'calendario');
      }
    }
    const compCopa = tournamentKey === 'goals_estelar' ? 'estelar' : 'champions_ko';
    const llaves = tournamentKey === 'goals_estelar' ? data.copaEstelarMatches : tournamentKey === 'goals_champions' ? data.championsLeagueMatches : [];
    for (const m of llaves || []) agregar(compCopa, m, m.fase, 'llave');
    // El calendario vigente prevalece sobre copias antiguas del historial.
    for (const m of [...(data.matchHistory || [])].sort((a,b) => (b.timestamp || 0)-(a.timestamp || 0))) agregar(m.competition, m, m.jornada || m.phase, 'historial');
    const partidos = [];
    for (const { m, comp, jornada, fuente } of encuentros.values()) {
      const administrativo = m.tipoResolucion && m.tipoResolucion !== 'disputado';
      if (m.annulled || administrativo || !(m.played || m.estado === 'Finalizado' || fuente === 'historial')) continue;
      const local = m.team1Id || equipoId(m.team1);
      const visitante = m.team2Id || equipoId(m.team2);
      if (local !== teamId && visitante !== teamId) continue;
      const goles = (m.events || []).filter(e => e.playerId === playerId && (e.type === eventType || (eventType === 'asistencia' && e.type === 'assist')) && (e.teamId || teamId) === teamId)
        .reduce((sum,e) => sum + (Number.isInteger(Number(e.count ?? 1)) && Number(e.count ?? 1) > 0 ? Number(e.count ?? 1) : 0), 0);
      if (!goles) continue;
      const rivalId = local === teamId ? visitante : local;
      const rival = equipos.find(t => t.id === rivalId);
      const fechaPartido = m.fechaPartido || m.matchDate || m.playedAt;
      const fechaRegistro = m.registeredAt || (m.timestamp ? new Date(m.timestamp).toISOString() : '');
      partidos.push({ id: m.fixtureMatchId || m.id || '', competencia: comp, jornada: jornada || 'Sin jornada',
        rival: rival?.name || (local === teamId ? m.team2Name || m.team2 : m.team1Name || m.team1) || 'Rival no registrado',
        cantidad: goles, goles: eventType === 'gol' ? goles : 0, asistencias: eventType === 'asistencia' ? goles : 0, marcador: m.score1 != null && m.score2 != null ? `${m.score1} – ${m.score2}` : 'Sin marcador',
        fechaRegistro, fecha: fechaPartido || fechaRegistro || '', tipoFecha: fechaPartido ? 'Partido' : fechaRegistro ? 'Registro' : 'Sin fecha registrada' });
    }
    partidos.sort((a,b) => {
      const na = Number(a.jornada), nb = Number(b.jornada);
      return Number.isFinite(na) && Number.isFinite(nb) ? na-nb : String(a.fecha).localeCompare(String(b.fecha));
    });
    const totalDetalle = partidos.reduce((sum,p) => sum+p.cantidad,0);
    const total = Number(totalMostrado) || 0;
    return { partidos, total, totalDetalle, diferencia: total-totalDetalle, coincide: total === totalDetalle };
  }
  root.LMIGoles = { detalle };
  if (typeof module !== 'undefined') module.exports = root.LMIGoles;
})(typeof globalThis !== 'undefined' ? globalThis : window);
