// Motor de la Aplicación para la Liga Master Internacional (LMI) - Temporada 10

var lmiData = null;
var currentNav = 'dashboard';


// Inicialización de la Aplicación
document.addEventListener('DOMContentLoaded', () => {
  loadDataFromStorage();
  initUI();
  applySeasonLeagueFormat();
  syncLatestDataAsync();
});

// Sincronización asíncrona en tiempo real (evita problemas de caché de navegador)
async function syncLatestDataAsync() {
  if (!window.location.protocol.startsWith('http')) return;
  try {
    let freshData = null;

    // 1. Intentar primero con el backend local /api/data si está corriendo
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1500);
      const res = await fetch('/api/data', { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) {
        const json = await res.json();
        if (json && json.teams && Array.isArray(json.teams)) {
          freshData = json;
        }
      }
    } catch (e) { }

    // 2. Si no hay backend local (ej. en GitHub Pages), descargar data.js con anti-cache timestamp
    if (!freshData) {
      const res = await fetch(`data.js?t=${Date.now()}`);
      if (res.ok) {
        const text = await res.text();
        const prefix = 'var INITIAL_LMI_DATA = ';
        const idx = text.indexOf(prefix);
        if (idx !== -1) {
          const endObjIdx = text.lastIndexOf('};');
          const jsonStr = text.substring(idx + prefix.length, endObjIdx !== -1 ? endObjIdx + 1 : text.length).trim();
          const json = JSON.parse(jsonStr);
          if (json && json.teams && Array.isArray(json.teams)) {
            freshData = json;
          }
        }
      }
    }

    if (freshData) {
      lmiData = freshData;
      initUI();
  applySeasonLeagueFormat();
      if (currentNav === 'posiciones') {
        renderWebPosiciones();
      }
    }
  } catch (err) {
    console.warn('Sync asíncrono secundario no completado:', err);
  }
}


// Funciones Auxiliares Globales
async function sha256(message) {
  const msgBuffer = new TextEncoder().encode(message);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

function escapeHTML(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function getFichajesUrl(name) {
  if (!name) return 'https://www.fichajes.com/';
  const slug = name.toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, '-');
  return `https://www.fichajes.com/jugador/${slug}/`;
}

// Gestión del Almacenamiento Local
function loadDataFromStorage() {
  try {
    localStorage.clear();
  } catch (e) { }

  if (typeof INITIAL_LMI_DATA !== 'undefined') {
    lmiData = JSON.parse(JSON.stringify(INITIAL_LMI_DATA));

    // Set default Copa Estelar bracket if missing
    if (!lmiData.copaEstelarMatches) {
      lmiData.copaEstelarMatches = [
        { "fase": "Cuartos 1", "team1": "Por definir", "score1": "", "team2": "Por definir", "score2": "", "estado": "Por Jugar" },
        { "fase": "Cuartos 2", "team1": "Por definir", "score1": "", "team2": "Por definir", "score2": "", "estado": "Por Jugar" },
        { "fase": "Cuartos 3", "team1": "Por definir", "score1": "", "team2": "Por definir", "score2": "", "estado": "Por Jugar" },
        { "fase": "Cuartos 4", "team1": "Por definir", "score1": "", "team2": "Por definir", "score2": "", "estado": "Por Jugar" },
        { "fase": "Semifinal 1", "team1": "Por definir", "score1": "", "team2": "Por definir", "score2": "", "estado": "Por Jugar" },
        { "fase": "Semifinal 2", "team1": "Por definir", "score1": "", "team2": "Por definir", "score2": "", "estado": "Por Jugar" },
        { "fase": "Final", "team1": "Por definir", "score1": "", "team2": "Por definir", "score2": "", "estado": "Por Jugar" }
      ];
    }

    // Set default UEFA Champions League bracket if missing
    if (!lmiData.championsLeagueMatches) {
      lmiData.championsLeagueMatches = [
        { "fase": "Cuartos 1", "team1": "Por definir", "score1": "", "team2": "Por definir", "score2": "", "estado": "Por Jugar" },
        { "fase": "Cuartos 2", "team1": "Por definir", "score1": "", "team2": "Por definir", "score2": "", "estado": "Por Jugar" },
        { "fase": "Cuartos 3", "team1": "Por definir", "score1": "", "team2": "Por definir", "score2": "", "estado": "Por Jugar" },
        { "fase": "Cuartos 4", "team1": "Por definir", "score1": "", "team2": "Por definir", "score2": "", "estado": "Por Jugar" },
        { "fase": "Semifinal 1", "team1": "Por definir", "score1": "", "team2": "Por definir", "score2": "", "estado": "Por Jugar" },
        { "fase": "Semifinal 2", "team1": "Por definir", "score1": "", "team2": "Por definir", "score2": "", "estado": "Por Jugar" },
        { "fase": "Final", "team1": "Por definir", "score1": "", "team2": "Por definir", "score2": "", "estado": "Por Jugar" }
      ];
    }
  } else {
    console.error("INITIAL_LMI_DATA is not defined!");
  }
}

function saveDataToStorage() {
  localStorage.setItem('lmi_league_t10_v20', JSON.stringify(lmiData));
}

// UI Initialization & Navigation
let currentSearchPageSize = 24;

function renderMainNavMenu() {
  const navContainer = document.getElementById('main-nav-menu');
  if (!navContainer) return;

  // Si existe configuración de pestañas desde Admin Hub, usarla dinámicamente
  if (lmiData && lmiData.webConfig && Array.isArray(lmiData.webConfig.tabs)) {
    const enabledTabs = lmiData.webConfig.tabs.filter(t => t.enabled !== false && t.id !== 'ruleta' && t.id !== 'copa-estelar');
    if (enabledTabs.length > 0) {
      navContainer.innerHTML = enabledTabs.map(tab => {
        const isActive = (currentNav === tab.id);
        return `
          <li>
            <button class="nav-link ${isActive ? 'active' : ''}" onclick="switchNav('${tab.id}')">
              <i class="fa-solid ${tab.icon || 'fa-circle'}"></i> ${tab.id === 'posiciones' ? 'Torneos' : escapeHTML(tab.label)}
            </button>
          </li>
        `;
      }).join('');
    }
  }
}

function renderWebAnnouncementBanner() {
  const bannerEl = document.getElementById('web-banner-announcement');
  if (!bannerEl) return;

  const cfg = lmiData && lmiData.webConfig && lmiData.webConfig.bannerAnnouncement;
  if (cfg && cfg.enabled && cfg.text && cfg.text.trim()) {
    const type = cfg.type || 'info';
    const iconMap = {
      'info': 'fa-circle-info',
      'warning': 'fa-triangle-exclamation',
      'success': 'fa-circle-check'
    };
    bannerEl.className = `web-banner-announcement banner-${type}`;
    bannerEl.style.display = 'flex';
    bannerEl.innerHTML = `
      <div style="display: flex; align-items: center; gap: 0.75rem;">
        <i class="fa-solid ${iconMap[type] || 'fa-bullhorn'}"></i>
        <span>${cfg.text.trim()}</span>
      </div>
      <button type="button" onclick="document.getElementById('web-banner-announcement').style.display='none'" style="background: transparent; border: none; color: inherit; cursor: pointer; opacity: 0.7; font-size: 0.95rem; padding: 0.2rem 0.5rem;" title="Cerrar aviso">✕</button>
    `;
  } else {
    bannerEl.style.display = 'none';
  }
}

function initUI() {
  renderMainNavMenu();
  renderWebAnnouncementBanner();
  renderDashboard();
  renderStats();
  initTeamSelect();
  initRenovationSelect();
  initPlayerSearchUI();
  initMarketUI();
  renderRules();

  // Render direct elimination brackets
  renderBracket('copa-estelar-bracket', lmiData.copaEstelarMatches);
  renderBracket('copa-estelar-bracket-pos', lmiData.copaEstelarMatches);
  renderBracket('uefa-champions-bracket', lmiData.championsLeagueMatches);
  renderBracket('uefa-champions-bracket-pos', lmiData.championsLeagueMatches);

  // Initialize Balon de Oro Gallery
  initBalonOro();

  // Dynamic clubs count updater
  updateDynamicClubsCounts();

  // Initialize Posiciones & Fixtures
  initWebPosiciones();
}

function switchNav(navId) {
  if (navId === 'ruleta') {
    switchNav('dashboard');
    return;
  }
  // Comprobar si la pestaña está deshabilitada en la configuración del Admin Hub
  if (lmiData && lmiData.webConfig && Array.isArray(lmiData.webConfig.tabs)) {
    const tabObj = lmiData.webConfig.tabs.find(t => t.id === navId);
    if (tabObj && tabObj.enabled === false) {
      const firstEnabled = lmiData.webConfig.tabs.find(t => t.enabled !== false);
      if (firstEnabled) {
        navId = firstEnabled.id;
      }
    }
  }

  if (navId === 'copa-estelar') {
    switchNav('posiciones');
    switchWebDivision('estelar');
    return;
  }
  if (navId === 'uefa-champions') {
    switchNav('posiciones');
    switchWebDivision('champions');
    setTimeout(() => {
      const container = document.getElementById('web-champions-container');
      if (container) container.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
    return;
  }
  currentNav = navId;
  document.querySelectorAll('.nav-link').forEach(btn => btn.classList.remove('active'));
  document.querySelectorAll('.page-section').forEach(sec => sec.classList.remove('active'));

  const activeBtn = document.querySelector(`.nav-link[onclick="switchNav('${navId}')"]`);
  if (activeBtn) activeBtn.classList.add('active');

  const activeSec = document.getElementById(`sec-${navId}`);
  if (activeSec) activeSec.classList.add('active');

  if (navId === 'dashboard') renderDashboard();
  if (navId === 'posiciones') renderWebPosiciones();
  if (navId === 'stats') renderStats();
  if (navId === 'teams') {
    const sel = document.getElementById('team-select');
    if (sel && sel.value) loadTeamHub(sel.value);
  }
  if (navId === 'mercado') renderMercado();
  if (navId === 'renovaciones') {
    const sel = document.getElementById('renovation-team-select');
    const teamSel = document.getElementById('team-select');
    if (teamSel && teamSel.value && sel && !sel.value) {
      sel.value = teamSel.value;
    }
    if (sel && sel.value) loadRenovationsForTeam(sel.value);
  }
  if (navId === 'buscador') filterPlayersDatabase();
  if (navId === 'rules') renderRules();
  if (navId === 'sala-campeones') renderSalaCampeones();
  if (navId === 'balon-oro') renderBalonOro();
}

// Estado de división para Estadísticas
let currentStatsDivision = 'oro';

function switchStatsDivision(div) {
  if (LMISeason.unified(lmiData) && div === 'plata') div = 'oro';
  if (div !== 'oro' && div !== 'plata') {
    div = 'oro';
  }
  currentStatsDivision = div;

  const tabOro = document.getElementById('tab-stats-oro');
  const tabPlata = document.getElementById('tab-stats-plata');

  const tabs = [
    { el: tabOro, id: 'oro', bg: '#fef3c7', border: '#d97706', color: '#92400e', shadow: '0 2px 8px rgba(217, 119, 6, 0.2)' },
    { el: tabPlata, id: 'plata', bg: '#e2e8f0', border: '#475569', color: '#0f172a', shadow: '0 2px 8px rgba(71, 85, 105, 0.2)' }
  ];

  tabs.forEach(t => {
    if (!t.el) return;
    if (t.id === div) {
      t.el.classList.add('active');
      t.el.style.background = t.bg;
      t.el.style.borderColor = t.border;
      t.el.style.color = t.color;
      t.el.style.boxShadow = t.shadow;
    } else {
      t.el.classList.remove('active');
      t.el.style.background = '#ffffff';
      t.el.style.borderColor = '#cbd5e1';
      t.el.style.color = '#334155';
      t.el.style.boxShadow = 'none';
    }
  });

  renderStats();
}

// Render Dashboard (Acumuladas Generales de Toda la Liga)
function renderDashboard() {
  // Top Scorers Preview (Acumulado General)
  const scorersContainer = document.getElementById('dashboard-top-scorers');
  if (scorersContainer) {
    const topPlayers = lmiData.players.filter(p => publicRosterVisible(p.teamId))
      .filter(p => (p.goals || 0) > 0 && p.teamId !== 'vascodagama')
      .sort((a, b) => (b.goals || 0) - (a.goals || 0))
      .slice(0, 5);

    if (topPlayers.length === 0) {
      scorersContainer.innerHTML = `
        <div style="padding: 2rem 1rem; text-align: center; color: var(--text-muted); font-size: 0.9rem;">
          <i class="fa-solid fa-futbol" style="opacity: 0.4; margin-right: 0.4rem;"></i>Sin goles acumulados registrados aún
        </div>
      `;
    } else {
      scorersContainer.innerHTML = topPlayers.map((p, idx) => {
        const team = lmiData.teams.find(t => t.id === p.teamId) || { name: 'Libre', logo: '', division: 'oro' };
        const isOro = (team.division || 'oro') === 'oro';

        let avatarStyle = 'border-color: #d97706; color: #b45309;';
        if (idx === 0) {
          avatarStyle = 'background: linear-gradient(135deg, #fef3c7, #fde68a); border-color: #d97706; color: #92400e; font-weight: 800;';
        } else if (idx === 1) {
          avatarStyle = 'background: linear-gradient(135deg, #f1f5f9, #e2e8f0); border-color: #64748b; color: #334155; font-weight: 800;';
        } else if (idx === 2) {
          avatarStyle = 'background: linear-gradient(135deg, #ffedd5, #fed7aa); border-color: #b45309; color: #7c2d12; font-weight: 800;';
        }

        const otherTeamsWithGoals = Object.values(p.statsByTeam || {}).filter(s => s.teamId !== p.teamId && s.goals > 0);
        const multiClubHint = otherTeamsWithGoals.length > 0
          ? `<span style="font-size: 0.65rem; color: var(--lmi-gold); font-weight: 700; margin-left: 0.2rem;" title="Acumulado: ${Object.values(p.statsByTeam).filter(s => s.goals > 0).map(s => `${s.goals} con ${s.teamName || s.teamId}`).join(', ')}">★ Suma ${otherTeamsWithGoals.map(s => s.teamName || s.teamId).join(', ')}</span>`
          : '';

        return `
          <div class="leader-row">
            <div class="leader-info" style="min-width: 0;">
              <div class="player-avatar" style="${avatarStyle}">${idx + 1}</div>
              <img src="${team.logo}" class="team-logo" alt="${team.name}" style="width: 28px; height: 28px; object-fit: contain; flex-shrink: 0;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
              <div style="min-width: 0;">
                <div class="player-name" style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${p.name}</div>
                <div class="player-meta" style="display: flex; align-items: center; gap: 0.35rem; flex-wrap: wrap;">
                  <span>${team.name}</span>
                  ${multiClubHint}
                  <span>&bull;</span>
                  <span class="pos-badge pos-${p.position}">${p.position}</span>
                  <span style="font-size: 0.68rem; font-weight: 800; padding: 0.15rem 0.45rem; border-radius: 4px; text-transform: uppercase; ${isOro ? 'background: #fef3c7; color: #92400e; border: 1px solid #d97706;' : 'background: #e2e8f0; color: #0f172a; border: 1px solid #64748b;'}">
                    ${isOro ? 'Oro' : 'Plata'}
                  </span>
                </div>
              </div>
            </div>
            <div class="stat-value" style="flex-shrink: 0; margin-left: 0.5rem;">
              ${p.goals} <span style="font-size: 0.75rem; color: var(--text-muted); font-weight: 600;">goles</span>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  // Top Assists Preview (Acumulado General)
  const assistsContainer = document.getElementById('dashboard-top-assists');
  if (assistsContainer) {
    const topAssists = lmiData.players.filter(p => publicRosterVisible(p.teamId))
      .filter(p => (p.assists || 0) > 0 && p.teamId !== 'vascodagama')
      .sort((a, b) => (b.assists || 0) - (a.assists || 0))
      .slice(0, 5);

    if (topAssists.length === 0) {
      assistsContainer.innerHTML = `
        <div style="padding: 2rem 1rem; text-align: center; color: var(--text-muted); font-size: 0.9rem;">
          <i class="fa-solid fa-hands-clapping" style="opacity: 0.4; margin-right: 0.4rem;"></i>Sin asistencias acumuladas registradas aún
        </div>
      `;
    } else {
      assistsContainer.innerHTML = topAssists.map((p, idx) => {
        const team = lmiData.teams.find(t => t.id === p.teamId) || { name: 'Libre', logo: '', division: 'oro' };
        const isOro = (team.division || 'oro') === 'oro';

        let avatarStyle = 'border-color: var(--neon-cyan); color: #0284c7;';
        if (idx === 0) {
          avatarStyle = 'background: linear-gradient(135deg, #e0f2fe, #bae6fd); border-color: #0284c7; color: #0369a1; font-weight: 800;';
        } else if (idx === 1) {
          avatarStyle = 'background: linear-gradient(135deg, #f1f5f9, #e2e8f0); border-color: #64748b; color: #334155; font-weight: 800;';
        } else if (idx === 2) {
          avatarStyle = 'background: linear-gradient(135deg, #ffedd5, #fed7aa); border-color: #b45309; color: #7c2d12; font-weight: 800;';
        }

        const otherTeamsWithAssists = Object.values(p.statsByTeam || {}).filter(s => s.teamId !== p.teamId && s.assists > 0);
        const multiClubHintA = otherTeamsWithAssists.length > 0
          ? `<span style="font-size: 0.65rem; color: #0284c7; font-weight: 700; margin-left: 0.2rem;" title="Acumulado: ${Object.values(p.statsByTeam).filter(s => s.assists > 0).map(s => `${s.assists} con ${s.teamName || s.teamId}`).join(', ')}">★ Suma ${otherTeamsWithAssists.map(s => s.teamName || s.teamId).join(', ')}</span>`
          : '';

        return `
          <div class="leader-row">
            <div class="leader-info" style="min-width: 0;">
              <div class="player-avatar" style="${avatarStyle}">${idx + 1}</div>
              <img src="${team.logo}" class="team-logo" alt="${team.name}" style="width: 28px; height: 28px; object-fit: contain; flex-shrink: 0;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
              <div style="min-width: 0;">
                <div class="player-name" style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${p.name}</div>
                <div class="player-meta" style="display: flex; align-items: center; gap: 0.35rem; flex-wrap: wrap;">
                  <span>${team.name}</span>
                  ${multiClubHintA}
                  <span>&bull;</span>
                  <span class="pos-badge pos-${p.position}">${p.position}</span>
                  <span style="font-size: 0.68rem; font-weight: 800; padding: 0.15rem 0.45rem; border-radius: 4px; text-transform: uppercase; ${isOro ? 'background: #fef3c7; color: #92400e; border: 1px solid #d97706;' : 'background: #e2e8f0; color: #0f172a; border: 1px solid #64748b;'}">
                    ${isOro ? 'Oro' : 'Plata'}
                  </span>
                </div>
              </div>
            </div>
            <div class="stat-value" style="color: var(--neon-cyan); flex-shrink: 0; margin-left: 0.5rem;">
              ${p.assists} <span style="font-size: 0.75rem; color: var(--text-muted); font-weight: 600;">asist.</span>
            </div>
          </div>
        `;
      }).join('');
    }
  }
}

// Helper universal para obtener estadísticas de un jugador filtradas por club
function getPlayerStatsForTeam(player, teamId) {
  if (!player) {
    return {
      goals: 0, assists: 0,
      goals_liga: 0, assists_liga: 0,
      goals_champions: 0, assists_champions: 0,
      goals_estelar: 0, assists_estelar: 0
    };
  }
  if (player.statsByTeam && teamId && player.statsByTeam[teamId]) {
    return player.statsByTeam[teamId];
  }
  if (player.teamId === teamId) {
    return {
      goals: player.goals || 0,
      assists: player.assists || 0,
      goals_liga: player.goals_liga || 0,
      assists_liga: player.assists_liga || 0,
      goals_champions: player.goals_champions || 0,
      assists_champions: player.assists_champions || 0,
      goals_estelar: player.goals_estelar || 0,
      assists_estelar: player.assists_estelar || 0
    };
  }
  return {
    goals: 0, assists: 0,
    goals_liga: 0, assists_liga: 0,
    goals_champions: 0, assists_champions: 0,
    goals_estelar: 0, assists_estelar: 0
  };
}
window.getPlayerStatsForTeam = getPlayerStatsForTeam;

// Helper para renderizar filas de podio en estadísticas
function renderLeaderboardHTML(players, valueKey, label, emptyMsg, valueColor, showDivBadge = false) {
  if (!players || players.length === 0) {
    return `
      <div style="padding: 2.2rem 1rem; text-align: center; color: var(--text-muted); font-size: 0.9rem;">
        <i class="fa-solid fa-circle-info" style="opacity: 0.4; margin-right: 0.4rem;"></i>${emptyMsg}
      </div>
    `;
  }

  return players.map((p, idx) => {
    const team = (lmiData && lmiData.teams) ? lmiData.teams.find(t => t.id === (p.displayTeamId || p.teamId)) : null;
    const teamName = p.displayTeamName || (team ? team.name : 'Libre');
    const teamLogo = p.displayTeamLogo || (team ? team.logo : '');
    const teamDiv = p.displayTeamDiv || (team ? (team.division || 'oro') : 'oro');
    const isOro = teamDiv === 'oro';

    let avatarStyle = 'border-color: var(--lmi-blue); color: var(--lmi-blue);';
    if (idx === 0) {
      avatarStyle = 'background: linear-gradient(135deg, #fef3c7, #fde68a); border-color: #d97706; color: #92400e; font-weight: 800;';
    } else if (idx === 1) {
      avatarStyle = 'background: linear-gradient(135deg, #f1f5f9, #e2e8f0); border-color: #64748b; color: #334155; font-weight: 800;';
    } else if (idx === 2) {
      avatarStyle = 'background: linear-gradient(135deg, #ffedd5, #fed7aa); border-color: #b45309; color: #7c2d12; font-weight: 800;';
    }

    const divBadge = showDivBadge ? `
      <span style="font-size: 0.68rem; font-weight: 800; padding: 0.15rem 0.45rem; border-radius: 4px; text-transform: uppercase; letter-spacing: 0.3px; ${isOro ? 'background: #fef3c7; color: #92400e; border: 1px solid #d97706;' : 'background: #e2e8f0; color: #0f172a; border: 1px solid #64748b;'}">
        ${isOro ? 'Oro' : 'Plata'}
      </span>
    ` : '';

    const currTeam = (p.currentTeamId && p.currentTeamId !== (p.displayTeamId || p.teamId))
      ? (lmiData.teams || []).find(t => t.id === p.currentTeamId)
      : null;
    const transferNote = currTeam ? `
      <span style="font-size: 0.65rem; color: #0284c7; font-weight: 800; background: #e0f2fe; border: 1px solid #bae6fd; padding: 0.1rem 0.4rem; border-radius: 4px; display: inline-flex; align-items: center; gap: 3px;" title="Transferido a ${currTeam.name} en mitad de temporada">
        <i class="fa-solid fa-arrow-right-arrow-left" style="font-size: 0.58rem;"></i> Traspaso: ${currTeam.name}
      </span>
    ` : '';

    const statCount = (p.statValue !== undefined) ? p.statValue : (p[valueKey] || 0);
    const seasonTotalText = (p.seasonTotal && p.seasonTotal > statCount) ? `
      <span style="font-size: 0.7rem; color: var(--text-muted); font-weight: 600; display: block;" title="Total acumulado en toda la temporada (todos los clubes): ${p.seasonTotal}">
        (${p.seasonTotal} tot. temp.)
      </span>
    ` : '';

    return `
      <div class="leader-row">
        <div class="leader-info" style="min-width: 0;">
          <div class="player-avatar" style="${avatarStyle}">${idx + 1}</div>
          ${teamLogo ? `<img src="${teamLogo}" class="team-logo" alt="${teamName}" style="width: 28px; height: 28px; object-fit: contain; flex-shrink: 0;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">` : ''}
          <div style="min-width: 0;">
            <div class="player-name" style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${(valueKey.startsWith('goals') || valueKey.startsWith('assists')) ? `<button type="button" class="goles-player-button" data-goles-player="${escapeHTML(String(p.id))}" data-goles-team="${escapeHTML(String(p.displayTeamId || p.teamId))}" data-goles-key="${escapeHTML(valueKey)}" data-goles-total="${Number(statCount)}" aria-label="Ver ${valueKey.startsWith('assists') ? 'asistencias' : 'goles'} por partido de ${escapeHTML(p.name)}">${escapeHTML(p.name)}</button>` : escapeHTML(p.name)}</div>
            <div class="player-meta" style="display: flex; align-items: center; gap: 0.35rem; flex-wrap: wrap;">
              <span>${teamName}</span>
              ${transferNote}
              <span>&bull;</span>
              <span class="pos-badge pos-${p.position}">${p.position}</span>
              ${divBadge}
            </div>
          </div>
        </div>
        <div class="stat-value" style="color: ${valueColor}; flex-shrink: 0; margin-left: 0.5rem; text-align: right;">
          ${statCount} <span style="font-size: 0.75rem; color: var(--text-muted); font-weight: 600;">${label}</span>
          ${seasonTotalText}
        </div>
      </div>
    `;
  }).join('');
}

// Render Stats Page con soporte de división
function renderStats() {
  const container = document.getElementById('stats-content-area');
  if (!container) return;

  const tSel = document.getElementById('stats-tournament-select');
  const tournament = tSel ? tSel.value : 'liga';

  let goalsKey = 'goals_liga';
  let assistsKey = 'assists_liga';
  let tournamentLabel = (lmiData && lmiData.season) ? `Liga ${lmiData.season}` : 'Liga Temporada 13';

  if (tournament === 'copa') {
    goalsKey = 'goals_estelar';
    assistsKey = 'assists_estelar';
    tournamentLabel = 'Copa Estelar';
  } else if (tournament === 'champions') {
    goalsKey = 'goals_champions';
    assistsKey = 'assists_champions';
    tournamentLabel = 'Champions League';
  }

  const allPlayers = (lmiData && lmiData.players) ? lmiData.players.filter(p => publicRosterVisible(p.teamId)) : [];
  const allTeams = (lmiData && lmiData.teams) ? lmiData.teams : [];

  const getScorers = (filterDiv) => {
    const list = [];
    allPlayers.forEach(p => {
      const sByTeam = p.statsByTeam || {};
      const teamEntries = Object.keys(sByTeam).length > 0
        ? Object.entries(sByTeam)
        : (p.teamId ? [[p.teamId, { [goalsKey]: p[goalsKey] || 0, goals: p.goals || 0 }]] : []);

      teamEntries.forEach(([tId, s]) => {
        if (tId === 'vascodagama') return;
        const t = allTeams.find(tm => tm.id === tId);
        if (!t || t.hidden || t.division === 'inactivo') return;
        const tDiv = t.division || 'oro';
        if (filterDiv && tDiv !== filterDiv) return;

        const val = s[goalsKey] || 0;
        if (val > 0) {
          list.push({
            ...p,
            displayTeamId: t.id,
            displayTeamName: t.name,
            displayTeamLogo: t.logo,
            displayTeamDiv: tDiv,
            currentTeamId: p.teamId,
            statValue: val,
            seasonTotal: p.goals || 0
          });
        }
      });
    });

    return list.sort((a, b) => b.statValue - a.statValue).slice(0, 10);
  };

  const getAssists = (filterDiv) => {
    const list = [];
    allPlayers.forEach(p => {
      const sByTeam = p.statsByTeam || {};
      const teamEntries = Object.keys(sByTeam).length > 0
        ? Object.entries(sByTeam)
        : (p.teamId ? [[p.teamId, { [assistsKey]: p[assistsKey] || 0, assists: p.assists || 0 }]] : []);

      teamEntries.forEach(([tId, s]) => {
        if (tId === 'vascodagama') return;
        const t = allTeams.find(tm => tm.id === tId);
        if (!t || t.hidden || t.division === 'inactivo') return;
        const tDiv = t.division || 'oro';
        if (filterDiv && tDiv !== filterDiv) return;

        const val = s[assistsKey] || 0;
        if (val > 0) {
          list.push({
            ...p,
            displayTeamId: t.id,
            displayTeamName: t.name,
            displayTeamLogo: t.logo,
            displayTeamDiv: tDiv,
            currentTeamId: p.teamId,
            statValue: val,
            seasonTotal: p.assists || 0
          });
        }
      });
    });

    return list.sort((a, b) => b.statValue - a.statValue).slice(0, 10);
  };

  const divTabsBar = document.getElementById('stats-division-tabs-bar');

  // Si es Copa Estelar o Champions League, mostrar estadísticas exclusivas del torneo para todos los clubes
  if (tournament === 'copa' || tournament === 'champions') {
    if (divTabsBar) divTabsBar.style.display = 'none';

    const isCopa = tournament === 'copa';
    const topScorers = getScorers(null);
    const topAssists = getAssists(null);

    const themeColor = isCopa ? '#9333ea' : '#0284c7';
    const iconClass = isCopa ? 'fa-shield-halved' : 'fa-star';
    const badgeBg = isCopa ? 'rgba(147, 51, 234, 0.15)' : 'rgba(2, 132, 199, 0.15)';
    const badgeText = isCopa ? '#9333ea' : '#0284c7';
    const badgeLabel = isCopa ? 'COPA ESTELAR' : 'CHAMPIONS LEAGUE';
    const emptyScorers = isCopa ? 'Sin goles registrados aún en Copa Estelar' : 'Sin goles registrados aún en UEFA Champions League';
    const emptyAssists = isCopa ? 'Sin asistencias registradas aún en Copa Estelar' : 'Sin asistencias registradas aún en UEFA Champions League';
    const subLabel = isCopa ? 'Torneo Oficial • Eliminatorias Directas' : 'UEFA Champions League LMI';

    container.innerHTML = `
      <div class="dashboard-grid">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title"><i class="fa-solid ${iconClass}" style="color: ${themeColor};"></i> Tabla de Goleadores (Top 10)</h2>
              <div style="font-size: 0.8rem; color: ${themeColor}; font-weight: 700; margin-top: 0.2rem;">${tournamentLabel} &bull; ${subLabel}</div>
            </div>
            <span class="badge" style="background: ${badgeBg}; color: ${badgeText}; border: 1.5px solid ${themeColor}; padding: 0.25rem 0.65rem; border-radius: 99px; font-weight: 800; font-size: 0.78rem;">${badgeLabel}</span>
          </div>
          <div id="full-goleadores-list">
            ${renderLeaderboardHTML(topScorers, goalsKey, 'goles', emptyScorers, themeColor, true)}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title"><i class="fa-solid fa-hands-clapping" style="color: ${themeColor};"></i> Tabla de Asistidores (Top 10)</h2>
              <div style="font-size: 0.8rem; color: ${themeColor}; font-weight: 700; margin-top: 0.2rem;">${tournamentLabel} &bull; ${subLabel}</div>
            </div>
            <span class="badge" style="background: ${badgeBg}; color: ${badgeText}; border: 1.5px solid ${themeColor}; padding: 0.25rem 0.65rem; border-radius: 99px; font-weight: 800; font-size: 0.78rem;">${badgeLabel}</span>
          </div>
          <div id="full-asistencias-list">
            ${renderLeaderboardHTML(topAssists, assistsKey, 'asist.', emptyAssists, themeColor, true)}
          </div>
        </div>
      </div>
    `;
    return;
  }

  // Si es Liga (Temporada actual), mostrar la barra de tabs de división
  if (divTabsBar) divTabsBar.style.display = 'flex';

  if (currentStatsDivision === 'plata') {
    const topScorers = getScorers('plata');
    const topAssists = getAssists('plata');

    container.innerHTML = `
      <div class="dashboard-grid">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title"><i class="fa-solid fa-futbol" style="color: #64748b;"></i> Tabla de Goleadores (Top 10)</h2>
              <div style="font-size: 0.8rem; color: #475569; font-weight: 700; margin-top: 0.2rem;">División Plata &bull; ${tournamentLabel}</div>
            </div>
            <span class="badge" style="background: #e2e8f0; color: #0f172a; border: 1.5px solid #64748b; padding: 0.25rem 0.65rem; border-radius: 99px; font-weight: 800; font-size: 0.78rem;">PLATA</span>
          </div>
          <div id="full-goleadores-list">
            ${renderLeaderboardHTML(topScorers, goalsKey, 'goles', 'Sin goles registrados aún en División Plata para este torneo', 'var(--neon-green)')}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title"><i class="fa-solid fa-hands-clapping" style="color: #0284c7;"></i> Tabla de Asistidores (Top 10)</h2>
              <div style="font-size: 0.8rem; color: #475569; font-weight: 700; margin-top: 0.2rem;">División Plata &bull; ${tournamentLabel}</div>
            </div>
            <span class="badge" style="background: #e2e8f0; color: #0f172a; border: 1.5px solid #64748b; padding: 0.25rem 0.65rem; border-radius: 99px; font-weight: 800; font-size: 0.78rem;">PLATA</span>
          </div>
          <div id="full-asistencias-list">
            ${renderLeaderboardHTML(topAssists, assistsKey, 'asist.', 'Sin asistencias registradas aún en División Plata para este torneo', '#0284c7')}
          </div>
        </div>
      </div>
    `;
  } else {
    // Default: División Oro
    const topScorers = getScorers('oro');
    const topAssists = getAssists('oro');

    container.innerHTML = `
      <div class="dashboard-grid">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title"><i class="fa-solid fa-futbol" style="color: #d97706;"></i> Tabla de Goleadores (Top 10)</h2>
              <div style="font-size: 0.8rem; color: #92400e; font-weight: 700; margin-top: 0.2rem;">División Oro &bull; ${tournamentLabel}</div>
            </div>
            <span class="badge" style="background: #fef3c7; color: #92400e; border: 1.5px solid #d97706; padding: 0.25rem 0.65rem; border-radius: 99px; font-weight: 800; font-size: 0.78rem;">ORO</span>
          </div>
          <div id="full-goleadores-list">
            ${renderLeaderboardHTML(topScorers, goalsKey, 'goles', 'Sin goles registrados aún en División Oro para este torneo', 'var(--neon-green)')}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title"><i class="fa-solid fa-hands-clapping" style="color: #0284c7;"></i> Tabla de Asistidores (Top 10)</h2>
              <div style="font-size: 0.8rem; color: #92400e; font-weight: 700; margin-top: 0.2rem;">División Oro &bull; ${tournamentLabel}</div>
            </div>
            <span class="badge" style="background: #fef3c7; color: #92400e; border: 1.5px solid #d97706; padding: 0.25rem 0.65rem; border-radius: 99px; font-weight: 800; font-size: 0.78rem;">ORO</span>
          </div>
          <div id="full-asistencias-list">
            ${renderLeaderboardHTML(topAssists, assistsKey, 'asist.', 'Sin asistencias registradas aún en División Oro para este torneo', '#0284c7')}
          </div>
        </div>
      </div>
    `;
  }
}

// Render Bracket dynamically
function renderBracket(containerId, matches, phaseFilter = null) {
  const container = document.getElementById(containerId);
  if (!container) return;

  if (!phaseFilter) {
    phaseFilter = document.getElementById('copa-phase-filter-web')?.value || 'all';
  }

  if (!matches || matches.length === 0) {
    container.innerHTML = `<div style="text-align: center; width: 100%; color: var(--text-muted); padding: 2rem;">No hay partidos registrados para esta fase.</div>`;
    return;
  }

  const normalizedTeams = (lmiData && lmiData.teams) ? lmiData.teams.map(t => ({
    ...t,
    normName: normalizeSearchString(t.name)
  })) : [];

  // Group matches by phase
  const previa = matches.filter(m => m.fase && (m.fase.toLowerCase().includes('previa') || m.fase.toLowerCase().includes('preliminar')));
  const octavos = matches.filter(m => m.fase && m.fase.toLowerCase().includes('octavos'));
  const cuartos = matches.filter(m => m.fase && m.fase.toLowerCase().includes('cuartos'));
  const semifinales = matches.filter(m => m.fase && m.fase.toLowerCase().includes('semifinal'));
  const finalMatch = matches.find(m => m.fase && m.fase.toLowerCase() === 'final');

  // helper function to render a team row in match box
  const getTeamRowHtml = (teamName, score, isWinner, isOpponentWinner) => {
    const isPlaceholder = !teamName || teamName.toLowerCase().startsWith('ganador') || teamName.toLowerCase().startsWith('por ');
    const normSearchName = normalizeSearchString(teamName);
    const teamObj = normalizedTeams.find(t => t.normName === normSearchName) || { logo: 'Imagenes/lmi logo original.jpg' };
    const nameStyle = isWinner ? 'font-weight: 700; color: var(--text-primary);' : (isOpponentWinner ? 'color: var(--text-muted);' : (isPlaceholder ? 'color: var(--text-muted); font-style: italic;' : 'font-weight: 600; color: var(--text-primary);'));
    const scoreStyle = isWinner ? 'font-weight: 800; color: var(--lmi-blue);' : 'color: var(--text-muted);';
    return `
      <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.35rem 0.5rem; ${isOpponentWinner ? 'opacity: 0.75;' : ''}">
        <div style="display: flex; align-items: center; gap: 0.5rem; max-width: 80%;">
          <img src="${teamObj.logo}" alt="${teamName}" style="width: 20px; height: 20px; object-fit: contain;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
          <span style="font-size: 0.85rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" class="${nameStyle}" title="${teamName || 'Por clasificar'}">${teamName || 'Por clasificar'}</span>
        </div>
        <span style="font-family: var(--font-heading); font-size: 0.85rem; ${scoreStyle}">${score !== undefined && score !== null ? score : ''}</span>
      </div>
    `;
  };

  const getMatchBoxHtml = (match) => {
    const score1Str = String(match.score1 !== null && match.score1 !== undefined ? match.score1 : '');
    const score2Str = String(match.score2 !== null && match.score2 !== undefined ? match.score2 : '');
    const isFinished = match.estado && match.estado.toLowerCase() === 'finalizado';

    // Determine winner
    let isT1Winner = false;
    let isT2Winner = false;
    if (isFinished) {
      const getNumericVal = (valStr) => {
        const clean = valStr.replace(/[^\d]/g, '');
        return parseInt(clean) || 0;
      };
      const n1 = getNumericVal(score1Str);
      const n2 = getNumericVal(score2Str);
      if (n1 > n2) isT1Winner = true;
      else if (n2 > n1) isT2Winner = true;
      else {
        const s1Lower = score1Str.toLowerCase();
        const s2Lower = score2Str.toLowerCase();
        if (s1Lower.includes('pase') || s1Lower.includes('w.o') || s1Lower.includes('clasif')) isT1Winner = true;
        else if (s2Lower.includes('pase') || s2Lower.includes('w.o') || s2Lower.includes('clasif')) isT2Winner = true;
        else if (match.winner) {
          if (match.winner.toLowerCase() === (match.team1 || '').toLowerCase()) isT1Winner = true;
          else if (match.winner.toLowerCase() === (match.team2 || '').toLowerCase()) isT2Winner = true;
        }
      }
    }

    return `
      <div style="background: #ffffff; border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 0.4rem 0.25rem; box-shadow: 0 2px 4px rgba(0,0,0,0.03); margin: 0.4rem 0; width: 100%;">
        <div style="font-size: 0.68rem; font-weight: 800; color: var(--text-muted); text-transform: uppercase; padding: 0.1rem 0.5rem; letter-spacing: 0.5px;">${escapeHTML(match.fase || '')}</div>
        ${getTeamRowHtml(match.team1, match.score1, isT1Winner, isT2Winner)}
        <div style="border-top: 1px solid rgba(0,0,0,0.06); margin: 0.15rem 0;"></div>
        ${getTeamRowHtml(match.team2, match.score2, isT2Winner, isT1Winner)}
      </div>
    `;
  };

  const isTwoLegs = matches.some(m => m.fase && m.fase.includes('(Ida)'));

  const getTieBoxHtml = (tieBase, idaMatch, vueltaMatch) => {
    if (!idaMatch && !vueltaMatch) return '';
    const m1 = idaMatch || { fase: `${tieBase} (Ida)`, team1: 'Por definir', team2: 'Por definir', score1: '', score2: '', estado: 'Pendiente' };
    const m2 = vueltaMatch || { fase: `${tieBase} (Vuelta)`, team1: 'Por definir', team2: 'Por definir', score1: '', score2: '', estado: 'Pendiente' };

    const teamA = m1.team1;
    const teamB = m1.team2;
    const hasIda = m1.estado && m1.estado.toLowerCase() === 'finalizado';
    const hasVuelta = m2.estado && m2.estado.toLowerCase() === 'finalizado';

    const s1_ida = (m1.score1 !== undefined && m1.score1 !== null && m1.score1 !== '') ? m1.score1 : '-';
    const s2_ida = (m1.score2 !== undefined && m1.score2 !== null && m1.score2 !== '') ? m1.score2 : '-';
    const s1_vue = (m2.score1 !== undefined && m2.score1 !== null && m2.score1 !== '') ? m2.score1 : '-';
    const s2_vue = (m2.score2 !== undefined && m2.score2 !== null && m2.score2 !== '') ? m2.score2 : '-';

    let totA = 0;
    let totB = 0;
    if (hasIda) {
      totA += parseInt(m1.score1, 10) || 0;
      totB += parseInt(m1.score2, 10) || 0;
    }
    if (hasVuelta) {
      if (m2.team1 === teamB && m2.team2 === teamA) {
        totB += parseInt(m2.score1, 10) || 0;
        totA += parseInt(m2.score2, 10) || 0;
      } else {
        totA += parseInt(m2.score1, 10) || 0;
        totB += parseInt(m2.score2, 10) || 0;
      }
    }

    const isTieFinished = hasIda && hasVuelta;
    let winner = m1.winner || m2.winner || '';
    if (!winner && isTieFinished && totA !== totB) {
      winner = totA > totB ? teamA : teamB;
    }

    let statusText = 'Por Jugar';
    let statusStyle = 'background: rgba(250, 204, 21, 0.15); color: #d97706;';
    if (isTieFinished) {
      statusText = 'Finalizado';
      statusStyle = 'background: rgba(16, 185, 129, 0.15); color: var(--lmi-green);';
    } else if (hasIda || hasVuelta) {
      statusText = 'En Curso (1/2)';
      statusStyle = 'background: rgba(2, 132, 199, 0.15); color: var(--lmi-blue);';
    }

    return `
      <div style="background: #ffffff; border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 0.45rem 0.35rem; box-shadow: 0 2px 4px rgba(0,0,0,0.03); margin: 0.45rem 0; width: 100%;">
        <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.1rem 0.4rem; margin-bottom: 0.25rem;">
          <span style="font-size: 0.72rem; font-weight: 800; color: var(--lmi-blue); text-transform: uppercase; letter-spacing: 0.5px;">${tieBase} (Ida y Vuelta)</span>
          <span style="font-size: 0.65rem; font-weight: 800; padding: 0.1rem 0.35rem; border-radius: 3px; ${statusStyle}">${statusText}</span>
        </div>

        <!-- Ida -->
        <div style="background: rgba(0,0,0,0.02); border-radius: 4px; padding: 0.2rem 0.3rem; margin-bottom: 0.25rem;">
          <div style="font-size: 0.65rem; font-weight: 700; color: var(--text-muted); margin-bottom: 0.1rem;">IDA</div>
          ${getTeamRowHtml(m1.team1, s1_ida, hasIda && parseInt(m1.score1) > parseInt(m1.score2), hasIda && parseInt(m1.score2) > parseInt(m1.score1))}
          ${getTeamRowHtml(m1.team2, s2_ida, hasIda && parseInt(m1.score2) > parseInt(m1.score1), hasIda && parseInt(m1.score1) > parseInt(m1.score2))}
        </div>

        <!-- Vuelta -->
        <div style="background: rgba(0,0,0,0.02); border-radius: 4px; padding: 0.2rem 0.3rem; margin-bottom: 0.25rem;">
          <div style="font-size: 0.65rem; font-weight: 700; color: var(--text-muted); margin-bottom: 0.1rem;">VUELTA</div>
          ${getTeamRowHtml(m2.team1, s1_vue, hasVuelta && parseInt(m2.score1) > parseInt(m2.score2), hasVuelta && parseInt(m2.score2) > parseInt(m2.score1))}
          ${getTeamRowHtml(m2.team2, s2_vue, hasVuelta && parseInt(m2.score2) > parseInt(m2.score1), hasVuelta && parseInt(m2.score1) > parseInt(m2.score2))}
        </div>

        <!-- Marcador Global -->
        ${(hasIda || hasVuelta) ? `
          <div style="background: linear-gradient(135deg, rgba(2, 132, 199, 0.08) 0%, rgba(3, 105, 161, 0.03) 100%); border: 1px solid rgba(2, 132, 199, 0.25); border-radius: 4px; padding: 0.25rem 0.45rem; display: flex; justify-content: space-between; align-items: center; margin-top: 0.25rem;">
            <span style="font-size: 0.68rem; font-weight: 800; color: var(--lmi-blue);">GLOBAL:</span>
            <span style="font-size: 0.82rem; font-weight: 900; color: var(--text-primary);">${totA} - ${totB}</span>
            ${winner ? `<span style="font-size: 0.68rem; font-weight: 800; color: var(--lmi-green);"><i class="fa-solid fa-circle-check"></i> ${winner}</span>` : ''}
          </div>
        ` : ''}
      </div>
    `;
  };

  const getTieBoxes = (count, prefix) => {
    const boxes = [];
    for (let i = 1; i <= count; i++) {
      const tieName = `${prefix} ${i}`;
      const ida = matches.find(m => m.fase && m.fase.toLowerCase() === `${tieName.toLowerCase()} (ida)`);
      const vuelta = matches.find(m => m.fase && m.fase.toLowerCase() === `${tieName.toLowerCase()} (vuelta)`);
      if (ida || vuelta) {
        boxes.push(getTieBoxHtml(tieName, ida, vuelta));
      }
    }
    return boxes;
  };

  const octavosTies = isTwoLegs ? getTieBoxes(8, 'Octavos') : [];
  const cuartosTies = isTwoLegs ? getTieBoxes(4, 'Cuartos') : [];
  const semisTies = isTwoLegs ? getTieBoxes(2, 'Semifinal') : [];

  // Render Previa Column (if any)
  let previaHtml = '';
  if (previa.length > 0) {
    previaHtml = `
      <div style="flex: 1; min-width: 210px; display: flex; flex-direction: column; justify-content: space-around; gap: 0.75rem;">
        <h3 style="font-family: var(--font-heading); font-size: 0.95rem; text-align: center; color: #9333ea; border-bottom: 2px solid var(--border-color); padding-bottom: 0.5rem; margin-bottom: 0.5rem;"><i class="fa-solid fa-play"></i> Ronda Previa</h3>
        ${previa.map(getMatchBoxHtml).join('')}
      </div>
    `;
  }

  // Render Octavos Column (if any)
  let octavosHtml = '';
  if (isTwoLegs ? octavosTies.length > 0 : octavos.length > 0) {
    octavosHtml = `
      <div style="flex: 1; min-width: 230px; display: flex; flex-direction: column; justify-content: space-around; gap: 0.6rem;">
        <h3 style="font-family: var(--font-heading); font-size: 0.95rem; text-align: center; color: #2563eb; border-bottom: 2px solid var(--border-color); padding-bottom: 0.5rem; margin-bottom: 0.5rem;"><i class="fa-solid fa-shield-halved"></i> Octavos ${isTwoLegs ? '(Ida y Vuelta)' : 'de Final'}</h3>
        ${isTwoLegs ? octavosTies.join('') : octavos.map(getMatchBoxHtml).join('')}
      </div>
    `;
  }

  // Render Cuartos Column
  let cuartosHtml = '';
  if (isTwoLegs ? cuartosTies.length > 0 : cuartos.length > 0) {
    cuartosHtml = `
      <div style="flex: 1; min-width: 230px; display: flex; flex-direction: column; justify-content: space-around; gap: 1rem;">
        <h3 style="font-family: var(--font-heading); font-size: 0.95rem; text-align: center; color: var(--lmi-blue); border-bottom: 2px solid var(--border-color); padding-bottom: 0.5rem; margin-bottom: 0.5rem;"><i class="fa-solid fa-gamepad"></i> Cuartos ${isTwoLegs ? '(Ida y Vuelta)' : 'de Final'}</h3>
        ${isTwoLegs ? cuartosTies.join('') : cuartos.map(getMatchBoxHtml).join('')}
      </div>
    `;
  }

  // Render Semifinal Column
  let semifinalHtml = '';
  if (isTwoLegs ? semisTies.length > 0 : semifinales.length > 0) {
    semifinalHtml = `
      <div style="flex: 1; min-width: 230px; display: flex; flex-direction: column; justify-content: space-around; gap: 1.5rem;">
        <h3 style="font-family: var(--font-heading); font-size: 0.95rem; text-align: center; color: var(--lmi-blue); border-bottom: 2px solid var(--border-color); padding-bottom: 0.5rem; margin-bottom: 0.5rem;"><i class="fa-solid fa-shield"></i> Semifinales ${isTwoLegs ? '(Ida y Vuelta)' : ''}</h3>
        ${isTwoLegs ? semisTies.join('') : semifinales.map(getMatchBoxHtml).join('')}
      </div>
    `;
  }

  // Render Final Column
  let finalHtml = '';
  if (finalMatch) {
    const isFinished = finalMatch.estado && finalMatch.estado.toLowerCase() === 'finalizado';
    const score1Str = String(finalMatch.score1 !== null && finalMatch.score1 !== undefined ? finalMatch.score1 : '');
    const score2Str = String(finalMatch.score2 !== null && finalMatch.score2 !== undefined ? finalMatch.score2 : '');

    // Determine winner
    let isT1Winner = false;
    let isT2Winner = false;
    let championName = '';
    let championLogo = '';

    if (isFinished) {
      const getNumericVal = (valStr) => {
        const clean = valStr.replace(/[^\d]/g, '');
        return parseInt(clean) || 0;
      };
      const n1 = getNumericVal(score1Str);
      const n2 = getNumericVal(score2Str);
      if (n1 > n2) { isT1Winner = true; championName = finalMatch.team1; }
      else if (n2 > n1) { isT2Winner = true; championName = finalMatch.team2; }

      const champTeam = normalizedTeams.find(t => t.normName === normalizeSearchString(championName)) || { logo: 'Imagenes/lmi logo original.jpg' };
      championLogo = champTeam.logo;
    }

    const t1Obj = normalizedTeams.find(t => t.normName === normalizeSearchString(finalMatch.team1)) || { logo: 'Imagenes/lmi logo original.jpg' };
    const t2Obj = normalizedTeams.find(t => t.normName === normalizeSearchString(finalMatch.team2)) || { logo: 'Imagenes/lmi logo original.jpg' };

    let finalGraphicHtml = '';
    if (isFinished) {
      finalGraphicHtml = `
        <div style="background: linear-gradient(135deg, rgba(255, 209, 0, 0.15) 0%, rgba(0, 168, 89, 0.1) 100%); border: 2px solid var(--lmi-yellow); border-radius: var(--radius-lg); padding: 1.25rem; box-shadow: 0 8px 20px rgba(255, 209, 0, 0.15); text-align: center;">
          <i class="fa-solid fa-trophy" style="font-size: 2.5rem; color: var(--lmi-yellow); margin-bottom: 0.75rem; display: inline-block; filter: drop-shadow(0 4px 6px rgba(0,0,0,0.1));"></i>
          <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase; font-weight: 800; letter-spacing: 1px; margin-bottom: 0.5rem;">¡CAMPEÓN OFICIAL!</div>
          <img src="${championLogo}" alt="${championName}" style="width: 70px; height: 70px; object-fit: contain; margin-bottom: 0.75rem; filter: drop-shadow(0 4px 8px rgba(0,0,0,0.15));" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
          <div style="font-size: 1.25rem; font-weight: 800; color: var(--lmi-blue); line-height: 1.2;">${championName}</div>
          <div style="font-size: 0.85rem; font-weight: 700; color: var(--lmi-green); margin-top: 0.5rem;">Marcador: ${finalMatch.score1} - ${finalMatch.score2}</div>
        </div>
      `;
    } else {
      finalGraphicHtml = `
        <div style="background: linear-gradient(135deg, rgba(255, 209, 0, 0.05) 0%, rgba(0, 51, 160, 0.03) 100%); border: 1px solid var(--border-color); border-radius: var(--radius-lg); padding: 1.25rem; box-shadow: 0 4px 12px rgba(0,0,0,0.03); text-align: center;">
          <i class="fa-solid fa-trophy" style="font-size: 2.2rem; color: #cbd5e1; margin-bottom: 0.75rem;"></i>
          <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; margin-bottom: 0.75rem;">Gran Final</div>
          
          <div style="display: flex; align-items: center; justify-content: center; gap: 1rem; margin-bottom: 0.75rem;">
            <div style="text-align: center; width: 75px;">
              <img src="${t1Obj.logo}" alt="${finalMatch.team1}" style="width: 42px; height: 42px; object-fit: contain; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.1));" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
              <div style="font-size: 0.7rem; font-weight: 700; margin-top: 0.25rem; text-overflow: ellipsis; overflow: hidden; white-space: nowrap;">${finalMatch.team1 || 'Por Clasificar'}</div>
            </div>
            
            <span style="font-size: 0.85rem; font-weight: 800; color: var(--text-muted);">VS</span>
            
            <div style="text-align: center; width: 75px;">
              <img src="${t2Obj.logo}" alt="${finalMatch.team2}" style="width: 42px; height: 42px; object-fit: contain; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.1));" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
              <div style="font-size: 0.7rem; font-weight: 700; margin-top: 0.25rem; text-overflow: ellipsis; overflow: hidden; white-space: nowrap;">${finalMatch.team2 || 'Por Clasificar'}</div>
            </div>
          </div>
          
          <span style="display: inline-block; background: var(--lmi-blue); color: #ffffff; padding: 0.25rem 0.75rem; border-radius: var(--radius-pill); font-size: 0.75rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">Por Jugar</span>
        </div>
      `;
    }

    finalHtml = `
      <div style="flex: 1; min-width: 220px; display: flex; flex-direction: column; justify-content: center; gap: 1rem;">
        <h3 style="font-family: var(--font-heading); font-size: 0.95rem; text-align: center; color: var(--lmi-yellow); border-bottom: 2px solid var(--border-color); padding-bottom: 0.5rem; margin-bottom: 0.5rem;"><i class="fa-solid fa-crown"></i> Gran Final</h3>
        ${finalGraphicHtml}
      </div>
    `;
  }

  if (phaseFilter && phaseFilter !== 'all') {
    container.style.display = 'grid';
    container.style.gridTemplateColumns = 'repeat(auto-fit, minmax(290px, 1fr))';
    container.style.gap = '1rem';
    container.style.overflowX = 'visible';

    if (phaseFilter === 'previa') {
      container.innerHTML = previa.length ? previa.map(getMatchBoxHtml).join('') : '<div style="text-align: center; grid-column: 1/-1; color: var(--text-muted); padding: 2rem;">No hay partidos registrados para Ronda Previa.</div>';
    } else if (phaseFilter === 'octavos') {
      const content = isTwoLegs ? (octavosTies.length ? octavosTies.join('') : '') : (octavos.length ? octavos.map(getMatchBoxHtml).join('') : '');
      container.innerHTML = content || '<div style="text-align: center; grid-column: 1/-1; color: var(--text-muted); padding: 2rem;">No hay partidos registrados para Octavos de Final.</div>';
    } else if (phaseFilter === 'cuartos') {
      const content = isTwoLegs ? (cuartosTies.length ? cuartosTies.join('') : '') : (cuartos.length ? cuartos.map(getMatchBoxHtml).join('') : '');
      container.innerHTML = content || '<div style="text-align: center; grid-column: 1/-1; color: var(--text-muted); padding: 2rem;">No hay partidos registrados para Cuartos de Final.</div>';
    } else if (phaseFilter === 'semis') {
      const content = isTwoLegs ? (semisTies.length ? semisTies.join('') : '') : (semifinales.length ? semifinales.map(getMatchBoxHtml).join('') : '');
      container.innerHTML = content || '<div style="text-align: center; grid-column: 1/-1; color: var(--text-muted); padding: 2rem;">No hay partidos registrados para Semifinales.</div>';
    } else if (phaseFilter === 'final') {
      container.style.display = 'flex';
      container.style.justifyContent = 'center';
      container.innerHTML = finalMatch ? `<div style="max-width: 460px; width: 100%;">${finalGraphicHtml}</div>` : '<div style="text-align: center; color: var(--text-muted); padding: 2rem;">No hay partido de Gran Final registrado aún.</div>';
    }
    return;
  }

  // Cuadro Completo ('all')
  container.style.display = 'flex';
  container.style.gridTemplateColumns = '';
  container.style.gap = '1.5rem';
  container.style.justifyContent = 'space-between';
  container.style.overflowX = 'auto';
  container.innerHTML = previaHtml + octavosHtml + cuartosHtml + semifinalHtml + finalHtml;
}

function onCopaPhaseFilterChange(phase) {
  const subtitleEl = document.getElementById('copa-estelar-web-subtitle');
  const phaseLabels = {
    'all': 'CUADRO OFICIAL DE ELIMINATORIAS (18 CLUBES)',
    'previa': 'RONDA PREVIA • RESULTADOS OFICIALES',
    'octavos': 'OCTAVOS DE FINAL (16 CLUBES) • RESULTADOS OFICIALES',
    'cuartos': 'CUARTOS DE FINAL (8 CLUBES) • RESULTADOS OFICIALES',
    'semis': 'SEMIFINALES (4 CLUBES) • RESULTADOS OFICIALES',
    'final': 'GRAN FINAL • PARTIDO POR EL TÍTULO'
  };
  if (subtitleEl) subtitleEl.textContent = phaseLabels[phase] || phaseLabels['all'];

  renderBracket('copa-estelar-bracket-pos', lmiData.copaEstelarMatches, phase);
  renderBracket('copa-estelar-bracket', lmiData.copaEstelarMatches, phase);
}
window.onCopaPhaseFilterChange = onCopaPhaseFilterChange;

function viewTournamentStats(tournament) {
  switchNav('stats');
  const sel = document.getElementById('stats-tournament-select');
  if (sel) {
    sel.value = tournament;
  }
  renderStats();
}
window.viewTournamentStats = viewTournamentStats;

window.viewTournamentStats = viewTournamentStats;

let currentChampionsSubTab = 'groups';

function championsTwelveActive() {
  return typeof LMIChampions12 !== 'undefined' && LMIChampions12.activo(lmiData);
}
function updateChampionsStageControls(tab = 'groups') {
  const active = championsTwelveActive(), stage = tab === 'playoffs' ? 2 : 1;
  const bar = document.getElementById('champions-stage-switch');
  if (!bar) return;
  bar.hidden = !active;
  const note = document.getElementById('champions-stage-description');
  if (note) {
    note.hidden = !active;
    note.innerHTML = stage === 1 ? '<strong>Fase 1 · Grupos</strong> — Clasifican los dos primeros de cada grupo: 12 clubes. Los terceros quedan eliminados.' : '<strong>Fase 2 · Eliminatorias</strong> — Cuatro mejores líderes a cuartos. Los otros ocho clubes juegan la ronda previa.<small>Los líderes se ordenan por puntos por partido, diferencia de goles por partido y goles a favor por partido. La ronda previa, cuartos, semifinales y final se juegan a partido único.</small>';
  }
  for (const number of [1,2]) document.getElementById(`btn-champions-stage-${number}`)?.setAttribute('aria-pressed',String(stage === number));
  const nav = document.getElementById('champions-subnav-buttons');if(nav)nav.style.display=active&&stage===2?'none':'flex';
  for (const id of ['btn-subtab-champions-thirds','btn-subtab-champions-playoffs']) { const button=document.getElementById(id);if(button)button.style.display=active?'none':''; }
  const thirds = document.getElementById('champions-view-thirds');if(active&&thirds)thirds.style.display='none';
}
function switchChampionsStage(stage) { switchChampionsSubTab(Number(stage) === 2 ? 'playoffs' : 'groups'); }
window.switchChampionsStage = switchChampionsStage;


function switchChampionsSubTab(tab) {
  if (championsTwelveActive() && tab === 'thirds') tab = 'groups';
  currentChampionsSubTab = tab;
  updateChampionsStageControls(tab);
  const btnGroups = document.getElementById('btn-subtab-champions-groups');
  const btnThirds = document.getElementById('btn-subtab-champions-thirds');
  const btnFixtures = document.getElementById('btn-subtab-champions-fixtures');
  const btnPlayoffs = document.getElementById('btn-subtab-champions-playoffs');

  const viewGroups = document.getElementById('champions-view-groups');
  const viewThirds = document.getElementById('champions-view-thirds');
  const viewFixtures = document.getElementById('champions-view-fixtures');
  const viewPlayoffs = document.getElementById('champions-view-playoffs');

  const tabButtons = [
    { el: btnGroups, id: 'groups' },
    { el: btnThirds, id: 'thirds' },
    { el: btnFixtures, id: 'fixtures' },
    { el: btnPlayoffs, id: 'playoffs' }
  ];

  tabButtons.forEach(b => {
    if (!b.el) return;
    if (b.id === tab) {
      b.el.classList.add('active');
      b.el.style.background = 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)';
      b.el.style.color = '#ffffff';
      b.el.style.border = 'none';
      b.el.style.boxShadow = '0 4px 12px rgba(2, 132, 199, 0.3)';
    } else {
      b.el.classList.remove('active');
      b.el.style.background = '#0c1c38';
      b.el.style.color = '#94a3b8';
      b.el.style.border = '1.5px solid rgba(56, 189, 248, 0.3)';
      b.el.style.boxShadow = 'none';
    }
  });

  if (viewGroups) viewGroups.style.display = (tab === 'groups') ? 'block' : 'none';
  if (viewThirds) viewThirds.style.display = (tab === 'thirds') ? 'block' : 'none';
  if (viewFixtures) viewFixtures.style.display = (tab === 'fixtures') ? 'block' : 'none';
  if (viewPlayoffs) viewPlayoffs.style.display = (tab === 'playoffs') ? 'block' : 'none';

  if (tab === 'playoffs') {
    const filter = document.getElementById('champions-phase-filter-web')?.value || 'all';
    renderBracket('uefa-champions-bracket-pos', lmiData.championsLeagueMatches, filter);
  }
}
window.switchChampionsSubTab = switchChampionsSubTab;

function calculateChampionsGroupStandings() {
  if (!lmiData || !lmiData.teams) return { groups: {}, thirds: [] };

  const groupsConfig = lmiData.championsGroups || {
    "Grupo A": { name: "Grupo A", size: 5, teams: ["fctwente", "losclille", "realmadrid", "carabobofutbolclub", "chelseafc"] },
    "Grupo B": { name: "Grupo B", size: 5, teams: ["borussiadortmund", "atleticodemadrid", "como1907", "acmiln", "riverplate"] },
    "Grupo C": { name: "Grupo C", size: 4, teams: ["galatasaray", "ajaxdeamsterdam", "liverpool", "arsenal"] },
    "Grupo D": { name: "Grupo D", size: 4, teams: ["vascodagama", "manchestercity", "bocajuniors", "manchesterunited"] },
    "Grupo E": { name: "Grupo E", size: 4, teams: ["rangersfootballclub", "staderennais", "acffiorentina", "bayernleverkusen"] },
    "Grupo F": { name: "Grupo F", size: 3, teams: ["psg", "interdemilan", "fcbarcelona"] }
  };

  const groupStandings = {};
  const teamToGroup = {};

  Object.entries(groupsConfig).forEach(([gName, gData]) => {
    groupStandings[gName] = [];
    (gData.teams || []).forEach(teamId => {
      const t = lmiData.teams.find(tm => tm.id === teamId);
      if (t) {
        teamToGroup[teamId] = gName;
        groupStandings[gName].push({
          team: t,
          group: gName,
          pj: 0,
          g: 0,
          e: 0,
          p: 0,
          gf: 0,
          gc: 0,
          dg: 0,
          pts: 0
        });
      }
    });
  });

  const rounds = (lmiData.fixtures && lmiData.fixtures.champions) || [];
  rounds.forEach(r => {
    (r.matches || []).forEach(m => {
      if (m.played && m.score1 !== null && m.score2 !== null) {
        const gName = m.group || teamToGroup[m.team1Id];
        if (gName && groupStandings[gName]) {
          const item1 = groupStandings[gName].find(x => x.team.id === m.team1Id);
          const item2 = groupStandings[gName].find(x => x.team.id === m.team2Id);
          if (item1 && item2) {
            if (m.annulled) {
              item1.pj++;
              item2.pj++;
              return;
            }
            const s1 = parseInt(m.score1, 10);
            const s2 = parseInt(m.score2, 10);
            if (isNaN(s1) || isNaN(s2)) return;
            item1.pj++;
            item2.pj++;
            item1.gf += s1;
            item1.gc += s2;
            item2.gf += s2;
            item2.gc += s1;
            if (s1 > s2) {
              item1.g++;
              item1.pts += 3;
              item2.p++;
            } else if (s1 === s2) {
              item1.e++;
              item1.pts += 1;
              item2.e++;
              item2.pts += 1;
            } else {
              item2.g++;
              item2.pts += 3;
              item1.p++;
            }
          }
        }
      }
    });
  });

  Object.keys(groupStandings).forEach(gName => {
    groupStandings[gName].forEach(item => { item.dg = item.gf - item.gc; });
    groupStandings[gName].sort((a, b) => {
      if (b.pts !== a.pts) return b.pts - a.pts;
      if (b.dg !== a.dg) return b.dg - a.dg;
      if (b.gf !== a.gf) return b.gf - a.gf;
      return (a.team.name || '').localeCompare(b.team.name || '');
    });
  });

  const thirds = [];
  Object.keys(groupStandings).forEach(gName => {
    const list = groupStandings[gName];
    if (list.length >= 3) {
      thirds.push({ ...list[2], originGroup: gName });
    }
  });

  thirds.sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    if (b.dg !== a.dg) return b.dg - a.dg;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return (a.team.name || '').localeCompare(b.team.name || '');
  });

  return { groups: groupStandings, thirds: thirds };
}
window.calculateChampionsGroupStandings = calculateChampionsGroupStandings;

function renderWebChampionsView() {
  const isTwelve = championsTwelveActive();
  updateChampionsStageControls(currentChampionsSubTab);
  const container = document.getElementById('champions-groups-grid');
  const thirdsTbody = document.getElementById('champions-thirds-tbody');
  if (!container && !thirdsTbody) return;

  const data = calculateChampionsGroupStandings();

  // 1. Render all 6 groups
  if (container) {
    const groupOrder = Object.keys(data.groups || {});
    if (groupOrder.length === 0) {
      container.innerHTML = '<div class="card" style="grid-column:1/-1; text-align:center; padding:2rem; color:#94a3b8;">La fase de grupos todavÃ­a no ha sido generada.</div>';
    } else {
    container.innerHTML = groupOrder.map(gName => {
      const gTeams = data.groups[gName] || [];
      const teamCount = gTeams.length;

      const rowsHtml = gTeams.map((item, idx) => {
        const pos = idx + 1;
        let posBadge = '';
        let rowBorderLeft = '4px solid transparent';
        let rowBg = 'transparent';

        if (pos === 1 || pos === 2) {
          // Top 2: Direct qualification to Round of 16 (Green/Cyan)
          posBadge = `<span style="display:inline-flex; align-items:center; justify-content:center; width:26px; height:26px; border-radius:50%; font-weight:800; font-size:0.8rem; background:rgba(16, 185, 129, 0.25); border:1px solid #10b981; color:#34d399; box-shadow:0 0 8px rgba(16,185,129,0.3);" title="${isTwelve ? 'Zona de clasificación a Fase 2' : 'Clasificado a Octavos de Final'}">${pos}</span>`;
          rowBorderLeft = '4px solid #10b981';
          rowBg = 'rgba(16, 185, 129, 0.04)';
        } else if (pos === 3 && !isTwelve) {
          // 3rd place: Contending for Best 3rd (Amber/Gold)
          posBadge = `<span style="display:inline-flex; align-items:center; justify-content:center; width:26px; height:26px; border-radius:50%; font-weight:800; font-size:0.8rem; background:rgba(245, 158, 11, 0.25); border:1px solid #f59e0b; color:#fbbf24; box-shadow:0 0 8px rgba(245,158,11,0.3);" title="Zona de Mejor Tercero (Pelea por Octavos)">${pos}</span>`;
          rowBorderLeft = '4px solid #f59e0b';
          rowBg = 'rgba(245, 158, 11, 0.04)';
        } else {
          // 4th or 5th: Eliminated (Grey)
          posBadge = `<span style="display:inline-flex; align-items:center; justify-content:center; width:26px; height:26px; border-radius:50%; font-weight:700; font-size:0.8rem; background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.15); color:#94a3b8;" title="Eliminado">${pos}</span>`;
        }

        const dgFormatted = item.dg > 0 ? `+${item.dg}` : `${item.dg}`;
        const dgColor = item.dg > 0 ? '#34d399' : (item.dg < 0 ? '#f87171' : '#94a3b8');

        return `
          <tr style="border-bottom: 1px solid rgba(255,255,255,0.05); border-left: ${rowBorderLeft}; background: ${rowBg}; transition: background 0.15s;" onmouseover="this.style.background='rgba(255,255,255,0.06)'" onmouseout="this.style.background='${rowBg}'">
            <td style="padding: 0.65rem 0.5rem; text-align: center;">${posBadge}</td>
            <td style="padding: 0.65rem 0.75rem; text-align: left;">
              <div style="display: flex; align-items: center; gap: 0.6rem;">
                <img src="${escapeHTML(item.team.logo)}" alt="" style="width: 24px; height: 24px; object-fit: contain;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
                <span style="font-weight: 700; font-size: 0.9rem; color: #ffffff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 140px;">${escapeHTML(item.team.name)}</span>
              </div>
            </td>
            <td style="padding: 0.65rem 0.4rem; text-align: center; font-weight: 600; color: #cbd5e1;">${item.pj}</td>
            <td style="padding: 0.65rem 0.4rem; text-align: center; font-weight: 700; color: #ffffff;">${item.g}</td>
            <td style="padding: 0.65rem 0.4rem; text-align: center; font-weight: 600; color: #cbd5e1;">${item.e}</td>
            <td style="padding: 0.65rem 0.4rem; text-align: center; font-weight: 600; color: #cbd5e1;">${item.p}</td>
            <td style="padding: 0.65rem 0.4rem; text-align: center; font-weight: 600; color: #cbd5e1;">${item.gf}</td>
            <td style="padding: 0.65rem 0.4rem; text-align: center; font-weight: 600; color: #cbd5e1;">${item.gc}</td>
            <td style="padding: 0.65rem 0.4rem; text-align: center; font-weight: 700; color: ${dgColor};">${dgFormatted}</td>
            <td style="padding: 0.65rem 0.65rem; text-align: center; font-weight: 900; font-size: 0.98rem; color: #ffd100; background: rgba(255,209,0,0.08);">${item.pts}</td>
          </tr>
        `;
      }).join('');

      return `
        <div class="card" style="background: #07142b; border: 1px solid rgba(2, 132, 199, 0.35); border-radius: var(--radius-md); overflow: hidden; box-shadow: 0 4px 18px rgba(0,0,0,0.35);">
          <div style="background: linear-gradient(135deg, #0c1c38 0%, #061124 100%); padding: 0.85rem 1.25rem; border-bottom: 2px solid #0284c7; display: flex; align-items: center; justify-content: space-between;">
            <div style="display: flex; align-items: center; gap: 0.6rem;">
              <i class="fa-solid fa-shield-halved" style="color: #38bdf8; font-size: 1.1rem;"></i>
              <h4 style="margin: 0; color: #ffffff; font-size: 1.05rem; font-weight: 900; letter-spacing: 0.5px;">${gName.toUpperCase()}</h4>
            </div>
            <div style="display: flex; align-items: center; gap: 0.5rem;">
              <span style="font-size: 0.75rem; font-weight: 800; padding: 0.18rem 0.55rem; border-radius: 99px; background: rgba(56, 189, 248, 0.15); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.35);">
                ${teamCount} Clubes
              </span>
            </div>
          </div>
          <div class="table-responsive" style="overflow-x: auto; padding: 0 0.25rem 0.5rem;">
            <table style="width: 100%; border-collapse: collapse; font-size: 0.86rem;">
              <thead>
                <tr style="border-bottom: 1px solid rgba(255,255,255,0.08); color: #94a3b8; font-size: 0.72rem; text-transform: uppercase;">
                  <th style="padding: 0.55rem 0.5rem; text-align: center;">Pos</th>
                  <th style="padding: 0.55rem 0.75rem; text-align: left;">Club</th>
                  <th style="padding: 0.55rem 0.4rem; text-align: center;">PJ</th>
                  <th style="padding: 0.55rem 0.4rem; text-align: center;">G</th>
                  <th style="padding: 0.55rem 0.4rem; text-align: center;">E</th>
                  <th style="padding: 0.55rem 0.4rem; text-align: center;">P</th>
                  <th style="padding: 0.55rem 0.4rem; text-align: center;">GF</th>
                  <th style="padding: 0.55rem 0.4rem; text-align: center;">GC</th>
                  <th style="padding: 0.55rem 0.4rem; text-align: center;">DG</th>
                  <th style="padding: 0.55rem 0.65rem; text-align: center; color: #ffd100; font-weight: 800;">PTS</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.45rem 1rem; background: rgba(0,0,0,0.25); border-top: 1px solid rgba(255,255,255,0.05); font-size: 0.74rem; color: #94a3b8;">
            <span style="display: inline-flex; align-items: center; gap: 0.3rem;"><span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:#10b981;"></span> ${isTwelve ? '1°–2° Fase 2' : '1°–2° Octavos'}</span>
            <span style="display: inline-flex; align-items: center; gap: 0.3rem;"><span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:#f59e0b;"></span> ${isTwelve ? '3°–4° Eliminados' : '3° Pelea Cupo'}</span>
            ${isTwelve ? '' : '<span>4°–5° Eliminado</span>'}
          </div>
        </div>
      `;
    }).join('');
    }
  }

  // 2. Render Best Thirds
  if (thirdsTbody) {
    if (data.thirds.length === 0) {
      thirdsTbody.innerHTML = `<tr><td colspan="12" style="text-align:center; padding:1.5rem; color:#94a3b8;">Sin datos de terceros puestos.</td></tr>`;
    } else {
      thirdsTbody.innerHTML = data.thirds.map((item, idx) => {
        const pos = idx + 1;
        const bestThirdsCount = Math.max(0, Number(lmiData.championsQualificationConfig?.bestThirdsCount ?? 4));
        const isQualified = pos <= bestThirdsCount;
        const rowBorder = isQualified ? '4px solid #10b981' : '4px solid #ef4444';
        const rowBg = isQualified ? 'rgba(16, 185, 129, 0.04)' : 'rgba(239, 68, 68, 0.04)';
        const statusBadge = isQualified
          ? `<span style="font-size:0.75rem; font-weight:800; padding:0.25rem 0.65rem; border-radius:99px; background:rgba(16, 185, 129, 0.2); color:#34d399; border:1px solid #10b981;"><i class="fa-solid fa-check"></i> CLASIFICA A OCTAVOS</span>`
          : `<span style="font-size:0.75rem; font-weight:800; padding:0.25rem 0.65rem; border-radius:99px; background:rgba(239, 68, 68, 0.2); color:#f87171; border:1px solid #ef4444;"><i class="fa-solid fa-xmark"></i> ELIMINADO</span>`;

        const dgFormatted = item.dg > 0 ? `+${item.dg}` : `${item.dg}`;
        const dgColor = item.dg > 0 ? 'var(--lmi-green)' : (item.dg < 0 ? '#ef4444' : 'var(--text-muted)');

        return `
          <tr style="border-bottom: 1px solid rgba(255,255,255,0.06); border-left: ${rowBorder}; background: ${rowBg};">
            <td style="padding: 0.75rem 0.5rem; text-align: center; font-weight: 900; color: ${isQualified ? '#34d399' : '#f87171'};">${pos}°</td>
            <td style="padding: 0.75rem 0.5rem; text-align: center;">
              <span style="font-size: 0.75rem; font-weight: 800; padding: 0.15rem 0.5rem; border-radius: 4px; background: rgba(56, 189, 248, 0.15); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.3);">${item.originGroup}</span>
            </td>
            <td style="padding: 0.75rem 1rem; text-align: left;">
              <div style="display: flex; align-items: center; gap: 0.65rem;">
                <img src="${escapeHTML(item.team.logo)}" alt="" style="width: 26px; height: 26px; object-fit: contain;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
                <span style="font-weight: 700; font-size: 0.95rem; color: #ffffff;">${escapeHTML(item.team.name)}</span>
              </div>
            </td>
            <td style="padding: 0.75rem 0.5rem; text-align: center; font-weight: 600; color: #cbd5e1;">${item.pj}</td>
            <td style="padding: 0.75rem 0.5rem; text-align: center; font-weight: 700; color: #ffffff;">${item.g}</td>
            <td style="padding: 0.75rem 0.5rem; text-align: center; font-weight: 600; color: #cbd5e1;">${item.e}</td>
            <td style="padding: 0.75rem 0.5rem; text-align: center; font-weight: 600; color: #cbd5e1;">${item.p}</td>
            <td style="padding: 0.75rem 0.5rem; text-align: center; font-weight: 600; color: #cbd5e1;">${item.gf}</td>
            <td style="padding: 0.75rem 0.5rem; text-align: center; font-weight: 600; color: #cbd5e1;">${item.gc}</td>
            <td style="padding: 0.75rem 0.5rem; text-align: center; font-weight: 700; color: ${dgColor};">${dgFormatted}</td>
            <td style="padding: 0.75rem 0.75rem; text-align: center; font-weight: 900; font-size: 1.05rem; color: #ffd100; background: rgba(255,209,0,0.08);">${item.pts}</td>
            <td style="padding: 0.75rem 0.75rem; text-align: center;">${statusBadge}</td>
          </tr>
        `;
      }).join('');
    }
  }

  // 3. Render Fixtures
  const sel = document.getElementById('champions-web-jornada-select');
  const availableRounds = (lmiData.fixtures?.champions || []).map(r => String(r.jornada));
  if (sel && availableRounds.length > 0) {
    const previousValue = sel.value;
    sel.innerHTML = availableRounds.map((round, index) =>
      `<option value="${round}">Jornada ${round}${index === availableRounds.length - 1 ? ' (Definición)' : ''}</option>`
    ).join('') + `<option value="all">Ver Todas las Fechas (1 a ${availableRounds.length})</option>`;
    sel.value = availableRounds.includes(previousValue) || previousValue === 'all' ? previousValue : availableRounds[0];
  }
  const jVal = sel ? sel.value : '1';
  renderChampionsWebFixtures(jVal);

  // 4. Render Playoffs Bracket
  const pFilter = document.getElementById('champions-phase-filter-web')?.value || 'all';
  renderBracket('uefa-champions-bracket-pos', lmiData.championsLeagueMatches, pFilter);
  renderBracket('uefa-champions-bracket', lmiData.championsLeagueMatches, pFilter);
  updateChampionsProgressBanner();
}
window.renderWebChampionsView = renderWebChampionsView;

function updateChampionsProgressBanner() {
  const banner = document.getElementById('champions-progress-banner');
  const title = document.getElementById('champions-progress-title');
  const description = document.getElementById('champions-progress-description');
  const action = document.getElementById('champions-progress-action');
  if (!banner || !title || !description || !action || !lmiData) return;

  const rounds = lmiData.fixtures?.champions || [];
  const matches = rounds.flatMap(r => r.matches || []);
  const playedCount = matches.filter(m => m.played && m.score1 !== null && m.score2 !== null).length;
  const complete = matches.length > 0 && playedCount === matches.length;

  if (complete) {
    title.textContent = 'Fase 1 de grupos concluida';
    description.textContent = `Las ${rounds.length} fechas oficiales han finalizado (${playedCount} partidos). Ya puedes consultar los clasificados y el cuadro eliminatorio.`;
    action.innerHTML = '<i class="fa-solid fa-sitemap"></i> Ver Eliminatorias';
    action.onclick = () => switchChampionsSubTab('playoffs');
  } else if (matches.length > 0) {
    title.textContent = 'Fase de Grupos en Curso';
    description.textContent = `${playedCount} de ${matches.length} partidos finalizados. Las eliminatorias se confirmarán cuando termine la fase de grupos.`;
    action.innerHTML = '<i class="fa-solid fa-calendar-check"></i> Ver Partidos de Grupo';
    action.onclick = () => switchChampionsSubTab('fixtures');
  } else {
    title.textContent = 'Fase de Grupos Pendiente de Generar';
    description.textContent = 'AÃºn no existe un calendario de grupos publicado para esta Champions League.';
    action.innerHTML = '<i class="fa-solid fa-table-cells-large"></i> Ver Grupos';
    action.onclick = () => switchChampionsSubTab('groups');
  }
}

function renderChampionsWebFixtures(jornadaVal) {
  const container = document.getElementById('champions-web-matches-grid');
  const restingContainer = document.getElementById('champions-web-resting-container');
  if (!container || !lmiData || !lmiData.fixtures) return;

  const rounds = lmiData.fixtures.champions || [];
  let roundsToRender = [];

  if (jornadaVal === 'all') {
    roundsToRender = rounds;
    if (restingContainer) {
      restingContainer.style.display = 'none';
      restingContainer.innerHTML = '';
    }
  } else {
    const jNum = parseInt(jornadaVal, 10) || 1;
    const r = rounds.find(rd => rd.jornada === jNum);
    if (r) roundsToRender = [r];

    // Resting teams
    if (restingContainer && r) {
      const restingList = [];
      if (r.restingTeams && Array.isArray(r.restingTeams)) {
        r.restingTeams.forEach(item => {
          const t = lmiData.teams.find(tm => tm.id === item.teamId);
          if (t) restingList.push({ team: t, group: item.group });
        });
      } else if (r.restingTeamId) {
        const t = lmiData.teams.find(tm => tm.id === r.restingTeamId);
        if (t) restingList.push({ team: t, group: '' });
      }

      if (restingList.length > 0) {
        restingContainer.style.display = 'block';
        restingContainer.innerHTML = `
          <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 1.25rem; padding: 0.75rem 1rem; background: rgba(250, 204, 21, 0.08); border: 1px dashed rgba(250, 204, 21, 0.4); border-radius: 8px;">
            <span style="font-size: 0.88rem; color: #cbd5e1; font-weight: 700;"><i class="fa-solid fa-bed" style="color: #facc15;"></i> Descansan en esta Jornada:</span>
            ${restingList.map(rItem => `
              <div style="display: flex; align-items: center; gap: 0.5rem;">
                ${rItem.group ? `<span style="font-size: 0.74rem; font-weight: 800; padding: 0.15rem 0.5rem; border-radius: 4px; background: rgba(56, 189, 248, 0.2); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.35);">${escapeHTML(rItem.group)}</span>` : ''}
                <img src="${escapeHTML(rItem.team.logo)}" alt="" style="width: 22px; height: 22px; object-fit: contain;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
                <strong style="color: #ffd100; font-size: 0.92rem;">${escapeHTML(rItem.team.name)}</strong>
              </div>
            `).join('')}
          </div>
        `;
      } else {
        restingContainer.style.display = 'none';
        restingContainer.innerHTML = '';
      }
    }
  }

  container.innerHTML = '';

  if (roundsToRender.length === 0) {
    container.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 2rem;">No hay partidos configurados para esta fecha.</p>`;
    return;
  }

  roundsToRender.forEach(r => {
    (r.matches || []).forEach(m => {
      const t1 = lmiData.teams.find(t => t.id === m.team1Id);
      const t2 = lmiData.teams.find(t => t.id === m.team2Id);
      const t1Name = t1 ? t1.name : m.team1Id;
      const t2Name = t2 ? t2.name : m.team2Id;
      const t1Logo = t1 ? t1.logo : 'Logos Equipos/default.png';
      const t2Logo = t2 ? t2.logo : 'Logos Equipos/default.png';

      const isPlayed = m.played;
      const scoreDisplay = isPlayed ? `${m.score1} - ${m.score2}` : 'VS';
      const badgeStyle = isPlayed
        ? 'background: rgba(16, 185, 129, 0.2); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.4);'
        : 'background: rgba(255, 209, 0, 0.15); color: #ffd100; border: 1px solid rgba(255, 209, 0, 0.3);';
      const statusText = isPlayed ? 'FINALIZADO' : 'PENDIENTE';

      let eventsHtml = '';
      if (isPlayed && m.events && m.events.length > 0) {
        const goals = m.events.filter(e => e.type === 'gol');
        if (goals.length > 0) {
          eventsHtml = `
            <div style="border-top: 1px solid rgba(255,255,255,0.06); padding-top: 0.5rem; margin-top: 0.5rem; font-size: 0.78rem; color: #94a3b8; display: flex; flex-wrap: wrap; gap: 0.5rem;">
              <span style="color: #38bdf8; font-weight: 700;"><i class="fa-solid fa-futbol"></i> Goles:</span>
              ${goals.map(g => `<span>${escapeHTML(g.playerName)} (${g.count || 1})</span>`).join(', ')}
            </div>
          `;
        }
      }

      const matchBox = document.createElement('div');
      matchBox.style.background = '#0d1629';
      matchBox.style.border = '1px solid rgba(56, 189, 248, 0.25)';
      matchBox.style.borderRadius = 'var(--radius-md)';
      matchBox.style.padding = '1rem';
      matchBox.style.display = 'flex';
      matchBox.style.flexDirection = 'column';
      matchBox.style.gap = '0.5rem';

      matchBox.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div style="display: flex; align-items: center; gap: 0.45rem;">
            ${m.group ? `<span style="font-size: 0.74rem; font-weight: 800; padding: 0.15rem 0.5rem; border-radius: 99px; background: rgba(56, 189, 248, 0.15); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.35);">${escapeHTML(m.group)}</span>` : ''}
            <span style="font-size: 0.74rem; font-weight: 700; color: #94a3b8;">Jornada ${m.jornada}</span>
          </div>
          <span style="font-size: 0.72rem; font-weight: 800; padding: 0.15rem 0.5rem; border-radius: 99px; ${badgeStyle}">
            ${statusText}
          </span>
        </div>

        <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.5rem 0;">
          <div style="flex: 1; display: flex; align-items: center; gap: 0.55rem;">
            <img src="${escapeHTML(t1Logo)}" style="width: 32px; height: 32px; object-fit: contain;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
            <span style="font-weight: 700; font-size: 0.95rem; color: #ffffff;">${escapeHTML(t1Name)}</span>
          </div>

          <div style="font-weight: 900; font-size: 1.25rem; color: ${isPlayed ? '#ffd100' : '#94a3b8'}; padding: 0 0.65rem; text-align: center; min-width: 60px;">
            ${scoreDisplay}
          </div>

          <div style="flex: 1; display: flex; align-items: center; justify-content: flex-end; gap: 0.55rem;">
            <span style="font-weight: 700; font-size: 0.95rem; color: #ffffff; text-align: right;">${escapeHTML(t2Name)}</span>
            <img src="${escapeHTML(t2Logo)}" style="width: 32px; height: 32px; object-fit: contain;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
          </div>
        </div>
        ${eventsHtml}
      `;
      container.appendChild(matchBox);
    });
  });
}
window.renderChampionsWebFixtures = renderChampionsWebFixtures;

function onChampionsPhaseFilterChange(phase) {
  const subtitleEl = document.getElementById('champions-web-subtitle');
  const phaseLabels = {
    'all': championsTwelveActive() ? 'FASE 2 · ELIMINATORIAS (12 CLASIFICADOS)' : 'CUADRO OFICIAL DE ELIMINATORIAS (16 CLUBES)',
    'previa': 'RONDA PREVIA (8 CLUBES) · PARTIDO ÚNICO',
    'octavos': 'OCTAVOS DE FINAL (16 CLUBES) • RESULTADOS OFICIALES',
    'cuartos': 'CUARTOS DE FINAL (8 CLUBES) • RESULTADOS OFICIALES',
    'semis': 'SEMIFINALES (4 CLUBES) • RESULTADOS OFICIALES',
    'final': 'GRAN FINAL • PARTIDO POR EL TÍTULO'
  };
  if (subtitleEl) subtitleEl.textContent = phaseLabels[phase] || phaseLabels['all'];

  renderBracket('uefa-champions-bracket-pos', lmiData.championsLeagueMatches, phase);
  renderBracket('uefa-champions-bracket', lmiData.championsLeagueMatches, phase);
}
window.onChampionsPhaseFilterChange = onChampionsPhaseFilterChange;

// Exportar Eliminatorias de UEFA Champions League a Imagen (PNG)
async function exportChampionsImage() {
  const phaseFilter = document.getElementById('champions-phase-filter-web')?.value || 'all';
  onChampionsPhaseFilterChange(phaseFilter);

  const target = document.getElementById('champions-capture-container') || document.getElementById('uefa-champions-bracket-pos');
  if (!target) return;
  const btn = document.getElementById('btn-export-champions-img');

  if (btn) {
    if (btn.disabled) return;
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Generando Imagen...';
  }

  const unlockTimer = setTimeout(() => {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-camera"></i> <span>Exportar a Imagen (PNG)</span>';
    }
  }, 10000);

  const isSinglePhase = phaseFilter !== 'all';
  const targetWidth = isSinglePhase ? 1100 : 1320;
  const wrapperWidth = targetWidth + 40;

  const wrapper = document.createElement('div');
  wrapper.style.position = 'fixed';
  wrapper.style.top = '0';
  wrapper.style.left = '-12000px';
  wrapper.style.width = `${wrapperWidth}px`;
  wrapper.style.background = '#061124';
  wrapper.style.zIndex = '-99999';
  wrapper.style.pointerEvents = 'none';

  const clone = target.cloneNode(true);
  clone.style.width = `${targetWidth}px`;
  clone.style.minWidth = `${targetWidth}px`;
  clone.style.maxWidth = `${targetWidth}px`;
  clone.style.overflow = 'visible';
  clone.style.margin = '0 auto';

  const innerBracket = clone.querySelector('#uefa-champions-bracket-pos');
  if (innerBracket) {
    innerBracket.style.overflowX = 'visible';
    innerBracket.style.padding = '1.25rem 0.5rem';
    innerBracket.style.width = '100%';
    if (isSinglePhase) {
      if (phaseFilter === 'final') {
        innerBracket.style.display = 'flex';
        innerBracket.style.justifyContent = 'center';
      } else {
        innerBracket.style.display = 'grid';
        innerBracket.style.gridTemplateColumns = '1fr 1fr';
        innerBracket.style.gap = '1rem';
      }
    } else {
      innerBracket.style.display = 'flex';
      innerBracket.style.gap = '1.25rem';
      innerBracket.style.justifyContent = 'space-between';
    }
  }

  clone.querySelectorAll('i').forEach(icon => {
    const cls = icon.className || '';
    let emoji = '⚽';
    if (cls.includes('fa-trophy')) emoji = '🏆';
    else if (cls.includes('fa-sitemap')) emoji = '🗺️';
    else if (cls.includes('fa-crown')) emoji = '👑';
    else if (cls.includes('fa-star')) emoji = '⭐';
    const span = document.createElement('span');
    span.style.fontSize = '1.25rem';
    span.style.verticalAlign = 'middle';
    span.style.marginRight = '0.35rem';
    span.textContent = emoji;
    icon.parentNode.replaceChild(span, icon);
  });

  const origImgs = target.querySelectorAll('img');
  const cloneImgs = clone.querySelectorAll('img');
  cloneImgs.forEach((cImg, idx) => {
    try {
      const oImg = origImgs[idx] || document.querySelector(`img[src="${cImg.getAttribute('src')}"]`);
      if (oImg && oImg.complete && oImg.naturalWidth > 0) {
        const c = document.createElement('canvas');
        c.width = oImg.naturalWidth;
        c.height = oImg.naturalHeight;
        const ctx = c.getContext('2d');
        ctx.drawImage(oImg, 0, 0);
        cImg.src = c.toDataURL('image/png');
      }
    } catch (e) { }
  });

  wrapper.appendChild(clone);
  document.body.appendChild(wrapper);

  try {
    if (typeof html2canvas === 'undefined') {
      alert('html2canvas no está cargado');
      clearTimeout(unlockTimer);
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-camera"></i> <span>Exportar a Imagen (PNG)</span>';
      }
      document.body.removeChild(wrapper);
      return;
    }

    LMISeason.bind(lmiData, clone);
      const canvas = await html2canvas(clone, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      backgroundColor: '#061124',
      logging: false,
      width: targetWidth,
      windowWidth: wrapperWidth
    });

    clearTimeout(unlockTimer);
    document.body.removeChild(wrapper);

    const link = document.createElement('a');
    const phaseSuffix = phaseFilter !== 'all' ? `_${phaseFilter}` : '_completo';
    const seasonSuffix = (lmiData && lmiData.season) ? `_${lmiData.season.replace(/\s+/g, '_')}` : '_T13';
    link.download = `LMI_Champions_League${phaseSuffix}${seasonSuffix}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();

    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-check"></i> <span>¡Imagen Descargada!</span>';
      setTimeout(() => {
        btn.innerHTML = '<i class="fa-solid fa-camera"></i> <span>Exportar a Imagen (PNG)</span>';
      }, 3000);
    }
  } catch (err) {
    console.error('Error exportando Champions a imagen:', err);
    clearTimeout(unlockTimer);
    if (document.body.contains(wrapper)) document.body.removeChild(wrapper);
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> <span>Reintentar</span>';
      setTimeout(() => {
        btn.innerHTML = '<i class="fa-solid fa-camera"></i> <span>Exportar a Imagen (PNG)</span>';
      }, 3000);
    }
  }
}
window.exportChampionsImage = exportChampionsImage;
window.viewTournamentStats = viewTournamentStats;

// Exportar Eliminatorias de Copa Estelar a Imagen (PNG)
async function exportCopaEstelarImage() {
  const phaseFilter = document.getElementById('copa-phase-filter-web')?.value || 'all';
  onCopaPhaseFilterChange(phaseFilter);

  const target = document.getElementById('copa-estelar-capture-container') || document.getElementById('copa-estelar-bracket-pos');
  if (!target) return;
  const btn = document.getElementById('btn-export-copa-estelar-img');

  if (btn) {
    if (btn.disabled) return;
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Generando Imagen...';
  }

  // Desbloqueo de emergencia garantizado
  const unlockTimer = setTimeout(() => {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-camera"></i> <span>Exportar a Imagen (PNG)</span>';
    }
  }, 10000);

  const isSinglePhase = phaseFilter !== 'all';
  const targetWidth = isSinglePhase ? 1100 : 1320;
  const wrapperWidth = targetWidth + 40;

  // 1. Crear clon aislado fuera de pantalla con ancho fijo
  const wrapper = document.createElement('div');
  wrapper.style.position = 'fixed';
  wrapper.style.top = '0';
  wrapper.style.left = '-12000px';
  wrapper.style.width = `${wrapperWidth}px`;
  wrapper.style.background = '#0c1220';
  wrapper.style.zIndex = '-99999';
  wrapper.style.pointerEvents = 'none';

  const clone = target.cloneNode(true);
  clone.style.width = `${targetWidth}px`;
  clone.style.minWidth = `${targetWidth}px`;
  clone.style.maxWidth = `${targetWidth}px`;
  clone.style.overflow = 'visible';
  clone.style.margin = '0 auto';
  clone.style.boxSizing = 'border-box';

  const innerBracket = clone.querySelector('#copa-estelar-bracket-pos') || clone;
  if (innerBracket) {
    innerBracket.style.overflow = 'visible';
    innerBracket.style.width = '100%';
    if (isSinglePhase) {
      if (phaseFilter === 'final') {
        innerBracket.style.display = 'flex';
        innerBracket.style.justifyContent = 'center';
      } else {
        innerBracket.style.display = 'grid';
        innerBracket.style.gridTemplateColumns = '1fr 1fr';
        innerBracket.style.gap = '1rem';
      }
    } else {
      innerBracket.style.display = 'flex';
      innerBracket.style.gap = '1.25rem';
      innerBracket.style.justifyContent = 'space-between';
    }
  }

  // 2. Reemplazar iconos para evitar cuelgues de @font-face en html2canvas
  clone.querySelectorAll('i').forEach(icon => {
    const cls = icon.className || '';
    let emoji = '⚽';
    if (cls.includes('fa-trophy')) emoji = '🏆';
    else if (cls.includes('fa-sitemap')) emoji = '🗺️';
    else if (cls.includes('fa-crown')) emoji = '👑';
    else if (cls.includes('fa-play')) emoji = '▶️';
    const span = document.createElement('span');
    span.style.fontSize = '1.25rem';
    span.style.verticalAlign = 'middle';
    span.style.marginRight = '0.35rem';
    span.textContent = emoji;
    icon.parentNode.replaceChild(span, icon);
  });

  // 3. Pre-convertir imágenes ya renderizadas a Data URLs
  const origImgs = target.querySelectorAll('img');
  const cloneImgs = clone.querySelectorAll('img');
  cloneImgs.forEach((cImg, idx) => {
    try {
      const oImg = origImgs[idx] || document.querySelector(`img[src="${cImg.getAttribute('src')}"]`);
      if (oImg && oImg.complete && oImg.naturalWidth > 0) {
        const c = document.createElement('canvas');
        c.width = oImg.naturalWidth;
        c.height = oImg.naturalHeight;
        const ctx = c.getContext('2d');
        ctx.drawImage(oImg, 0, 0);
        cImg.src = c.toDataURL('image/png');
      }
    } catch (e) { }
  });

  wrapper.appendChild(clone);
  document.body.appendChild(wrapper);

  try {
    if (typeof html2canvas === 'undefined') {
      throw new Error('La librería html2canvas no está disponible.');
    }

    LMISeason.bind(lmiData, clone);
      const canvasPromise = html2canvas(clone, {
      backgroundColor: '#0c1220',
      scale: 2,
      useCORS: true,
      allowTaint: true,
      imageTimeout: 3000,
      logging: false,
      width: targetWidth,
      windowWidth: wrapperWidth
    });

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('La generación de imagen tardó demasiado. Por favor, reintenta.')), 9000)
    );

    const canvas = await Promise.race([canvasPromise, timeoutPromise]);
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    const fileSuffix = isSinglePhase ? phaseFilter.toUpperCase() : 'Eliminatorias_Completo';
    const seasonSuffix = (lmiData && lmiData.season) ? `_${lmiData.season.replace(/\s+/g, '_')}` : '_T13';
    a.download = `LMI_Copa_Estelar_${fileSuffix}${seasonSuffix}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showWebToast(`¡Imagen oficial de Copa Estelar (${isSinglePhase ? phaseFilter.toUpperCase() : 'Cuadro Completo'}) exportada con éxito!`, 'success');
  } catch (err) {
    console.error('Error exportando imagen de Copa Estelar:', err);
    alert('Error al exportar imagen: ' + (err.message || err));
  } finally {
    clearTimeout(unlockTimer);
    wrapper.remove();
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-camera"></i> <span>Exportar a Imagen (PNG)</span>';
    }
  }
}
window.exportCopaEstelarImage = exportCopaEstelarImage;

function showWebToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.style.cssText = 'background: #0f172a; color: #ffffff; border: 1.5px solid #a855f7; padding: 0.85rem 1.4rem; border-radius: 10px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); margin-bottom: 0.65rem; display: flex; align-items: center; gap: 0.65rem; font-weight: 800; font-size: 0.95rem; z-index: 99999; animation: fadeIn 0.3s ease;';
  toast.innerHTML = `<i class="fa-solid fa-circle-check" style="color: #c084fc; font-size: 1.15rem;"></i> <span>${escapeHTML(message)}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-10px)';
    setTimeout(() => toast.remove(), 400);
  }, 3500);
}
window.showWebToast = showWebToast;

// Team Hub
function initTeamSelect() {
  const sel = document.getElementById('team-select');
  if (!sel) return;
  const activeTeams = lmiData.teams.filter(t => !t.hidden);
  sel.innerHTML = activeTeams.map(t => `<option value="${t.id}">${t.name}</option>`).join('');
  if (activeTeams.length > 0) {
    loadTeamHub(activeTeams[0].id);
  }
}

function getManagerFlagHtml(team) {
  if (!team) return '';
  const code = (team.managerCountry || team.managerFlag || '').trim().toLowerCase();
  if (code) {
    if (code.length === 2) {
      return `<img src="https://flagcdn.com/28x21/${code}.png" alt="${code.toUpperCase()}" title="${code.toUpperCase()}" style="width: 22px; height: 16px; object-fit: cover; border-radius: 3px; box-shadow: 0 1px 3px rgba(0,0,0,0.4); flex-shrink: 0; vertical-align: middle;">`;
    }
    if (code.startsWith('http') || code.includes('/') || code.endsWith('.png') || code.endsWith('.svg') || code.endsWith('.webp')) {
      return `<img src="${code}" alt="Bandera" style="width: 22px; height: 16px; object-fit: cover; border-radius: 3px; box-shadow: 0 1px 3px rgba(0,0,0,0.4); flex-shrink: 0; vertical-align: middle;">`;
    }
  }
  return `<span style="display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 16px; background: rgba(255,255,255,0.18); border-radius: 3px; font-size: 0.72rem; color: #93c5fd; box-shadow: inset 0 0 2px rgba(0,0,0,0.2); flex-shrink: 0;" title="Nacionalidad del DT por definir"><i class="fa-solid fa-flag"></i></span>`;
}

function loadTeamHub(teamId) {
  const team = lmiData.teams.find(t => t.id === teamId);
  if (!team) return;

  const renSel = document.getElementById('renovation-team-select');
  if (renSel) {
    renSel.value = teamId;
  }

  const headerBox = document.getElementById('team-hub-header');
  const rosterTbody = document.getElementById('team-roster-tbody');
  const statsBox = document.getElementById('team-hub-stats-box');

  const bgStyle = team.colors.bgGradient || `linear-gradient(135deg, ${team.colors.primary} 0%, #050515 100%)`;
  headerBox.style.background = bgStyle;
  headerBox.style.borderColor = team.colors.secondary || 'rgba(255, 255, 255, 0.2)';
  const primaryGlow = team.colors.primary ? `${team.colors.primary}33` : 'transparent';
  headerBox.style.boxShadow = `0 12px 35px rgba(0, 0, 0, 0.4), 0 0 25px ${primaryGlow}`;

  const isOro = (team.division || 'plata').toLowerCase() === 'oro';
  const divisionLabel = isOro ? 'División Oro' : 'División Plata';
  const divisionClass = isOro ? 'oro' : 'plata';
  const divisionIcon = isOro ? 'fa-crown' : 'fa-shield-halved';

  headerBox.innerHTML = `
    <img src="${team.logo}" class="team-hub-watermark" alt="" aria-hidden="true">

    <div class="team-hub-info">
      <div class="team-hub-crest-container">
        <img src="${team.logo}" class="team-logo-lg" alt="${team.name}">
      </div>
      <div class="team-hub-details">
        <div class="team-hub-badges">
          <span class="team-badge-division ${divisionClass}">
            <i class="fa-solid ${divisionIcon}"></i> ${divisionLabel}
          </span>
          <span class="team-badge-rank">
            <i class="fa-solid fa-ranking-star"></i> Puesto #${team.leagueRank || 1}
          </span>
        </div>
        <h2>${team.name}</h2>
        <div class="team-hub-meta">
          <span><i class="fa-solid fa-landmark"></i> ${team.stadium}</span>
          <span style="display: inline-flex; align-items: center; gap: 0.35rem;"><i class="fa-solid fa-user-tie"></i> DT: ${getManagerFlagHtml(team)} ${team.manager}</span>
        </div>
      </div>
    </div>

    <div class="team-hub-budget">
      <div class="budget-label"><i class="fa-solid fa-vault"></i> Presupuesto del Club</div>
      <div class="budget-amount">$${((team.budget || 100000000) / 1000000).toFixed(1)}M USD</div>
    </div>
  `;

  // Roster rendering (with 13 positions, TM and F.COM links)
  const teamPlayers = lmiData.players.filter(p => p.teamId === teamId && publicRosterVisible(p.teamId));
  if (!teamPlayers || teamPlayers.length === 0) {
    rosterTbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">Sin jugadores registrados en plantilla.</td></tr>`;
  } else {
    rosterTbody.innerHTML = teamPlayers.map(p => {
      const clubStats = getPlayerStatsForTeam(p, teamId);
      const hasOtherGoals = (p.goals || 0) > (clubStats.goals || 0);
      const hasOtherAssists = (p.assists || 0) > (clubStats.assists || 0);

      const goalsBadge = hasOtherGoals ? `
        <div style="font-size: 0.68rem; color: var(--lmi-gold); font-weight: 800; margin-top: 1px;" title="Goles con ${team.name}: ${clubStats.goals} | Total en temporada (todos los clubes): ${p.goals} goles">
          (${p.goals} tot.)
        </div>
      ` : '';

      const assistsBadge = hasOtherAssists ? `
        <div style="font-size: 0.68rem; color: #0284c7; font-weight: 800; margin-top: 1px;" title="Asistencias con ${team.name}: ${clubStats.assists} | Total en temporada (todos los clubes): ${p.assists} asist.">
          (${p.assists} tot.)
        </div>
      ` : '';

      return `
        <tr>
          <td><span class="pos-badge pos-${p.position}">${p.position}</span></td>
          <td>
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem;">
              <span style="font-weight: 600;">${p.name}</span>
              <div style="display: flex; gap: 0.3rem;">
                <a href="https://www.transfermarkt.es/schnellsuche/ergebnis/schnellsuche?query=${encodeURIComponent(p.name)}" target="_blank" class="ext-link-btn ext-tm" title="Buscar en Transfermarkt">TM</a>
                <a href="${getFichajesUrl(p.name)}" target="_blank" class="ext-link-btn ext-fcom" title="Buscar perfil en Fichajes.com">F.COM</a>
              </div>
            </div>
          </td>
          <td style="text-align: center; font-weight: 700;">
            ${clubStats.goals}
            ${goalsBadge}
          </td>
          <td style="text-align: center; font-weight: 700;">
            ${clubStats.assists}
            ${assistsBadge}
          </td>
        </tr>
      `;
    }).join('');
  }

  // Club Stats Box & Top Club Performers (Filtrados por rendimiento exclusivo en este club)
  const rank = team.leagueRank || 1;

  const topScorer = teamPlayers.length > 0
    ? [...teamPlayers].sort((a, b) => (getPlayerStatsForTeam(b, teamId).goals - getPlayerStatsForTeam(a, teamId).goals))[0]
    : null;
  const topAssister = teamPlayers.length > 0
    ? [...teamPlayers].sort((a, b) => (getPlayerStatsForTeam(b, teamId).assists - getPlayerStatsForTeam(a, teamId).assists))[0]
    : null;

  // Partidos Pendientes de este Club en su división
  const divRounds = (lmiData && lmiData.fixtures && lmiData.fixtures[team.division || 'oro']) || [];
  const pendingMatches = [];
  divRounds.forEach(r => {
    (r.matches || []).forEach(m => {
      if (!m.played && (m.team1Id === team.id || m.team2Id === team.id)) {
        const isHome = m.team1Id === team.id;
        const opponentId = isHome ? m.team2Id : m.team1Id;
        const opponent = (lmiData.teams || []).find(t => t.id === opponentId) || { name: opponentId, logo: 'Logos Equipos/default.png' };
        pendingMatches.push({
          jornada: r.jornada,
          name: r.name,
          type: r.type,
          isHome: isHome,
          opponent: opponent
        });
      }
    });
  });

  let pendingMatchesHtml = '';
  if (pendingMatches.length === 0) {
    pendingMatchesHtml = `
      <div style="background: #ecfdf5; border: 1.5px dashed #a7f3d0; border-radius: var(--radius-md); padding: 1.25rem; text-align: center;">
        <i class="fa-solid fa-circle-check" style="color: #059669; font-size: 1.6rem; margin-bottom: 0.5rem;"></i>
        <div style="font-weight: 800; color: #065f46; font-size: 0.98rem;">¡Sin partidos pendientes!</div>
        <p style="font-size: 0.82rem; color: #047857; margin-top: 0.25rem;">Este club ya disputó todos sus partidos de la temporada regular.</p>
      </div>
    `;
  } else {
    pendingMatchesHtml = `
      <div style="display: flex; flex-direction: column; gap: 0.6rem; max-height: 290px; overflow-y: auto; padding-right: 4px;">
        ${pendingMatches.map(pm => {
      const conditionBadge = pm.isHome
        ? `<span style="font-size: 0.7rem; font-weight: 800; background: #e0f2fe; color: #0369a1; border: 1px solid #7dd3fc; padding: 0.15rem 0.5rem; border-radius: 4px;">LOCAL</span>`
        : `<span style="font-size: 0.7rem; font-weight: 800; background: #f3e8ff; color: #7e22ce; border: 1px solid #d8b4fe; padding: 0.15rem 0.5rem; border-radius: 4px;">VISITANTE</span>`;

      return `
            <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: var(--radius-sm); padding: 0.65rem 0.85rem; display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; transition: all 0.2s;" onmouseover="this.style.borderColor='var(--lmi-blue)'; this.style.background='#f1f5f9'" onmouseout="this.style.borderColor='#cbd5e1'; this.style.background='#f8fafc'">
              <div style="display: flex; align-items: center; gap: 0.65rem; min-width: 0;">
                <img src="${escapeHTML(pm.opponent.logo)}" alt="${escapeHTML(pm.opponent.name)}" style="width: 28px; height: 28px; object-fit: contain; flex-shrink: 0;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
                <div style="min-width: 0;">
                  <div style="font-size: 0.7rem; color: #64748b; font-weight: 700; text-transform: uppercase;">Jornada ${pm.jornada} (${pm.type === 'vuelta' ? 'Vuelta' : 'Ida'})</div>
                  <div style="font-weight: 800; font-size: 0.92rem; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">vs ${escapeHTML(pm.opponent.name)}</div>
                </div>
              </div>
              <div style="display: flex; align-items: center; gap: 0.4rem; flex-shrink: 0;">
                ${conditionBadge}
                <span style="font-size: 0.68rem; font-weight: 800; background: #fef3c7; color: #92400e; border: 1px solid #fcd34d; padding: 0.15rem 0.5rem; border-radius: 99px;">PENDIENTE</span>
              </div>
            </div>
          `;
    }).join('')}
      </div>
    `;
  }

  statsBox.innerHTML = `
    <div class="hub-stats-top-grid">
      <div class="hub-stat-card">
        <div class="hub-stat-label">Posición Asignada</div>
        <div class="hub-stat-rank-val">#${rank}</div>
      </div>
      <div class="hub-stat-card">
        <div class="hub-stat-label">
          <i class="fa-solid fa-user-tie" style="color: #93c5fd;"></i> Director Técnico
        </div>
        <div class="hub-stat-manager-content">
          ${getManagerFlagHtml(team)}
          <span class="hub-stat-manager-name">${escapeHTML(team.manager || 'Sin DT')}</span>
        </div>
      </div>
    </div>

    <!-- Partidos Pendientes de este Club -->
    <div style="margin-bottom: 1.25rem; border-top: 1px solid var(--border-color); padding-top: 1rem;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem;">
        <h3 style="font-family: var(--font-heading); font-size: 1rem; font-weight: 800; color: #0f172a; display: flex; align-items: center; gap: 0.45rem;">
          <i class="fa-solid fa-clock-rotate-left" style="color: #d97706;"></i> Partidos Pendientes (${pendingMatches.length})
        </h3>
        <span style="font-size: 0.75rem; font-weight: 800; color: #475569; text-transform: uppercase; background: #f1f5f9; padding: 0.2rem 0.55rem; border-radius: 4px; border: 1px solid #cbd5e1;">
          ${team.division === 'plata' ? 'División Plata' : 'División Oro'}
        </span>
      </div>
      ${pendingMatchesHtml}
    </div>

    <!-- Jugadores Destacados (Líderes) -->
    <h3 style="font-family: var(--font-heading); font-size: 1rem; font-weight: 800; color: #0f172a; margin-bottom: 0.75rem; border-top: 1px solid var(--border-color); padding-top: 1rem; display: flex; align-items: center; gap: 0.45rem;">
      <i class="fa-solid fa-star" style="color: #d97706;"></i> Líderes del Club
    </h3>

    <div style="display: flex; flex-direction: column; gap: 0.75rem;">
      <!-- Máximo Goleador Card -->
      <div style="background: #ecfdf5; border: 1.5px solid #a7f3d0; border-radius: var(--radius-md); padding: 0.85rem 1rem; display: flex; align-items: center; justify-content: space-between; gap: 1rem; box-shadow: 0 2px 5px rgba(0,0,0,0.03);">
        <div style="display: flex; align-items: center; gap: 0.75rem; min-width: 0;">
          <div class="player-avatar" style="border-color: #059669; background: #d1fae5; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; border-radius: 50%; border: 2px solid; flex-shrink: 0;">
            <i class="fa-solid fa-futbol" style="color: #059669; font-size: 1.05rem;"></i>
          </div>
          <div style="min-width: 0;">
            <div style="font-size: 0.68rem; text-transform: uppercase; color: #047857; font-weight: 800; letter-spacing: 0.5px;">Máximo Goleador</div>
            <div style="font-weight: 800; font-size: 1rem; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${topScorer ? escapeHTML(topScorer.name) : 'Sin datos'}</div>
            <div style="font-size: 0.72rem; color: #475569; margin-top: 0.15rem;"><span class="pos-badge pos-${topScorer ? topScorer.position : 'MC'}">${topScorer ? topScorer.position : '-'}</span></div>
          </div>
        </div>
        <div style="font-family: var(--font-heading); font-size: 1.35rem; font-weight: 900; color: #059669; flex-shrink: 0; text-align: right;">
          ${topScorer ? getPlayerStatsForTeam(topScorer, teamId).goals : 0} <span style="font-size: 0.75rem; color: #475569; font-weight: 700;">goles</span>
        </div>
      </div>

      <!-- Máximo Asistidor Card -->
      <div style="background: #f0f9ff; border: 1.5px solid #bae6fd; border-radius: var(--radius-md); padding: 0.85rem 1rem; display: flex; align-items: center; justify-content: space-between; gap: 1rem; box-shadow: 0 2px 5px rgba(0,0,0,0.03);">
        <div style="display: flex; align-items: center; gap: 0.75rem; min-width: 0;">
          <div class="player-avatar" style="border-color: #0284c7; background: #e0f2fe; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; border-radius: 50%; border: 2px solid; flex-shrink: 0;">
            <i class="fa-solid fa-hands-clapping" style="color: #0284c7; font-size: 1.05rem;"></i>
          </div>
          <div style="min-width: 0;">
            <div style="font-size: 0.68rem; text-transform: uppercase; color: #0369a1; font-weight: 800; letter-spacing: 0.5px;">Máximo Asistidor</div>
            <div style="font-weight: 800; font-size: 1rem; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${topAssister ? escapeHTML(topAssister.name) : 'Sin datos'}</div>
            <div style="font-size: 0.72rem; color: #475569; margin-top: 0.15rem;"><span class="pos-badge pos-${topAssister ? topAssister.position : 'MC'}">${topAssister ? topAssister.position : '-'}</span></div>
          </div>
        </div>
        <div style="font-family: var(--font-heading); font-size: 1.35rem; font-weight: 900; color: #0284c7; flex-shrink: 0; text-align: right;">
          ${topAssister ? getPlayerStatsForTeam(topAssister, teamId).assists : 0} <span style="font-size: 0.75rem; color: #475569; font-weight: 700;">asist.</span>
        </div>
      </div>
    </div>
    ${renderTeamBudgetBox(team)}
  `;
}

// Helper para renderizar desglose financiero en Team Hub
function renderTeamBudgetBox(team) {
  const b = team.budgetDetails || (lmiData.teamBudgets && lmiData.teamBudgets[team.id]);
  if (!b || b.webVisible !== true) return '';

  const ing = b.ingresos || {};
  const liga = ing.liga || {};
  const copa = ing.copaEstelar || {};
  const champ = ing.champions || {};

  // Formato compacto de items generados
  const items = [];

  // 1. Liga (Posición)
  if (liga.posicion) {
    const isPenalty = Number(liga.premio) < 0;
    items.push({
      label: `Liga (Puesto #${liga.posicion})`,
      val: Number(liga.premio),
      icon: 'fa-trophy',
      color: isPenalty ? '#dc2626' : '#059669',
      isPenalty
    });
  }

  // 2. Goleadores / Asistidores de Liga
  if (Number(liga.goleadores) > 0) {
    items.push({
      label: 'Premios Goleador(es) Liga',
      val: Number(liga.goleadores),
      icon: 'fa-futbol',
      color: '#059669'
    });
  }
  if (Number(liga.asistidores) > 0) {
    items.push({
      label: 'Premios Asistidor(es) Liga',
      val: Number(liga.asistidores),
      icon: 'fa-hands-clapping',
      color: '#059669'
    });
  }

  // 3. Copa Estelar
  if (copa.fase || Number(copa.premio)) {
    items.push({ label: `Copa Estelar (${copa.fase || 'Fase final'})`, val: Number(copa.premio) || 0, icon: 'fa-trophy', color: '#d97706' });
  }
  if (Number(copa.goleadorAsistidor) > 0) {
    items.push({ label: 'Goleador / Asistidor Copa Estelar', val: Number(copa.goleadorAsistidor), icon: 'fa-award', color: '#d97706' });
  }

  // 4. Champions League
  if (champ.fase || Number(champ.premio) > 0) {
    items.push({
      label: `Champions League (${champ.fase || 'Fase Final'})`,
      val: Number(champ.premio),
      icon: 'fa-star',
      color: '#0284c7'
    });
  }
  if (Number(champ.goleadorAsistidor) > 0) {
    items.push({
      label: 'Goleador / Asistidor Champions',
      val: Number(champ.goleadorAsistidor),
      icon: 'fa-award',
      color: '#0284c7'
    });
  }

  // 5. Pretemporada y Adicionales
  if (Number(ing.pretemporada) > 0) {
    items.push({
      label: 'Premio Pretemporada',
      val: Number(ing.pretemporada),
      icon: 'fa-stopwatch',
      color: '#059669'
    });
  }
  if (Number(ing.adicionales) > 0) {
    items.push({
      label: 'Ingresos Adicionales',
      val: Number(ing.adicionales),
      icon: 'fa-plus-circle',
      color: '#059669'
    });
  }

  const balanceSign = b.balanceTemporada >= 0 ? '+' : '';
  const balanceColor = b.balanceTemporada >= 0 ? '#059669' : '#dc2626';

  return `
    <!-- Bloque de Presupuesto y Finanzas TEMP 13 -->
    <div style="margin-top: 1.25rem; border-top: 1px solid var(--border-color); padding-top: 1rem;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem;">
        <h3 style="font-family: var(--font-heading); font-size: 1rem; font-weight: 800; color: #0f172a; display: flex; align-items: center; gap: 0.45rem; margin: 0;">
          <i class="fa-solid fa-wallet" style="color: #0284c7;"></i> Presupuesto & Balance
        </h3>
        <span style="font-size: 0.7rem; font-weight: 800; background: #eff6ff; color: #1d4ed8; padding: 0.2rem 0.55rem; border-radius: 4px; border: 1px solid #bfdbfe; letter-spacing: 0.5px;">
          PREMIOS ${escapeHTML(LMISeason.title(lmiData))}
        </span>
      </div>

      <!-- Tarjeta Principal de Presupuesto Final Disponible -->
      <div style="background: linear-gradient(135deg, #0b1528 0%, #172554 100%); border: 1.5px solid rgba(59, 130, 246, 0.4); border-radius: var(--radius-md); padding: 1rem 1.15rem; color: #ffffff; margin-bottom: 0.75rem; box-shadow: 0 4px 14px rgba(2, 132, 199, 0.15);">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
          <span style="font-size: 0.75rem; text-transform: uppercase; font-weight: 700; color: #93c5fd; letter-spacing: 0.5px;">Presupuesto Final Disponible</span>
          <span style="font-size: 0.72rem; font-weight: 700; color: ${b.balanceTemporada >= 0 ? '#34d399' : '#f87171'};">
            ${balanceSign}$${b.balanceTemporada}M en ${escapeHTML(LMISeason.title(lmiData))}
          </span>
        </div>
        <div style="display: flex; align-items: baseline; gap: 0.4rem;">
          <span style="font-family: var(--font-heading); font-size: 1.75rem; font-weight: 900; color: #fbbf24; text-shadow: 0 0 12px rgba(251, 191, 36, 0.3);">$${b.presupuestoFinal}M</span>
          <span style="font-size: 0.8rem; font-weight: 700; color: #cbd5e1;">USD</span>
        </div>
        <div style="display: flex; justify-content: space-between; margin-top: 0.5rem; padding-top: 0.5rem; border-top: 1px solid rgba(255,255,255,0.1); font-size: 0.72rem; color: #94a3b8;">
          <span>Presp. Anterior: <strong style="color: #ffffff;">$${b.presupuestoAnterior}M</strong></span>
          <span>Renovaciones: <strong style="color: ${b.gastosRenovaciones > 0 ? '#f87171' : '#cbd5e1'};">-${b.gastosRenovaciones > 0 ? '$' + b.gastosRenovaciones + 'M' : '$0M'}</strong></span>
        </div>
      </div>

      <!-- Desglose breve de ingresos de la temporada -->
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: var(--radius-md); padding: 0.75rem 0.85rem;">
        <div style="font-size: 0.7rem; font-weight: 800; text-transform: uppercase; color: #64748b; margin-bottom: 0.5rem; display: flex; align-items: center; justify-content: space-between;">
          <span>Desglose de Ganancias</span>
          <span style="color: ${balanceColor}; font-weight: 800;">Total: ${balanceSign}$${b.balanceTemporada}M</span>
        </div>
        <div style="display: flex; flex-direction: column; gap: 0.4rem; font-size: 0.82rem;">
          ${items.map(it => `
            <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.25rem 0; border-bottom: 1px dashed #e2e8f0;">
              <span style="color: #334155; display: flex; align-items: center; gap: 0.45rem;">
                <i class="fa-solid ${it.icon}" style="color: ${it.color}; font-size: 0.8rem;"></i>
                <span>${escapeHTML(it.label)}</span>
              </span>
              <span style="font-weight: 800; color: ${it.val >= 0 ? '#059669' : '#dc2626'};">
                ${it.val >= 0 ? '+' : ''}$${it.val}M
              </span>
            </div>
          `).join('')}
          ${items.length === 0 ? '<div style="color: #94a3b8; font-size: 0.78rem; text-align: center; padding: 0.3rem;">Sin ingresos registrados este período.</div>' : ''}
        </div>
      </div>
    </div>
  `;
}


// RENOVACIONES TEMPORADA 13 ENGINE
function formatRenewalValue(val) {
  if (val === undefined || val === null || isNaN(val)) return '0';
  const num = Number(val);
  if (num === 0) return '0';
  const rounded = Math.round(num * 100) / 100;
  return (rounded % 1 === 0) ? rounded.toFixed(0) : rounded.toString();
}

function initRenovationSelect() {
  const sel = document.getElementById('renovation-team-select');
  if (!sel) return;
  const activeTeams = lmiData.teams.filter(t => !t.hidden);
  sel.innerHTML = activeTeams.map(t => `<option value="${t.id}" style="background-color: #0b1528; color: #ffffff;">${escapeHTML(t.name)}</option>`).join('');
  const teamSel = document.getElementById('team-select');
  const targetId = (teamSel && teamSel.value) ? teamSel.value : (activeTeams.length > 0 ? activeTeams[0].id : null);
  if (targetId) {
    sel.value = targetId;
    loadRenovationsForTeam(targetId);
  }
}

// Borrador local de la calculadora; no modifica la plantilla ni los precios oficiales.
const renewalDrafts = {};
function renewalDraft(teamId) {
  return renewalDrafts[teamId] ||= { prices: {}, manual: [], loans: {} };
}
function isLoanedForRenewal(player, teamId) {
  return !!player.isLoaned || (!!player.ownerTeamId && player.ownerTeamId !== teamId) || /\s(?:\(P\)|\[P\]|P)$/i.test(player.name || '');
}
function isInLoanRenewalList(player, teamId) {
  const decision = renewalDraft(teamId).loans[player.id];
  if (decision === 'promote') return false;
  if (decision === 'keep') return true;
  return isLoanedForRenewal(player, teamId);
}
function renewalPlayers(teamId) {
  return lmiData.players.filter(p => p.teamId === teamId && publicRosterVisible(p.teamId) && !isInLoanRenewalList(p, teamId));
}
function loanedRenewalPlayers(teamId) {
  return lmiData.players.filter(p => p.teamId === teamId && publicRosterVisible(p.teamId) && isInLoanRenewalList(p, teamId));
}
function renewalDisplayName(player, teamId) {
  return renewalDraft(teamId).loans[player.id] === 'promote'
    ? player.name.replace(/\s(?:\(P\)|\[P\]|P)$/i, '')
    : player.name;
}
function renewalPrice(player, teamId) {
  const draft = renewalDraft(teamId);
  return Object.hasOwn(draft.prices, player.id) ? draft.prices[player.id] : ((player.price ?? 5000000) / 1000000);
}
function renderManualRenewals(teamId) {
  const container = document.getElementById('renovation-manual-list');
  if (!container) return;
  const manual = renewalDraft(teamId).manual;
  container.innerHTML = manual.length ? manual.map((p, i) => `<div style="padding: .5rem; border-bottom: 1px solid #cbd5e1;">${escapeHTML(p.name)} [${escapeHTML(p.position)}] — $${formatRenewalValue(p.price)}M <button class="btn-secondary" onclick="removeManualRenewal('${teamId}', ${i})">Quitar</button></div>`).join('') : '<span style="color: var(--text-muted);">Aún no agregas jugadores.</span>';
}
function addManualRenewal() {
  const teamId = document.getElementById('renovation-team-select')?.value;
  const nameEl = document.getElementById('renovation-manual-name');
  const positionEl = document.getElementById('renovation-manual-position');
  const priceEl = document.getElementById('renovation-manual-price');
  const name = nameEl?.value.trim();
  const position = positionEl?.value.trim().toUpperCase();
  const price = Number(priceEl?.value);
  if (!teamId || !name || !position || !Number.isFinite(price) || price < 0 || priceEl.value === '') {
    showToast('Completa nombre, posición y monto válido.', 'fa-triangle-exclamation');
    return;
  }
  if (lmiData.players.some(p => p.teamId === teamId && p.name.trim().toLowerCase() === name.toLowerCase()) || renewalDraft(teamId).manual.some(p => p.name.toLowerCase() === name.toLowerCase())) {
    showToast('Ese jugador ya aparece en el club.', 'fa-triangle-exclamation');
    return;
  }
  renewalDraft(teamId).manual.push({ name, position, price });
  nameEl.value = ''; positionEl.value = ''; priceEl.value = '';
  renderManualRenewals(teamId);
  recalculateRenovationTotals(teamId);
  previewRenewalReport();
}
function removeManualRenewal(teamId, index) {
  renewalDraft(teamId).manual.splice(index, 1);
  renderManualRenewals(teamId);
  recalculateRenovationTotals(teamId);
  previewRenewalReport();
}
function setLoanRenewalDecision(teamId, playerId, decision) {
  const player = lmiData.players.find(p => p.id === playerId && p.teamId === teamId);
  if (!player) return;
  if (decision === 'promote' && !Object.hasOwn(renewalDraft(teamId).prices, playerId)) {
    renewalDraft(teamId).prices[playerId] = 0;
  }
  renewalDraft(teamId).loans[playerId] = decision === 'promote' ? 'promote' : 'keep';
  loadRenovationsForTeam(teamId);
}

function loadRenovationsForTeam(teamId) {
  const team = lmiData.teams.find(t => t.id === teamId);
  if (!team) return;

  // Render Players Renewal Table
  const tbody = document.getElementById('renovation-tbody');
  const teamPlayers = renewalPlayers(teamId);
  const loaned = loanedRenewalPlayers(teamId);
  const loanedList = document.getElementById('renovation-loaned-list');
  if (loanedList) loanedList.innerHTML = loaned.length ? loaned.map(p => `<div style="padding: .5rem 0; display: flex; gap: .75rem; align-items: center; flex-wrap: wrap; border-bottom: 1px solid #cbd5e1;"><span>${escapeHTML(p.name)} <small>(${escapeHTML(p.position || '—')})</small></span><button type="button" class="btn-secondary" onclick="setLoanRenewalDecision('${teamId}', '${p.id}', 'promote')">Subir a plantilla normal</button></div>`).join('') : '<span style="color: var(--text-muted);">Sin jugadores a préstamo.</span>';

  if (!teamPlayers || teamPlayers.length === 0) {
    tbody.innerHTML = `<tr><td colspan="3" style="text-align: center; color: var(--text-muted);">Sin jugadores propios registrados en este club.</td></tr>`;
  } else {
    tbody.innerHTML = teamPlayers.map(p => {
      const priceVal = renewalPrice(p, teamId);
      const isNotRenewed = priceVal === 0;

      return `
        <tr id="renovation-row-${p.id}" style="${isNotRenewed ? 'opacity: 0.7; background: rgba(231, 76, 60, 0.08);' : ''}">
          <td><span class="pos-badge pos-${p.position}">${p.position}</span></td>
          <td>
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem;">
              <div style="display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap;">
                <span id="player-name-${p.id}" style="font-weight: 600; color: #0f172a; ${isNotRenewed ? 'text-decoration: line-through; color: #64748b !important;' : ''}">${escapeHTML(renewalDisplayName(p, teamId))}</span>
                <span id="player-status-badge-${p.id}">
                  ${isNotRenewed ? '<span class="badge" style="background: rgba(231, 76, 60, 0.2); color: #ef4444; border: 1px solid rgba(231, 76, 60, 0.4); font-size: 0.7rem; padding: 0.15rem 0.4rem; border-radius: 4px; font-weight: 700;">No Renovado</span>' : ''}
                </span>
              </div>
              <div style="display: flex; gap: 0.3rem;">
                <a href="${getFichajesUrl(p.name)}" target="_blank" class="ext-link-btn ext-fcom">F.COM</a>
                <button type="button" class="btn-secondary" style="font-size: .72rem; padding: .22rem .45rem; line-height: 1.2; white-space: nowrap;" onclick="setLoanRenewalDecision('${teamId}', '${p.id}', 'keep')">Pasar a préstamo</button>
              </div>
            </div>
          </td>
          <td style="text-align: right; white-space: nowrap;">
            <input 
              type="text" 
              inputmode="decimal" 
              id="renovation-input-${p.id}"
              class="form-control renewal-val-input" 
              style="width: 95px; display: inline-block; padding: 0.2rem 0.4rem; text-align: right; font-weight: 700; background: #ffffff; color: #0f172a; border: 1px solid #cbd5e1;" 
              value="${formatRenewalValue(priceVal)}" 
              onkeydown="handleRenewalPriceKeydown(event)"
              oninput="handleRenewalPriceInput(this, '${p.id}', '${teamId}')"
              onpaste="handleRenewalPricePaste(event, this, '${p.id}', '${teamId}')"
              onblur="handleRenewalPriceBlur(this, '${p.id}', '${teamId}')"
              autocomplete="off"
            > M
          </td>
        </tr>
      `;
    }).join('');
  }

  renderManualRenewals(teamId);
  recalculateRenovationTotals(teamId);
  previewRenewalReport();
}

// Keydown: rechazar de inmediato teclas de negativos '-', exponente 'e', signo '+' y letras o símbolos
function handleRenewalPriceKeydown(e) {
  const allowedKeys = ['Backspace', 'Delete', 'Tab', 'Escape', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
  if (allowedKeys.includes(e.key)) return;
  if (e.ctrlKey || e.metaKey) return;

  // Bloquear '-' (negativos), '+', 'e', 'E' y cualquier letra o caracter especial
  if (!/^[0-9.]$/.test(e.key)) {
    e.preventDefault();
    return;
  }
  // Bloquear múltiples puntos decimales
  if (e.key === '.' && e.target.value.includes('.')) {
    e.preventDefault();
    return;
  }
}

// Paste: interceptar y desinfectar texto pegado
function handleRenewalPricePaste(e, input, playerId, teamId) {
  e.preventDefault();
  const pasted = (e.clipboardData || window.clipboardData).getData('text') || '';
  let clean = pasted.replace(/[^0-9.]/g, '');
  const parts = clean.split('.');
  if (parts.length > 2) {
    clean = parts[0] + '.' + parts.slice(1).join('');
  }
  input.value = clean;
  handleRenewalPriceInput(input, playerId, teamId);
}

// Input: sanitización en tiempo real y cálculo sin perder foco
function handleRenewalPriceInput(input, playerId, teamId) {
  let clean = input.value.replace(/[^0-9.]/g, '');
  const parts = clean.split('.');
  if (parts.length > 2) {
    clean = parts[0] + '.' + parts.slice(1).join('');
  }
  if (input.value !== clean) {
    input.value = clean;
  }

  const player = renewalPlayers(teamId).find(p => p.id === playerId);
  if (!player) return;

  if (clean !== '') {
    const val = parseFloat(clean);
    if (!isNaN(val) && val >= 0) {
      renewalDraft(teamId).prices[playerId] = val;
      recalculateRenovationTotals(teamId);
      updateRowVisualsForRenewal(playerId, val);
      previewRenewalReport();
    }
  } else {
    // Si borra el texto temporalmente, reflejar 0 en tiempo real
    renewalDraft(teamId).prices[playerId] = 0;
    recalculateRenovationTotals(teamId);
    updateRowVisualsForRenewal(playerId, 0);
    previewRenewalReport();
  }
}

// Blur: formateo final y guardado
function handleRenewalPriceBlur(input, playerId, teamId) {
  let clean = input.value.replace(/[^0-9.]/g, '').trim();
  if (clean === '' || isNaN(parseFloat(clean))) {
    clean = '0';
  }
  let val = parseFloat(clean);
  if (val < 0) val = 0;
  input.value = formatRenewalValue(val);

  const player = renewalPlayers(teamId).find(p => p.id === playerId);
  if (player) {
    renewalDraft(teamId).prices[playerId] = val;
    recalculateRenovationTotals(teamId);
    updateRowVisualsForRenewal(playerId, val);
    previewRenewalReport();
  }
}

// Actualización visual en vivo de fila (tachado si 0 / no renovado) sin recargar la tabla
function updateRowVisualsForRenewal(playerId, val) {
  const nameEl = document.getElementById(`player-name-${playerId}`);
  const statusEl = document.getElementById(`player-status-badge-${playerId}`);
  const trEl = document.getElementById(`renovation-row-${playerId}`);
  const isNotRenewed = (val === 0);

  if (nameEl) {
    nameEl.style.textDecoration = isNotRenewed ? 'line-through' : 'none';
    nameEl.style.color = isNotRenewed ? '#64748b' : '#0f172a';
  }
  if (statusEl) {
    statusEl.innerHTML = isNotRenewed
      ? '<span class="badge" style="background: rgba(231, 76, 60, 0.2); color: #ef4444; border: 1px solid rgba(231, 76, 60, 0.4); font-size: 0.7rem; padding: 0.15rem 0.4rem; border-radius: 4px; font-weight: 700;">No Renovado</span>'
      : '';
  }
  if (trEl) {
    trEl.style.opacity = isNotRenewed ? '0.7' : '1';
    trEl.style.background = isNotRenewed ? 'rgba(231, 76, 60, 0.08)' : '';
  }
}

function recalculateRenovationTotals(teamId) {
  const team = lmiData.teams.find(t => t.id === teamId);
  if (!team) return;

  const teamPlayers = renewalPlayers(teamId);
  let totalRenovations = 0;
  let renewedCount = 0;
  let nonRenewedCount = 0;

  teamPlayers.forEach(p => {
    // Si el input está montado en el DOM, sincronizar con su valor exacto
    const inputEl = document.getElementById(`renovation-input-${p.id}`);
    let pVal = 0;
    if (inputEl) {
      const parsed = parseFloat(inputEl.value.replace(/[^0-9.]/g, ''));
      pVal = (!isNaN(parsed) && parsed >= 0) ? parsed : 0;
    } else {
      pVal = renewalPrice(p, teamId);
    }

    if (pVal > 0) {
      renewedCount++;
    } else {
      nonRenewedCount++;
    }
    totalRenovations += pVal;
  });

  renewalDraft(teamId).manual.forEach(p => {
    totalRenovations += p.price;
    if (p.price > 0) renewedCount++; else nonRenewedCount++;
  });

  totalRenovations = Math.round(totalRenovations * 100) / 100;
  const totalFinalEl = document.getElementById('renovation-total-final');
  const rosterSummaryEl = document.getElementById('renovation-roster-summary');
  const rosterSubEl = document.getElementById('renovation-roster-sub');

  if (totalFinalEl) totalFinalEl.innerText = `$${formatRenewalValue(totalRenovations)}M USD`;

  if (rosterSummaryEl) {
    rosterSummaryEl.innerText = `${renewedCount} / ${teamPlayers.length + renewalDraft(teamId).manual.length}`;
  }
  if (rosterSubEl) {
    rosterSubEl.innerText = `${renewedCount} renovados • ${nonRenewedCount} bajas`;
  }
}

function buildRenewalReport() {
  const sel = document.getElementById('renovation-team-select');
  if (!sel || !sel.value) return '';

  const team = lmiData.teams.find(t => t.id === sel.value);
  if (!team) return '';

  const teamPlayers = renewalPlayers(sel.value);
  const loanedPlayers = loanedRenewalPlayers(sel.value);
  const curSeason = (lmiData && lmiData.season) ? lmiData.season.toUpperCase() : 'TEMPORADA 13';
  let summary = `📋 *INFORME DE RENOVACIONES - LMI ${curSeason}*\n`;
  summary += `🛡️ *Club:* ${team.name}\n`;
  summary += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

  let totalRenovations = 0;
  let renewedCount = 0;
  let nonRenewedCount = 0;

  teamPlayers.forEach((p, idx) => {
    // Sincronizar con el input si está presente en pantalla
    const inputEl = document.getElementById(`renovation-input-${p.id}`);
    let pVal = 0;
    if (inputEl) {
      const parsed = parseFloat(inputEl.value.replace(/[^0-9.]/g, ''));
      pVal = (!isNaN(parsed) && parsed >= 0) ? parsed : 0;
    } else {
      pVal = renewalPrice(p, sel.value);
    }

    if (pVal === 0) {
      nonRenewedCount++;
      summary += `❌ ${idx + 1}. [${p.position}] ${renewalDisplayName(p, sel.value)} - *NO RENOVADO ($0M)*${renewalDraft(sel.value).loans[p.id] === 'promote' ? ' [Subido desde préstamos]' : ''}\n`;
    } else {
      renewedCount++;
      totalRenovations += pVal;
      summary += `✅ ${idx + 1}. [${p.position}] ${renewalDisplayName(p, sel.value)} - *$${formatRenewalValue(pVal)}M*${renewalDraft(sel.value).loans[p.id] === 'promote' ? ' [Subido desde préstamos]' : ''}\n`;
    }
  });

  const manual = renewalDraft(sel.value).manual;
  if (manual.length) {
    summary += `\n✍️ *JUGADORES AGREGADOS MANUALMENTE:*\n`;
    manual.forEach((p, idx) => {
      if (p.price > 0) { renewedCount++; totalRenovations += p.price; } else nonRenewedCount++;
      summary += `${p.price > 0 ? '✅' : '❌'} ${idx + 1}. [${p.position}] ${p.name} - ${p.price > 0 ? `*$${formatRenewalValue(p.price)}M*` : '*NO RENOVADO ($0M)*'}\n`;
    });
  }
  if (loanedPlayers.length) {
    summary += `\n📌 *FIN DE PRÉSTAMO — REGRESAN A SU CLUB PROPIETARIO (SIN COSTO DE RENOVACIÓN):*\n`;
    loanedPlayers.forEach(p => {
      summary += `• ${p.name}: Fin de préstamo; vuelve a su club propietario\n`;
    });
  }

  totalRenovations = Math.round(totalRenovations * 100) / 100;

  summary += `\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
  summary += `📊 *RESUMEN FINANCIERO Y PLANTILLA:*\n`;
  summary += `• Jugadores Renovados: ${renewedCount}\n`;
  summary += `• Bajas (No Renovados): ${nonRenewedCount}\n`;
  summary += `• Gasto en Renovaciones: $${formatRenewalValue(totalRenovations)} M\n`;

  return summary;
}

function previewRenewalReport() {
  const preview = document.getElementById('renovation-report-preview');
  if (preview) preview.value = buildRenewalReport();
}

function exportRenewalReport() {
  const summary = buildRenewalReport();
  if (!summary) return;

  // Copiar al portapapeles con fallback robusto
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(summary).then(() => {
      showToast("¡Informe para WhatsApp copiado con éxito!", "fa-copy");
    }).catch(() => {
      fallbackCopyToClipboard(summary);
    });
  } else {
    fallbackCopyToClipboard(summary);
  }
}

function fallbackCopyToClipboard(text) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    ta.style.top = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const successful = document.execCommand('copy');
    document.body.removeChild(ta);
    if (successful) {
      showToast("¡Resumen copiado al portapapeles!", "fa-copy");
      return;
    }
  } catch (err) { }
  alert(text);
}

// Rules Page
function renderRules() {
  const container = document.getElementById('rules-content');
  if (!container) return;
  container.innerHTML = lmiData.rules.map(cat => `
    <div class="rule-category">
      <div class="rule-cat-title"><i class="fa-solid fa-gavel"></i> ${cat.category}</div>
      <ul class="rule-list">
        ${cat.items.map(item => `<li class="rule-item">${item}</li>`).join('')}
      </ul>
    </div>
  `).join('');
}

// Toast Notifications
function showToast(message, iconClass = "fa-info-circle") {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `<i class="fa-solid ${iconClass}" style="color: var(--neon-green);"></i> <span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

function publicRosterVisible(teamId) {
  return !(lmiData.webConfig?.hiddenRosterTeamIds || []).includes(teamId);
}

// BUSCADOR BD ENGINE
function initPlayerSearchUI() {
  const teamSel = document.getElementById('player-search-team-filter');
  if (!teamSel) return;

  const hiddenSearchTeams = ['fctwente', ...(lmiData.webConfig?.hiddenRosterTeamIds || [])];
  const activeTeams = lmiData.teams.filter(t => !t.hidden && !hiddenSearchTeams.includes(t.id));
  teamSel.innerHTML = `
    <option value="">Todos los Equipos</option>
    ${activeTeams.map(t => `<option value="${t.id}">${t.name}</option>`).join('')}
  `;

  filterPlayersDatabase();
}

function normalizeSearchString(str) {
  if (!str) return '';
  return str.toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function filterPlayersDatabase(resetLimit = true) {
  const queryInput = document.getElementById('player-search-input');
  const posFilter = document.getElementById('player-search-pos-filter');
  const teamFilter = document.getElementById('player-search-team-filter');
  const cardTypeFilter = document.getElementById('player-search-card-type-filter');
  const sortFilter = document.getElementById('player-search-sort-filter');
  const resultsContainer = document.getElementById('player-search-results-grid');
  const countBadge = document.getElementById('search-count-badge');

  if (!resultsContainer) return;

  if (resetLimit) {
    currentSearchPageSize = 24;
  }

  const rawQuery = queryInput ? queryInput.value.trim() : '';
  const normQuery = normalizeSearchString(rawQuery);
  const selectedPos = posFilter ? posFilter.value : '';
  const selectedTeam = teamFilter ? teamFilter.value : '';
  const selectedCardType = cardTypeFilter ? cardTypeFilter.value : '';
  const selectedSort = sortFilter ? sortFilter.value : 'name_asc';

  const hiddenSearchTeams = ['fctwente', ...(lmiData.webConfig?.hiddenRosterTeamIds || [])];
  let filtered = lmiData.players.filter(p => {
    // Respetar las plantillas temporalmente ocultas de la web pública.
    if (hiddenSearchTeams.includes(p.teamId) || p.hidden) return false;

    // 1. Filtro de Posición
    if (selectedPos && p.position !== selectedPos) return false;

    // 2. Filtro de Club
    if (selectedTeam && p.teamId !== selectedTeam) return false;

    // 3. Filtro de Tipo de Carta
    if (selectedCardType) {
      const pCard = p.cardType || (p.isLegend ? 'Epico' : 'Normal');
      if (selectedCardType === 'Normal' && pCard !== 'Normal') return false;
      if (selectedCardType === 'Epico' && pCard !== 'Epico') return false;
      if (selectedCardType === 'Big Time' && pCard !== 'Big Time') return false;
      if (selectedCardType === 'SpecialOnly' && pCard !== 'Epico' && pCard !== 'Big Time') return false;
    }

    // 4. Búsqueda por Nombre (Normalizada y Aproximada)
    if (normQuery) {
      const normPlayerName = normalizeSearchString(p.name);
      if (!normPlayerName.includes(normQuery)) return false;
    }

    return true;
  });

  // Ordenamiento dinámico
  if (selectedSort === 'goals_desc') {
    filtered.sort((a, b) => (b.goals || 0) - (a.goals || 0) || (b.assists || 0) - (a.assists || 0));
  } else if (selectedSort === 'assists_desc') {
    filtered.sort((a, b) => (b.assists || 0) - (a.assists || 0) || (b.goals || 0) - (a.goals || 0));
  } else {
    // name_asc por defecto
    filtered.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }

  if (countBadge) {
    countBadge.innerText = `${filtered.length} Jugadores Encontrados`;
  }

  if (filtered.length === 0) {
    resultsContainer.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 3rem 1rem; color: var(--text-muted); background: rgba(0,0,0,0.3); border-radius: var(--radius-md);">
        <i class="fa-solid fa-user-slash" style="font-size: 2.5rem; margin-bottom: 1rem; color: var(--neon-gold);"></i>
        <h3 style="color: #ffffff;">No se encontraron jugadores</h3>
        <p style="font-size: 0.85rem; margin-top: 0.5rem; color: var(--text-muted);">Intenta ajustar o restablecer los filtros de búsqueda.</p>
        <button class="btn-secondary" onclick="resetPlayerSearchFilters()" style="margin-top: 1rem;">
          <i class="fa-solid fa-rotate-left"></i> Restablecer Filtros
        </button>
      </div>
    `;
  } else {
    const sliced = filtered.slice(0, currentSearchPageSize);

    let html = sliced.map(p => {
      const team = lmiData.teams.find(t => t.id === p.teamId) || { name: 'Libre', logo: 'Logos Equipos/Real_Madrid.png', division: '' };

      return `
        <div class="player-search-card">
          <div class="player-card-header">
            <span class="pos-badge pos-${p.position}">${p.position}</span>
            <span class="player-card-name">${p.name}</span>
          </div>

          <div class="player-card-club-row">
            <div class="player-card-club">
              <img src="${team.logo}" alt="${team.name}" loading="lazy" style="width: 22px; height: 22px; object-fit: contain;">
              <span class="player-card-club-name">${team.name}</span>
            </div>
          </div>
        </div>
      `;
    }).join('');

    if (filtered.length > currentSearchPageSize) {
      const remaining = filtered.length - currentSearchPageSize;
      html += `
        <div style="grid-column: 1 / -1; display: flex; justify-content: center; gap: 0.75rem; margin-top: 1.25rem;">
          <button class="btn-primary" onclick="loadMoreSearchResults()" style="padding: 0.65rem 1.6rem; font-size: 0.92rem; font-weight: 700;">
            <i class="fa-solid fa-angles-down"></i> Cargar más (${remaining} restantes)
          </button>
          <button class="btn-secondary" onclick="loadAllSearchResults(${filtered.length})" style="padding: 0.65rem 1.25rem; font-size: 0.92rem;">
            Mostrar Todos (${filtered.length})
          </button>
        </div>
      `;
    }

    resultsContainer.innerHTML = html;
  }

  // Renderizado dinámico de Jugadores No Renovados
  const nonRenewedContainer = document.getElementById('non-renewed-container');
  const nonRenewedGrid = document.getElementById('non-renewed-list-grid');
  const nonRenewedCountBadge = document.getElementById('non-renewed-count-badge');

  if (nonRenewedContainer && nonRenewedGrid) {
    if (selectedTeam) {
      nonRenewedContainer.style.display = 'none';
    } else {
      const filteredNonRenewed = (lmiData.nonRenewedPlayers || []).filter(p => {
        // 1. Filtro de Posición
        if (selectedPos && p.position !== selectedPos) return false;
        // 2. Filtro de Búsqueda de Texto
        if (normQuery) {
          const normPlayerName = normalizeSearchString(p.name);
          if (!normPlayerName.includes(normQuery)) return false;
        }
        return true;
      });

      if (filteredNonRenewed.length > 0) {
        nonRenewedContainer.style.display = 'block';
        if (nonRenewedCountBadge) {
          nonRenewedCountBadge.innerText = `${filteredNonRenewed.length} Jugadores`;
        }
        nonRenewedGrid.innerHTML = filteredNonRenewed.map(p => `
          <div class="player-search-card" style="border-color: rgba(239, 68, 68, 0.4);">
            <div class="player-card-header">
              <span class="pos-badge pos-${p.position}">${p.position}</span>
              <span class="player-card-name">${p.name}</span>
            </div>
            <div class="player-card-club-row">
              <div class="player-card-club">
                <span class="player-card-club-name" style="color: #fca5a5; font-size: 0.85rem;"><i class="fa-solid fa-user-xmark"></i> Sin Club / No Renovado</span>
              </div>
            </div>
          </div>
        `).join('');
      } else {
        nonRenewedContainer.style.display = 'none';
      }
    }
  }
}

function loadMoreSearchResults() {
  currentSearchPageSize += 24;
  filterPlayersDatabase(false);
}

function loadAllSearchResults(total) {
  currentSearchPageSize = total;
  filterPlayersDatabase(false);
}

function resetPlayerSearchFilters() {
  const queryInput = document.getElementById('player-search-input');
  const posFilter = document.getElementById('player-search-pos-filter');
  const teamFilter = document.getElementById('player-search-team-filter');
  const cardTypeFilter = document.getElementById('player-search-card-type-filter');
  const sortFilter = document.getElementById('player-search-sort-filter');

  if (queryInput) queryInput.value = '';
  if (posFilter) posFilter.value = '';
  if (teamFilter) teamFilter.value = '';
  if (cardTypeFilter) cardTypeFilter.value = '';
  if (sortFilter) sortFilter.value = 'name_asc';

  filterPlayersDatabase();
}

// --- MERCADO DE FICHAJES ENGINE ---

function initMarketUI() {
  const sel = document.getElementById('market-team-select');
  if (!sel) return;
  if (lmiData && lmiData.teams) {
    const activeTeams = lmiData.teams.filter(t => !t.hidden);
    sel.innerHTML = activeTeams.map(t => `<option value="${t.id}">${t.name}</option>`).join('');
  }
}

function switchMarketTab(tabId) {
  // Update buttons
  document.querySelectorAll('.market-tabs .btn-tab').forEach(btn => btn.classList.remove('active'));
  const activeBtn = document.getElementById(`btn-tab-${tabId}`);
  if (activeBtn) activeBtn.classList.add('active');

  // Update tabs visibility
  document.querySelectorAll('.market-tab-content').forEach(content => {
    content.classList.remove('active');
    content.style.display = 'none';
  });
  const activeContent = document.getElementById(`market-tab-${tabId}`);
  if (activeContent) {
    activeContent.classList.add('active');
    activeContent.style.display = 'block';
  }
}

function renderMercado() {
  const movements = lmiData.marketMovements || [];

  // 1. Calculate and render general stats
  let totalInvested = 0;
  let recordTransfer = { player: 'Ninguno', price: 0, dest: '' };
  const activeLoansCount = (lmiData.players || []).filter(p => p.isLoaned && p.teamId).length;

  movements.forEach(m => {
    const isFichaje = m.type.toLowerCase().includes('fichaje') || m.type.toLowerCase().includes('compra') || m.type.toLowerCase().includes('venta');
    const isPrestamoCosto = m.type.toLowerCase().includes('costo');

    if (isFichaje || isPrestamoCosto) {
      totalInvested += m.price || 0;
    }

    if (isFichaje && m.price > recordTransfer.price) {
      recordTransfer = { player: m.player, price: m.price, dest: m.toTeamName || 'Liga' };
    }

    // Current loans come from player state; historical movements remain in the ledger.
  });

  const statsRow = document.getElementById('market-stats-row');
  if (statsRow) {
    statsRow.innerHTML = `
      <div class="market-stat-card">
        <div class="market-stat-icon" style="background: rgba(0, 51, 160, 0.12); color: var(--lmi-blue);">
          <i class="fa-solid fa-people-arrows"></i>
        </div>
        <div class="market-stat-info">
          <span class="market-stat-label">Préstamos Activos</span>
          <span class="market-stat-value">${activeLoansCount} Jugadores</span>
        </div>
      </div>
    `;
  }

  // 2. Select initial team if empty
  const sel = document.getElementById('market-team-select');
  if (sel) {
    if (!sel.value && lmiData.teams && lmiData.teams.length > 0) {
      sel.value = lmiData.teams[0].id;
    }
    loadMarketForTeam(sel.value);
  }

  // 3. Render list tabs
  renderMarketRecords();
  renderMarketPrestamos();
  switchMarketTab('prestamos');
}

function getMovementBadge(type) {
  const norm = type.toLowerCase();
  let badgeClass = 'badge-fichaje';
  if (norm.includes('intercambio')) badgeClass = 'badge-intercambio';
  else if (norm.includes('costo')) badgeClass = 'badge-prestamo-costo';
  else if (norm.includes('préstamo') || norm.includes('prestamo')) badgeClass = 'badge-prestamo';
  else if (norm.includes('regreso')) badgeClass = 'badge-regreso';
  else if (norm.includes('baja') || norm.includes('no renov')) badgeClass = 'badge-baja';

  return `<span class="badge-movement ${badgeClass}">${type}</span>`;
}

function renderTeamWithLogo(teamId, teamName) {
  if (!teamName) return '<span style="color: var(--text-muted); font-style: italic;">Sin Equipo</span>';
  if (!teamId) return `<span style="color: var(--text-muted); font-weight: 500;">${teamName}</span>`;

  const team = lmiData.teams.find(t => t.id === teamId);
  if (team) {
    return `
      <div style="display: flex; align-items: center; gap: 0.5rem;">
        <img src="${team.logo}" alt="${team.name}" style="width: 20px; height: 20px; object-fit: contain;">
        <span style="font-weight: 600;">${team.name}</span>
      </div>
    `;
  }
  return `<span style="color: var(--text-muted); font-weight: 500;">${teamName}</span>`;
}

function loadMarketForTeam(teamId) {
  if (!teamId) return;
  const movements = lmiData.marketMovements || [];

  // Altas: where destination team matches teamId
  const altas = movements.filter(m => m.toTeamId === teamId);
  // Bajas: where origin team matches teamId
  const bajas = movements.filter(m => m.fromTeamId === teamId);

  // Update counts
  const altasBadge = document.getElementById('altas-count-badge');
  const bajasBadge = document.getElementById('bajas-count-badge');
  if (altasBadge) altasBadge.innerText = altas.length;
  if (bajasBadge) bajasBadge.innerText = bajas.length;

  // Altas table rendering
  const altasTbody = document.getElementById('market-altas-tbody');
  if (altasTbody) {
    if (altas.length === 0) {
      altasTbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">Sin altas registradas.</td></tr>`;
    } else {
      altasTbody.innerHTML = altas.map(m => {
        const seasonsText = m.seasons ? ` (${m.seasons} Temp.)` : '';
        const priceVal = m.price == null ? 'Sin conciliar' : m.price > 0 ? `$${m.price.toFixed(1)}M USD` : 'Gratis';
        let displayType = m.type;
        if (displayType.toLowerCase() === 'venta') {
          displayType = 'Compra';
        }
        return `
          <tr>
            <td><strong style="color: var(--text-primary);">${m.player}</strong></td>
            <td>${getMovementBadge(displayType)}</td>
            <td>${renderTeamWithLogo(m.fromTeamId, m.fromTeamName)}</td>
            <td style="text-align: right; font-weight: 700; color: var(--lmi-green);">${priceVal}${seasonsText}</td>
          </tr>
        `;
      }).join('');
    }
  }

  // Bajas table rendering
  const bajasTbody = document.getElementById('market-bajas-tbody');
  if (bajasTbody) {
    if (bajas.length === 0) {
      bajasTbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">Sin bajas registradas.</td></tr>`;
    } else {
      bajasTbody.innerHTML = bajas.map(m => {
        const priceVal = m.price == null ? 'Sin conciliar' : m.price > 0 ? `$${m.price.toFixed(1)}M USD` : 'Gratis';
        let displayType = m.type;
        if (displayType.toLowerCase() === 'compra') {
          displayType = 'Venta';
        }
        return `
          <tr>
            <td><strong style="color: var(--text-primary);">${m.player}</strong></td>
            <td>${getMovementBadge(displayType)}</td>
            <td>${renderTeamWithLogo(m.toTeamId, m.toTeamName)}</td>
            <td style="text-align: right; font-weight: 700; color: #ef4444;">${priceVal}</td>
          </tr>
        `;
      }).join('');
    }
  }
}

function renderMarketRecords() {
  const tbody = document.getElementById('market-records-tbody');
  if (!tbody) return;

  const movements = lmiData.marketMovements || [];

  // Filter for Fichajes or Intercambios, sorted by price descending
  const records = movements
    .filter(m => {
      const typeLower = m.type.toLowerCase();
      return typeLower.includes('fichaje') || typeLower.includes('compra') || typeLower.includes('intercambio') || typeLower.includes('venta');
    })
    .sort((a, b) => (b.price || 0) - (a.price || 0));

  if (records.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 2rem;">No hay transferencias registradas en esta categoría.</td></tr>`;
    return;
  }

  tbody.innerHTML = records.map((m, idx) => {
    const isTop3 = idx < 3;
    const rankStyle = isTop3 ? 'font-weight: 800; color: var(--neon-gold); font-size: 1.1rem;' : 'color: var(--text-dim);';
    const rowBg = isTop3 ? 'background: rgba(255, 209, 0, 0.03);' : '';

    return `
      <tr style="${rowBg}">
        <td style="text-align: center; ${rankStyle}">#${idx + 1}</td>
        <td><strong style="color: var(--text-primary);">${m.player}</strong></td>
        <td>${renderTeamWithLogo(m.fromTeamId, m.fromTeamName)}</td>
        <td style="text-align: center; color: var(--text-muted); font-size: 0.8rem;"><i class="fa-solid fa-arrow-right"></i></td>
        <td>${renderTeamWithLogo(m.toTeamId, m.toTeamName)}</td>
        <td style="text-align: right; font-family: var(--font-heading); font-weight: 800; color: var(--lmi-green); font-size: 1.05rem;">
          ${m.price == null ? 'Sin conciliar' : `$${m.price.toFixed(1)}M USD`}
        </td>
        <td style="font-size: 0.8rem; color: var(--text-muted); font-style: italic;">
          ${m.details || '-'}
        </td>
      </tr>
    `;
  }).join('');
}

function renderMarketPrestamos() {
  const tbody = document.getElementById('market-prestamos-tbody');
  if (!tbody) return;

  const movements = lmiData.marketMovements || [];
  const prestamos = (lmiData.players || []).filter(p => p.isLoaned && p.teamId).map(p => {
    const match = movements.find(m => (m.playerId === p.id ||
      (m.player || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s*\(P\)\s*$/i, '').toLowerCase() ===
      (p.name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s*\(P\)\s*$/i, '').toLowerCase()) &&
      m.toTeamId === p.teamId && /pr[eé]stamo/i.test(m.type || ''));
    const owner = (lmiData.teams || []).find(t => t.id === p.ownerTeamId);
    const team = (lmiData.teams || []).find(t => t.id === p.teamId);
    return {
      ...(match || {}), player: p.name, fromTeamId: p.ownerTeamId || '',
      fromTeamName: owner ? owner.name : 'Propietario pendiente',
      toTeamId: p.teamId, toTeamName: team ? team.name : p.teamId,
      price: match ? match.price : null, seasons: match ? match.seasons : null,
      details: match ? match.details : 'Cesión actual; condiciones pendientes de conciliar.'
    };
  });

  if (prestamos.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 2rem;">No hay préstamos activos registrados.</td></tr>`;
    return;
  }

  tbody.innerHTML = prestamos.map(m => {
    const priceVal = m.price == null ? 'Sin conciliar' : m.price > 0 ? `$${m.price.toFixed(1)}M USD` : 'Gratis';
    const seasonsVal = m.seasons ? `${m.seasons} ${m.seasons === 1 ? 'temporada' : 'temporadas'}` : 'No especificado';

    return `
      <tr>
        <td><strong style="color: var(--text-primary);">${m.player}</strong></td>
        <td>${renderTeamWithLogo(m.fromTeamId, m.fromTeamName)}</td>
        <td style="text-align: center; color: var(--text-muted); font-size: 0.8rem;"><i class="fa-solid fa-arrow-right"></i></td>
        <td>${renderTeamWithLogo(m.toTeamId, m.toTeamName)}</td>
        <td style="text-align: center; font-weight: 700; color: var(--lmi-blue);">${seasonsVal}</td>
        <td style="text-align: right; font-weight: 700; color: var(--lmi-green);">${priceVal}</td>
        <td style="font-size: 0.8rem; color: var(--text-muted);">${m.details || '-'}</td>
      </tr>
    `;
  }).join('');
}

// Render Sala de Campeones / Trofeos
function renderSalaCampeones() {
  const container = document.getElementById('champions-gallery-grid');
  if (!container) return;

  const champions = lmiData.champions || [];

  // Torneos definidos y sus metadatos
  const tournaments = [
    {
      id: "liga",
      name: "Liga LMI",
      excelName: "Liga LMI",
      image: "Sala de campeones/Liga.png",
      icon: "fa-solid fa-trophy",
      badgeColor: "#ffd100"
    },
    {
      id: "champions",
      name: "UEFA Champions League",
      excelName: "Champions League",
      image: "Sala de campeones/Uefa Champions League.png",
      icon: "fa-solid fa-star",
      badgeColor: "#0033a0"
    },
    {
      id: "copa",
      name: "Copa Estelar",
      excelName: "Copa Estelar",
      image: "Sala de campeones/Copa estelar.png",
      icon: "fa-solid fa-circle-nodes",
      badgeColor: "#7c3aed"
    }
  ];

  let html = "";

  tournaments.forEach(t => {
    // Filter and sort winners for this tournament
    const winners = champions
      .filter(c => c.torneo.toLowerCase().includes(t.id) || c.torneo.toLowerCase().includes(t.excelName.toLowerCase()))
      .sort((a, b) => b.cantidad - a.cantidad);

    let listHtml = "";
    if (winners.length === 0) {
      listHtml = `<li class="champion-item" style="justify-content: center;"><span class="champion-name" style="color: var(--text-muted);">Aún no hay campeones registrados</span></li>`;
    } else {
      winners.forEach((w, index) => {
        let medal = "";
        if (index === 0) medal = "🥇";
        else if (index === 1) medal = "🥈";
        else if (index === 2) medal = "🥉";
        else medal = "👑";

        let trophiesStr = "";
        for (let i = 0; i < w.cantidad; i++) {
          trophiesStr += "🏆";
        }

        const cleanName = (w.ganador || '').replace(/^@+/, '').trim();
        listHtml += `
          <li class="champion-item">
            <div class="champion-rank">
              <span class="champion-badge-icon">${medal}</span>
              <span class="champion-name">${cleanName}</span>
            </div>
            <div class="champion-trophies-container">
              <span class="champion-trophies-emojis">${trophiesStr}</span>
              <span class="trophy-badge">${w.cantidad} ${w.cantidad === 1 ? 'Título' : 'Títulos'}</span>
            </div>
          </li>
        `;
      });
    }

    html += `
      <div class="tournament-card">
        <div class="tournament-image-wrapper">
          <img src="${t.image}" alt="${t.name}" class="tournament-header-image">
          <div class="tournament-image-overlay"></div>
        </div>
        <div class="tournament-body">
          <h2 class="tournament-title"><i class="${t.icon}" style="color: ${t.badgeColor}"></i> ${t.name}</h2>
          <ul class="champion-list">
            ${listHtml}
          </ul>
        </div>
      </div>
    `;
  });

  container.innerHTML = html;
}

// ==========================================
// BALÓN DE ORO - GALERÍA DE GANADORES LMI
// ==========================================

function initBalonOro() {
  populateBalonSeasonFilter();
}

function populateBalonSeasonFilter() {
  const filterSelect = document.getElementById('balon-season-filter');
  if (!filterSelect) return;

  const currentVal = filterSelect.value || 'all';
  const winners = lmiData.balonOro || [];
  const seasons = Array.from(new Set(winners.map(w => w.season))).filter(Boolean);

  filterSelect.innerHTML = `
    <option value="all">Todas las Temporadas (${winners.length})</option>
    ${seasons.map(s => {
    const count = winners.filter(w => w.season === s).length;
    return `<option value="${s}" ${s === currentVal ? 'selected' : ''}>${s} (${count})</option>`;
  }).join('')}
  `;
}

function renderBalonOro() {
  const container = document.getElementById('balon-oro-gallery-grid');
  if (!container) return;

  populateBalonSeasonFilter();

  const seasonFilter = document.getElementById('balon-season-filter')?.value || 'all';
  let winners = lmiData.balonOro || [];

  if (seasonFilter !== 'all') {
    winners = winners.filter(w => (w.season || '').toLowerCase() === seasonFilter.toLowerCase());
  }

  if (winners.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 4rem 1.5rem; background: var(--bg-card); border-radius: var(--radius-lg); border: 1px dashed rgba(255,209,0,0.3);">
        <i class="fa-solid fa-award" style="font-size: 3.5rem; color: #ffd100; margin-bottom: 1rem; opacity: 0.8;"></i>
        <h3 style="font-family: var(--font-heading); color: var(--text-primary); margin-bottom: 0.5rem;">No se encontraron ganadores</h3>
        <p style="color: var(--text-muted); max-width: 420px; margin: 0 auto;">No hay registros de Balón de Oro disponibles para la temporada seleccionada.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = winners.map(w => {
    const goalsPill = (w.goals !== undefined && w.goals !== null && w.goals > 0)
      ? `<span class="balon-stat-pill"><i class="fa-solid fa-futbol"></i> <strong>${w.goals}</strong> Goles</span>`
      : '';
    const assistsPill = (w.assists !== undefined && w.assists !== null && w.assists > 0)
      ? `<span class="balon-stat-pill"><i class="fa-solid fa-shoe-prints"></i> <strong>${w.assists}</strong> Asist.</span>`
      : '';
    const trophiesBox = w.trophies
      ? `<div class="balon-trophies-box"><i class="fa-solid fa-trophy"></i> <span>${w.trophies}</span></div>`
      : '';
    const descText = w.description
      ? `<p class="balon-card-desc">${w.description}</p>`
      : '';

    const imgSrc = w.image || 'Sala de campeones/Balon de oro/trofeo_balon_oro.jpg';
    const teamLogoHtml = w.teamLogo
      ? `<img src="${w.teamLogo}" alt="${w.team || ''}" class="balon-club-logo" onerror="this.style.display='none'">`
      : '<i class="fa-solid fa-shield-halved" style="color: var(--text-muted); font-size: 0.9rem;"></i>';

    return `
      <div class="balon-card" id="bdo-card-${w.id}" onclick="openBalonOroLightbox('${w.id}')" title="Haz clic para ver detalles y foto completa">
        <div class="balon-card-img-wrapper">
          <img src="${imgSrc}" alt="${w.player}" class="balon-card-img" onerror="this.onerror=null;this.src='Sala de campeones/Balon de oro/trofeo_balon_oro.jpg'">
          <div class="balon-img-overlay"></div>
          <span class="balon-season-badge-tag"><i class="fa-solid fa-crown"></i> ${w.season || 'Edición LMI'}</span>
          <div class="balon-zoom-hint" title="Ver detalles"><i class="fa-solid fa-expand"></i></div>
        </div>
        <div class="balon-card-body">
          <div class="balon-card-title-group">
            <span class="balon-player-name">${w.player}</span>
            <div class="balon-card-club-row">
              ${teamLogoHtml}
              <strong>${w.team || 'Club LMI'}</strong>
              <span style="color: var(--text-muted);">•</span>
              <span class="balon-manager-tag"><i class="fa-solid fa-user-tie"></i> DT: ${w.manager || '-'}</span>
            </div>
          </div>

          ${(goalsPill || assistsPill) ? `<div class="balon-stats-row">${goalsPill}${assistsPill}</div>` : ''}
          ${trophiesBox}
          ${descText}

          <div class="balon-card-hint">
            <i class="fa-solid fa-circle-info"></i> Toca la tarjeta para ver en grande
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function filterBalonOro() {
  renderBalonOro();
}

function openBalonOroLightbox(id) {
  const winner = (lmiData.balonOro || []).find(w => String(w.id) === String(id));
  if (!winner) return;

  const modal = document.getElementById('balon-oro-lightbox');
  if (!modal) return;

  document.getElementById('bdo-lightbox-img').src = winner.image || 'Sala de campeones/Balon de oro/trofeo_balon_oro.jpg';
  document.getElementById('bdo-lightbox-season').textContent = winner.season || 'Edición Especial';
  document.getElementById('bdo-lightbox-player').textContent = winner.player;
  document.getElementById('bdo-lightbox-club-name').textContent = winner.team || 'LMI';
  document.getElementById('bdo-lightbox-manager').textContent = winner.manager || '-';

  const logoEl = document.getElementById('bdo-lightbox-club-logo');
  if (winner.teamLogo) {
    logoEl.src = winner.teamLogo;
    logoEl.style.display = 'inline-block';
  } else {
    logoEl.style.display = 'none';
  }

  // Stats
  const statsBox = document.getElementById('bdo-lightbox-stats');
  let statsHtml = '';
  if (winner.goals !== undefined && winner.goals !== null) {
    statsHtml += `<span class="balon-stat-pill" style="font-size: 0.88rem; padding: 0.4rem 0.85rem;"><i class="fa-solid fa-futbol"></i> <strong>${winner.goals}</strong> Goles</span>`;
  }
  if (winner.assists !== undefined && winner.assists !== null) {
    statsHtml += `<span class="balon-stat-pill" style="font-size: 0.88rem; padding: 0.4rem 0.85rem;"><i class="fa-solid fa-shoe-prints"></i> <strong>${winner.assists}</strong> Asistencias</span>`;
  }
  statsBox.innerHTML = statsHtml;

  // Trophies
  const trophiesBox = document.getElementById('bdo-lightbox-trophies-box');
  if (winner.trophies) {
    document.getElementById('bdo-lightbox-trophies').textContent = winner.trophies;
    trophiesBox.style.display = 'block';
  } else {
    trophiesBox.style.display = 'none';
  }

  // Description
  document.getElementById('bdo-lightbox-desc').textContent = winner.description || 'Máximo galardón individual entregado por su destacado desempeño en la temporada.';

  modal.style.display = 'flex';
}

function closeBalonOroLightbox() {
  const modal = document.getElementById('balon-oro-lightbox');
  if (modal) modal.style.display = 'none';
}

// Make functions globally available
window.switchMarketTab = switchMarketTab;
window.loadMarketForTeam = loadMarketForTeam;
window.renderSalaCampeones = renderSalaCampeones;
window.renderBalonOro = renderBalonOro;
window.filterBalonOro = filterBalonOro;
window.openBalonOroLightbox = openBalonOroLightbox;
window.closeBalonOroLightbox = closeBalonOroLightbox;

// ==========================================
// SECCIÓN POSICIONES Y FIXTURE (ORO & PLATA)
// ==========================================

var currentWebDivision = 'oro';

function championsParticipantCount() {
  const groups = Object.values(lmiData?.championsGroups || {});
  return groups.length ? new Set(groups.flatMap(g => g.teams || [])).size : (lmiData?.teams || []).filter(t => !t.hidden && t.division !== 'inactivo').length;
}

function updateChampionsFormatLabels() {
  const groups = Object.values(lmiData?.championsGroups || {});
  const rounds = lmiData?.fixtures?.champions || [];
  const count = championsParticipantCount();
  const sizes = {};
  groups.forEach(g => { const size = (g.teams || []).length; sizes[size] = (sizes[size] || 0) + 1; });
  const description = Object.entries(sizes).map(([size, n]) => `${n} ${n === 1 ? 'grupo' : 'grupos'} de ${size} clubes`).join(' y ');
  const isTwelve = championsTwelveActive();
  const labels = {
    'champions-qualification-description': isTwelve ? 'Clasifican los dos primeros de cada grupo: 12 clubes. Sin mejores terceros.' : 'Clasifican los dos primeros de cada grupo (12) y los cuatro mejores terceros (4): 16 clubes.',
    'champions-playoffs-description': isTwelve ? '12 clasificados: cuatro mejores líderes a cuartos y ocho clubes a la ronda previa. Después, cuartos, semifinales y final a partido único.' : 'Eliminatorias de los 16 clubes clasificados a octavos.',
    'champions-web-subtitle': isTwelve ? 'FASE 2 · ELIMINATORIAS (12 CLASIFICADOS)' : 'CUADRO OFICIAL DE ELIMINATORIAS (16 CLUBES)',
    'champions-format-tag': `Fase de Grupos Oficial • ${count} Clubes`,
    'champions-format-description': `${description} (Total: ${count} equipos).${lmiData.championsQualificationConfig?.finalOnlyPair?.length === 2 ? ' ' + lmiData.championsQualificationConfig.finalOnlyPair.map(id => lmiData.teams.find(t => t.id === id)?.name || id).join(' y ') + ' solo podrán enfrentarse en la final si ambos clasifican y avanzan.' : ''}`,
    'champions-format-count': `${count} CLUBES • ${groups.length} GRUPOS`,
    'champions-rounds-count': String(rounds.length),
    'champions-fixture-description': `Consulta los ${rounds.reduce((n, r) => n + (r.matches || []).length, 0)} enfrentamientos oficiales distribuidos en ${rounds.length} fechas.`
  };
  Object.entries(labels).forEach(([id, text]) => { const el = document.getElementById(id); if (el) el.textContent = text; });
  const filter=document.getElementById('champions-phase-filter-web');
  if(filter){for(const option of filter.options){if(option.value==='octavos'){option.hidden=isTwelve;option.disabled=isTwelve;}if(option.value==='all')option.textContent=isTwelve?'Todas las fases · 12 clasificados':'Todas las fases';}
    if(isTwelve&&!filter.querySelector('option[value="previa"]'))filter.add(new Option('Ronda previa (8 clubes)','previa'),1);
    if(isTwelve&&filter.value==='octavos')filter.value='all';
  }
  updateChampionsStageControls(currentChampionsSubTab);

}

function updateDynamicClubsCounts() {
  updateChampionsFormatLabels();
  if (!lmiData || !lmiData.teams) return;
  const oroCount = lmiData.teams.filter(t => (t.division || 'oro') === 'oro' && !t.hidden).length;
  const plataCount = lmiData.teams.filter(t => t.division === 'plata' && !t.hidden && (!!lmiData.seasonConfig || t.id !== 'vascodagama')).length;
  const championsCount = championsParticipantCount();
  const estelarCount = lmiData.teams.filter(t => !t.hidden && t.division !== 'inactivo').length;
  const totalCount = estelarCount;

  // Header division bar
  const lblBarOro = document.getElementById('lbl-bar-count-oro');
  if (lblBarOro) lblBarOro.textContent = oroCount;

  const lblBarPlata = document.getElementById('lbl-bar-count-plata');
  if (lblBarPlata) lblBarPlata.textContent = plataCount;

  const lblBarTotal = document.getElementById('lbl-bar-count-total');
  if (lblBarTotal) lblBarTotal.textContent = totalCount;

  // Posiciones tabs
  const lblTabOro = document.getElementById('lbl-tab-count-oro');
  if (lblTabOro) lblTabOro.textContent = oroCount;

  const lblTabPlata = document.getElementById('lbl-tab-count-plata');
  if (lblTabPlata) lblTabPlata.textContent = plataCount;

  const lblTabChampions = document.getElementById('lbl-tab-count-champions');
  if (lblTabChampions) lblTabChampions.textContent = championsCount;

  const lblTabEstelar = document.getElementById('lbl-tab-count-estelar');
  if (lblTabEstelar) lblTabEstelar.textContent = estelarCount;

  // Standings badge
  const badgeEl = document.getElementById('lbl-web-division-badge');
  if (badgeEl) {
    let currentCount = oroCount;
    if (currentWebDivision === 'plata') currentCount = plataCount;
    else if (currentWebDivision === 'champions') currentCount = championsCount;
    else if (currentWebDivision === 'estelar') currentCount = estelarCount;
    badgeEl.textContent = `${currentCount} CLUBES`;
  }
}

function initWebPosiciones() {
  updateDynamicClubsCounts();
  switchWebDivision(currentWebDivision);
}

function renderWebPosiciones() {
  updateDynamicClubsCounts();
  if (currentWebDivision === 'estelar') {
    renderBracket('copa-estelar-bracket-pos', lmiData.copaEstelarMatches);
    renderBracket('copa-estelar-bracket', lmiData.copaEstelarMatches);
  } else if (currentWebDivision === 'champions') {
    renderWebChampionsView();
  } else {
    renderWebStandings();
    populateWebJornadas();
  }
}

function switchWebDivision(div) {
  if (LMISeason.unified(lmiData) && div === 'plata') div = 'oro';
  currentWebDivision = div;

  const tabOro = document.getElementById('tab-web-oro');
  const tabPlata = document.getElementById('tab-web-plata');
  const tabChampions = document.getElementById('tab-web-champions');
  const tabEstelar = document.getElementById('tab-web-estelar');
  if (tabPlata) tabPlata.style.display = LMISeason.unified(lmiData) ? 'none' : '';

  const titleEl = document.getElementById('web-standings-card-title');
  const badgeEl = document.getElementById('lbl-web-division-badge');

  const standingsCard = document.getElementById('web-standings-card');
  const jornadasCard = document.getElementById('web-jornadas-card');
  const estelarContainer = document.getElementById('web-copa-estelar-container');

  const oroCount = (lmiData && lmiData.teams) ? lmiData.teams.filter(t => (t.division || 'oro') === 'oro' && !t.hidden).length : 11;
  const plataCount = (lmiData && lmiData.teams) ? lmiData.teams.filter(t => t.division === 'plata' && !t.hidden && (!!lmiData.seasonConfig || t.id !== 'vascodagama')).length : 13;
  const championsCount = championsParticipantCount();

  const tabsConfig = [
    { el: tabOro, id: 'oro', bg: '#fef3c7', border: '#d97706', color: '#92400e', shadow: '0 2px 8px rgba(217, 119, 6, 0.2)' },
    { el: tabPlata, id: 'plata', bg: '#e2e8f0', border: '#475569', color: '#0f172a', shadow: '0 2px 8px rgba(71, 85, 105, 0.2)' },
    { el: tabChampions, id: 'champions', bg: '#e0f2fe', border: '#0284c7', color: '#0369a1', shadow: '0 2px 8px rgba(2, 132, 199, 0.25)' },
    { el: tabEstelar, id: 'estelar', bg: '#f3e8ff', border: '#9333ea', color: '#6b21a8', shadow: '0 2px 8px rgba(147, 51, 234, 0.25)' }
  ];

  tabsConfig.forEach(t => {
    if (!t.el) return;
    if (t.id === div) {
      t.el.classList.add('active');
      t.el.style.background = t.bg;
      t.el.style.borderColor = t.border;
      t.el.style.color = t.color;
      t.el.style.boxShadow = t.shadow;
    } else {
      t.el.classList.remove('active');
      t.el.style.background = '#ffffff';
      t.el.style.borderColor = '#cbd5e1';
      t.el.style.color = '#334155';
      t.el.style.boxShadow = 'none';
    }
  });

  const championsContainer = document.getElementById('web-champions-container');

  if (div === 'estelar') {
    if (standingsCard) standingsCard.style.display = 'none';
    if (jornadasCard) jornadasCard.style.display = 'none';
    if (championsContainer) championsContainer.style.display = 'none';
    if (estelarContainer) estelarContainer.style.display = 'block';
    renderBracket('copa-estelar-bracket-pos', lmiData.copaEstelarMatches);
    renderBracket('copa-estelar-bracket', lmiData.copaEstelarMatches);
    updateDynamicClubsCounts();
    return;
  }

  if (div === 'champions') {
    if (standingsCard) standingsCard.style.display = 'none';
    if (jornadasCard) jornadasCard.style.display = 'none';
    if (championsContainer) championsContainer.style.display = 'block';
    if (estelarContainer) estelarContainer.style.display = 'none';
    renderWebChampionsView();
    updateDynamicClubsCounts();
    return;
  } else {
    // Div is 'oro' or 'plata'
    if (standingsCard) standingsCard.style.display = 'block';
    if (jornadasCard) jornadasCard.style.display = 'block';
    if (championsContainer) championsContainer.style.display = 'none';
    if (estelarContainer) estelarContainer.style.display = 'none';
  }

  if (titleEl) {
    if (div === 'oro') {
      titleEl.innerHTML = `<i class="fa-solid fa-table-list" style="color: #b45309;"></i> Tabla de Posiciones Tradicional &bull; ${LMISeason.division(lmiData, 'oro')}`;
    } else if (div === 'plata') {
      titleEl.innerHTML = `<i class="fa-solid fa-table-list" style="color: #475569;"></i> Tabla de Posiciones Tradicional &bull; División Plata`;
    } else if (div === 'champions') {
      titleEl.innerHTML = `<i class="fa-solid fa-star" style="color: #0284c7;"></i> Tabla de Posiciones Oficial &bull; UEFA Champions League`;
    }
  }

  if (badgeEl) {
    if (div === 'oro') {
      badgeEl.textContent = `${oroCount} CLUBES`;
      badgeEl.style.color = '#92400e';
      badgeEl.style.borderColor = '#d97706';
      badgeEl.style.background = '#fef3c7';
    } else if (div === 'plata') {
      badgeEl.textContent = `${plataCount} CLUBES`;
      badgeEl.style.color = '#0f172a';
      badgeEl.style.borderColor = '#64748b';
      badgeEl.style.background = '#f1f5f9';
    } else if (div === 'champions') {
      badgeEl.textContent = `${championsCount} CLUBES`;
      badgeEl.style.color = '#0369a1';
      badgeEl.style.borderColor = '#0284c7';
      badgeEl.style.background = '#e0f2fe';
    }
  }

  updateDynamicClubsCounts();
  renderWebStandings();
  populateWebJornadas();
}

function calculateStandings(division) {
  if (!lmiData || !lmiData.teams) return [];

  let divTeams = [];
  if (division === 'champions') {
    divTeams = lmiData.teams.filter(t => !t.hidden && t.division !== 'inactivo' && (!!lmiData.seasonConfig || t.id !== 'vascodagama'));
  } else if (division === 'plata') {
    divTeams = lmiData.teams.filter(t => (t.division || 'oro') === 'plata' && !t.hidden && (!!lmiData.seasonConfig || t.id !== 'vascodagama'));
  } else {
    divTeams = lmiData.teams.filter(t => (t.division || 'oro') === division && !t.hidden);
  }

  const stats = {};
  divTeams.forEach(t => {
    stats[t.id] = {
      team: t,
      pj: 0,
      g: 0,
      e: 0,
      p: 0,
      gf: 0,
      gc: 0,
      dg: 0,
      pts: 0
    };
  });

  const rounds = (lmiData.fixtures && lmiData.fixtures[division]) || [];
  rounds.forEach(r => {
    const matches = r.matches || [];
    matches.forEach(m => {
      if (m.played && m.score1 !== null && m.score2 !== null) {
        // Partido anulado: cuenta como jugado para ambos pero sin puntos ni goles
        if (m.annulled) {
          if (stats[m.team1Id]) stats[m.team1Id].pj++;
          if (stats[m.team2Id]) stats[m.team2Id].pj++;
          return;
        }

        const s1 = parseInt(m.score1, 10);
        const s2 = parseInt(m.score2, 10);
        if (isNaN(s1) || isNaN(s2)) return;

        if (stats[m.team1Id]) {
          stats[m.team1Id].pj++;
          stats[m.team1Id].gf += s1;
          stats[m.team1Id].gc += s2;
          if (s1 > s2) {
            stats[m.team1Id].g++;
            stats[m.team1Id].pts += 3;
          } else if (s1 === s2) {
            stats[m.team1Id].e++;
            stats[m.team1Id].pts += 1;
          } else {
            stats[m.team1Id].p++;
          }
        }

        if (stats[m.team2Id]) {
          stats[m.team2Id].pj++;
          stats[m.team2Id].gf += s2;
          stats[m.team2Id].gc += s1;
          if (s2 > s1) {
            stats[m.team2Id].g++;
            stats[m.team2Id].pts += 3;
          } else if (s1 === s2) {
            stats[m.team2Id].e++;
            stats[m.team2Id].pts += 1;
          } else {
            stats[m.team2Id].p++;
          }
        }
      }
    });
  });

  const list = Object.values(stats);
  list.forEach(item => {
    item.dg = item.gf - item.gc;
  });

  // Sort by PTS desc, DG desc, GF desc, Name asc
  list.sort((a, b) => {
      const bajas = Number(LMISeason.baja(lmiData, a.team.id)) - Number(LMISeason.baja(lmiData, b.team.id));
      if (['oro','plata'].includes(division)) { if (bajas) return bajas; }
    if (b.pts !== a.pts) return b.pts - a.pts;
    if (b.dg !== a.dg) return b.dg - a.dg;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return (a.team.name || '').localeCompare(b.team.name || '');
  });

  return list;
}

function renderWebStandings() {
  const tbody = document.getElementById('web-standings-tbody');
  const legendEl = document.getElementById('web-standings-legend');
  if (!tbody) return;

  const standings = calculateStandings(currentWebDivision);
  if (standings.length === 0) {
    tbody.innerHTML = `<tr><td colspan="10" style="text-align: center; padding: 2rem; color: var(--text-muted);">No hay clubes participantes configurados.</td></tr>`;
    if (legendEl) legendEl.innerHTML = '';
    return;
  }

  const isOro = currentWebDivision === 'oro';
  const isChampions = currentWebDivision === 'champions';
  const totalTeams = standings.length;

  tbody.innerHTML = standings.map((item, idx) => {
    const pos = idx + 1;
    let posBadge = '';
    let rowBorderLeft = '4px solid transparent';
    let rowBg = 'transparent';

    if (isChampions) {
      if (pos === 1) {
        // 1° Líder de Liga & Clasificado a Cuartos
        posBadge = `<span style="display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; font-weight:900; font-size:0.85rem; background:linear-gradient(135deg, #ffd700, #b8860b); color:#000; box-shadow:0 0 12px rgba(255,215,0,0.6);" title="1° Líder de Liga & Clasificado a Cuartos de Final">1</span>`;
        rowBorderLeft = '4px solid #ffd700';
        rowBg = 'rgba(255, 215, 0, 0.04)';
      } else if (pos >= 2 && pos <= 8) {
        // 2° al 8°: Clasificación a Cuartos de Final (Azul/Cian)
        posBadge = `<span style="display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; font-weight:800; font-size:0.85rem; background:rgba(2, 132, 199, 0.25); border:1px solid #0284c7; color:#38bdf8; box-shadow:0 0 8px rgba(2, 132, 199, 0.25);" title="Clasificado a Cuartos de Final (Top 8)">${pos}</span>`;
        rowBorderLeft = '4px solid #0284c7';
        rowBg = 'rgba(2, 132, 199, 0.04)';
      } else {
        posBadge = `<span style="display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; font-weight:700; font-size:0.85rem; background:rgba(255,255,255,0.06); color:var(--text-muted);">${pos}</span>`;
      }
    } else if (isOro) {
      if (pos === 1) {
        // 1° Campeón
        posBadge = `<span style="display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; font-weight:900; font-size:0.85rem; background:linear-gradient(135deg, #ffd700, #b8860b); color:#000; box-shadow:0 0 12px rgba(255,215,0,0.6);" title="🏆 Campeón de División Oro">1</span>`;
        rowBorderLeft = '4px solid #ffd700';
        rowBg = 'rgba(255, 215, 0, 0.04)';
      } else if (!LMISeason.unified(lmiData) && pos >= totalTeams - 1) {
        // Últimos 2: Descenso directo (Rojo)
        posBadge = `<span style="display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; font-weight:800; font-size:0.85rem; background:rgba(239, 68, 68, 0.25); border:1px solid #ef4444; color:#f87171; box-shadow:0 0 8px rgba(239, 68, 68, 0.25);" title="Descenso Directo">${pos}</span>`;
        rowBorderLeft = '4px solid #ef4444';
        rowBg = 'rgba(239, 68, 68, 0.04)';
      } else if (!LMISeason.unified(lmiData) && pos === totalTeams - 2) {
        // 3er último (antepenúltimo): Repechaje de permanencia (Naranja)
        posBadge = `<span style="display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; font-weight:800; font-size:0.85rem; background:rgba(249, 115, 22, 0.25); border:1px solid #f97316; color:#fb923c; box-shadow:0 0 8px rgba(249, 115, 22, 0.25);" title="Repechaje de Permanencia">${pos}</span>`;
        rowBorderLeft = '4px solid #f97316';
        rowBg = 'rgba(249, 115, 22, 0.04)';
      } else {
        posBadge = `<span style="display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; font-weight:700; font-size:0.85rem; background:rgba(255,255,255,0.06); color:var(--text-muted);">${pos}</span>`;
      }
    } else {
      // División Plata
      if (pos === 1 || pos === 2) {
        // Primeros 2: Ascenso Directo (Verde)
        posBadge = `<span style="display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; font-weight:800; font-size:0.85rem; background:rgba(16, 185, 129, 0.25); border:1px solid #10b981; color:#4ade80; box-shadow:0 0 10px rgba(16, 185, 129, 0.35);" title="Ascenso Directo a División Oro">${pos}</span>`;
        rowBorderLeft = '4px solid #10b981';
        rowBg = 'rgba(16, 185, 129, 0.04)';
      } else if (pos === 3) {
        // 3er lugar: Repechaje de ascenso (Naranja)
        posBadge = `<span style="display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; font-weight:800; font-size:0.85rem; background:rgba(249, 115, 22, 0.25); border:1px solid #f97316; color:#fb923c; box-shadow:0 0 8px rgba(249, 115, 22, 0.25);" title="Repechaje de Ascenso">${pos}</span>`;
        rowBorderLeft = '4px solid #f97316';
        rowBg = 'rgba(249, 115, 22, 0.04)';
      } else {
        posBadge = `<span style="display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; font-weight:700; font-size:0.85rem; background:rgba(255,255,255,0.06); color:var(--text-muted);">${pos}</span>`;
      }
    }

    const dgFormatted = item.dg > 0 ? `+${item.dg}` : `${item.dg}`;
    const dgColor = item.dg > 0 ? 'var(--lmi-green)' : (item.dg < 0 ? '#ef4444' : 'var(--text-muted)');

    return `
      <tr style="border-bottom: 1px solid rgba(255,255,255,0.05); border-left: ${rowBorderLeft}; background: ${rowBg}; transition: background 0.2s;" onmouseover="this.style.background='rgba(255,255,255,0.05)'" onmouseout="this.style.background='${rowBg}'">
        <td style="padding: 0.85rem 1rem; text-align: center;">${posBadge}</td>
        <td style="padding: 0.85rem 1rem; text-align: left;">
          <div style="display: flex; align-items: center; gap: 0.75rem;">
            <img src="${escapeHTML(item.team.logo)}" alt="${escapeHTML(item.team.name)}" style="width: 28px; height: 28px; object-fit: contain; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.5));" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
            <span style="font-weight: 700; font-size: 0.95rem; color: var(--text-primary);">${escapeHTML(item.team.name)}${LMISeason.baja(lmiData,item.team.id) ? ' <small style="color:#b45309;">(Baja)</small>' : ''}</span>
          </div>
        </td>
        <td style="padding: 0.85rem 0.75rem; text-align: center; font-weight: 600; color: var(--text-secondary);">${item.pj}</td>
        <td style="padding: 0.85rem 0.75rem; text-align: center; font-weight: 600; color: var(--text-primary);">${item.g}</td>
        <td style="padding: 0.85rem 0.75rem; text-align: center; font-weight: 600; color: var(--text-secondary);">${item.e}</td>
        <td style="padding: 0.85rem 0.75rem; text-align: center; font-weight: 600; color: var(--text-secondary);">${item.p}</td>
        <td style="padding: 0.85rem 0.75rem; text-align: center; font-weight: 600; color: var(--text-secondary);">${item.gf}</td>
        <td style="padding: 0.85rem 0.75rem; text-align: center; font-weight: 600; color: var(--text-secondary);">${item.gc}</td>
        <td style="padding: 0.85rem 0.75rem; text-align: center; font-weight: 700; color: ${dgColor};">${dgFormatted}</td>
        <td style="padding: 0.85rem 1rem; text-align: center; font-weight: 900; font-size: 1.05rem; color: var(--lmi-gold); background: rgba(255,209,0,0.04);">${item.pts}</td>
      </tr>
    `;
  }).join('');

  // Render legend
  if (legendEl) {
    if (isChampions) {
      legendEl.innerHTML = `
        <div style="display: flex; align-items: center; gap: 1.5rem; flex-wrap: wrap; font-size: 0.82rem; font-weight: 700; color: #94a3b8; padding: 0.4rem 0.5rem;">
          <span style="display: flex; align-items: center; gap: 0.4rem;">
            <span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: #ffd700; box-shadow: 0 0 8px rgba(255,215,0,0.7);"></span>
            <strong style="color: #ffd700;">1°</strong> Líder de Liga & Clasificado a Cuartos
          </span>
          <span style="display: flex; align-items: center; gap: 0.4rem;">
            <span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: #0284c7; box-shadow: 0 0 8px rgba(2, 132, 199, 0.7);"></span>
            <strong style="color: #38bdf8;">2° al 8°</strong> Clasificados a Cuartos de Final (Top 8)
          </span>
          <span style="display: flex; align-items: center; gap: 0.4rem;">
            <span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: #64748b;"></span>
            <strong style="color: #cbd5e1;">9° al 18°</strong> Fase Regular de Liga
          </span>
        </div>
      `;
    } else if (isOro && LMISeason.unified(lmiData)) {
      legendEl.textContent = '1° Campeón de Liga unificada';
    } else if (isOro) {
      legendEl.innerHTML = `
        <div style="display: flex; align-items: center; gap: 1.5rem; flex-wrap: wrap; font-size: 0.82rem; font-weight: 700; color: #94a3b8; padding: 0.4rem 0.5rem;">
          <span style="display: flex; align-items: center; gap: 0.4rem;">
            <span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: #ffd700; box-shadow: 0 0 8px rgba(255,215,0,0.7);"></span>
            <strong style="color: #ffd700;">1°</strong> Campeón
          </span>
          <span style="display: flex; align-items: center; gap: 0.4rem;">
            <span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: #f97316; box-shadow: 0 0 8px rgba(249,115,22,0.7);"></span>
            <strong style="color: #fb923c;">${totalTeams - 2}°</strong> Repechaje de Permanencia
          </span>
          <span style="display: flex; align-items: center; gap: 0.4rem;">
            <span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: #ef4444; box-shadow: 0 0 8px rgba(239,68,68,0.7);"></span>
            <strong style="color: #f87171;">${totalTeams - 1}° y ${totalTeams}°</strong> Descenso Directo
          </span>
        </div>
      `;
    } else {
      legendEl.innerHTML = `
        <div style="display: flex; align-items: center; gap: 1.5rem; flex-wrap: wrap; font-size: 0.82rem; font-weight: 700; color: #94a3b8; padding: 0.4rem 0.5rem;">
          <span style="display: flex; align-items: center; gap: 0.4rem;">
            <span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: #10b981; box-shadow: 0 0 8px rgba(16,185,129,0.7);"></span>
            <strong style="color: #4ade80;">1° y 2°</strong> Ascenso Directo
          </span>
          <span style="display: flex; align-items: center; gap: 0.4rem;">
            <span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: #f97316; box-shadow: 0 0 8px rgba(249,115,22,0.7);"></span>
            <strong style="color: #fb923c;">3°</strong> Repechaje de Ascenso
          </span>
        </div>
      `;
    }
  }
}

function populateWebJornadas() {
  const sel = document.getElementById('web-jornada-select');
  if (!sel) return;

  const rounds = (lmiData && lmiData.fixtures && lmiData.fixtures[currentWebDivision]) || [];
  if (rounds.length === 0) {
    sel.innerHTML = '<option value="">Sin Jornadas</option>';
    onWebJornadaSelectChange();
    return;
  }

  const prevValue = parseInt(sel.value, 10);
  sel.innerHTML = rounds.map(r => {
    const roundLabel = currentWebDivision === 'champions' ? 'Fecha' : (r.type === 'ida' ? 'Ida' : 'Vuelta');
    const restTeam = r.restingTeamId ? (lmiData.teams || []).find(t => t.id === r.restingTeamId) : null;
    const restText = restTeam ? ` • 💤 ${restTeam.name}` : '';
    return `<option value="${r.jornada}">Jornada ${r.jornada} (${roundLabel})${restText}</option>`;
  }).join('');

  const jornadas = rounds.map(r => r.jornada);
  if (prevValue && jornadas.includes(prevValue)) {
    sel.value = prevValue;
  } else {
    sel.value = jornadas[0];
  }

  onWebJornadaSelectChange();
}

function onWebJornadaSelectChange() {
  const sel = document.getElementById('web-jornada-select');
  const grid = document.getElementById('web-jornada-matches-grid');
  const subTitle = document.getElementById('web-export-sub');
  const restingContainer = document.getElementById('web-resting-container');
  const seasonBadge = document.getElementById('web-export-season');
  if (!sel || !grid) return;

  const jornadaNum = parseInt(sel.value, 10);
  if (!jornadaNum) {
    grid.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; color: var(--text-muted); padding: 2rem;">Selecciona una jornada</div>';
    if (restingContainer) restingContainer.style.display = 'none';
    return;
  }

  const rounds = (lmiData && lmiData.fixtures && lmiData.fixtures[currentWebDivision]) || [];
  const round = rounds.find(r => r.jornada === jornadaNum);
  const matches = round ? (round.matches || []) : [];

  const compTitle = currentWebDivision === 'champions' ? 'UEFA CHAMPIONS LEAGUE' : LMISeason.division(lmiData, currentWebDivision).toUpperCase();
  const roundLabel = (round && round.type === 'vuelta') ? 'VUELTA' : (currentWebDivision === 'champions' ? 'FECHA ' + jornadaNum : 'IDA');
  if (subTitle) {
    subTitle.innerHTML = `${compTitle} &bull; JORNADA ${jornadaNum} (${roundLabel})`;
    subTitle.style.color = currentWebDivision === 'champions' ? '#38bdf8' : '#facc15';
    subTitle.style.fontWeight = '900';
  }

  if (seasonBadge) {
    seasonBadge.innerHTML = `${(lmiData && lmiData.season) || 'Temporada 13'} &bull; eFootball`;
  }

  const restTeam = (round && round.restingTeamId) ? (lmiData.teams || []).find(t => t.id === round.restingTeamId) : null;
  if (restingContainer) {
    if (restTeam) {
      restingContainer.style.display = 'block';
      restingContainer.innerHTML = `
        <div style="display: flex; align-items: center; justify-content: center; gap: 0.65rem; padding: 0.6rem 1rem; background: rgba(250, 204, 21, 0.1); border: 1px dashed rgba(250, 204, 21, 0.4); border-radius: 8px;">
          <i class="fa-solid fa-bed" style="color: #facc15; font-size: 0.95rem;"></i>
          <span style="font-size: 0.85rem; color: #cbd5e1; font-weight: 600;">Descansa esta jornada:</span>
          <img src="${escapeHTML(restTeam.logo || 'Logos Equipos/default.png')}" alt="" style="width: 22px; height: 22px; object-fit: contain;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
          <strong style="color: #ffd100; font-size: 0.92rem;">${escapeHTML(restTeam.name)}</strong>
        </div>
      `;
    } else {
      restingContainer.style.display = 'none';
      restingContainer.innerHTML = '';
    }
  }

  if (matches.length === 0) {
    grid.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; color: #94a3b8; padding: 2rem; font-weight: 700;">No hay partidos para esta jornada</div>';
    return;
  }

  grid.innerHTML = matches.map((m, idx) => {
    const t1 = (lmiData.teams || []).find(t => t.id === m.team1Id) || (m.team1Id === 'feyenoordrotterdam' ? { name: 'Feyenoord Rotterdam (Baja)', logo: 'Logos Equipos/feyenoord.webp' } : { name: m.team1Id, logo: 'Logos Equipos/default.png' });
    const t2 = (lmiData.teams || []).find(t => t.id === m.team2Id) || (m.team2Id === 'feyenoordrotterdam' ? { name: 'Feyenoord Rotterdam (Baja)', logo: 'Logos Equipos/feyenoord.webp' } : { name: m.team2Id, logo: 'Logos Equipos/default.png' });

    const isPlayed = m.played && m.score1 !== null && m.score2 !== null;
    const isAnnulled = !!m.annulled;
    const scoreDisplay = isAnnulled
      ? `<span style="font-size: 1.05rem; font-weight: 900; color: #f87171; letter-spacing: 1px;">ANULADO</span>`
      : (isPlayed 
        ? `<span style="font-size: 1.45rem; font-weight: 900; color: #fde047; letter-spacing: 2px;">${m.score1} - ${m.score2}</span>`
        : `<span style="font-size: 1.15rem; font-weight: 900; color: #ffffff; letter-spacing: 2px;">VS</span>`);

    const statusPill = isAnnulled
      ? `<span style="font-size: 0.74rem; font-weight: 800; text-transform: uppercase; padding: 0.25rem 0.65rem; border-radius: 99px; background: rgba(239, 68, 68, 0.25); color: #f87171; border: 1px solid #ef4444; letter-spacing: 0.5px; text-shadow: 0 1px 2px rgba(0,0,0,0.5);">Anulado</span>`
      : (isPlayed
        ? `<span style="font-size: 0.74rem; font-weight: 800; text-transform: uppercase; padding: 0.25rem 0.65rem; border-radius: 99px; background: rgba(16, 185, 129, 0.25); color: #4ade80; border: 1px solid #10b981; letter-spacing: 0.5px; text-shadow: 0 1px 2px rgba(0,0,0,0.5);">Finalizado</span>`
        : `<span style="font-size: 0.74rem; font-weight: 800; text-transform: uppercase; padding: 0.25rem 0.65rem; border-radius: 99px; background: rgba(245, 158, 11, 0.25); color: #fde047; border: 1px solid #f59e0b; letter-spacing: 0.5px; text-shadow: 0 1px 2px rgba(0,0,0,0.5);">Pendiente</span>`);

    const statsBtn = isPlayed
      ? `<span class="card-stats-btn" title="Clic para ver estadísticas del partido"><i class="fa-solid fa-chart-column"></i> Ficha</span>`
      : '';

    return `
      <div class="web-fixture-card" onclick="openMatchDetailsModal('${currentWebDivision}', ${jornadaNum}, '${m.id}')" title="Clic para ver detalles del partido">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.65rem;">
          <span style="font-size: 0.78rem; font-weight: 700; color: #cbd5e1; display: flex; align-items: center; gap: 0.4rem;">
            <i class="fa-solid fa-futbol" style="color: #facc15;"></i> Partido #${idx + 1}
          </span>
          <div style="display: flex; align-items: center; gap: 0.45rem;">
            ${statsBtn}
            ${statusPill}
          </div>
        </div>
        
        <div style="display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 0.75rem;">
          <!-- Local -->
          <div style="display: flex; align-items: center; gap: 0.65rem; min-width: 0;">
            <img src="${escapeHTML(t1.logo)}" alt="${escapeHTML(t1.name)}" style="width: 36px; height: 36px; object-fit: contain; flex-shrink: 0; filter: drop-shadow(0 2px 5px rgba(0,0,0,0.6));" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
            <span style="font-weight: 800; font-size: 0.95rem; color: #ffffff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${escapeHTML(t1.name)}">${escapeHTML(t1.name)}</span>
          </div>

          <!-- Marcador / VS -->
          <div style="text-align: center; min-width: 68px; padding: 0.38rem 0.75rem; background: #020617; border-radius: var(--radius-sm); border: 1px solid rgba(255,255,255,0.25);">
            ${scoreDisplay}
          </div>

          <!-- Visita -->
          <div style="display: flex; align-items: center; justify-content: flex-end; gap: 0.65rem; min-width: 0;">
            <span style="font-weight: 800; font-size: 0.95rem; color: #ffffff; text-align: right; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${escapeHTML(t2.name)}">${escapeHTML(t2.name)}</span>
            <img src="${escapeHTML(t2.logo)}" alt="${escapeHTML(t2.name)}" style="width: 36px; height: 36px; object-fit: contain; flex-shrink: 0; filter: drop-shadow(0 2px 5px rgba(0,0,0,0.6));" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// Modal de Ficha Técnica / Estadísticas del Partido
function openMatchDetailsModal(division, jornadaNum, matchId) {
  const rounds = (lmiData && lmiData.fixtures && lmiData.fixtures[division]) || [];
  const round = rounds.find(r => r.jornada === jornadaNum);
  if (!round || !round.matches) return;

  const m = round.matches.find(match => match.id === matchId);
  if (!m) return;

  const t1 = (lmiData.teams || []).find(t => t.id === m.team1Id) || (m.team1Id === 'feyenoordrotterdam' ? { name: 'Feyenoord Rotterdam (Baja)', logo: 'Logos Equipos/feyenoord.webp' } : { name: m.team1Id, logo: 'Logos Equipos/default.png' });
  const t2 = (lmiData.teams || []).find(t => t.id === m.team2Id) || (m.team2Id === 'feyenoordrotterdam' ? { name: 'Feyenoord Rotterdam (Baja)', logo: 'Logos Equipos/feyenoord.webp' } : { name: m.team2Id, logo: 'Logos Equipos/default.png' });

  const isPlayed = m.played && m.score1 !== null && m.score2 !== null;

  // Badges
  const divBadge = document.getElementById('mm-badge-division');
  const jorBadge = document.getElementById('mm-badge-jornada');
  if (divBadge) divBadge.textContent = `DIVISIÓN ${division.toUpperCase()}`;
  if (jorBadge) jorBadge.textContent = `JORNADA ${jornadaNum}`;

  // Logos y Nombres
  const homeLogo = document.getElementById('mm-home-logo');
  const homeName = document.getElementById('mm-home-name');
  const awayLogo = document.getElementById('mm-away-logo');
  const awayName = document.getElementById('mm-away-name');
  if (homeLogo) homeLogo.src = t1.logo || 'Logos Equipos/default.png';
  if (homeName) homeName.textContent = t1.name;
  if (awayLogo) awayLogo.src = t2.logo || 'Logos Equipos/default.png';
  if (awayName) awayName.textContent = t2.name;

  // Marcador y estado
  const isAnnulled = !!m.annulled;
  const scoreDisp = document.getElementById('mm-score-display');
  const statusPill = document.getElementById('mm-status-pill');
  if (scoreDisp) scoreDisp.textContent = isAnnulled ? 'ANULADO (0 - 0)' : (isPlayed ? `${m.score1} - ${m.score2}` : 'VS');
  if (statusPill) {
    if (isAnnulled) {
      statusPill.textContent = 'ANULADO (0 PUNTOS)';
      statusPill.style.background = 'rgba(239, 68, 68, 0.2)';
      statusPill.style.color = '#f87171';
      statusPill.style.borderColor = '#ef4444';
    } else {
      statusPill.textContent = isPlayed ? 'FINALIZADO' : 'PENDIENTE';
      statusPill.style.background = isPlayed ? 'rgba(16, 185, 129, 0.2)' : 'rgba(245, 158, 11, 0.2)';
      statusPill.style.color = isPlayed ? '#4ade80' : '#fde047';
      statusPill.style.borderColor = isPlayed ? '#10b981' : '#f59e0b';
    }
  }

  // Eventos de Goles y Asistencias
  const gridContainer = document.getElementById('mm-grid-container');
  const homeEventsCol = document.getElementById('mm-home-events-col');
  const awayEventsCol = document.getElementById('mm-away-events-col');
  const noEventsMsg = document.getElementById('mm-no-events-msg');

  const events = m.events || [];
  const homeEvents = events.filter(e => e.teamId === m.team1Id);
  const awayEvents = events.filter(e => e.teamId === m.team2Id);

  const renderTeamEvents = (teamEvents, teamName) => {
    const goals = teamEvents.filter(e => e.type === 'gol' || e.type === 'goal');
    const assists = teamEvents.filter(e => e.type === 'asistencia' || e.type === 'assist');

    let html = '';

    // Goles
    html += `
      <div>
        <div class="match-event-section-title" style="color: #60a5fa;">
          <span>⚽ Goles</span>
        </div>
    `;
    if (goals.length > 0) {
      goals.forEach(g => {
        html += `
          <div class="match-event-item">
            <span class="match-event-item-name">${escapeHTML(g.playerName)}</span>
            ${g.count > 1 ? `<span class="match-event-count-badge">${g.count} goles</span>` : ''}
          </div>
        `;
      });
    } else {
      html += `<div class="match-modal-empty-stat">Sin goles anotados</div>`;
    }
    html += `</div>`;

    // Asistencias
    html += `
      <div>
        <div class="match-event-section-title" style="color: #f43f5e;">
          <span>🎯 Asistencias</span>
        </div>
    `;
    if (assists.length > 0) {
      assists.forEach(a => {
        html += `
          <div class="match-event-item">
            <span class="match-event-item-name">${escapeHTML(a.playerName)}</span>
            ${a.count > 1 ? `<span class="match-event-count-badge" style="background: rgba(244,63,94,0.2); color: #fb7185; border-color: rgba(244,63,94,0.4);">${a.count} asist.</span>` : ''}
          </div>
        `;
      });
    } else {
      html += `<div class="match-modal-empty-stat">Sin asistencias registradas</div>`;
    }
    html += `</div>`;

    return html;
  };

  if (isPlayed) {
    if (events.length > 0) {
      if (gridContainer) gridContainer.style.display = 'grid';
      if (noEventsMsg) noEventsMsg.style.display = 'none';
      if (homeEventsCol) homeEventsCol.innerHTML = renderTeamEvents(homeEvents, t1.name);
      if (awayEventsCol) awayEventsCol.innerHTML = renderTeamEvents(awayEvents, t2.name);
    } else {
      if (gridContainer) gridContainer.style.display = 'none';
      if (noEventsMsg) {
        noEventsMsg.style.display = 'block';
        noEventsMsg.innerHTML = '<i class="fa-solid fa-circle-info" style="color: #facc15; margin-right: 0.4rem;"></i> Partido finalizado sin desglose individual de goleadores ni asistencias.';
      }
    }
  } else {
    if (gridContainer) gridContainer.style.display = 'none';
    if (noEventsMsg) {
      noEventsMsg.style.display = 'block';
      noEventsMsg.innerHTML = '<i class="fa-solid fa-clock" style="color: #fde047; margin-right: 0.4rem;"></i> Este partido aún no ha sido disputado.';
    }
  }

  const modal = document.getElementById('match-details-modal');
  if (modal) modal.style.display = 'flex';
}

function closeMatchDetailsModal() {
  const modal = document.getElementById('match-details-modal');
  if (modal) modal.style.display = 'none';
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeMatchDetailsModal();
  }
});

// Window bindings
window.switchWebDivision = switchWebDivision;
window.renderWebStandings = renderWebStandings;
window.populateWebJornadas = populateWebJornadas;
window.onWebJornadaSelectChange = onWebJornadaSelectChange;
window.renderWebPosiciones = renderWebPosiciones;
window.openMatchDetailsModal = openMatchDetailsModal;
window.closeMatchDetailsModal = closeMatchDetailsModal;
window.switchStatsDivision = switchStatsDivision;
window.renderStats = renderStats;
window.onCopaPhaseFilterChange = onCopaPhaseFilterChange;
window.viewTournamentStats = viewTournamentStats;
window.exportCopaEstelarImage = exportCopaEstelarImage;
window.onChampionsPhaseFilterChange = onChampionsPhaseFilterChange;
window.exportChampionsImage = exportChampionsImage;





// ==========================================================================
// LMI RULETA DE LA FORTUNA - CONTROLADOR WEB (PRO)
// ==========================================================================

const RuletaApp = {
  currentDiv: 'oro',
  isSpinning: false,
  currentRotation: 0,
  lastSpinResult: null,

  sliceColorsOro: [
    '#1e293b', '#b45309', '#0f172a', '#065f46',
    '#1e293b', '#4338ca', '#0f172a', '#991b1b',
    '#1e293b', '#78350f', '#0f172a', '#581c87'
  ],

  sliceColorsPlata: [
    '#1e293b', '#334155', '#0f172a', '#065f46',
    '#1e293b', '#4338ca', '#0f172a', '#991b1b',
    '#1e293b', '#475569', '#0f172a'
  ],

  init() {
    this.populateClubSelect();
    this.renderPrizesList();
    this.drawWheel();
    this.updateCostAndLabels();
    this.bindEvents();
  },

  bindEvents() {
    const input = document.getElementById('ruleta-ticket-code');
    if (input && !input.dataset.bound) {
      input.dataset.bound = "true";
      input.addEventListener('input', (e) => this.onTicketInput(e.target.value));
    }
  },

  onTicketInput(rawVal) {
    const code = (rawVal || '').trim().toUpperCase();
    const statusMsg = document.getElementById('ruleta-status-message');
    if (!code) {
      if (statusMsg) statusMsg.innerHTML = '<i class="fa-solid fa-circle-info"></i> El costo de inscripción será descontado automáticamente del presupuesto del club.';
      return;
    }

    const tickets = (lmiData && lmiData.ruletaTickets) || [];
    const found = tickets.find(t => (t.code || t.ticket || '').toUpperCase() === code);

    if (found) {
      // Auto-seleccionar división si es distinta
      if (found.division && found.division !== this.currentDiv) {
        this.selectDivision(found.division);
      }
      // Auto-seleccionar club
      const sel = document.getElementById('ruleta-club-select');
      if (sel && found.teamId) {
        sel.value = found.teamId;
        this.onClubSelectChange();
      }

      if (found.status === 'USADO') {
        const usedDate = found.usedAt ? new Date(found.usedAt).toLocaleString() : 'Fecha previa';
        const prevPrize = found.spinResult ? found.spinResult.name : 'Premio registrado';
        if (statusMsg) {
          statusMsg.innerHTML = `<span style="color: #f87171;"><i class="fa-solid fa-ban"></i> <strong>Ticket ya utilizado:</strong> Canjeado el ${usedDate} (Premio: ${prevPrize}).</span>`;
        }
      } else {
        if (statusMsg) {
          statusMsg.innerHTML = `<span style="color: #34d399;"><i class="fa-solid fa-circle-check"></i> <strong>Ticket verificado:</strong> Válido para <strong>${found.teamName}</strong> (División ${found.division.toUpperCase()}). ¡Listo para girar!</span>`;
        }
      }
    }
  },

  getConfig() {
    return (lmiData && lmiData.ruletaConfig) ? lmiData.ruletaConfig : {
      costOro: 150,
      costPlata: 75,
      itemsOro: [],
      itemsPlata: []
    };
  },

  getCurrentItems() {
    const cfg = this.getConfig();
    return this.currentDiv === 'oro' ? (cfg.itemsOro || []) : (cfg.itemsPlata || []);
  },

  getCurrentCost() {
    const cfg = this.getConfig();
    return this.currentDiv === 'oro' ? (cfg.costOro || 150) : (cfg.costPlata || 75);
  },

  selectDivision(div) {
    if (this.isSpinning) return;
    this.currentDiv = div;

    document.getElementById('ruleta-tab-oro')?.classList.toggle('active', div === 'oro');
    document.getElementById('ruleta-tab-plata')?.classList.toggle('active', div === 'plata');

    const badge = document.getElementById('ruleta-active-badge');
    if (badge) {
      if (div === 'oro') {
        badge.innerHTML = '<i class="fa-solid fa-crown"></i> RULETA OFICIAL DIVISIÓN ORO';
        badge.style.borderColor = '#f59e0b';
        badge.style.color = '#fbbf24';
        badge.style.background = 'rgba(245, 158, 11, 0.15)';
      } else {
        badge.innerHTML = '<i class="fa-solid fa-medal"></i> RULETA OFICIAL DIVISIÓN PLATA';
        badge.style.borderColor = '#cbd5e1';
        badge.style.color = '#f1f5f9';
        badge.style.background = 'rgba(148, 163, 184, 0.15)';
      }
    }

    const btn = document.getElementById('btn-ruleta-spin-main');
    if (btn) {
      btn.className = `btn-ruleta-spin ${div === 'oro' ? 'btn-ruleta-spin-oro' : 'btn-ruleta-spin-plata'}`;
    }

    const canvas = document.getElementById('ruleta-wheel-canvas');
    if (canvas) {
      canvas.style.transition = 'none';
      canvas.style.transform = 'rotate(0deg)';
      this.currentRotation = 0;
    }

    document.getElementById('ruleta-result-box').style.display = 'none';

    this.updateCostAndLabels();
    this.populateClubSelect();
    this.renderPrizesList();
    this.drawWheel();
  },

  updateCostAndLabels() {
    const cost = this.getCurrentCost();
    const items = this.getCurrentItems();

    const lblSpin = document.getElementById('lbl-ruleta-spin-text');
    if (lblSpin) lblSpin.textContent = `VALIDAR TICKET Y GIRAR (-$${cost}M)`;

    const lblCost = document.getElementById('ruleta-prizes-cost-label');
    if (lblCost) lblCost.textContent = `Coste: $${cost}M USD`;

    const lblTitle = document.getElementById('ruleta-prizes-title');
    if (lblTitle) {
      lblTitle.innerHTML = `
        <i class="fa-solid fa-${this.currentDiv === 'oro' ? 'crown' : 'medal'}" style="color: ${this.currentDiv === 'oro' ? '#f59e0b' : '#94a3b8'};"></i> 
        Casillas de la Ruleta ${this.currentDiv === 'oro' ? 'Oro' : 'Plata'} (${items.length})
      `;
    }
  },

  populateClubSelect() {
    const sel = document.getElementById('ruleta-club-select');
    if (!sel || !lmiData || !Array.isArray(lmiData.teams)) return;

    const filtered = lmiData.teams.filter(t => (t.division || 'oro').toLowerCase() === this.currentDiv);
    sel.innerHTML = filtered.map(t => {
      const budgetM = t.budget ? Math.round(t.budget / 1000000) : (t.budgetDetails ? t.budgetDetails.presupuestoFinal : 0);
      return `<option value="${t.id}">${t.name} (Presp: $${budgetM}M)</option>`;
    }).join('');

    this.onClubSelectChange();
  },

  onClubSelectChange() {
    const sel = document.getElementById('ruleta-club-select');
    const badge = document.getElementById('ruleta-club-budget-badge');
    if (!sel || !badge || !lmiData) return;

    const club = (lmiData.teams || []).find(t => t.id === sel.value);
    if (club) {
      const budgetM = club.budget ? Math.round(club.budget / 1000000) : (club.budgetDetails ? club.budgetDetails.presupuestoFinal : 0);
      badge.textContent = `Presupuesto: $${budgetM}M USD`;
    }
  },

  renderPrizesList(highlightIndex = null) {
    const listEl = document.getElementById('ruleta-prizes-list');
    if (!listEl) return;

    const items = this.getCurrentItems();
    listEl.innerHTML = items.map((item, idx) => {
      const isHL = highlightIndex === idx;
      const tagClass = `tag-${item.type || 'premio'}`;
      return `
        <div class="ruleta-prize-row ${isHL ? 'active-highlight' : ''}" id="ruleta-prize-row-${idx}">
          <div style="display: flex; align-items: center; gap: 0.75rem;">
            <div style="width: 26px; height: 26px; border-radius: 6px; background: rgba(255,255,255,0.08); display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 0.75rem; color: #94a3b8;">
              #${idx + 1}
            </div>
            <div>
              <div style="font-weight: 800; font-size: 0.92rem; color: #fff; display: flex; align-items: center; gap: 0.45rem;">
                <i class="fa-solid ${item.icon || 'fa-gift'}" style="color: ${item.color || '#f59e0b'}; font-size: 0.85rem;"></i>
                ${item.name}
              </div>
              <div style="font-size: 0.74rem; color: #94a3b8; margin-top: 0.15rem;">${item.desc || ''}</div>
            </div>
          </div>
          <div style="text-align: right; flex-shrink: 0;">
            <span class="ruleta-tag ${tagClass}">${item.tag || 'Premio'}</span>
            <div style="font-weight: 900; font-size: 0.98rem; color: ${item.color || '#fff'}; margin-top: 0.2rem;">${item.val}</div>
          </div>
        </div>
      `;
    }).join('');
  },

  drawWheel() {
    const canvas = document.getElementById('ruleta-wheel-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const items = this.getCurrentItems();
    const numSlices = items.length;
    if (numSlices === 0) return;

    const sliceAngle = (2 * Math.PI) / numSlices;
    const radius = canvas.width / 2;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const colors = this.currentDiv === 'oro' ? this.sliceColorsOro : this.sliceColorsPlata;

    for (let i = 0; i < numSlices; i++) {
      const angle = i * sliceAngle;

      ctx.beginPath();
      ctx.fillStyle = colors[i % colors.length];
      ctx.moveTo(radius, radius);
      ctx.arc(radius, radius, radius - 6, angle, angle + sliceAngle);
      ctx.lineTo(radius, radius);
      ctx.fill();

      // Línea divisoria
      ctx.strokeStyle = this.currentDiv === 'oro' ? 'rgba(245, 158, 11, 0.4)' : 'rgba(148, 163, 184, 0.4)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Texto de la casilla
      ctx.save();
      ctx.translate(radius, radius);
      ctx.rotate(angle + sliceAngle / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';

      ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
      const label = items[i].name.length > 15 ? items[i].name.substring(0, 13) + '..' : items[i].name;
      ctx.fillText(label, radius - 55, 0);

      ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = items[i].color || '#f59e0b';
      ctx.fillText(items[i].val, radius - 55, 26);

      ctx.restore();
    }

    // Borde exterior metálico
    ctx.beginPath();
    ctx.arc(radius, radius, radius - 6, 0, 2 * Math.PI);
    ctx.strokeStyle = this.currentDiv === 'oro' ? '#f59e0b' : '#cbd5e1';
    ctx.lineWidth = 10;
    ctx.stroke();
  },

  async onSpinClick() {
    if (this.isSpinning) return;

    const sel = document.getElementById('ruleta-club-select');
    const ticketInput = document.getElementById('ruleta-ticket-code');
    const statusMsg = document.getElementById('ruleta-status-message');

    if (!sel || !sel.value) {
      alert("Por favor selecciona un club.");
      return;
    }

    const clubId = sel.value;
    const ticketCode = (ticketInput?.value || '').trim().toUpperCase();

    if (!ticketCode) {
      if (statusMsg) {
        statusMsg.innerHTML = '<span style="color: #f87171;"><i class="fa-solid fa-triangle-exclamation"></i> Debes ingresar un <strong>Ticket Oficial</strong> para girar. Solicítalo al Admin.</span>';
      }
      ticketInput?.focus();
      return;
    }

    const cfg = this.getConfig();
    const cost = this.getCurrentCost();
    const club = (lmiData.teams || []).find(t => t.id === clubId);
    const clubBudgetM = club ? (club.budget ? Math.round(club.budget / 1000000) : (club.budgetDetails ? club.budgetDetails.presupuestoFinal : 0)) : 0;

    // Verificar si hay webhook configurado (Cloud Bridge)
    if (cfg.bridgeWebhookUrl && cfg.bridgeWebhookUrl.startsWith('http')) {
      if (statusMsg) {
        statusMsg.innerHTML = '<span style="color: #38bdf8;"><i class="fa-solid fa-spinner fa-spin"></i> Conectando con el servidor seguro y validando ticket...</span>';
      }
      try {
        const resp = await fetch(cfg.bridgeWebhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'spin',
            ticket: ticketCode,
            clubId: clubId,
            division: this.currentDiv
          })
        });
        const resData = await resp.json();
        if (!resData.success) {
          if (statusMsg) statusMsg.innerHTML = `<span style="color: #f87171;"><i class="fa-solid fa-circle-xmark"></i> ${resData.message || 'Error validando ticket'}</span>`;
          return;
        }

        // Éxito desde el Cloud Bridge
        this.runSpinAnimation(resData.winningIndex, resData.winner, ticketCode, club, resData.delta, resData.newBudget);
        return;
      } catch (err) {
        console.warn("Fallo de conexión con Bridge, recurriendo a verificación local:", err);
      }
    }

    // Modo de Verificación Local / Backup
    const tickets = lmiData.ruletaTickets || [];
    const foundTicket = tickets.find(t => (t.code || t.ticket || '').toUpperCase() === ticketCode);

    if (!foundTicket) {
      if (statusMsg) {
        statusMsg.innerHTML = `<span style="color: #f87171;"><i class="fa-solid fa-circle-xmark"></i> El ticket <strong>${ticketCode}</strong> no existe o no fue generado por el Administrador.</span>`;
      }
      return;
    }

    if (foundTicket.status === 'USADO') {
      const usedDate = foundTicket.usedAt ? new Date(foundTicket.usedAt).toLocaleString() : 'Fecha previa';
      const prevPrize = foundTicket.spinResult ? foundTicket.spinResult.name : 'Premio registrado';
      if (statusMsg) {
        statusMsg.innerHTML = `<span style="color: #f87171;"><i class="fa-solid fa-ban"></i> <strong>Ticket ya utilizado:</strong> Fue canjeado el ${usedDate} (Premio: ${prevPrize}). No se permiten tiros duplicados.</span>`;
      }
      return;
    }

    // Comprobar división del ticket
    if (foundTicket.division && foundTicket.division !== this.currentDiv) {
      this.selectDivision(foundTicket.division);
    }

    // Proceder al giro verificado
    const items = this.getCurrentItems();
    const winningIndex = Math.floor(Math.random() * items.length);
    const winner = items[winningIndex];

    // Quemar ticket
    foundTicket.status = 'USADO';
    foundTicket.usedAt = new Date().toISOString();
    foundTicket.spinResult = {
      name: winner.name,
      val: winner.val,
      tag: winner.tag,
      delta: winner.delta
    };

    // Calcular nuevo balance
    const netDelta = winner.delta;
    const newBudgetM = clubBudgetM + netDelta;
    if (club) {
      club.budget = newBudgetM * 1000000;
      if (club.budgetDetails) club.budgetDetails.presupuestoFinal = newBudgetM;
    }
    if (lmiData.teamBudgets && lmiData.teamBudgets[clubId]) {
      lmiData.teamBudgets[clubId].presupuestoFinal = newBudgetM;
    }

    // Registrar en Historial
    if (!lmiData.ruletaHistory) lmiData.ruletaHistory = [];
    lmiData.ruletaHistory.unshift({
      id: `SPIN-${Date.now()}`,
      ticketCode: ticketCode,
      teamId: clubId,
      teamName: club ? club.name : clubId,
      division: this.currentDiv,
      cost: cost,
      prize: winner,
      delta: netDelta,
      prevBudget: clubBudgetM,
      newBudget: newBudgetM,
      timestamp: new Date().toISOString()
    });

    // Persistir localmente si estamos en entorno local
    this.saveDataLocally();

    // Enviar notificación automática a Telegram
    this.sendTelegramAlert(club ? club.name : clubId, this.currentDiv, ticketCode, winner, netDelta, newBudgetM);

    // Ejecutar animación física
    this.runSpinAnimation(winningIndex, winner, ticketCode, club, netDelta, newBudgetM);
  },

  async saveDataLocally() {
    if (typeof window === 'undefined') return;
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (!isLocal) return;

    try {
      await fetch('/api/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(lmiData)
      });
      console.log("RuletaApp: Cambios guardados en data.js localmente tras el giro.");
    } catch (e) {
      try {
        await fetch('http://127.0.0.1:8000/api/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(lmiData)
        });
      } catch (err) { }
    }
  },

  runSpinAnimation(winningIndex, winner, ticketCode, club, netDelta, newBudgetM) {
    this.isSpinning = true;

    const btnMain = document.getElementById('btn-ruleta-spin-main');
    const btnCenter = document.getElementById('ruleta-center-spin-btn');
    const canvas = document.getElementById('ruleta-wheel-canvas');
    const statusMsg = document.getElementById('ruleta-status-message');

    if (btnMain) btnMain.disabled = true;
    if (btnCenter) btnCenter.disabled = true;
    if (statusMsg) statusMsg.innerHTML = '<span style="color: #fbbf24;"><i class="fa-solid fa-spinner fa-spin"></i> ¡La ruleta está girando! Mucha suerte...</span>';

    const items = this.getCurrentItems();
    const numSlices = items.length;
    const sliceDeg = 360 / numSlices;

    const centerOffset = sliceDeg / 2;
    const targetDeg = (winningIndex * sliceDeg) + centerOffset;
    const fullRotations = (5 + Math.floor(Math.random() * 3)) * 360;
    const stopAt = fullRotations + (360 - targetDeg) - 90;
    this.currentRotation += stopAt;

    if (canvas) {
      canvas.style.transition = 'transform 4.5s cubic-bezier(0.12, 0.9, 0.22, 1)';
      canvas.style.transform = `rotate(${this.currentRotation}deg)`;
    }

    setTimeout(() => {
      this.isSpinning = false;
      if (btnMain) btnMain.disabled = false;
      if (btnCenter) btnCenter.disabled = false;

      this.lastSpinResult = {
        clubName: club ? club.name : 'Club LMI',
        division: this.currentDiv.toUpperCase(),
        ticket: ticketCode,
        winner: winner,
        delta: netDelta,
        newBudget: newBudgetM,
        date: new Date().toLocaleString()
      };

      // Mostrar Certificado
      const resBox = document.getElementById('ruleta-result-box');
      const resTitle = document.getElementById('ruleta-result-title');
      const resDesc = document.getElementById('ruleta-result-desc');
      const resAcc = document.getElementById('ruleta-result-accounting');

      if (resTitle) {
        resTitle.innerHTML = `<span style="color: ${winner.color || '#fbbf24'};"><i class="fa-solid ${winner.icon || 'fa-gift'}"></i> ${winner.name} (${winner.val})</span>`;
      }
      if (resDesc) {
        resDesc.innerHTML = `<strong>${winner.tag || 'Premio'}:</strong> ${winner.desc || ''}`;
      }
      if (resAcc) {
        const sign = netDelta >= 0 ? `+${netDelta}` : `${netDelta}`;
        resAcc.innerHTML = `
          <div style="display: flex; justify-content: space-between; margin-bottom: 0.35rem; flex-wrap: wrap;">
            <span><i class="fa-solid fa-shield-halved"></i> Club: <strong>${this.lastSpinResult.clubName}</strong></span>
            <span><i class="fa-solid fa-ticket"></i> Ticket: <strong>${ticketCode}</strong></span>
          </div>
          <div style="display: flex; justify-content: space-between; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 0.35rem; flex-wrap: wrap;">
            <span>Balance de Giro: <strong style="color: ${netDelta >= 0 ? '#34d399' : '#f87171'};">$${sign}M</strong></span>
            <span>Nuevo Presupuesto: <strong style="color: #38bdf8;">$${newBudgetM}M USD</strong></span>
          </div>
        `;
      }

      if (resBox) resBox.style.display = 'block';
      if (statusMsg) statusMsg.innerHTML = '<span style="color: #34d399;"><i class="fa-solid fa-circle-check"></i> Giro completado y registrado exitosamente.</span>';

      this.renderPrizesList(winningIndex);
      this.onClubSelectChange();

      const activeRow = document.getElementById(`ruleta-prize-row-${winningIndex}`);
      if (activeRow) activeRow.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    }, 4600);
  },

  async sendTelegramAlert(clubName, division, ticketCode, winner, delta, newBudgetM) {
    const cfg = this.getConfig();
    const token = cfg.telegramBotToken || '';
    const chatId = cfg.telegramChatId || '';
    if (!token || !chatId) return;

    const sign = delta >= 0 ? `+${delta}` : `${delta}`;
    const text = `🎰 *NUEVO GIRO EN RULETA LMI*\n\n` +
      `🛡️ *Club:* ${clubName}\n` +
      `🏆 *Ruleta:* División ${division.toUpperCase()}\n` +
      `🎟️ *Ticket:* \`${ticketCode}\` *(Quemado)*\n` +
      `🎯 *Casilla:* ${winner.name} (${winner.val})\n` +
      `💼 *Detalle:* ${winner.desc}\n` +
      `💰 *Impacto Financiero:* ${sign}M\n` +
      `🏦 *Nuevo Presupuesto:* $${newBudgetM}M USD\n` +
      `📅 *Fecha:* ${new Date().toLocaleString()}\n` +
      `🔒 _Verificado por Sistema Anti-Trampas LMI_`;

    const isLocal = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    if (isLocal) {
      try {
        const localRes = await fetch('/api/telegram/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, token, chat_id: chatId })
        });
        if (localRes.ok) return;
      } catch (e) { }
    }

    try {
      const url = `https://api.telegram.org/bot${token}/sendMessage`;
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: text,
          parse_mode: 'Markdown'
        })
      });
    } catch (e) {
      console.log('Telegram notice:', e);
    }
  },

  copyShareResult() {
    if (!this.lastSpinResult) return;
    const r = this.lastSpinResult;
    const sign = r.delta >= 0 ? `+${r.delta}` : `${r.delta}`;
    const text = `🎰 *COMPROBANTE OFICIAL RULETA LMI*\n\n` +
      `🛡️ *Club:* ${r.clubName}\n` +
      `🏆 *División:* ${r.division}\n` +
      `🎟️ *Ticket:* ${r.ticket}\n` +
      `🎯 *Resultado:* ${r.winner.name} (${r.winner.val})\n` +
      `📊 *Balance Financiero:* $${sign}M USD\n` +
      `🏦 *Presupuesto Oficial:* $${r.newBudget}M USD\n` +
      `📅 *Fecha:* ${r.date}\n\n` +
      `🌐 _Liga Master Internacional (LMI)_`;

    navigator.clipboard.writeText(text).then(() => {
      alert("¡Comprobante copiado al portapapeles! Listo para pegar en WhatsApp o Facebook.");
    }).catch(() => {
      alert(text);
    });
  },

  resetViewAfterSpin() {
    document.getElementById('ruleta-result-box').style.display = 'none';
    const input = document.getElementById('ruleta-ticket-code');
    if (input) input.value = '';
    const statusMsg = document.getElementById('ruleta-status-message');
    if (statusMsg) statusMsg.innerHTML = '<i class="fa-solid fa-circle-info"></i> El costo de inscripción será descontado automáticamente del presupuesto del club.';
  }
};

// Presentación de la liga configurada para la temporada actual.
function applySeasonLeagueFormat() {
  LMISeason.bind(lmiData);
  const unified = lmiData?.seasonConfig?.format === 'unified';
  ['tab-web-plata', 'tab-stats-plata'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.hidden = unified;
    if (el) el.style.display = unified ? 'none' : '';
  });
  ['tab-web-oro', 'tab-stats-oro'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node;
    while (node = walker.nextNode()) node.textContent = unified ? node.textContent.replace('División Oro', 'Liga unificada') : node.textContent.replace('Liga unificada', 'División Oro');
  });
}

document.addEventListener("DOMContentLoaded", () => LMISeason.install(() => lmiData));

// Delegación: mantiene el detalle disponible al cambiar torneo o división.
document.addEventListener('DOMContentLoaded', () => {
  const area = document.getElementById('stats-content-area');
  if (!area) return;
  area.addEventListener('click', event => {
    const button = event.target.closest('[data-goles-player]');
    if (!button) return;
    const player = lmiData.players.find(p => p.id === button.dataset.golesPlayer);
    if (!player) return;
    const teamId = button.dataset.golesTeam;
    const key = button.dataset.golesKey;
    const isAssist = key.startsWith('assists_');
    const singular = isAssist ? 'asistencia' : 'gol';
    const plural = isAssist ? 'asistencias' : 'goles';
    const result = LMIGoles.detalle(lmiData, player.id, teamId, key, Number(button.dataset.golesTotal));
    const team = lmiData.teams.find(t => t.id === teamId);
    let dialog = document.getElementById('goles-player-dialog');
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'goles-player-dialog';
      dialog.className = 'goles-dialog';
      document.body.appendChild(dialog);
      dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
      dialog.addEventListener('close', () => { document.body.style.overflow = dialog.dataset.previousOverflow || ''; });
    }
    const fecha = p => {
      if (!p.fechaRegistro) return '—';
      const date = new Date(p.fechaRegistro);
      return Number.isNaN(date.getTime()) ? 'Fecha no disponible' : date.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
    };
    dialog.className = `goles-dialog${isAssist ? ' asistencia-dialog' : ''}`;
    dialog.setAttribute('aria-labelledby', 'goles-player-title');
    dialog.innerHTML = `<header class="goles-dialog-header"><div class="goles-player-identity">${team?.logo ? `<img class="goles-club-logo" src="${escapeHTML(team.logo)}" alt="">` : ''}<div><h2 id="goles-player-title">${escapeHTML(player.name)}</h2><p>${escapeHTML(team?.name || '')}</p><span class="goles-season">${escapeHTML(lmiData.season)}</span></div></div><button type="button" class="goles-close" aria-label="Cerrar detalle de ${plural}">×</button></header><div class="goles-dialog-body"><div class="goles-total"><span class="goles-total-icon" aria-hidden="true">${isAssist ? '🎯' : '⚽'}</span><p><strong>${result.total}</strong> ${result.total === 1 ? singular : plural} en total</p></div><div class="goles-table-scroll"><table><thead><tr><th aria-label="Jornada"><span class="goles-label-full">Jornada</span><span class="goles-label-short" aria-hidden="true">Jorn.</span></th><th>Fecha de registro</th><th>Rival</th><th>Marcador</th><th aria-label="${isAssist ? 'Asistencias' : 'Goles'}"><span class="goles-label-full">${isAssist ? 'Asistencias' : 'Goles'}</span><span class="goles-label-short" aria-hidden="true">${isAssist ? 'Asist.' : 'Goles'}</span></th></tr></thead><tbody>${result.partidos.map(p => `<tr><td class="goles-jornada">${escapeHTML(String(p.jornada))}</td><td class="goles-fecha">${escapeHTML(fecha(p))}</td><td>${escapeHTML(p.rival)}</td><td class="goles-score">${escapeHTML(p.marcador)}</td><td class="goles-count"><span>${p.cantidad ?? p.goles}</span></td></tr>`).join('') || '<tr><td colspan="5" class="goles-empty">Todavía no hay partidos registrados para este jugador.</td></tr>'}</tbody></table></div></div>`;
    dialog.querySelector('.goles-close').onclick = () => dialog.close();
    dialog.dataset.previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
  });
});
