/* Shared season configuration. League fixtures retain their existing oro/plata keys. */
(function (root) {
  const api = {
    title: data => String(data?.season || data?.webConfig?.seasonTitle || 'Temporada'),
    baja: (data, id) => (data?.seasonConfig?.withdrawnTeams || []).includes(id),
    unified: data => data?.seasonConfig?.format === 'unified',
    division(data, key) { return key === 'oro' && this.unified(data) ? 'Liga unificada' : key === 'oro' ? 'División Oro' : key === 'plata' ? 'División Plata' : key; },
    reset(source, title, format, participants, assignments) {
      if (!title.trim()) throw new Error('Escribe el nombre de la temporada.');
      if (!['unified', 'divisions'].includes(format)) throw new Error('Formato no válido.');
      const ids = new Set(participants);
      if (ids.size !== participants.length || participants.some(id => !source.teams.some(t => t.id === id))) throw new Error('Participantes no válidos.');
      if (ids.size < 2 || (format === 'divisions' && ['oro', 'plata'].some(div => participants.filter(id => assignments[id] === div).length < 2))) throw new Error('Selecciona al menos dos clubes por liga o división.');
      if (format === 'divisions' && participants.some(id => !['oro', 'plata'].includes(assignments[id]))) throw new Error('Asigna una división a cada participante.');
      const data = JSON.parse(JSON.stringify(source));
      data.actividadTemporadas = data.actividadTemporadas || {};
      if (source.season !== title.trim()) {
        data.actividadTemporadas[source.season] = JSON.parse(JSON.stringify({
          season: source.season, teams: source.teams, seasonConfig: source.seasonConfig,
          fixtures: source.fixtures || {}, copaEstelarMatches: source.copaEstelarMatches || [],
          championsLeagueMatches: source.championsLeagueMatches || [],
          actividadConfig: source.actividadConfig || {}, actividadEstado: source.actividadEstado || {},
          players: [], archivada: true
        }));
      }
      data.season = title.trim();
      data.webConfig = data.webConfig || {};
      data.webConfig.seasonTitle = data.season;
      data.seasonConfig = { format, participants: [...participants], assignments: Object.fromEntries(participants.map(id => [id, format === 'unified' ? 'oro' : assignments[id]])) };
      const resetStats = stats => {
        for (const key of Object.keys(stats)) {
          if (/^(goals|assists)(_|$)/.test(key)) stats[key] = 0;
        }
      };
      for (const player of data.players || []) {
        resetStats(player);
        for (const field of ['statsByTeam', 'statsByDivision', 'statsByTournament']) {
          const walk = value => { if (!value || typeof value !== 'object') return; resetStats(value); Object.values(value).forEach(v => { if (v && typeof v === 'object') walk(v); }); };
          walk(player[field]);
        }
      }
      for (const team of data.teams || []) {
        team.division = ids.has(team.id) ? data.seasonConfig.assignments[team.id] : 'inactivo';
        if (ids.has(team.id)) team.hidden = false;
        team.stats = { played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, goalDiff: 0, points: 0 };
      }
      data.fixtures = Object.fromEntries([...new Set([...Object.keys(data.fixtures || {}), 'oro', 'plata', 'champions', 'estelar'])].map(key => [key, []]));
      data.matchHistory = [];
      data.copaEstelarMatches = [];
      data.championsLeagueMatches = [];
      data.championsGroups = {};
      return data;
    },
    install(getData) {
      const update = () => { const data = getData(); if (data) this.bind(data); };
      let queued = false;
      const observer = new MutationObserver(() => {
        if (queued) return;
        queued = true;
        queueMicrotask(() => { queued = false; observer.disconnect(); update(); observer.observe(document.body, { childList: true, subtree: true, characterData: true }); });
      });
      update();
      observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    },
    bind(data, scope = document) {
      const title = this.title(data);
      const short = title.replace(/^Temporada\s*/i, 'T');
      const unified = this.unified(data);
      const protectedSelector = '#actividad-admin, #actividad-publica, #view-actividad, #view-market, #view-midseason-market, #view-ruleta, #modal-season-reset, #sec-sala-campeones, #sec-balon-oro, #view-trophies, #view-balon-oro, [data-preserve-history], script, style, textarea';
      const walker = document.createTreeWalker(scope === document ? document.body : scope, NodeFilter.SHOW_TEXT);
      let node;
      while (node = walker.nextNode()) {
        if (node.parentElement?.closest(protectedSelector)) continue;
        let text = node.textContent;
        if (unified) text = text.replaceAll('Tabla Oro', 'Tabla Liga unificada').replaceAll('División Oro', 'Liga unificada').replaceAll('DIVISIÓN ORO', 'LIGA UNIFICADA');
        else text = text.replaceAll('Tabla Liga unificada', 'Tabla Oro').replaceAll('Liga unificada', 'División Oro').replaceAll('LIGA UNIFICADA', 'DIVISIÓN ORO');
        if (text !== node.textContent) node.textContent = text;
      }
      scope.querySelectorAll('option[value="plata"]').forEach(el => {
        if (el.closest(protectedSelector)) return;
        el.hidden = unified;
        el.disabled = unified;
        const select = el.parentElement;
        if (unified && select.value === 'plata' && select.querySelector('option[value="oro"]')) { select.value = 'oro'; select.dispatchEvent(new Event('change', { bubbles: true })); }
      });
      ['tab-web-plata', 'tab-stats-plata', 'btn-export-standings-plata', 'btn-admin-tab-plata'].forEach(id => {
        const el = scope.querySelector('#' + id);
        if (el) { el.hidden = unified; el.style.display = unified ? 'none' : ''; }
      });
      scope.querySelectorAll('button[onclick], a[href="admin_plata.html"]').forEach(el => {
        const action = el.getAttribute('onclick') || '';
        if (/exportStandingsImage\('plata'\)|generateDivisionFixture\('plata'\)/.test(action) || el.matches('a[href="admin_plata.html"]')) {
          el.hidden = unified; el.style.display = unified ? 'none' : '';
        }
      });
      scope.querySelectorAll('[data-season-template]').forEach(el => {
        const value = el.dataset.seasonTemplate.replaceAll('{season}', title).replaceAll('{short}', short).replaceAll('&bull;', '•');
        if (el.textContent !== value) el.textContent = value;
      });
      scope.querySelectorAll('[data-league-label]').forEach(el => { el.textContent = this.division(data, el.dataset.leagueLabel); });
      scope.querySelectorAll('[data-two-divisions]').forEach(el => { el.hidden = this.unified(data); el.style.display = this.unified(data) ? 'none' : ''; });
    }
  };
  root.LMISeason = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
