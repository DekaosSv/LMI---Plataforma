/**
 * LMI Admin Hub - Controlador Principal
 * Gestión unificada de Liga Máster Internacional
 */

const AdminApp = {
  data: null,
  isDirty: false,
  selectedTeamId: null,
  matchEvents: [],
  plaintextMode: 'unified',
  cachedParsedPlayers: [],
  providerMode: 'legacy',
  dataProvider: null,
  midseason: {
    schemaVersion: 2,
    step: 1,
    currentTeamId: null,
    draftRosters: {},
    detectedDeals: [],
    freeAgents: [],
    newExternal: [],
    loansReport: [],
    reviewItems: [],
    marketCases: [],
    caseFilter: 'pending'
  },

  // ==================== INICIALIZACIÓN ====================
  async init() {
    this.initDataProviderControls();
    this.bindEvents();
    await this.loadData();
    this.initViews();
  },

  bindEvents() {
    // Navegación Sidebar
    document.querySelectorAll('.sidebar-nav .nav-btn[data-view]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const viewId = btn.getAttribute('data-view');
        this.switchView(viewId);
      });
    });

    // Botones de Guardar y Desplegar
    document.getElementById('btn-save-data').addEventListener('click', () => this.saveData());
    document.getElementById('btn-open-deploy').addEventListener('click', () => this.openDeployModal());
    document.getElementById('btn-quick-deploy').addEventListener('click', () => this.openDeployModal());
    document.getElementById('btn-run-deploy').addEventListener('click', () => this.runDeploy());
    document.getElementById('btn-export-backup').addEventListener('click', () => this.exportBackup());
    document.getElementById('btn-season-reset')?.addEventListener('click', () => this.openSeasonResetModal());

    // Matches Studio
    const compSelect = document.getElementById('match-competition');
    const phaseSelect = document.getElementById('match-phase');
    const chkCup = document.getElementById('lbl-chk-cup-bracket');
    
    compSelect.addEventListener('change', () => this.onCompetitionChange());
    phaseSelect.addEventListener('change', () => this.onPhaseChange());
    document.getElementById('match-jornada-select').addEventListener('change', () => this.onJornadaChange());
    document.getElementById('match-fixture-item-select').addEventListener('change', (e) => this.onFixtureMatchSelect(e.target.value));
    document.getElementById('btn-export-jornada-img').addEventListener('click', () => this.exportJornadaImage());
    document.getElementById('btn-export-copa-estelar-img')?.addEventListener('click', () => this.exportCopaEstelarImage());
    document.getElementById('btn-export-copa-estelar-img-admin')?.addEventListener('click', () => this.exportCopaEstelarImage());
    document.getElementById('copa-phase-filter-admin')?.addEventListener('change', (e) => this.onCopaPhaseFilterChange(e.target.value));
    document.getElementById('btn-draw-copa-estelar').addEventListener('click', () => this.drawCopaEstelar());
    document.getElementById('btn-gen-champions-fixture').addEventListener('click', () => this.generateChampionsFixture());
    document.getElementById('btn-gen-champions-playoffs')?.addEventListener('click', () => this.generateChampionsPlayoffs());
    document.getElementById('btn-export-champions-img')?.addEventListener('click', () => this.exportChampionsAdminImage());
    document.getElementById('btn-export-champions-img-admin')?.addEventListener('click', () => this.exportChampionsAdminImage());
    document.getElementById('btn-advance-bracket-team')?.addEventListener('click', () => this.openAdvanceTeamModal());
    document.getElementById('btn-advance-match-studio')?.addEventListener('click', () => {
      const comp = document.getElementById('match-competition')?.value;
      const phase = document.getElementById('match-phase')?.value;
      this.openAdvanceTeamModal(comp, phase);
    });
    document.getElementById('champions-phase-filter-admin')?.addEventListener('change', (e) => this.onChampionsPhaseFilterChange(e.target.value));
    document.getElementById('history-filter-select').addEventListener('change', () => this.renderMatchHistory());
    const authorFilter = document.getElementById('history-author-filter');
    if (authorFilter) {
      authorFilter.addEventListener('change', () => this.renderMatchHistory());
    }
    document.getElementById('btn-export-standings-oro')?.addEventListener('click', () => this.exportStandingsImage('oro'));
    document.getElementById('btn-export-standings-plata')?.addEventListener('click', () => this.exportStandingsImage('plata'));
    document.getElementById('btn-download-standings-img')?.addEventListener('click', () => this.exportStandingsImage());
    document.getElementById('btn-admin-tab-oro')?.addEventListener('click', () => this.switchAdminStandingsDivision('oro'));
    document.getElementById('btn-admin-tab-plata')?.addEventListener('click', () => this.switchAdminStandingsDivision('plata'));
    document.getElementById('btn-admin-tab-champions')?.addEventListener('click', () => this.switchAdminStandingsDivision('champions'));

    // Buscador y Filtro de Pendientes por Club
    document.getElementById('pending-filter-competition')?.addEventListener('change', () => this.onPendingFilterChange());
    document.getElementById('pending-filter-team')?.addEventListener('change', () => this.onPendingFilterChange());
    document.getElementById('pending-filter-status')?.addEventListener('change', () => this.onPendingFilterChange());
    document.getElementById('btn-clear-pending-filter')?.addEventListener('click', () => {
      const sel = document.getElementById('pending-filter-team');
      if (sel) sel.value = '';
      this.onPendingFilterChange();
    });

    document.getElementById('match-team1-select').addEventListener('change', (e) => this.onMatchTeamChange(1, e.target.value));
    document.getElementById('match-team2-select').addEventListener('change', (e) => this.onMatchTeamChange(2, e.target.value));
    
    // Validar goles en tiempo real según marcador ingresado
    const score1Input = document.getElementById('match-score1');
    const score2Input = document.getElementById('match-score2');
    if (score1Input) {
      score1Input.addEventListener('input', () => this.validateAdminEventsVsScores());
      score1Input.addEventListener('change', () => this.validateAdminEventsVsScores());
    }
    if (score2Input) {
      score2Input.addEventListener('input', () => this.validateAdminEventsVsScores());
      score2Input.addEventListener('change', () => this.validateAdminEventsVsScores());
    }

    document.getElementById('btn-add-match-event')?.addEventListener('click', () => this.addMatchEventRow());
    document.getElementById('btn-apply-match').addEventListener('click', () => this.applyMatchResults());

    // Teams Studio
    document.getElementById('team-filter-division').addEventListener('change', (e) => this.populateTeamSelectorByDivision(e.target.value));
    document.getElementById('team-selector').addEventListener('change', (e) => this.onTeamSelected(e.target.value));
    document.getElementById('btn-open-create-club')?.addEventListener('click', () => this.openCreateClubModal());
    document.getElementById('btn-delete-team')?.addEventListener('click', () => this.deleteCurrentTeam());
    document.getElementById('btn-save-team-details').addEventListener('click', () => this.saveTeamDetails());
    document.getElementById('search-player-input').addEventListener('input', (e) => this.filterRosterTable(e.target.value));
    document.getElementById('btn-add-player-modal').addEventListener('click', () => this.openPlayerModal(null));
    document.getElementById('btn-open-plaintext-roster')?.addEventListener('click', () => this.openPlaintextRosterModal());
    document.getElementById('btn-reset-club-stats').addEventListener('click', () => this.resetCurrentClubSeasonStats());

    // Player Modal
    document.getElementById('btn-save-player-modal').addEventListener('click', () => this.savePlayerFromModal());

    // Market Studio
    document.getElementById('btn-submit-market-movement').addEventListener('click', () => this.submitMarketMovement());

    // Balon de Oro Studio
    document.getElementById('btn-add-bdo-modal').addEventListener('click', () => this.openBdoModal(null));
    document.getElementById('btn-save-bdo-modal').addEventListener('click', () => this.saveBdoFromModal());
    document.getElementById('btn-add-champion-row').addEventListener('click', () => this.addChampionRow());

    // Advertencia de salida si hay cambios sin guardar
    window.addEventListener('beforeunload', (e) => {
      if (this.isDirty) {
        e.preventDefault();
        e.returnValue = 'Tienes cambios sin guardar en la base de datos.';
      }
    });
  },

  // ==================== CARGA Y GUARDADO ====================
  apiBase: null,

  getDataProviderConfig() {
    return window.LMI_CONFIG || { dataProvider: 'legacy' };
  },

  initDataProviderControls() {
    const cfg = this.getDataProviderConfig();
    this.providerMode = cfg.dataProvider === 'supabase' ? 'supabase' : 'legacy';
    const select = document.getElementById('data-provider-select');
    const supabaseOption = select?.querySelector('option[value="supabase"]');
    const localConfigured = Boolean(
      window.LMIDataProviders
      && window.LMIDataProviders.isLocalSupabaseUrl(cfg.supabaseUrl)
      && cfg.supabasePublishableKey
    );
    if (supabaseOption) supabaseOption.disabled = !localConfigured;
    if (this.providerMode === 'supabase' && !localConfigured) {
      this.providerMode = 'legacy';
      queueMicrotask(() => this.showToast('Configuración Supabase LOCAL inválida; se mantuvo el proveedor Legacy.', 'error'));
    }
    if (select) {
      select.value = this.providerMode;
      select.addEventListener('change', event => this.switchDataProvider(event.target.value));
    }
    this.updateDataProviderUi();
  },

  async switchDataProvider(mode) {
    const requested = mode === 'supabase' ? 'supabase' : 'legacy';
    const cfg = this.getDataProviderConfig();
    if (requested === 'supabase' && (
      !window.LMIDataProviders
      || !window.LMIDataProviders.isLocalSupabaseUrl(cfg.supabaseUrl)
      || !cfg.supabasePublishableKey
    )) {
      document.getElementById('data-provider-select').value = this.providerMode;
      this.showToast('Supabase de prueba exige http://127.0.0.1:54321 y una clave publicable local.', 'error');
      return;
    }
    this.providerMode = requested;
    this.dataProvider = null;
    this.isDirty = false;
    this.updateDataProviderUi();
    await this.loadData();
  },

  updateDataProviderUi() {
    const readOnly = this.providerMode === 'supabase';
    const badge = document.getElementById('data-provider-mode-badge');
    if (badge) {
      badge.textContent = readOnly ? 'SUPABASE LOCAL · PRUEBA · SOLO LECTURA' : 'LEGACY · data.js';
      badge.classList.toggle('provider-test', readOnly);
    }
    ['btn-save-data', 'btn-open-deploy', 'btn-quick-deploy', 'btn-run-deploy', 'btn-sync-cloud'].forEach(id => {
      const element = document.getElementById(id);
      if (element) element.disabled = readOnly;
    });
    document.querySelectorAll('[onclick*="saveData"]').forEach(element => {
      element.disabled = readOnly;
      if (readOnly) element.title = 'Deshabilitado: Supabase LOCAL está en modo de solo lectura';
    });
    document.body?.classList.toggle('supabase-readonly-mode', readOnly);
  },

  async getApiBase() {
    if (this.apiBase !== null) return this.apiBase;

    const candidates = [];
    if (window.location.protocol.startsWith('http')) {
      candidates.push('');
    }
    candidates.push('http://127.0.0.1:8000');
    candidates.push('http://localhost:8000');

    for (const base of candidates) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 1200);
        const res = await fetch(`${base}/api/status`, { signal: controller.signal });
        clearTimeout(timer);
        if (res.ok) {
          this.apiBase = base;
          return base;
        }
      } catch (e) {}
    }

    this.apiBase = '';
    return '';
  },

  async loadData() {
    this.setStatus('Cargando base de datos...', 'loading');
    try {
      let json;
      if (this.providerMode === 'supabase') {
        const cfg = this.getDataProviderConfig();
        this.dataProvider = window.LMIDataProviders.createDataProvider({
          dataProvider: 'supabase',
          supabaseUrl: cfg.supabaseUrl,
          supabasePublishableKey: cfg.supabasePublishableKey,
          supabaseLocalOnly: true
        }, {
          fetch: window.fetch.bind(window),
          baseSnapshot: typeof window.INITIAL_LMI_DATA !== 'undefined' ? window.INITIAL_LMI_DATA : null
        });
        await this.dataProvider.health();
        json = await this.dataProvider.load();
      } else {
        const base = await this.getApiBase();
        this.dataProvider = window.LMIDataProviders
          ? window.LMIDataProviders.createDataProvider({ dataProvider: 'legacy' }, {
              baseUrl: base,
              fetch: window.fetch.bind(window)
            })
          : null;
        if (this.dataProvider) json = await this.dataProvider.load();
        else {
          const res = await fetch(`${base}/api/data?_t=${Date.now()}`);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          json = await res.json();
          if (json.error) throw new Error(json.error);
        }
      }

      this.data = json;
      if (!this.data.balonOro) this.data.balonOro = [];
      if (!this.data.champions) this.data.champions = [];
      if (!this.data.marketMovements) this.data.marketMovements = [];
      if (!this.data.loanContracts) this.data.loanContracts = [];
      if (!this.data.copaEstelarMatches) this.data.copaEstelarMatches = [];
      if (!this.data.championsLeagueMatches) this.data.championsLeagueMatches = [];
      if (!this.data.matchHistory) this.data.matchHistory = [];

      this.isDirty = false;
      this.updateDirtyIndicator();
      window.dispatchEvent(new Event('lmi:actividad-actualizar'));
      this.setStatus(this.providerMode === 'supabase' ? 'Supabase LOCAL · Solo lectura' : 'Sincronizado', this.providerMode === 'supabase' ? 'warning' : 'ready');
      this.renderAll();
      this.updateDataProviderUi();
      this.showToast(
        this.providerMode === 'supabase'
          ? 'Snapshot cargado desde Supabase LOCAL. Guardado y publicación bloqueados.'
          : 'Base de datos Legacy conectada correctamente',
        this.providerMode === 'supabase' ? 'warning' : 'success'
      );
    } catch (err) {
      console.error('Error cargando proveedor de datos:', err);
      if (this.providerMode === 'supabase') {
        this.providerMode = 'legacy';
        const select = document.getElementById('data-provider-select');
        if (select) select.value = 'legacy';
        this.updateDataProviderUi();
        this.showToast(`Supabase LOCAL no disponible (${err.message}). Regresando a Legacy.`, 'error');
        return this.loadData();
      }
      // Fallback a INITIAL_LMI_DATA si existe en window
      if (typeof window.INITIAL_LMI_DATA !== 'undefined') {
        this.data = JSON.parse(JSON.stringify(window.INITIAL_LMI_DATA));
        this.renderAll();
        this.setStatus('Modo Lectura (Local)', 'warning');
        this.showToast('Servidor local no detectado, cargando datos locales de respaldo.', 'warning');
      } else {
        this.setStatus('Error de conexión', 'error');
        this.showToast('No se pudo conectar al servidor local admin_server.py. Ejecuta admin.bat.', 'error');
      }
    }
  },

  async saveData(silent = false) {
    if (!this.data) return;
    if (this.providerMode === 'supabase') {
      this.setStatus('Supabase LOCAL · Solo lectura', 'warning');
      this.showToast('Guardado bloqueado: Supabase LOCAL está habilitado solo para comparación.', 'warning');
      return false;
    }
    // Preservar presupuestos en caso de que en memoria no estén definidos
    if ((!this.data.teamBudgets || Object.keys(this.data.teamBudgets).length === 0) && typeof INITIAL_LMI_DATA !== 'undefined' && INITIAL_LMI_DATA.teamBudgets) {
      this.data.teamBudgets = INITIAL_LMI_DATA.teamBudgets;
    }
    // Sanitizar automáticamente: asegurar que ningún partido de feyenoord se guarde en fixtures ni history
    if (!this.data.seasonConfig && this.data.fixtures) {
      Object.keys(this.data.fixtures).forEach(div => {
        (this.data.fixtures[div] || []).forEach(r => {
          r.matches = (r.matches || []).filter(m => m.team1Id !== 'feyenoordrotterdam' && m.team2Id !== 'feyenoordrotterdam');
        });
      });
    }
    if (!this.data.seasonConfig && this.data.matchHistory) {
      this.data.matchHistory = this.data.matchHistory.filter(m => m.team1Id !== 'feyenoordrotterdam' && m.team2Id !== 'feyenoordrotterdam');
    }
    // Sanitizar credenciales: NUNCA guardar tokens ni claves en data.js
    if (this.data.ruletaConfig && this.data.ruletaConfig.telegramBotToken) {
      this.data.ruletaConfig.telegramBotToken = '';
    }
    this.setStatus('Guardando...', 'loading');
    const base = await this.getApiBase();
    try {
      const res = await fetch(`${base}/api/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(this.data)
      });
      const result = await res.json();
      if (!res.ok || result.error) throw new Error(result.error || `HTTP ${res.status}`);

      this.isDirty = false;
      this.updateDirtyIndicator();
      this.setStatus('Guardado en data.js', 'ready');
      if (!silent) this.showToast('¡Datos guardados con éxito en data.js y Registro Balón de Oro!', 'success');
      return true;
    } catch (err) {
      console.error('Error guardando:', err);
      this.setStatus('Error al guardar', 'error');
      this.showToast(`Error al guardar: ${err.message}`, 'error');
      return false;
    }
  },

  markDirty() {
    this.isDirty = true;
    this.updateDirtyIndicator();
  },

  updateDirtyIndicator() {
    const indicator = document.getElementById('dirty-indicator');
    if (this.isDirty) {
      indicator.style.display = 'inline-flex';
      this.setStatus(this.providerMode === 'supabase' ? 'Cambios locales no persistentes' : 'Cambios pendientes', 'dirty');
    } else {
      indicator.style.display = 'none';
      this.setStatus(this.providerMode === 'supabase' ? 'Supabase LOCAL · Solo lectura' : 'Sincronizado', this.providerMode === 'supabase' ? 'warning' : 'ready');
    }
  },

  setStatus(text, type = 'ready') {
    const badge = document.getElementById('status-badge');
    const label = document.getElementById('status-text');
    label.textContent = text;
    
    badge.className = 'status-badge';
    if (type === 'dirty') {
      badge.style.color = 'var(--lmi-gold)';
      badge.style.borderColor = 'rgba(255, 209, 0, 0.4)';
    } else if (type === 'error') {
      badge.style.color = 'var(--lmi-red)';
      badge.style.borderColor = 'rgba(239, 68, 68, 0.4)';
    } else {
      badge.style.color = 'var(--lmi-green)';
      badge.style.borderColor = 'rgba(16, 185, 129, 0.3)';
    }
  },

  // ==================== VISTAS & RENDER ====================
  switchView(viewId) {
    const normalizedId = (viewId && !viewId.startsWith('view-')) ? `view-${viewId}` : viewId;
    const parentNavMap = {
      'view-ida-vuelta': 'view-matches',
      'view-midseason-market': 'view-market',
      'view-ruleta': 'view-trophies'
    };
    const navTarget = parentNavMap[normalizedId] || normalizedId;

    document.querySelectorAll('.sidebar-nav .nav-btn[data-view]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-view') === navTarget);
    });

    document.querySelectorAll('.module-view').forEach(view => {
      view.classList.toggle('active', view.id === normalizedId);
    });

    // Actualizar título en topbar
    const titleMap = {
      'view-actividad': '<i class="fa-solid fa-handshake"></i> Actividad y compromiso',
      'view-dashboard': '<i class="fa-solid fa-chart-pie"></i> Resumen General',
      'view-matches': '<i class="fa-solid fa-futbol" style="color: var(--lmi-gold);"></i> Centro de Partidos y Resultados',
      'view-tournament-generator': '<i class="fa-solid fa-sitemap" style="color: #38bdf8;"></i> Generador de Torneos, Grupos y Eliminatorias',
      'view-club-performance': '<i class="fa-solid fa-chart-line" style="color: #10b981;"></i> Rendimiento y Actividad de Clubes',
      'view-teams': '<i class="fa-solid fa-shield-halved"></i> Clubes y Plantillas',
      'view-market': '<i class="fa-solid fa-arrow-right-arrow-left" style="color: #10b981;"></i> Mercado de Fichajes',
      'view-midseason-market': '<i class="fa-solid fa-people-arrows" style="color: #f59e0b;"></i> Mercado de Mitad de Temporada',
      'view-ruleta': '<i class="fa-solid fa-dharmachakra" style="color: #f59e0b;"></i> Ruleta de la Fortuna & Control de Tokens',
      'view-budgets': `<i class="fa-solid fa-wallet" style="color: #10b981;"></i> Presupuestos & Finanzas (${this.escape(LMISeason.title(this.data))})`,
      'view-trophies': '<i class="fa-solid fa-award" style="color: var(--lmi-gold);"></i> Trofeos, Premios & Ruleta',
      'view-web-control': '<i class="fa-solid fa-sliders" style="color: #38bdf8;"></i> Control Web & Administrador',
      'view-player-stats': '<i class="fa-solid fa-chart-simple" style="color: #facc15;"></i> Editar Estadísticas de Jugadores',
      'view-ida-vuelta': '<i class="fa-solid fa-arrows-rotate" style="color: #10b981;"></i> Registro Partidos Ida y Vuelta'
    };
    const titleEl = document.getElementById('topbar-page-title');
    if (titleEl) titleEl.innerHTML = titleMap[normalizedId] || 'Panel de Control';

    if (normalizedId === 'view-matches') {
      this.renderAdminStandings();
      this.renderPendingMatchesNotice();
    }
    if (normalizedId === 'view-tournament-generator') {
      this.initTournamentGeneratorView();
    }
    if (normalizedId === 'view-club-performance') {
      this.renderClubPerformanceView();
    }
    if (normalizedId === 'view-player-stats') {
      this.initPlayerStatsEditor();
    }
    if (normalizedId === 'view-ida-vuelta') {
      this.initIdaVueltaModule();
    }
    if (normalizedId === 'view-midseason-market') {
      this.initMidseasonMarketView();
    }
    if (normalizedId === 'view-ruleta') {
      this.renderRuletaAdminView();
    }
  },

  initViews() {
    if (!this.data) return;
    this.renderDashboard();
    this.populateTeamDropdowns();
    this.renderTopScorers();
    this.renderTeamsView();
    this.renderMarketView();
    this.renderTrophiesView();
    this.renderMatchHistory();
    this.renderWebControlView();
    this.renderAdminStandings();
    this.renderBudgetsView();
    this.initIdaVueltaModule();
    this.renderPendingMatchesNotice();
    this.initPlayerStatsEditor();
    this.initTournamentGeneratorView();
    this.renderClubPerformanceView();
  },

  renderAll() {
    window.dispatchEvent(new Event('lmi:actividad-actualizar'));
    this.renderDashboard();
    this.populateTeamDropdowns();
    this.renderTopScorers();
    this.renderTeamsView();
    this.renderMarketView();
    this.renderTrophiesView();
    this.renderMatchHistory();
    this.renderWebControlView();
    this.renderAdminStandings();
    this.renderPendingMatchesNotice();
    this.renderPlayerStatsEditor();
    this.renderClubPerformanceView();
  },

  // ==================== DASHBOARD ====================
  renderDashboard() {
    if (!this.data) return;
    document.getElementById('lbl-season').textContent = this.data.season || 'T10';
    document.getElementById('stat-teams-count').textContent = this.data.teams ? this.data.teams.length : 0;
    document.getElementById('stat-players-count').textContent = this.data.players ? this.data.players.length : 0;
    
    // Balon de oro widget
    if (this.data.balonOro && this.data.balonOro.length > 0) {
      const topBdo = this.data.balonOro[0];
      document.getElementById('stat-bdo-name').textContent = topBdo.jugador || 'Jamie Vardy';
    } else {
      document.getElementById('stat-bdo-name').textContent = 'N/A';
    }

    // Market movements count
    document.getElementById('stat-market-count').textContent = this.data.marketMovements ? this.data.marketMovements.length : 0;
  },

  renderTopScorers() {
    const tbody = document.getElementById('top-scorers-tbody');
    tbody.innerHTML = '';
    if (!this.data || !this.data.players) return;

    // Sort by total goals desc
    const sorted = [...this.data.players].sort((a, b) => (b.goals || 0) - (a.goals || 0)).slice(0, 5);
    sorted.forEach(p => {
      const team = this.getTeamById(p.teamId);
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight: 700;">${this.escape(p.name)}</td>
        <td>
          <span class="team-badge-sm">
            ${team && team.logo ? `<img src="${this.escape(team.logo)}" alt="">` : ''}
            <span>${team ? this.escape(team.name) : 'Libre'}</span>
          </span>
        </td>
        <td><span class="pos-badge pos-${p.position || 'MC'}">${p.position || 'MC'}</span></td>
        <td>${p.goals_liga || 0}</td>
        <td>${p.goals_champions || 0}</td>
        <td>${p.goals_estelar || 0}</td>
        <td style="font-weight: 800; color: var(--lmi-gold); font-size: 1.05rem;">${p.goals || 0}</td>
        <td>${p.assists || 0}</td>
      `;
      tbody.appendChild(tr);
    });
  },

  // ==================== MATCHES & STATS STUDIO ====================
  // ==================== MATCHES & STATS STUDIO ====================
  populateTeamDropdowns() {
    if (!this.data || !this.data.teams) return;
    this.populateTeamSelectorByDivision('all');
    this.populateMarketAndModalTeams();
    this.populatePendingFilterTeams();
    this.onCompetitionChange();
  },

  populateTeamSelectorByDivision(filterDiv = 'all', targetTeamId = null) {
    const sel = document.getElementById('team-selector');
    if (!sel || !this.data || !this.data.teams) return;
    const currentVal = targetTeamId || sel.value;
    sel.innerHTML = '';
    
    let teams = this.data.teams.filter(t => !t.hidden && t.division !== 'inactivo');
    if (filterDiv !== 'all') {
      teams = teams.filter(t => (t.division || 'oro') === filterDiv);
    }

    teams.forEach(t => {
      const opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = `${t.name} (${(t.division || 'oro').toUpperCase()})`;
      sel.appendChild(opt);
    });

    if (teams.length > 0) {
      const exists = teams.some(t => t.id === currentVal);
      const chosen = exists ? currentVal : teams[0].id;
      sel.value = chosen;
      this.onTeamSelected(chosen);
    }
  },

  populateMarketAndModalTeams() {
    const teams = (this.data.teams || []).filter(t => !t.hidden && t.division !== 'inactivo');
    const fill = (id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const cur = el.value;
      el.innerHTML = '';
      teams.forEach(t => {
        const opt = document.createElement('option');
        opt.value = t.id;
        opt.textContent = t.name;
        el.appendChild(opt);
      });
      if (cur && teams.some(t => t.id === cur)) el.value = cur;
    };
    fill('market-from-team');
    fill('market-to-team');
    fill('player-modal-team');
  },

  onCompetitionChange() {
    const comp = document.getElementById('match-competition').value;
    const isFixtureComp = comp === 'oro' || comp === 'plata' || comp === 'champions';
    
    const jornadaSel = document.getElementById('match-jornada-select');
    const fixtureSel = document.getElementById('match-fixture-item-select');
    const phaseSel = document.getElementById('match-phase');
    const chkCup = document.getElementById('lbl-chk-cup-bracket');
    const jornadaWrapper = document.getElementById('jornada-card-wrapper');
    const copaWrapper = document.getElementById('copa-estelar-card-wrapper');
    const championsWrapper = document.getElementById('champions-card-wrapper');

    const btnAdvStudio = document.getElementById('btn-advance-match-studio');

    if (isFixtureComp) {
      if (jornadaSel) jornadaSel.style.display = 'inline-block';
      if (fixtureSel) fixtureSel.style.display = 'inline-block';
      if (jornadaWrapper) jornadaWrapper.style.display = 'block';
      if (copaWrapper) copaWrapper.style.display = 'none';
      if (championsWrapper) championsWrapper.style.display = 'none';
      if (phaseSel) phaseSel.style.display = 'none';
      if (chkCup) chkCup.style.display = 'none';
      if (btnAdvStudio) btnAdvStudio.style.display = 'none';

      this.populateJornadasForDivision(comp);
      this.populateMatchTeamsForCompetition(comp);
    } else if (comp === 'champions_ko') {
      if (jornadaSel) jornadaSel.style.display = 'none';
      if (fixtureSel) fixtureSel.style.display = 'none';
      if (jornadaWrapper) jornadaWrapper.style.display = 'none';
      if (copaWrapper) copaWrapper.style.display = 'none';
      if (championsWrapper) championsWrapper.style.display = 'block';
      if (phaseSel) phaseSel.style.display = 'inline-block';
      if (btnAdvStudio) btnAdvStudio.style.display = 'inline-flex';
      if (chkCup) {
        chkCup.style.display = 'flex';
        const spanText = chkCup.querySelector('span');
        if (spanText) spanText.textContent = 'Guardar este marcador en el cuadro oficial de Champions League';
      }

      this.populateMatchTeamsForCompetition(comp);
      this.populatePhasesForCompetition(comp);
      this.onPhaseChange();
      this.renderChampionsAdminBracket();
    } else {
      // Copa Estelar
      if (jornadaSel) jornadaSel.style.display = 'none';
      if (fixtureSel) fixtureSel.style.display = 'none';
      if (jornadaWrapper) jornadaWrapper.style.display = 'none';
      if (copaWrapper) copaWrapper.style.display = 'block';
      if (championsWrapper) championsWrapper.style.display = 'none';
      if (phaseSel) phaseSel.style.display = 'inline-block';
      if (btnAdvStudio) btnAdvStudio.style.display = 'inline-flex';
      if (chkCup) {
        chkCup.style.display = 'flex';
        const spanText = chkCup.querySelector('span');
        if (spanText) spanText.textContent = 'Guardar este marcador en el cuadro oficial de Copa / Champions';
      }

      this.populateMatchTeamsForCompetition(comp);
      this.populatePhasesForCompetition(comp);
      this.onPhaseChange();
      this.renderCopaEstelarAdminBracket();
    }
    this.renderPendingMatchesNotice();
  },

  populatePhasesForCompetition(comp) {
    const phaseSel = document.getElementById('match-phase');
    if (!phaseSel || !this.data) return;
    const matchArray = comp === 'champions_ko' ? (this.data.championsLeagueMatches || []) : (this.data.copaEstelarMatches || []);
    if (!matchArray || matchArray.length === 0) return;

    const previousValue = phaseSel.value;
    phaseSel.innerHTML = '';
    matchArray.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m.fase;
      const t1 = m.team1 || 'Por definir';
      const t2 = m.team2 || 'Por definir';
      const isPlayed = m.estado && m.estado.toLowerCase() === 'finalizado';
      const scoreStr = isPlayed ? ` [${m.score1}-${m.score2}] ✓` : '';
      opt.textContent = `${m.fase}: ${t1} vs ${t2}${scoreStr}`;
      phaseSel.appendChild(opt);
    });

    if (previousValue && matchArray.some(m => m.fase.toLowerCase() === previousValue.toLowerCase())) {
      const found = matchArray.find(m => m.fase.toLowerCase() === previousValue.toLowerCase());
      if (found) phaseSel.value = found.fase;
    } else {
      phaseSel.selectedIndex = 0;
    }
  },

  onPhaseChange() {
    const comp = document.getElementById('match-competition').value;
    if (comp !== 'estelar' && comp !== 'champions_ko') return;
    const phaseSel = document.getElementById('match-phase');
    if (!phaseSel) return;
    const phase = phaseSel.value;
    const matchArray = comp === 'champions_ko' ? (this.data.championsLeagueMatches || []) : (this.data.copaEstelarMatches || []);
    let targetMatch = matchArray.find(m => m.fase && m.fase.toLowerCase() === phase.toLowerCase());
    if (!targetMatch) {
      targetMatch = matchArray.find(m => m.fase && m.fase.toLowerCase().startsWith(phase.toLowerCase()));
    }
    if (targetMatch && this.data.teams) {
      const t1 = this.data.teams.find(t => t.name.toLowerCase() === (targetMatch.team1 || '').toLowerCase());
      const t2 = this.data.teams.find(t => t.name.toLowerCase() === (targetMatch.team2 || '').toLowerCase());
      if (t1) {
        document.getElementById('match-team1-select').value = t1.id;
        this.onMatchTeamChange(1, t1.id);
      }
      if (t2) {
        document.getElementById('match-team2-select').value = t2.id;
        this.onMatchTeamChange(2, t2.id);
      }
      const s1 = parseInt(targetMatch.score1, 10);
      const s2 = parseInt(targetMatch.score2, 10);
      document.getElementById('match-score1').value = !isNaN(s1) ? s1 : 0;
      document.getElementById('match-score2').value = !isNaN(s2) ? s2 : 0;

      // Cargar eventos del partido si ya existen
      this.matchEvents = [];
      if (targetMatch.events && Array.isArray(targetMatch.events) && targetMatch.events.length > 0) {
        this.matchEvents = targetMatch.events.map((ev, idx) => ({
          id: `ev_${Date.now()}_${idx}`,
          playerId: ev.playerId,
          teamId: ev.teamId || this.getPlayerById(ev.playerId)?.teamId || '',
          type: ev.type === 'autogol' ? 'autogol' : (ev.type === 'asistencia' || ev.type === 'assist') ? 'asistencia' : 'gol',
          count: parseInt(ev.count, 10) || 1
        }));
      }
      this.renderAdminEventsRows();
      this.validateAdminEventsVsScores();
    }
  },

  populateJornadasForDivision(comp) {
    const jornadaSel = document.getElementById('match-jornada-select');
    if (!jornadaSel || !this.data || !this.data.fixtures) return;

    const rounds = this.data.fixtures[comp] || [];
    jornadaSel.innerHTML = '';
    rounds.forEach(r => {
      const opt = document.createElement('option');
      opt.value = r.jornada;
      const typeLabel = comp === 'champions' ? 'Fecha Oficial' : (r.type === 'ida' ? 'Ida' : 'Vuelta');
      let restText = '';
      if (r.restingTeams && Array.isArray(r.restingTeams) && r.restingTeams.length > 0) {
        restText = ' • 💤 ' + r.restingTeams.map(item => {
          const t = this.getTeamById(item.teamId);
          return `${item.group ? item.group + ': ' : ''}${t ? t.name : item.teamId}`;
        }).join(' | 💤 ');
      } else if (r.restingTeamId) {
        const restTeam = this.getTeamById(r.restingTeamId);
        if (restTeam) restText = ` • 💤 ${restTeam.name}`;
      }
      opt.textContent = `${r.name} (${typeLabel})${restText}`;
      jornadaSel.appendChild(opt);
    });

    this.onJornadaChange();
  },

  onJornadaChange() {
    const comp = document.getElementById('match-competition').value;
    const jornadaNum = parseInt(document.getElementById('match-jornada-select').value, 10) || 1;
    const fixtureSel = document.getElementById('match-fixture-item-select');
    if (!fixtureSel || !this.data || !this.data.fixtures) return;

    fixtureSel.innerHTML = '<option value="">-- Cargar Partido de Jornada --</option>';
    const rounds = this.data.fixtures[comp] || [];
    const round = rounds.find(r => r.jornada === jornadaNum);

    if (round && round.matches) {
      round.matches.forEach(m => {
        const t1 = this.getTeamById(m.team1Id);
        const t2 = this.getTeamById(m.team2Id);
        const t1Name = t1 ? t1.name : m.team1Id;
        const t2Name = t2 ? t2.name : m.team2Id;

        const opt = document.createElement('option');
        opt.value = m.id;
        const scoreLabel = m.annulled ? ' [ANULADO] 🚫' : (m.played ? ` [${m.score1} - ${m.score2}] ✓` : ' [Pendiente]');
        const groupLabel = m.group ? `[${m.group}] ` : '';
        opt.textContent = `${groupLabel}${t1Name} vs ${t2Name}${scoreLabel}`;
        fixtureSel.appendChild(opt);
      });
    }

    this.renderJornadaCard(comp, jornadaNum);
  },

  onFixtureMatchSelect(matchId) {
    if (!matchId) return;
    const comp = document.getElementById('match-competition').value;
    const rounds = (this.data && this.data.fixtures) ? (this.data.fixtures[comp] || []) : [];
    
    let foundMatch = null;
    for (const r of rounds) {
      foundMatch = r.matches.find(m => m.id === matchId);
      if (foundMatch) break;
    }
    if (!foundMatch) return;

    // Load team 1 and team 2
    const sel1 = document.getElementById('match-team1-select');
    const sel2 = document.getElementById('match-team2-select');
    sel1.value = foundMatch.team1Id;
    sel2.value = foundMatch.team2Id;
    this.onMatchTeamChange(1, foundMatch.team1Id);
    this.onMatchTeamChange(2, foundMatch.team2Id);

    // Score
    document.getElementById('match-score1').value = (foundMatch.score1 !== null) ? foundMatch.score1 : 0;
    document.getElementById('match-score2').value = (foundMatch.score2 !== null) ? foundMatch.score2 : 0;

    // Cargar eventos del partido si ya existen
    this.matchEvents = [];
    if (foundMatch.events && Array.isArray(foundMatch.events) && foundMatch.events.length > 0) {
      this.matchEvents = foundMatch.events.map((ev, idx) => ({
        id: `ev_${Date.now()}_${idx}`,
        playerId: ev.playerId,
        teamId: ev.teamId || this.getPlayerById(ev.playerId)?.teamId || foundMatch.team1Id,
        type: ev.type === 'autogol' ? 'autogol' : (ev.type === 'asistencia' || ev.type === 'assist') ? 'asistencia' : 'gol',
        count: parseInt(ev.count, 10) || 1
      }));
    }
    this.renderAdminEventsRows();
    this.validateAdminEventsVsScores();
  },

  populateMatchTeamsForCompetition(comp) {
    const sel1 = document.getElementById('match-team1-select');
    const sel2 = document.getElementById('match-team2-select');
    if (!sel1 || !sel2 || !this.data || !this.data.teams) return;

    let teams = this.data.teams.filter(t => !t.hidden && t.division !== 'inactivo');
    if (comp === 'oro') {
      teams = teams.filter(t => t.division === 'oro');
    } else if (comp === 'plata') {
      teams = teams.filter(t => t.division === 'plata');
    } else if (comp === 'champions' || comp === 'champions_ko' || comp === 'estelar') {
      teams = teams.filter(t => t.id !== 'clubamerica' && t.id !== 'urawareddiamonds');
    }

    const fill = (el, defaultIdx) => {
      el.innerHTML = '';
      teams.forEach((t, i) => {
        const opt = document.createElement('option');
        opt.value = t.id;
        opt.textContent = t.name;
        if (i === defaultIdx) opt.selected = true;
        el.appendChild(opt);
      });
    };

    fill(sel1, 0);
    fill(sel2, teams.length > 1 ? 1 : 0);

    if (teams[0]) this.onMatchTeamChange(1, teams[0].id);
    if (teams.length > 1) this.onMatchTeamChange(2, teams[1].id);
  },

  populatePendingFilterTeams() {
    const sel = document.getElementById('pending-filter-team');
    if (!sel || !this.data || !this.data.teams) return;
    const currentVal = sel.value;
    sel.innerHTML = '<option value="">-- Elige un Club (ej. FC Barcelona) --</option>';

    // Ordenar alfabéticamente los clubes activos
    const sortedTeams = [...this.data.teams]
      .filter(t => !t.hidden && t.division !== 'inactivo' && (!!AdminApp.data.seasonConfig || t.id !== 'vascodagama'))
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    sortedTeams.forEach(t => {
      const opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = `${t.name} (${(t.division || 'oro').toUpperCase()})`;
      sel.appendChild(opt);
    });

    if (currentVal && sortedTeams.some(t => t.id === currentVal)) {
      sel.value = currentVal;
    }
  },

  onPendingFilterChange() {
    const teamSelect = document.getElementById('pending-filter-team');
    const compFilter = document.getElementById('pending-filter-competition')?.value || 'all';
    const statusFilter = document.getElementById('pending-filter-status')?.value || 'pending';
    const resultsContainer = document.getElementById('pending-filter-results');
    if (!teamSelect || !resultsContainer) return;

    const teamId = teamSelect.value;
    if (!teamId) {
      resultsContainer.style.display = 'none';
      resultsContainer.innerHTML = '';
      return;
    }

    const team = this.getTeamById(teamId);
    if (!team) return;

    const matches = [];

    // 1. Champions League
    if (compFilter === 'all' || compFilter === 'champions') {
      const champRounds = (this.data && this.data.fixtures) ? (this.data.fixtures.champions || []) : [];
      champRounds.forEach(r => {
        const m = (r.matches || []).find(match => match.team1Id === teamId || match.team2Id === teamId);
        if (m) {
          const t1 = this.getTeamById(m.team1Id) || { name: m.team1Id, logo: 'Logos Equipos/default.png' };
          const t2 = this.getTeamById(m.team2Id) || { name: m.team2Id, logo: 'Logos Equipos/default.png' };
          matches.push({
            competition: 'champions',
            compName: 'Champions League',
            compColor: '#38bdf8',
            compBg: 'rgba(56, 189, 248, 0.15)',
            badgeText: `🏆 Champions • ${r.name || ('Fecha ' + r.jornada)}`,
            jornadaNumber: r.jornada,
            fechaLabel: r.name || `Fecha ${r.jornada}`,
            fixtureMatchId: m.id,
            phase: null,
            team1Id: m.team1Id,
            team1Name: t1.name,
            team1Logo: t1.logo || 'Logos Equipos/default.png',
            team2Id: m.team2Id,
            team2Name: t2.name,
            team2Logo: t2.logo || 'Logos Equipos/default.png',
            score1: m.score1,
            score2: m.score2,
            played: !!m.played
          });
        }
      });
    }

    // 2. Copa Estelar
    if (compFilter === 'all' || compFilter === 'estelar') {
      const copaMatches = this.data.copaEstelarMatches || [];
      copaMatches.forEach(m => {
        const t1Match = (m.team1 || '').toLowerCase() === team.name.toLowerCase();
        const t2Match = (m.team2 || '').toLowerCase() === team.name.toLowerCase();
        if (t1Match || t2Match) {
          const isPlayed = m.estado === 'Finalizado';
          const t1Obj = (this.data.teams || []).find(t => t.name.toLowerCase() === (m.team1 || '').toLowerCase()) || { name: m.team1, logo: 'Logos Equipos/default.png' };
          const t2Obj = (this.data.teams || []).find(t => t.name.toLowerCase() === (m.team2 || '').toLowerCase()) || { name: m.team2, logo: 'Logos Equipos/default.png' };
          matches.push({
            competition: 'estelar',
            compName: 'Copa Estelar',
            compColor: '#c084fc',
            compBg: 'rgba(192, 132, 252, 0.15)',
            badgeText: `⭐ Copa Estelar • ${m.fase}`,
            jornadaNumber: null,
            fechaLabel: m.fase,
            fixtureMatchId: null,
            phase: m.fase,
            team1Id: t1Obj.id || null,
            team1Name: m.team1,
            team1Logo: t1Obj.logo || 'Logos Equipos/default.png',
            team2Id: t2Obj.id || null,
            team2Name: m.team2,
            team2Logo: t2Obj.logo || 'Logos Equipos/default.png',
            score1: m.score1,
            score2: m.score2,
            played: isPlayed
          });
        }
      });
    }

    // 3. División Oro
    if (compFilter === 'all' || compFilter === 'oro') {
      const oroRounds = (this.data && this.data.fixtures) ? (this.data.fixtures.oro || []) : [];
      oroRounds.forEach(r => {
        const m = (r.matches || []).find(match => match.team1Id === teamId || match.team2Id === teamId);
        if (m) {
          const t1 = this.getTeamById(m.team1Id) || { name: m.team1Id, logo: 'Logos Equipos/default.png' };
          const t2 = this.getTeamById(m.team2Id) || { name: m.team2Id, logo: 'Logos Equipos/default.png' };
          matches.push({
            competition: 'oro',
            compName: 'División Oro',
            compColor: '#eab308',
            compBg: 'rgba(234, 179, 8, 0.15)',
            badgeText: `🥇 Oro • Jornada ${r.jornada}`,
            jornadaNumber: r.jornada,
            fechaLabel: `Jornada ${r.jornada}`,
            fixtureMatchId: m.id,
            phase: null,
            team1Id: m.team1Id,
            team1Name: t1.name,
            team1Logo: t1.logo || 'Logos Equipos/default.png',
            team2Id: m.team2Id,
            team2Name: t2.name,
            team2Logo: t2.logo || 'Logos Equipos/default.png',
            score1: m.score1,
            score2: m.score2,
            played: !!m.played
          });
        }
      });
    }

    // 4. División Plata
    if (compFilter === 'all' || compFilter === 'plata') {
      const plataRounds = (this.data && this.data.fixtures) ? (this.data.fixtures.plata || []) : [];
      plataRounds.forEach(r => {
        const m = (r.matches || []).find(match => match.team1Id === teamId || match.team2Id === teamId);
        if (m) {
          const t1 = this.getTeamById(m.team1Id) || { name: m.team1Id, logo: 'Logos Equipos/default.png' };
          const t2 = this.getTeamById(m.team2Id) || { name: m.team2Id, logo: 'Logos Equipos/default.png' };
          matches.push({
            competition: 'plata',
            compName: 'División Plata',
            compColor: '#94a3b8',
            compBg: 'rgba(148, 163, 184, 0.15)',
            badgeText: `🥈 Plata • Jornada ${r.jornada}`,
            jornadaNumber: r.jornada,
            fechaLabel: `Jornada ${r.jornada}`,
            fixtureMatchId: m.id,
            phase: null,
            team1Id: m.team1Id,
            team1Name: t1.name,
            team1Logo: t1.logo || 'Logos Equipos/default.png',
            team2Id: m.team2Id,
            team2Name: t2.name,
            team2Logo: t2.logo || 'Logos Equipos/default.png',
            score1: m.score1,
            score2: m.score2,
            played: !!m.played
          });
        }
      });
    }

    const totalMatches = matches.length;
    const pendingMatches = matches.filter(m => !m.played);
    const playedMatches = matches.filter(m => m.played);

    let displayMatches = matches;
    if (statusFilter === 'pending') {
      displayMatches = pendingMatches;
    } else if (statusFilter === 'played') {
      displayMatches = playedMatches;
    }

    resultsContainer.style.display = 'block';

    let html = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.85rem; flex-wrap: wrap; gap: 0.5rem;">
        <div style="display: flex; align-items: center; gap: 0.65rem;">
          <img src="${team.logo || 'Logos Equipos/default.png'}" alt="" style="width: 28px; height: 28px; object-fit: contain;">
          <span style="font-size: 1rem; font-weight: 800; color: #fff;">${team.name}</span>
          <span class="badge" style="background: rgba(56, 189, 248, 0.2); color: #38bdf8; font-weight: 700; font-size: 0.78rem;">
            ${pendingMatches.length} Pendiente${pendingMatches.length === 1 ? '' : 's'}
          </span>
          <span class="badge" style="background: rgba(74, 222, 128, 0.15); color: #4ade80; font-weight: 700; font-size: 0.78rem;">
            ${playedMatches.length} Jugado${playedMatches.length === 1 ? '' : 's'}
          </span>
        </div>
        <div style="font-size: 0.8rem; color: #94a3b8;">
          Mostrando <strong>${displayMatches.length}</strong> de ${totalMatches} partidos
        </div>
      </div>
    `;

    if (displayMatches.length === 0) {
      const msg = statusFilter === 'pending'
        ? `¡Al día! ${team.name} no tiene partidos pendientes con los filtros actuales.`
        : `No se encontraron partidos para ${team.name} con los filtros seleccionados.`;
      html += `
        <div style="background: rgba(15, 23, 42, 0.6); border: 1px dashed rgba(255, 255, 255, 0.15); border-radius: 8px; padding: 1.5rem; text-align: center; color: var(--text-muted); font-size: 0.9rem;">
          <i class="fa-regular fa-calendar-check" style="font-size: 1.6rem; margin-bottom: 0.5rem; color: #38bdf8; display: block;"></i>
          ${msg}
        </div>
      `;
    } else {
      html += `<div class="pending-matches-grid">`;
      displayMatches.forEach(m => {
        const isCurrentTeam1 = (m.team1Id === teamId) || ((m.team1Name || '').toLowerCase() === team.name.toLowerCase());
        const isCurrentTeam2 = (m.team2Id === teamId) || ((m.team2Name || '').toLowerCase() === team.name.toLowerCase());

        const t1Display = isCurrentTeam1
          ? `<span style="color: #ffd100; font-weight: 800;">${this.escape(m.team1Name)}</span>`
          : `<span style="color: #cbd5e1;">${this.escape(m.team1Name)}</span>`;

        const t2Display = isCurrentTeam2
          ? `<span style="color: #ffd100; font-weight: 800;">${this.escape(m.team2Name)}</span>`
          : `<span style="color: #cbd5e1;">${this.escape(m.team2Name)}</span>`;

        const scoreText = m.played ? `${m.score1 !== null && m.score1 !== undefined ? m.score1 : ''} - ${m.score2 !== null && m.score2 !== undefined ? m.score2 : ''}` : 'vs';

        const statusBadge = m.played
          ? `<span style="font-size: 0.72rem; font-weight: 800; color: #4ade80; background: rgba(74, 222, 128, 0.15); padding: 0.15rem 0.45rem; border-radius: 4px;">✓ JUGADO (${m.score1} - ${m.score2})</span>`
          : `<span style="font-size: 0.72rem; font-weight: 800; color: #facc15; background: rgba(250, 204, 21, 0.15); padding: 0.15rem 0.45rem; border-radius: 4px;">⏳ PENDIENTE</span>`;

        const actionBtnLabel = m.played ? 'Cargar / Editar' : 'Cargar para Registrar';
        const actionBtnClass = m.played ? 'btn-secondary' : 'btn-primary';
        const actionBtnIcon = m.played ? 'fa-pen-to-square' : 'fa-bolt';

        const compArg = m.competition;
        const jArg = m.jornadaNumber !== null && m.jornadaNumber !== undefined ? m.jornadaNumber : 'null';
        const fixArg = m.fixtureMatchId ? `'${m.fixtureMatchId}'` : 'null';
        const phaseArg = m.phase ? `'${m.phase}'` : 'null';

        html += `
          <div class="pending-match-item ${m.played ? 'is-played' : 'is-pending'}">
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 0.5rem;">
              <span class="badge" style="background: ${m.compBg}; color: ${m.compColor}; font-weight: 800; font-size: 0.75rem; letter-spacing: 0.3px;">
                ${m.badgeText}
              </span>
              ${statusBadge}
            </div>

            <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.4rem 0.2rem; font-size: 0.86rem;">
              <div style="display: flex; align-items: center; gap: 0.45rem; flex: 1; overflow: hidden;">
                <img src="${m.team1Logo}" alt="" style="width: 20px; height: 20px; object-fit: contain; flex-shrink: 0;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
                <div style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${t1Display}</div>
              </div>
              <div style="padding: 0 0.5rem; font-weight: 900; color: ${m.played ? '#facc15' : 'var(--text-muted)'}; font-size: 0.9rem; flex-shrink: 0;">
                ${scoreText}
              </div>
              <div style="display: flex; align-items: center; gap: 0.45rem; flex: 1; justify-content: flex-end; overflow: hidden;">
                <div style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-align: right;">${t2Display}</div>
                <img src="${m.team2Logo}" alt="" style="width: 20px; height: 20px; object-fit: contain; flex-shrink: 0;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
              </div>
            </div>

            <div style="display: flex; justify-content: flex-end; margin-top: 0.2rem;">
              <button class="btn ${actionBtnClass} btn-sm" onclick="AdminApp.loadMatchToRegister('${compArg}', ${jArg}, ${fixArg}, ${phaseArg})" style="font-size: 0.78rem; padding: 0.3rem 0.7rem; font-weight: 700;">
                <i class="fa-solid ${actionBtnIcon}"></i> ${actionBtnLabel}
              </button>
            </div>
          </div>
        `;
      });
      html += `</div>`;
    }

    resultsContainer.innerHTML = html;
  },

  loadMatchToRegister(comp, jornada, fixtureMatchId, phase) {
    if (!comp) return;

    // 1. Cambiar selector de competencia
    const compSelect = document.getElementById('match-competition');
    if (compSelect) {
      compSelect.value = comp;
      this.onCompetitionChange();
    }

    // 2. Cargar jornada y partido si es de fixture (champions, oro, plata)
    if (comp === 'oro' || comp === 'plata' || comp === 'champions') {
      if (jornada) {
        const jornadaSel = document.getElementById('match-jornada-select');
        if (jornadaSel) {
          jornadaSel.value = jornada;
          this.onJornadaChange();
        }
      }
      if (fixtureMatchId) {
        const fixtureSel = document.getElementById('match-fixture-item-select');
        if (fixtureSel) {
          fixtureSel.value = fixtureMatchId;
          this.onFixtureMatchSelect(fixtureMatchId);
        }
      }
    } else if (comp === 'estelar') {
      // 3. Cargar fase si es Copa Estelar
      if (phase) {
        const phaseSel = document.getElementById('match-phase');
        if (phaseSel) {
          phaseSel.value = phase;
          this.onPhaseChange();
        }
      }
    }

    // 4. Scroll fluido y animación de resalte al cuadro de duelo
    const duelBox = document.querySelector('.match-duel-box');
    if (duelBox) {
      duelBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
      duelBox.classList.remove('duel-box-glow');
      void duelBox.offsetWidth; // Forzar reflow para reiniciar animación
      duelBox.classList.add('duel-box-glow');
    }

    const compLabels = {
      'champions': 'Champions League',
      'estelar': 'Copa Estelar',
      'oro': 'División Oro',
      'plata': 'División Plata'
    };
    const cLabel = compLabels[comp] || comp;
    const fechaLabel = jornada ? `Fecha ${jornada}` : (phase || '');
    this.showToast(`⚡ Partido cargado: ${cLabel} (${fechaLabel}). Listo para registrar resultado y eventos.`, 'success');
  },

  renderJornadaCard(comp, jornadaNum) {
    const container = document.getElementById('jornada-matches-grid');
    const titleEl = document.getElementById('export-division-title');
    const descEl = document.getElementById('jornada-card-desc');
    const restingEl = document.getElementById('export-resting-container');
    const seasonEl = document.getElementById('export-season-badge');
    if (!container || !this.data || !this.data.fixtures) return;

    const isChampions = comp === 'champions';
    const divName = comp === 'oro' ? 'DIVISIÓN ORO' : (comp === 'plata' ? 'DIVISIÓN PLATA' : (isChampions ? 'UEFA CHAMPIONS LEAGUE' : 'TORNEO'));
    const rounds = this.data.fixtures[comp] || [];
    const round = rounds.find(r => r.jornada === jornadaNum);
    const legLabel = round && round.type === 'vuelta' ? 'VUELTA' : (isChampions ? 'FASE DE GRUPOS' : 'IDA');

    if (titleEl) {
      titleEl.textContent = `${divName} • JORNADA ${jornadaNum} (${legLabel})`;
      titleEl.style.color = isChampions ? '#38bdf8' : (comp === 'plata' ? '#94a3b8' : 'var(--lmi-gold)');
    }
    if (seasonEl) seasonEl.textContent = `${this.data.season || 'Temporada 13'} • eFootball`;

    const restingList = [];
    if (round && round.restingTeams && Array.isArray(round.restingTeams) && round.restingTeams.length > 0) {
      round.restingTeams.forEach(item => {
        const t = this.getTeamById(item.teamId);
        if (t) restingList.push({ team: t, group: item.group || '' });
      });
    } else if (round && round.restingTeamId) {
      const t = this.getTeamById(round.restingTeamId);
      if (t) restingList.push({ team: t, group: '' });
    }

    if (descEl) {
      if (restingList.length > 0) {
        descEl.innerHTML = `Partidos programados para la Jornada ${jornadaNum} de ${divName}. ` +
          restingList.map(r => `<span style="display:inline-flex; align-items:center; gap:0.35rem; color:#facc15; font-weight:700;"><i class="fa-solid fa-moon"></i> Descansa ${r.group ? `(${r.group})` : ''}: ${this.escape(r.team.name)}</span>`).join(' &bull; ');
      } else {
        descEl.textContent = `Partidos programados para la Jornada ${jornadaNum} de ${divName}.`;
      }
    }

    if (restingEl) {
      if (restingList.length > 0) {
        restingEl.style.display = 'block';
        restingEl.innerHTML = `
          <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 1rem; padding: 0.65rem 1rem; background: rgba(250, 204, 21, 0.1); border: 1px dashed rgba(250, 204, 21, 0.4); border-radius: 8px;">
            <span style="font-size: 0.85rem; color: #cbd5e1; font-weight: 600;"><i class="fa-solid fa-bed" style="color: #facc15;"></i> Descansan esta jornada:</span>
            ${restingList.map(r => `
              <div style="display: flex; align-items: center; gap: 0.45rem;">
                ${r.group ? `<span style="font-size: 0.72rem; font-weight: 800; padding: 0.12rem 0.45rem; border-radius: 4px; background: rgba(56, 189, 248, 0.2); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.35);">${this.escape(r.group)}</span>` : ''}
                <img src="${this.escape(r.team.logo || 'Logos Equipos/default.png')}" alt="" style="width: 22px; height: 22px; object-fit: contain;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
                <strong style="color: #ffd100; font-size: 0.92rem;">${this.escape(r.team.name)}</strong>
              </div>
            `).join('')}
          </div>
        `;
      } else {
        restingEl.style.display = 'none';
        restingEl.innerHTML = '';
      }
    }

    container.innerHTML = '';

    if (!round || !round.matches || round.matches.length === 0) {
      container.innerHTML = '<p style="grid-column: 1/-1; color: var(--text-muted); text-align: center; padding: 1rem;">No hay partidos configurados para esta fecha.</p>';
      return;
    }

    round.matches.forEach(m => {
      const t1 = this.getTeamById(m.team1Id);
      const t2 = this.getTeamById(m.team2Id);
      const t1Name = t1 ? t1.name : m.team1Id;
      const t2Name = t2 ? t2.name : m.team2Id;
      const t1Logo = t1 && t1.logo ? t1.logo : '';
      const t2Logo = t2 && t2.logo ? t2.logo : '';

      const isAnnulled = !!m.annulled;
      const isPlayed = m.played;
      const scoreDisplay = isAnnulled ? 'ANULADO' : (isPlayed ? `${m.score1} - ${m.score2}` : 'VS');
      const badgeStyle = isAnnulled
        ? 'background: rgba(239, 68, 68, 0.2); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.4);'
        : (isPlayed
          ? 'background: rgba(16, 185, 129, 0.2); color: #10b981; border: 1px solid rgba(16, 185, 129, 0.4);'
          : 'background: rgba(255, 209, 0, 0.15); color: var(--lmi-gold); border: 1px solid rgba(255, 209, 0, 0.3);');
      const statusText = isAnnulled ? 'ANULADO' : (isPlayed ? 'FINALIZADO' : 'PENDIENTE');
      const groupBadge = m.group ? `<span style="font-size: 0.72rem; font-weight: 800; padding: 0.12rem 0.45rem; border-radius: 99px; background: rgba(56, 189, 248, 0.15); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.35);">${this.escape(m.group)}</span>` : '';

      const matchBox = document.createElement('div');
      matchBox.style.background = '#0d1629';
      matchBox.style.border = isChampions ? '1px solid rgba(56, 189, 248, 0.25)' : '1px solid var(--border-color)';
      matchBox.style.borderRadius = 'var(--radius-md)';
      matchBox.style.padding = '1rem';
      matchBox.style.display = 'flex';
      matchBox.style.flexDirection = 'column';
      matchBox.style.gap = '0.5rem';

      matchBox.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div style="display: flex; align-items: center; gap: 0.4rem;">
            ${groupBadge}
            <span style="font-size: 0.72rem; font-weight: 800; padding: 0.15rem 0.5rem; border-radius: 99px; ${badgeStyle}">
              ${statusText}
            </span>
          </div>
          <button class="btn btn-secondary" style="padding: 0.2rem 0.5rem; font-size: 0.75rem;" onclick="AdminApp.loadFixtureMatchToForm('${m.id}')" title="Cargar este partido en el marcador">
            <i class="fa-solid fa-pen-to-square"></i> Cargar
          </button>
        </div>

        <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; padding: 0.5rem 0;">
          <div style="flex: 1; display: flex; align-items: center; gap: 0.5rem;">
            ${t1Logo ? `<img src="${this.escape(t1Logo)}" style="width: 30px; height: 30px; object-fit: contain;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">` : ''}
            <span style="font-weight: 700; font-size: 0.9rem; color: #fff;">${this.escape(t1Name)}</span>
          </div>

          <div style="font-weight: 900; font-size: 1.2rem; color: ${isPlayed ? 'var(--lmi-gold)' : 'var(--text-muted)'}; padding: 0 0.5rem; text-align: center; min-width: 55px;">
            ${scoreDisplay}
          </div>

          <div style="flex: 1; display: flex; align-items: center; justify-content: flex-end; gap: 0.5rem;">
            <span style="font-weight: 700; font-size: 0.9rem; color: #fff; text-align: right;">${this.escape(t2Name)}</span>
            ${t2Logo ? `<img src="${this.escape(t2Logo)}" style="width: 30px; height: 30px; object-fit: contain;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">` : ''}
          </div>
        </div>
      `;

      container.appendChild(matchBox);
    });
  },

  loadFixtureMatchToForm(matchId) {
    const sel = document.getElementById('match-fixture-item-select');
    if (sel) {
      sel.value = matchId;
      this.onFixtureMatchSelect(matchId);
      this.showToast('Partido cargado en el marcador.', 'info');
      document.querySelector('.match-duel-box').scrollIntoView({ behavior: 'smooth' });
    }
  },

  async exportJornadaImage() {
    const target = document.getElementById('jornada-export-container');
    if (!target) return;
    const btn = document.getElementById('btn-export-jornada-img');
    const comp = document.getElementById('match-competition').value;
    const jornadaNum = document.getElementById('match-jornada-select').value;

    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Generando Imagen...';

    const unlockTimer = setTimeout(() => {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-camera"></i> <span>Exportar Jornada a Imagen (PNG)</span>';
      }
    }, 10000);

    // Clon limpio para renderizado sin cortes ni bloqueos
    const wrapper = document.createElement('div');
    wrapper.style.position = 'fixed';
    wrapper.style.left = '-9999px';
    wrapper.style.top = '0';
    wrapper.style.zIndex = '-100';
    wrapper.style.width = '960px';

    const clone = target.cloneNode(true);
    clone.style.width = '960px';
    clone.style.maxWidth = '960px';
    clone.style.boxSizing = 'border-box';
    clone.style.margin = '0';

    // 1. Reemplazar iconos font-awesome con emojis para evitar cuelgues de @font-face en html2canvas
    clone.querySelectorAll('i').forEach(icon => {
      const cls = icon.className || '';
      let emoji = '⚽';
      if (cls.includes('fa-trophy')) emoji = '🏆';
      else if (cls.includes('fa-bed') || cls.includes('fa-moon')) emoji = '💤';
      else if (cls.includes('fa-calendar')) emoji = '📅';
      const span = document.createElement('span');
      span.style.fontSize = '1.2rem';
      span.style.verticalAlign = 'middle';
      span.style.marginRight = '0.35rem';
      span.textContent = emoji;
      icon.parentNode.replaceChild(span, icon);
    });

    // 2. Pre-convertir imágenes ya renderizadas a Data URLs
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
      } catch (e) {}
    });

    wrapper.appendChild(clone);
    document.body.appendChild(wrapper);

    try {
      if (typeof html2canvas === 'undefined') {
        throw new Error('La librería html2canvas no está disponible.');
      }
      LMISeason.bind(AdminApp.data, clone);
      const canvasPromise = html2canvas(clone, {
        backgroundColor: '#090e1a',
        scale: 2,
        useCORS: true,
        allowTaint: true,
        imageTimeout: 3000,
        logging: false,
        width: 960,
        windowWidth: 960
      });

      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Tiempo de espera agotado al generar imagen.')), 9000)
      );

      const canvas = await Promise.race([canvasPromise, timeoutPromise]);
      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `LMI_Jornada_${jornadaNum}_${comp.toUpperCase()}_${LMISeason.title(this.data).replace(/\s+/g, "_")}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      this.showToast('¡Imagen de la jornada exportada con éxito!', 'success');
    } catch (err) {
      console.error('Error exportando imagen:', err);
      this.showToast(`Error al exportar imagen: ${err.message}`, 'error');
    } finally {
      clearTimeout(unlockTimer);
      wrapper.remove();
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-camera"></i> <span>Exportar Jornada a Imagen (PNG)</span>';
    }
  },

  onCopaPhaseFilterChange(phase) {
    this.renderCopaEstelarAdminBracket(phase);
  },

  renderCopaEstelarAdminBracket(phaseFilter = null) {
    const container = document.getElementById('copa-estelar-bracket-admin');
    if (!container || !this.data || !this.data.copaEstelarMatches) return;

    if (!phaseFilter) {
      phaseFilter = document.getElementById('copa-phase-filter-admin')?.value || 'all';
    }

    const subtitleEl = document.getElementById('copa-estelar-admin-subtitle');
    const phaseTitles = {
      'all': 'CUADRO OFICIAL DE ELIMINATORIAS (18 CLUBES)',
      'previa': 'RONDA PREVIA • RESULTADOS OFICIALES',
      'octavos': 'OCTAVOS DE FINAL (16 CLUBES) • RESULTADOS OFICIALES',
      'cuartos': 'CUARTOS DE FINAL (8 CLUBES) • RESULTADOS OFICIALES',
      'semis': 'SEMIFINALES (4 CLUBES) • RESULTADOS OFICIALES',
      'final': 'GRAN FINAL • PARTIDO POR EL TÍTULO'
    };
    if (subtitleEl) subtitleEl.textContent = phaseTitles[phaseFilter] || phaseTitles['all'];

    const matches = this.data.copaEstelarMatches;
    const teams = this.data.teams || [];

    const getTeamRow = (teamName, score) => {
      const isPlaceholder = !teamName || teamName.toLowerCase().startsWith('ganador');
      const teamObj = teams.find(t => t.name.toLowerCase() === (teamName || '').toLowerCase()) || { logo: 'Logos Equipos/default.png' };
      return `
        <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.38rem 0.6rem; background: #0f172a; border-radius: 6px; margin-bottom: 3px;">
          <div style="display: flex; align-items: center; gap: 0.55rem; max-width: 80%;">
            <img src="${teamObj.logo}" alt="" style="width: 22px; height: 22px; object-fit: contain;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
            <span style="font-size: 0.86rem; color: ${isPlaceholder ? '#94a3b8' : '#ffffff'}; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${teamName || 'Por clasificar'}</span>
          </div>
          <span style="font-size: 0.95rem; font-weight: 900; color: #facc15;">${score !== undefined && score !== null ? score : ''}</span>
        </div>
      `;
    };

    const getMatchBox = (m) => {
      const isFinal = m.fase && (m.fase.toLowerCase() === 'final' || m.fase.toLowerCase().includes('gran final'));
      const advanceBtn = !isFinal ? `
        <button class="btn btn-secondary" onclick="AdminApp.openAdvanceTeamModal('estelar', '${m.fase}')" style="padding: 0.22rem 0.5rem; font-size: 0.73rem; font-weight: 700; width: 100%; margin-top: 0.4rem; justify-content: center; display: inline-flex; align-items: center; gap: 0.35rem; background: rgba(147, 51, 234, 0.15); border: 1px solid rgba(147, 51, 234, 0.35); color: #c084fc;" title="Pasar un equipo de esta llave a la siguiente fase (Sin rival asignado o por W.O.)">
          <i class="fa-solid fa-forward-step" style="color: #c084fc;"></i> Pasar a Siguiente Fase
        </button>
      ` : '';

      return `
        <div style="background: #1e293b; border: 1px solid rgba(147, 51, 234, 0.35); border-radius: 8px; padding: 0.6rem; margin: 0.4rem 0; width: 100%; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.35rem;">
            <span style="font-size: 0.72rem; font-weight: 800; color: #c084fc; text-transform: uppercase; letter-spacing: 0.5px;">${m.fase || ''}</span>
            ${m.estado ? `<span style="font-size: 0.65rem; font-weight: 800; padding: 0.1rem 0.35rem; border-radius: 3px; background: ${m.estado.toLowerCase() === 'finalizado' ? 'rgba(74, 222, 128, 0.2); color: #4ade80;' : 'rgba(250, 204, 21, 0.2); color: #facc15;'}">${m.estado}</span>` : ''}
          </div>
          ${getTeamRow(m.team1, m.score1)}
          ${getTeamRow(m.team2, m.score2)}
          ${advanceBtn}
        </div>
      `;
    };

    const previa = matches.filter(m => m.fase && (m.fase.toLowerCase().includes('previa') || m.fase.toLowerCase().includes('preliminar')));
    const octavos = matches.filter(m => m.fase && m.fase.toLowerCase().includes('octavos'));
    const cuartos = matches.filter(m => m.fase && m.fase.toLowerCase().includes('cuartos'));
    const semis = matches.filter(m => m.fase && m.fase.toLowerCase().includes('semifinal'));
    const finalM = matches.find(m => m.fase && m.fase.toLowerCase() === 'final');

    if (phaseFilter !== 'all') {
      container.style.display = 'grid';
      container.style.gridTemplateColumns = 'repeat(auto-fit, minmax(280px, 1fr))';
      container.style.gap = '1rem';
      container.style.overflowX = 'visible';

      if (phaseFilter === 'previa') {
        container.innerHTML = previa.length ? previa.map(getMatchBox).join('') : '<div style="color: var(--text-muted); text-align: center; grid-column: 1/-1; padding: 2rem;">No hay partidos de Ronda Previa registrados.</div>';
      } else if (phaseFilter === 'octavos') {
        container.innerHTML = octavos.length ? octavos.map(getMatchBox).join('') : '<div style="color: var(--text-muted); text-align: center; grid-column: 1/-1; padding: 2rem;">No hay partidos de Octavos de Final registrados.</div>';
      } else if (phaseFilter === 'cuartos') {
        container.innerHTML = cuartos.length ? cuartos.map(getMatchBox).join('') : '<div style="color: var(--text-muted); text-align: center; grid-column: 1/-1; padding: 2rem;">No hay partidos de Cuartos de Final registrados.</div>';
      } else if (phaseFilter === 'semis') {
        container.innerHTML = semis.length ? semis.map(getMatchBox).join('') : '<div style="color: var(--text-muted); text-align: center; grid-column: 1/-1; padding: 2rem;">No hay partidos de Semifinales registrados.</div>';
      } else if (phaseFilter === 'final') {
        container.style.display = 'flex';
        container.style.justifyContent = 'center';
        container.innerHTML = finalM ? `<div style="max-width: 440px; width: 100%;">${getMatchBox(finalM)}</div>` : '<div style="color: var(--text-muted); text-align: center; padding: 2rem;">No hay partido de Gran Final registrado aún.</div>';
      }
      return;
    }

    // Default: 'all' (Cuadro Completo)
    container.style.display = 'flex';
    container.style.gridTemplateColumns = '';
    container.style.justifyContent = 'space-between';
    container.style.gap = '1.25rem';
    container.style.overflowX = 'auto';

    let html = '';
    if (previa.length) {
      html += `<div style="flex: 1; min-width: 210px; display: flex; flex-direction: column; justify-content: space-around;">
        <h4 style="color: #c084fc; text-align: center; border-bottom: 2px solid #a855f7; padding-bottom: 0.4rem; font-size: 0.9rem;">Ronda Previa</h4>
        ${previa.map(getMatchBox).join('')}
      </div>`;
    }
    if (octavos.length) {
      html += `<div style="flex: 1; min-width: 220px; display: flex; flex-direction: column; justify-content: space-around;">
        <h4 style="color: #38bdf8; text-align: center; border-bottom: 2px solid #0284c7; padding-bottom: 0.4rem; font-size: 0.9rem;">Octavos de Final</h4>
        ${octavos.map(getMatchBox).join('')}
      </div>`;
    }
    if (cuartos.length) {
      html += `<div style="flex: 1; min-width: 220px; display: flex; flex-direction: column; justify-content: space-around;">
        <h4 style="color: #facc15; text-align: center; border-bottom: 2px solid #eab308; padding-bottom: 0.4rem; font-size: 0.9rem;">Cuartos de Final</h4>
        ${cuartos.map(getMatchBox).join('')}
      </div>`;
    }
    if (semis.length) {
      html += `<div style="flex: 1; min-width: 220px; display: flex; flex-direction: column; justify-content: space-around;">
        <h4 style="color: #f97316; text-align: center; border-bottom: 2px solid #ea580c; padding-bottom: 0.4rem; font-size: 0.9rem;">Semifinales</h4>
        ${semis.map(getMatchBox).join('')}
      </div>`;
    }
    if (finalM) {
      html += `<div style="flex: 1; min-width: 220px; display: flex; flex-direction: column; justify-content: center;">
        <h4 style="color: #ffd700; text-align: center; border-bottom: 2px solid #ffd700; padding-bottom: 0.4rem; font-size: 0.9rem;">Gran Final</h4>
        ${getMatchBox(finalM)}
      </div>`;
    }

    container.innerHTML = html;
  },

  async exportCopaEstelarImage() {
    const phaseFilter = document.getElementById('copa-phase-filter-admin')?.value || 'all';
    this.renderCopaEstelarAdminBracket(phaseFilter);

    const target = document.getElementById('copa-estelar-admin-export-container') || document.getElementById('copa-estelar-bracket-admin');
    if (!target) return;
    const btn = document.getElementById('btn-export-copa-estelar-img');
    const btnBar = document.getElementById('btn-export-copa-estelar-img-admin');

    const setBusy = (isBusy) => {
      [btn, btnBar].forEach(b => {
        if (!b) return;
        b.disabled = isBusy;
        b.innerHTML = isBusy 
          ? '<i class="fa-solid fa-spinner fa-spin"></i> Generando...' 
          : '<i class="fa-solid fa-camera" style="color: #c084fc;"></i> <span>Exportar a Imagen (PNG)</span>';
      });
    };

    setBusy(true);

    const unlockTimer = setTimeout(() => {
      setBusy(false);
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

    const innerBracket = clone.querySelector('#copa-estelar-bracket-admin') || clone;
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
      } catch (e) {}
    });

    wrapper.appendChild(clone);
    document.body.appendChild(wrapper);

    try {
      if (typeof html2canvas === 'undefined') {
        throw new Error('La librería html2canvas no está disponible.');
      }

      LMISeason.bind(AdminApp.data, clone);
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
      const seasonSuffix = (this.data && this.data.season) ? `_${this.data.season.replace(/\s+/g, '_')}` : '_T13';
    a.download = `LMI_Copa_Estelar_${fileSuffix}${seasonSuffix}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      this.showToast(`¡Imagen oficial de Copa Estelar (${isSinglePhase ? phaseFilter.toUpperCase() : 'Cuadro Completo'}) exportada con éxito!`, 'success');
    } catch (err) {
      console.error('Error exportando imagen de Copa Estelar:', err);
      this.showToast(`Error al exportar imagen: ${err.message}`, 'error');
    } finally {
      clearTimeout(unlockTimer);
      wrapper.remove();
      setBusy(false);
    }
  },

  onChampionsPhaseFilterChange(phase) {
    this.renderChampionsAdminBracket(phase);
  },

  renderChampionsAdminBracket(phaseFilter = null) {
    const container = document.getElementById('champions-bracket-admin');
    if (!container || !this.data || !this.data.championsLeagueMatches) return;

    if (!phaseFilter) {
      phaseFilter = document.getElementById('champions-phase-filter-admin')?.value || 'all';
    }

    const subtitleEl = document.getElementById('champions-admin-subtitle');
    const phaseTitles = {
      'all': (typeof LMIChampions12 !== 'undefined' && LMIChampions12.activo(this.data)) ? 'FASE 2 · ELIMINATORIAS (12 CLASIFICADOS)' : 'CUADRO OFICIAL DE ELIMINATORIAS (16 CLUBES)',
      'previa': 'RONDA PREVIA (8 CLUBES) · PARTIDO ÚNICO',
      'octavos': 'OCTAVOS DE FINAL (16 CLUBES) • RESULTADOS OFICIALES',
      'cuartos': 'CUARTOS DE FINAL (8 CLUBES) • RESULTADOS OFICIALES',
      'semis': 'SEMIFINALES (4 CLUBES) • RESULTADOS OFICIALES',
      'final': 'GRAN FINAL • PARTIDO POR EL TÍTULO'
    };
    if (subtitleEl) subtitleEl.textContent = phaseTitles[phaseFilter] || phaseTitles['all'];

    const matches = this.data.championsLeagueMatches;
    const teams = this.data.teams || [];

    const getTeamRow = (teamName, score) => {
      const isPlaceholder = !teamName || teamName.toLowerCase().startsWith('ganador');
      const teamObj = teams.find(t => t.name.toLowerCase() === (teamName || '').toLowerCase()) || { logo: 'Logos Equipos/default.png' };
      return `
        <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.38rem 0.6rem; background: #0c1c38; border-radius: 6px; margin-bottom: 3px;">
          <div style="display: flex; align-items: center; gap: 0.55rem; max-width: 80%;">
            <img src="${teamObj.logo}" alt="" style="width: 22px; height: 22px; object-fit: contain;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
            <span style="font-size: 0.86rem; color: ${isPlaceholder ? '#94a3b8' : '#ffffff'}; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${teamName || 'Por clasificar'}</span>
          </div>
          <span style="font-size: 0.95rem; font-weight: 900; color: #38bdf8;">${score !== undefined && score !== null ? score : ''}</span>
        </div>
      `;
    };

    const getMatchBox = (m) => {
      const isFinal = m.fase && (m.fase.toLowerCase() === 'final' || m.fase.toLowerCase().includes('gran final'));
      const advanceBtn = !isFinal ? `
        <button class="btn btn-secondary" onclick="AdminApp.openAdvanceTeamModal('champions_ko', '${m.fase}')" style="padding: 0.22rem 0.5rem; font-size: 0.73rem; font-weight: 700; width: 100%; margin-top: 0.4rem; justify-content: center; display: inline-flex; align-items: center; gap: 0.35rem; background: rgba(56, 189, 248, 0.15); border: 1px solid rgba(56, 189, 248, 0.35); color: #38bdf8;" title="Pasar un equipo de esta llave a la siguiente fase">
          <i class="fa-solid fa-forward-step" style="color: #38bdf8;"></i> Pasar a Siguiente Fase
        </button>
      ` : '';

      return `
        <div style="background: #0f274a; border: 1px solid rgba(56, 189, 248, 0.35); border-radius: 8px; padding: 0.6rem; margin: 0.4rem 0; width: 100%; box-shadow: 0 4px 10px rgba(0,0,0,0.25);">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.35rem;">
            <span style="font-size: 0.72rem; font-weight: 800; color: #38bdf8; text-transform: uppercase; letter-spacing: 0.5px;">${m.fase || ''}</span>
            ${m.estado ? `<span style="font-size: 0.65rem; font-weight: 800; padding: 0.1rem 0.35rem; border-radius: 3px; background: ${m.estado.toLowerCase() === 'finalizado' ? 'rgba(74, 222, 128, 0.2); color: #4ade80;' : 'rgba(250, 204, 21, 0.2); color: #facc15;'}">${m.estado}</span>` : ''}
          </div>
          ${getTeamRow(m.team1, m.score1)}
          ${getTeamRow(m.team2, m.score2)}
          <button onclick="AdminApp.loadChampionsMatchToStudio('${m.fase}')" class="btn btn-secondary" style="padding: 0.25rem 0.5rem; font-size: 0.72rem; font-weight: 700; width: 100%; margin-top: 0.35rem; justify-content: center; display: inline-flex; align-items: center; gap: 0.35rem; background: rgba(56, 189, 248, 0.2); border: 1px solid rgba(56, 189, 248, 0.4); color: #38bdf8;">
            <i class="fa-solid fa-pen-to-square"></i> Cargar Marcador en Registro
          </button>
          ${advanceBtn}
        </div>
      `;
    };

    const getTieBox = (tieBase, idaMatch, vueltaMatch) => {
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

      let statusBadge = '<span style="font-size: 0.65rem; font-weight: 800; padding: 0.1rem 0.35rem; border-radius: 3px; background: rgba(250, 204, 21, 0.2); color: #facc15;">Pendiente</span>';
      if (isTieFinished) {
        statusBadge = '<span style="font-size: 0.65rem; font-weight: 800; padding: 0.1rem 0.35rem; border-radius: 3px; background: rgba(74, 222, 128, 0.2); color: #4ade80;">Finalizado</span>';
      } else if (hasIda || hasVuelta) {
        statusBadge = '<span style="font-size: 0.65rem; font-weight: 800; padding: 0.1rem 0.35rem; border-radius: 3px; background: rgba(56, 189, 248, 0.2); color: #38bdf8;">En Curso (1/2)</span>';
      }

      return `
        <div style="background: #0f274a; border: 1px solid rgba(56, 189, 248, 0.35); border-radius: 8px; padding: 0.6rem; margin: 0.45rem 0; width: 100%; box-shadow: 0 4px 10px rgba(0,0,0,0.25);">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.35rem; border-bottom: 1px solid rgba(56, 189, 248, 0.15); padding-bottom: 0.25rem;">
            <span style="font-size: 0.75rem; font-weight: 800; color: #38bdf8; text-transform: uppercase; letter-spacing: 0.5px;">${tieBase} (Ida y Vuelta)</span>
            ${statusBadge}
          </div>

          <!-- Partido de Ida -->
          <div style="background: rgba(12, 28, 56, 0.6); border-radius: 6px; padding: 0.35rem 0.45rem; margin-bottom: 0.3rem;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.2rem;">
              <span style="font-size: 0.68rem; font-weight: 800; color: #94a3b8;"><i class="fa-solid fa-play" style="font-size: 0.58rem; color: #38bdf8;"></i> IDA</span>
              <button onclick="AdminApp.loadChampionsMatchToStudio('${m1.fase}')" class="btn btn-secondary" style="padding: 0.12rem 0.45rem; font-size: 0.66rem; background: rgba(56, 189, 248, 0.15); border: 1px solid rgba(56, 189, 248, 0.3); color: #38bdf8; cursor: pointer;">
                <i class="fa-solid fa-pen-to-square"></i> Cargar Ida
              </button>
            </div>
            ${getTeamRow(m1.team1, s1_ida)}
            ${getTeamRow(m1.team2, s2_ida)}
          </div>

          <!-- Partido de Vuelta -->
          <div style="background: rgba(12, 28, 56, 0.6); border-radius: 6px; padding: 0.35rem 0.45rem; margin-bottom: 0.3rem;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.2rem;">
              <span style="font-size: 0.68rem; font-weight: 800; color: #94a3b8;"><i class="fa-solid fa-rotate" style="font-size: 0.58rem; color: #38bdf8;"></i> VUELTA</span>
              <button onclick="AdminApp.loadChampionsMatchToStudio('${m2.fase}')" class="btn btn-secondary" style="padding: 0.12rem 0.45rem; font-size: 0.66rem; background: rgba(56, 189, 248, 0.15); border: 1px solid rgba(56, 189, 248, 0.3); color: #38bdf8; cursor: pointer;">
                <i class="fa-solid fa-pen-to-square"></i> Cargar Vuelta
              </button>
            </div>
            ${getTeamRow(m2.team1, s1_vue)}
            ${getTeamRow(m2.team2, s2_vue)}
          </div>

          <!-- Marcador Global -->
          ${(hasIda || hasVuelta) ? `
            <div style="background: linear-gradient(135deg, rgba(56, 189, 248, 0.15) 0%, rgba(14, 165, 233, 0.05) 100%); border: 1px solid rgba(56, 189, 248, 0.35); border-radius: 6px; padding: 0.3rem 0.5rem; display: flex; justify-content: space-between; align-items: center; margin: 0.35rem 0;">
              <span style="font-size: 0.7rem; font-weight: 800; color: #38bdf8;">GLOBAL:</span>
              <span style="font-size: 0.85rem; font-weight: 900; color: #ffffff;">${totA} - ${totB}</span>
              ${winner ? `<span style="font-size: 0.7rem; font-weight: 800; color: #4ade80;"><i class="fa-solid fa-circle-check"></i> ${winner}</span>` : ''}
            </div>
          ` : ''}

          <button class="btn btn-secondary" onclick="AdminApp.openAdvanceTeamModal('champions_ko', '${m1.fase}')" style="padding: 0.22rem 0.5rem; font-size: 0.72rem; font-weight: 700; width: 100%; margin-top: 0.35rem; justify-content: center; display: inline-flex; align-items: center; gap: 0.35rem; background: rgba(56, 189, 248, 0.12); border: 1px solid rgba(56, 189, 248, 0.3); color: #38bdf8;" title="Pasar un equipo de esta llave a la siguiente fase">
            <i class="fa-solid fa-forward-step" style="color: #38bdf8;"></i> Pasar a Siguiente Fase
          </button>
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
          boxes.push(getTieBox(tieName, ida, vuelta));
        } else {
          const single = matches.find(m => m.fase && m.fase.toLowerCase() === tieName.toLowerCase());
          if (single) boxes.push(getMatchBox(single));
        }
      }
      return boxes;
    };

    const previaTies = getTieBoxes(8, 'Ronda Previa');
    const octavosTies = getTieBoxes(8, 'Octavos');
    const cuartosTies = getTieBoxes(4, 'Cuartos');
    const semisTies = getTieBoxes(2, 'Semifinal');
    const finalIda = matches.find(m => m.fase && m.fase.toLowerCase() === 'final (ida)');
    const finalVuelta = matches.find(m => m.fase && m.fase.toLowerCase() === 'final (vuelta)');
    const finalM = matches.find(m => m.fase && m.fase.toLowerCase() === 'final');
    const finalBoxHtml = (finalIda || finalVuelta) ? getTieBox('Final', finalIda, finalVuelta) : (finalM ? getMatchBox(finalM) : '');

    if (phaseFilter !== 'all') {
      container.style.display = 'grid';
      container.style.gridTemplateColumns = 'repeat(auto-fit, minmax(290px, 1fr))';
      container.style.gap = '1rem';
      container.style.overflowX = 'visible';

      if (phaseFilter === 'previa') {
        container.innerHTML = previaTies.length ? previaTies.join('') : '<div style="color: var(--text-muted); text-align: center; grid-column: 1/-1; padding: 2rem;">No hay partidos de Ronda Previa registrados.</div>';
      } else if (phaseFilter === 'octavos') {
        container.innerHTML = octavosTies.length ? octavosTies.join('') : '<div style="color: var(--text-muted); text-align: center; grid-column: 1/-1; padding: 2rem;">No hay partidos de Octavos de Final registrados.</div>';
      } else if (phaseFilter === 'cuartos') {
        container.innerHTML = cuartosTies.length ? cuartosTies.join('') : '<div style="color: var(--text-muted); text-align: center; grid-column: 1/-1; padding: 2rem;">No hay partidos de Cuartos de Final registrados.</div>';
      } else if (phaseFilter === 'semis') {
        container.innerHTML = semisTies.length ? semisTies.join('') : '<div style="color: var(--text-muted); text-align: center; grid-column: 1/-1; padding: 2rem;">No hay partidos de Semifinales registrados.</div>';
      } else if (phaseFilter === 'final') {
        container.style.display = 'flex';
        container.style.justifyContent = 'center';
        container.innerHTML = finalBoxHtml ? `<div style="max-width: 440px; width: 100%;">${finalBoxHtml}</div>` : '<div style="color: var(--text-muted); text-align: center; padding: 2rem;">No hay partido de Gran Final registrado aún.</div>';
      }
      return;
    }

    // Default: 'all' (Cuadro Completo)
    container.style.display = 'flex';
    container.style.gridTemplateColumns = '';
    container.style.justifyContent = 'space-between';
    container.style.gap = '1.25rem';
    container.style.overflowX = 'auto';

    let html = '';
    if (previaTies.length) {
      html += `<div style="flex: 1; min-width: 240px; display: flex; flex-direction: column; justify-content: space-around; gap: 0.4rem;">
        <h4 style="color: #c084fc; text-align: center; border-bottom: 2px solid #9333ea; padding-bottom: 0.4rem; font-size: 0.9rem;"><i class="fa-solid fa-bolt"></i> Ronda Previa</h4>
        ${previaTies.join('')}
      </div>`;
    }
    if (octavosTies.length) {
      html += `<div style="flex: 1; min-width: 250px; display: flex; flex-direction: column; justify-content: space-around; gap: 0.4rem;">
        <h4 style="color: #38bdf8; text-align: center; border-bottom: 2px solid #0284c7; padding-bottom: 0.4rem; font-size: 0.9rem;"><i class="fa-solid fa-shield-halved"></i> Octavos de Final</h4>
        ${octavosTies.join('')}
      </div>`;
    }
    if (cuartosTies.length) {
      html += `<div style="flex: 1; min-width: 240px; display: flex; flex-direction: column; justify-content: space-around; gap: 0.5rem;">
        <h4 style="color: #38bdf8; text-align: center; border-bottom: 2px solid #0284c7; padding-bottom: 0.4rem; font-size: 0.9rem;"><i class="fa-solid fa-gamepad"></i> Cuartos de Final</h4>
        ${cuartosTies.join('')}
      </div>`;
    }
    if (semisTies.length) {
      html += `<div style="flex: 1; min-width: 240px; display: flex; flex-direction: column; justify-content: space-around; gap: 1rem;">
        <h4 style="color: #60a5fa; text-align: center; border-bottom: 2px solid #3b82f6; padding-bottom: 0.4rem; font-size: 0.9rem;"><i class="fa-solid fa-shield"></i> Semifinales</h4>
        ${semisTies.join('')}
      </div>`;
    }
    if (finalBoxHtml) {
      html += `<div style="flex: 1; min-width: 240px; display: flex; flex-direction: column; justify-content: center;">
        <h4 style="color: #ffd700; text-align: center; border-bottom: 2px solid #ffd700; padding-bottom: 0.4rem; font-size: 0.9rem;"><i class="fa-solid fa-trophy"></i> Gran Final</h4>
        ${finalBoxHtml}
      </div>`;
    }

    container.innerHTML = html;
  },

  loadChampionsMatchToStudio(phase) {
    this.switchView('matches');
    const compSel = document.getElementById('match-competition');
    if (compSel) compSel.value = 'champions_ko';
    this.onCompetitionChange();
    const phaseSel = document.getElementById('match-phase');
    if (phaseSel) {
      phaseSel.value = phase;
      this.onPhaseChange();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  async createChampionsGroupsCanvas() {
    const groups = Object.entries(this.data?.championsGroups || {});
    if (!groups.length || !groups.some(([, g]) => g.teams?.length)) {
      throw new Error('Primero genera y guarda los grupos de Champions.');
    }
    const width = 1600, margin = 64, gap = 28, columns = 3;
    const rowHeight = 92, cardHeader = 84, cardPadding = 20;
    const rows = Math.ceil(groups.length / columns);
    const maxTeams = Math.max(...groups.map(([, g]) => (g.teams || []).length));
    const cardHeight = cardHeader + maxTeams * rowHeight + cardPadding;
    const headerHeight = 234, footerHeight = 98;
    const height = headerHeight + rows * cardHeight + (rows - 1) * gap + footerHeight;
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Tu navegador no permite generar la imagen.');
    if (document.fonts?.ready) await document.fonts.ready;
    const background = ctx.createLinearGradient(0, 0, width, height);
    background.addColorStop(0, '#06152e'); background.addColorStop(1, '#103b69');
    ctx.fillStyle = background; ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#38bdf8'; ctx.fillRect(margin, 52, 64, 6);
    ctx.font = '700 23px Arial'; ctx.fillText('LIGA MÁSTER INTERNACIONAL', margin, 102);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 48px Arial';
    ctx.fillText('UEFA CHAMPIONS LEAGUE', margin, 162);
    const season = String(this.data.season || 'Temporada');
    ctx.fillStyle = '#facc15'; ctx.font = '700 26px Arial'; ctx.textAlign = 'right';
    ctx.fillText(season, width - margin, 100, 520);
    ctx.fillStyle = '#b9d4ee'; ctx.font = '400 24px Arial'; ctx.textAlign = 'left';
    const teamCount = new Set(groups.flatMap(([, g]) => g.teams || [])).size;
    ctx.fillText(`FASE DE GRUPOS  •  ${groups.length} GRUPOS  •  ${teamCount} CLUBES`, margin, 205);

    const teams = new Map((this.data.teams || []).map(t => [t.id, t]));
    const logoEntries = await Promise.all([...new Set(groups.flatMap(([, g]) => g.teams || []))].map(async id => {
      const logo = teams.get(id)?.logo;
      if (!logo) return [id, null];
      const image = await new Promise(resolve => {
        const img = new Image(); img.crossOrigin = 'anonymous';
        let timer;
        const finish = value => { clearTimeout(timer); img.onload = null; img.onerror = null; resolve(value); };
        img.onload = () => finish(img.naturalWidth ? img : null);
        img.onerror = () => finish(null);
        timer = setTimeout(() => finish(null), 5000);
        img.src = logo;
      });
      return [id, image];
    }));
    const logos = new Map(logoEntries);
    const cardWidth = (width - 2 * margin - (columns - 1) * gap) / columns;
    groups.forEach(([key, group], index) => {
      const x = margin + (index % columns) * (cardWidth + gap);
      const y = headerHeight + Math.floor(index / columns) * (cardHeight + gap);
      ctx.fillStyle = '#0a213f'; ctx.fillRect(x, y, cardWidth, cardHeight);
      ctx.strokeStyle = '#2d5b84'; ctx.lineWidth = 2; ctx.strokeRect(x, y, cardWidth, cardHeight);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(x, y, cardWidth, 5);
      ctx.font = '700 28px Arial'; ctx.fillStyle = '#ffffff';
      ctx.fillText(String(group.name || key).toUpperCase(), x + 24, y + 51, cardWidth - 145);
      ctx.textAlign = 'right'; ctx.fillStyle = '#8eb8dc'; ctx.font = '400 19px Arial';
      ctx.fillText(`${(group.teams || []).length} clubes`, x + cardWidth - 24, y + 49);
      ctx.textAlign = 'left';
      (group.teams || []).forEach((id, teamIndex) => {
        const team = teams.get(id);
        const top = y + cardHeader + teamIndex * rowHeight;
        if (teamIndex % 2 === 0) { ctx.fillStyle = '#102d4d'; ctx.fillRect(x + 12, top, cardWidth - 24, rowHeight); }
        const logo = logos.get(id);
        if (logo) {
          ctx.fillStyle = '#f1f7fc'; ctx.beginPath(); ctx.arc(x + 56, top + rowHeight / 2, 34, 0, Math.PI * 2); ctx.fill();
          const scale = Math.min(58 / logo.naturalWidth, 58 / logo.naturalHeight);
          const w = logo.naturalWidth * scale, h = logo.naturalHeight * scale;
          ctx.drawImage(logo, x + 27 + (58 - w) / 2, top + (rowHeight - h) / 2, w, h);
        } else {
          ctx.fillStyle = '#28577d'; ctx.beginPath(); ctx.arc(x + 56, top + rowHeight / 2, 26, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.font = '700 23px Arial'; ctx.textAlign = 'center';
          ctx.fillText(String(team?.name || id).charAt(0), x + 56, top + rowHeight / 2 + 8); ctx.textAlign = 'left';
        }
        // Wrap long club names into two lines without truncating them.
        const name = String(team?.name || id), maxWidth = cardWidth - 125;
        ctx.font = '700 23px Arial'; ctx.fillStyle = '#f0f7ff';
        const words = name.split(/\s+/); const lines = []; let line = '';
        words.forEach(word => {
          const candidate = line ? `${line} ${word}` : word;
          if (line && ctx.measureText(candidate).width > maxWidth) { lines.push(line); line = word; }
          else line = candidate;
        });
        if (line) lines.push(line);
        const visibleLines = lines.length > 2 ? [lines[0], lines.slice(1).join(' ')] : lines;
        visibleLines.forEach((text, i) => ctx.fillText(text, x + 106, top + rowHeight / 2 + 8 + (i - (visibleLines.length - 1) / 2) * 28, maxWidth));
      });
    });
    ctx.fillStyle = '#8eb8dc'; ctx.font = '400 20px Arial';
    ctx.fillText('LMI • GRUPOS OFICIALES', margin, height - 40);
    ctx.textAlign = 'right'; ctx.fillText(season, width - margin, height - 40); ctx.textAlign = 'left';
    return canvas;
  },

  async exportChampionsGroupsImage() {
    const button = document.getElementById('btn-export-champions-groups');
    if (button?.disabled) return;
    const original = button?.innerHTML;
    if (button) { button.disabled = true; button.textContent = 'Generando imagen…'; }
    try {
      const canvas = await this.createChampionsGroupsCanvas();
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('No se pudo crear el archivo PNG.');
      const url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url;
      const season = String(this.data.season || 'Temporada').replace(/[^\p{L}\p{N}]+/gu, '_');
      link.download = `LMI_Champions_Grupos_${season}.png`;
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      this.showToast('Grupos de Champions descargados en una sola imagen PNG.', 'success');
    } catch (error) {
      console.error('Error exportando grupos Champions:', error);
      this.showToast(error.message || 'No se pudo exportar la imagen.', 'error');
    } finally {
      if (button) { button.disabled = false; button.innerHTML = original; }
    }
  },

  async exportChampionsAdminImage() {
    const phaseFilter = document.getElementById('champions-phase-filter-admin')?.value || 'all';
    this.renderChampionsAdminBracket(phaseFilter);

    const target = document.getElementById('champions-admin-export-container') || document.getElementById('champions-bracket-admin');
    if (!target) return;
    const btn = document.getElementById('btn-export-champions-img');
    const btnBar = document.getElementById('btn-export-champions-img-admin');

    const setBusy = (isBusy) => {
      [btn, btnBar].forEach(b => {
        if (!b) return;
        b.disabled = isBusy;
        b.innerHTML = isBusy 
          ? '<i class="fa-solid fa-spinner fa-spin"></i> Generando...' 
          : '<i class="fa-solid fa-camera" style="color: #38bdf8;"></i> <span>Exportar Llaves Champions</span>';
      });
    };

    setBusy(true);

    const unlockTimer = setTimeout(() => {
      setBusy(false);
    }, 10000);

    const isSinglePhase = phaseFilter !== 'all';
    const targetWidth = isSinglePhase ? 1100 : 1320;
    const wrapperWidth = targetWidth + 40;

    const wrapper = document.createElement('div');
    wrapper.style.position = 'fixed';
    wrapper.style.top = '0';
    wrapper.style.left = '-12000px';
    wrapper.style.width = `${wrapperWidth}px`;
    wrapper.style.background = '#050e1d';
    wrapper.style.zIndex = '-99999';
    wrapper.style.pointerEvents = 'none';

    const clone = target.cloneNode(true);
    clone.style.width = `${targetWidth}px`;
    clone.style.minWidth = `${targetWidth}px`;
    clone.style.maxWidth = `${targetWidth}px`;
    clone.style.overflow = 'visible';
    clone.style.margin = '0 auto';

    wrapper.appendChild(clone);
    document.body.appendChild(wrapper);

    try {
      if (typeof html2canvas === 'undefined') {
        throw new Error('html2canvas no está disponible.');
      }

      LMISeason.bind(AdminApp.data, clone);
      const canvas = await html2canvas(clone, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#050e1d',
        logging: false,
        width: targetWidth,
        windowWidth: wrapperWidth
      });

      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      const fileSuffix = isSinglePhase ? phaseFilter.toUpperCase() : (typeof LMIChampions12 !== 'undefined' && LMIChampions12.activo(this.data)) ? '12_Clasificados' : 'Eliminatorias_Top8';
      const seasonSuffix = (this.data && this.data.season) ? `_${this.data.season.replace(/\s+/g, '_')}` : '_T13';
    a.download = `LMI_Champions_League_${fileSuffix}${seasonSuffix}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      this.showToast(`¡Imagen oficial de Champions League (${isSinglePhase ? phaseFilter.toUpperCase() : 'Cuadro Completo'}) exportada con éxito!`, 'success');
    } catch (err) {
      console.error('Error exportando imagen de Champions:', err);
      this.showToast(`Error al exportar imagen: ${err.message}`, 'error');
    } finally {
      clearTimeout(unlockTimer);
      wrapper.remove();
      setBusy(false);
    }
  },

  // ==================== TABLAS DE POSICIONES Y EXPORTACIÓN A IMAGEN ====================
  currentAdminStandingsDivision: 'oro',

  calculateDivisionStandings(division) {
    if (!this.data || !this.data.teams) return [];
    
    const divTeams = division === 'champions' 
      ? this.data.teams 
      : (division === 'plata'
          ? this.data.teams.filter(t => (t.division || 'oro') === 'plata' && (!!AdminApp.data.seasonConfig || t.id !== 'vascodagama') && !t.hidden)
          : this.data.teams.filter(t => (t.division || 'oro') === division && !t.hidden));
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

    const rounds = (this.data.fixtures && this.data.fixtures[division]) || [];
    rounds.forEach(r => {
      (r.matches || []).forEach(m => {
        if (m.played && m.score1 !== null && m.score2 !== null) {
          // Si el partido está anulado: cuenta como jugado para ambos pero sin puntos ni goles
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
    list.forEach(item => { item.dg = item.gf - item.gc; });
    list.sort((a, b) => {
      const bajas = Number(LMISeason.baja(this.data, a.team.id)) - Number(LMISeason.baja(this.data, b.team.id));
      if (['oro','plata'].includes(division)) { if (bajas) return bajas; }
      if (b.pts !== a.pts) return b.pts - a.pts;
      if (b.dg !== a.dg) return b.dg - a.dg;
      if (b.gf !== a.gf) return b.gf - a.gf;
      return (a.team.name || '').localeCompare(b.team.name || '');
    });

    return list;
  },

  switchAdminStandingsDivision(division) {
    if (LMISeason.unified(this.data) && division === 'plata') division = 'oro';
    this.currentAdminStandingsDivision = division;
    const btnOro = document.getElementById('btn-admin-tab-oro');
    const btnPlata = document.getElementById('btn-admin-tab-plata');
    const btnChampions = document.getElementById('btn-admin-tab-champions');
    
    [
      { btn: btnOro, id: 'oro', bg: 'linear-gradient(135deg, #d97706, #b45309)', color: '#fff' },
      { btn: btnPlata, id: 'plata', bg: 'linear-gradient(135deg, #475569, #334155)', color: '#fff' },
      { btn: btnChampions, id: 'champions', bg: 'linear-gradient(135deg, #0284c7, #0369a1)', color: '#fff' }
    ].forEach(item => {
      if (!item.btn) return;
      if (item.id === division) {
        item.btn.classList.add('active');
        item.btn.style.background = item.bg;
        item.btn.style.color = item.color;
      } else {
        item.btn.classList.remove('active');
        item.btn.style.background = 'transparent';
        item.btn.style.color = item.id === 'champions' ? '#38bdf8' : '#94a3b8';
      }
    });

    this.renderAdminStandings(division);
  },

  renderAdminStandings(division) {
    const div = division || this.currentAdminStandingsDivision || 'oro';
    const standings = this.calculateDivisionStandings(div);
    const tbody = document.getElementById('admin-standings-tbody');
    const titleEl = document.getElementById('admin-standings-title');
    const subEl = document.getElementById('admin-standings-subtitle');
    const badgeEl = document.getElementById('admin-standings-badge');
    const legendEl = document.getElementById('admin-standings-legend');

    const isOro = div === 'oro';
    const isChampions = div === 'champions';
    let divName = 'DIVISIÓN ORO';
    if (div === 'plata') divName = 'DIVISIÓN PLATA';
    if (isChampions) divName = 'CHAMPIONS LEAGUE &bull; GRUPOS';
    const totalTeams = standings.length;

    if (titleEl) {
      titleEl.innerHTML = `LIGA MÁSTER INTERNACIONAL &bull; ${divName}`;
    }
    if (subEl) {
      subEl.innerHTML = `TABLA OFICIAL DE POSICIONES &bull; ${totalTeams} CLUBES`;
    }
    if (badgeEl) {
      badgeEl.textContent = `${totalTeams} CLUBES`;
      if (isChampions) {
        badgeEl.style.background = 'rgba(2, 132, 199, 0.2)';
        badgeEl.style.borderColor = '#0284c7';
        badgeEl.style.color = '#38bdf8';
      } else if (isOro) {
        badgeEl.style.background = 'rgba(217, 119, 6, 0.2)';
        badgeEl.style.borderColor = '#d97706';
        badgeEl.style.color = '#fde047';
      } else {
        badgeEl.style.background = 'rgba(148, 163, 184, 0.2)';
        badgeEl.style.borderColor = '#94a3b8';
        badgeEl.style.color = '#e2e8f0';
      }
    }

    if (!tbody) return;

    if (standings.length === 0) {
      tbody.innerHTML = '<tr><td colspan="10" style="text-align:center; padding: 2rem; color: #94a3b8;">No hay clubes registrados para esta división</td></tr>';
      return;
    }

    tbody.innerHTML = standings.map((item, idx) => {
      const pos = idx + 1;
      let posBadge = '';
      let rowBorderLeft = '4px solid transparent';
      let rowBg = idx % 2 === 0 ? 'rgba(255, 255, 255, 0.02)' : 'rgba(255, 255, 255, 0.04)';

      if (isChampions) {
        const groupTag = item.group ? `<span style="font-size:0.7rem; padding:1px 5px; border-radius:4px; background:rgba(2,132,199,0.25); color:#38bdf8; border:1px solid rgba(2,132,199,0.4); margin-left:6px;">Gr.${item.group}</span>` : '';
        if (pos <= 12) {
          posBadge = `<span style="display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; font-weight:800; font-size:0.85rem; background:rgba(16, 185, 129, 0.25); border:1px solid #10b981; color:#4ade80;" title="Puesto ${pos}">${pos}</span>`;
          rowBorderLeft = '4px solid #10b981';
          rowBg = 'rgba(16, 185, 129, 0.04)';
        } else if (pos <= 16) {
          posBadge = `<span style="display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; font-weight:800; font-size:0.85rem; background:rgba(245, 158, 11, 0.25); border:1px solid #f59e0b; color:#fbbf24;" title="Puesto ${pos}">${pos}</span>`;
          rowBorderLeft = '4px solid #f59e0b';
          rowBg = 'rgba(245, 158, 11, 0.04)';
        } else {
          posBadge = `<span style="display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; font-weight:700; font-size:0.85rem; background:rgba(255,255,255,0.08); color:#cbd5e1;">${pos}</span>`;
        }
        item._groupBadge = groupTag;
      } else if (isOro) {
        if (pos === 1) {
          posBadge = `<span style="display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; font-weight:900; font-size:0.85rem; background:linear-gradient(135deg, #ffd700, #b8860b); color:#000; box-shadow:0 0 12px rgba(255,215,0,0.6);" title="1° Campeón">1</span>`;
          rowBorderLeft = '4px solid #ffd700';
          rowBg = 'rgba(255, 215, 0, 0.06)';
        } else if (!LMISeason.unified(this.data) && pos >= totalTeams - 1) {
          // Últimos 2: Descenso directo (Rojo)
          posBadge = `<span style="display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; font-weight:800; font-size:0.85rem; background:rgba(239, 68, 68, 0.25); border:1px solid #ef4444; color:#f87171; box-shadow:0 0 8px rgba(239, 68, 68, 0.25);" title="Descenso Directo">${pos}</span>`;
          rowBorderLeft = '4px solid #ef4444';
          rowBg = 'rgba(239, 68, 68, 0.05)';
        } else if (!LMISeason.unified(this.data) && pos === totalTeams - 2) {
          // Antepenúltimo: Repechaje (Naranja)
          posBadge = `<span style="display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; font-weight:800; font-size:0.85rem; background:rgba(249, 115, 22, 0.25); border:1px solid #f97316; color:#fb923c; box-shadow:0 0 8px rgba(249, 115, 22, 0.25);" title="Repechaje de Permanencia">${pos}</span>`;
          rowBorderLeft = '4px solid #f97316';
          rowBg = 'rgba(249, 115, 22, 0.05)';
        } else {
          posBadge = `<span style="display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; font-weight:700; font-size:0.85rem; background:rgba(255,255,255,0.08); color:#cbd5e1;">${pos}</span>`;
        }
      } else {
        // Plata
        if (pos === 1 || pos === 2) {
          // Primeros 2: Ascenso Directo (Verde)
          posBadge = `<span style="display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; font-weight:800; font-size:0.85rem; background:rgba(16, 185, 129, 0.25); border:1px solid #10b981; color:#4ade80; box-shadow:0 0 10px rgba(16, 185, 129, 0.35);" title="Ascenso Directo">${pos}</span>`;
          rowBorderLeft = '4px solid #10b981';
          rowBg = 'rgba(16, 185, 129, 0.05)';
        } else if (pos === 3) {
          // 3° lugar: Repechaje de Ascenso (Naranja)
          posBadge = `<span style="display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; font-weight:800; font-size:0.85rem; background:rgba(249, 115, 22, 0.25); border:1px solid #f97316; color:#fb923c; box-shadow:0 0 8px rgba(249, 115, 22, 0.25);" title="Repechaje de Ascenso">${pos}</span>`;
          rowBorderLeft = '4px solid #f97316';
          rowBg = 'rgba(249, 115, 22, 0.05)';
        } else {
          posBadge = `<span style="display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; font-weight:700; font-size:0.85rem; background:rgba(255,255,255,0.08); color:#cbd5e1;">${pos}</span>`;
        }
      }

      const dgFormatted = item.dg > 0 ? `+${item.dg}` : `${item.dg}`;
      const dgColor = item.dg > 0 ? '#4ade80' : (item.dg < 0 ? '#f87171' : '#94a3b8');
      const extraGroup = item._groupBadge || '';

      return `
        <tr style="border-bottom: 1px solid rgba(255,255,255,0.06); border-left: ${rowBorderLeft}; background: ${rowBg};">
          <td style="padding: 0.65rem 0.5rem; text-align: center;">${posBadge}</td>
          <td style="padding: 0.65rem 0.85rem; text-align: left;">
            <div style="display: flex; align-items: center; gap: 0.65rem;">
              <img src="${this.escape(item.team.logo || 'Logos Equipos/default.png')}" alt="${this.escape(item.team.name)}" style="width: 26px; height: 26px; object-fit: contain; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.5));" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
              <span style="font-weight: 800; font-size: 0.92rem; color: #ffffff;">${this.escape(item.team.name)}${LMISeason.baja(this.data,item.team.id) ? ' <small style="color:#fbbf24;">(Baja)</small>' : ''}</span>
              ${extraGroup}
            </div>
          </td>
          <td style="padding: 0.65rem 0.65rem; text-align: center; font-weight: 700; color: #cbd5e1;">${item.pj}</td>
          <td style="padding: 0.65rem 0.65rem; text-align: center; font-weight: 700; color: #ffffff;">${item.g}</td>
          <td style="padding: 0.65rem 0.65rem; text-align: center; font-weight: 700; color: #cbd5e1;">${item.e}</td>
          <td style="padding: 0.65rem 0.65rem; text-align: center; font-weight: 700; color: #cbd5e1;">${item.p}</td>
          <td style="padding: 0.65rem 0.65rem; text-align: center; font-weight: 700; color: #cbd5e1;">${item.gf}</td>
          <td style="padding: 0.65rem 0.65rem; text-align: center; font-weight: 700; color: #cbd5e1;">${item.gc}</td>
          <td style="padding: 0.65rem 0.65rem; text-align: center; font-weight: 800; color: ${dgColor};">${dgFormatted}</td>
          <td style="padding: 0.65rem 0.85rem; text-align: center; font-weight: 900; font-size: 1.05rem; color: #ffd100; background: rgba(255,209,0,0.05);">${item.pts}</td>
        </tr>
      `;
    }).join('');

    // Render legend
    if (legendEl) {
      if (isChampions) {
        legendEl.innerHTML = `
          <div style="display: flex; gap: 1.5rem; flex-wrap: wrap; font-size: 0.8rem; color: #94a3b8; padding-top: 0.5rem;">
            <div style="display: flex; align-items: center; gap: 0.45rem;">
              <span style="width: 12px; height: 12px; border-radius: 3px; background: #10b981; display: inline-block;"></span>
              <span>1° y 2° de cada grupo (Clasifican directo a Octavos)</span>
            </div>
            <div style="display: flex; align-items: center; gap: 0.45rem;">
              <span style="width: 12px; height: 12px; border-radius: 3px; background: #f59e0b; display: inline-block;"></span>
              <span>Top 4 mejores terceros de la fase de grupos (Clasifican a Octavos)</span>
            </div>
          </div>
        `;
      } else if (isOro && LMISeason.unified(this.data)) {
        legendEl.textContent = '1° Campeón de Liga unificada';
      } else if (isOro) {
        legendEl.innerHTML = `
          <div style="display: flex; gap: 1.5rem; flex-wrap: wrap; font-size: 0.8rem; color: #94a3b8; padding-top: 0.5rem;">
            <div style="display: flex; align-items: center; gap: 0.45rem;">
              <span style="width: 12px; height: 12px; border-radius: 3px; background: #ffd700; display: inline-block;"></span>
              <span>1° Campeón de División Oro</span>
            </div>
            <div style="display: flex; align-items: center; gap: 0.45rem;">
              <span style="width: 12px; height: 12px; border-radius: 3px; background: #f97316; display: inline-block;"></span>
              <span>${totalTeams - 2}° Repechaje de Permanencia</span>
            </div>
            <div style="display: flex; align-items: center; gap: 0.45rem;">
              <span style="width: 12px; height: 12px; border-radius: 3px; background: #ef4444; display: inline-block;"></span>
              <span>${totalTeams - 1}° y ${totalTeams}° Descenso Directo a División Plata</span>
            </div>
          </div>
        `;
      } else {
        legendEl.innerHTML = `
          <div style="display: flex; gap: 1.5rem; flex-wrap: wrap; font-size: 0.8rem; color: #94a3b8; padding-top: 0.5rem;">
            <div style="display: flex; align-items: center; gap: 0.45rem;">
              <span style="width: 12px; height: 12px; border-radius: 3px; background: #10b981; display: inline-block;"></span>
              <span>1° y 2° Ascenso Directo a División Oro</span>
            </div>
            <div style="display: flex; align-items: center; gap: 0.45rem;">
              <span style="width: 12px; height: 12px; border-radius: 3px; background: #f97316; display: inline-block;"></span>
              <span>3° Repechaje de Ascenso</span>
            </div>
          </div>
        `;
      }
    }
  },

  async exportStandingsImage(division) {
    const div = division || this.currentAdminStandingsDivision || 'oro';
    this.switchAdminStandingsDivision(div);

    const target = document.getElementById('standings-admin-export-container');
    if (!target) {
      this.showToast('No se encontró el contenedor de la tabla para exportar', 'error');
      return;
    }

    let divName = LMISeason.unified(this.data) ? 'Liga_Unificada' : 'Division_Oro';
    if (div === 'plata') divName = 'Division_Plata';
    if (div === 'champions') divName = 'Champions_League_Grupos';
    const seasonTag = (this.data && this.data.season ? this.data.season.replace(/\s+/g, '_') : 'Temporada_12');
    const filename = `LMI_Tabla_Posiciones_${divName}_${seasonTag}.png`;

    const btn = document.getElementById('btn-download-standings-img');
    const btnOro = document.getElementById('btn-export-standings-oro');
    const btnPlata = document.getElementById('btn-export-standings-plata');

    const setBusy = (isBusy) => {
      [btn, btnOro, btnPlata].forEach(b => {
        if (!b) return;
        b.disabled = isBusy;
        if (isBusy) {
          b.dataset.prevHtml = b.innerHTML;
          b.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Generando...';
        } else if (b.dataset.prevHtml) {
          b.innerHTML = b.dataset.prevHtml;
        }
      });
    };

    setBusy(true);
    const unlockTimer = setTimeout(() => setBusy(false), 10000);

    const targetWidth = 1000;
    const wrapperWidth = targetWidth + 40;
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
    clone.style.margin = '0 auto';
    clone.style.boxSizing = 'border-box';
    clone.style.overflow = 'visible';

    // 1. Reemplazar iconos con emojis o símbolos para evitar cuelgues de fuentes en html2canvas
    clone.querySelectorAll('i').forEach(icon => {
      const cls = icon.className || '';
      let emoji = '⚽';
      if (cls.includes('fa-trophy')) emoji = '🏆';
      else if (cls.includes('fa-medal')) emoji = '🥈';
      else if (cls.includes('fa-star')) emoji = '⭐';
      else if (cls.includes('fa-table')) emoji = '📊';
      const span = document.createElement('span');
      span.style.fontSize = '1.3rem';
      span.style.verticalAlign = 'middle';
      span.style.marginRight = '0.35rem';
      span.textContent = emoji;
      icon.parentNode.replaceChild(span, icon);
    });

    // 2. Pre-convertir imágenes ya cargadas a Data URLs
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
      } catch (e) {}
    });

    wrapper.appendChild(clone);
    document.body.appendChild(wrapper);

    try {
      if (typeof html2canvas === 'undefined') {
        throw new Error('La librería html2canvas no está disponible.');
      }

      LMISeason.bind(AdminApp.data, clone);
      const canvasPromise = html2canvas(clone, {
        backgroundColor: '#070d18',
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
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      this.showToast(`¡Tabla oficial de ${LMISeason.division(this.data, div)} exportada en imagen (PNG) con éxito!`, 'success');
    } catch (err) {
      console.error('Error exportando tabla a imagen:', err);
      this.showToast(`Error al exportar tabla: ${err.message}`, 'error');
    } finally {
      clearTimeout(unlockTimer);
      wrapper.remove();
      setBusy(false);
    }
  },

  async generateChampionsPlayoffs() {
    if (!this.data || !this.data.teams || !this.data.fixtures || !this.data.fixtures.champions) return;
    if ((typeof LMIChampions12 !== 'undefined' && LMIChampions12.activo(this.data)) || this.data.championsQualificationConfig?.finalOnlyPair?.length === 2) return await this.syncDynamicGroupQualifiersToKnockout();
    if (!confirm('¿Deseas sincronizar los 16 clubes clasificados a los Octavos de Final de la UEFA Champions League (los 2 primeros de cada grupo + los 4 mejores terceros)?\\n\\nEsto calculará las posiciones de los 6 grupos y armará las llaves oficiales de Octavos de Final.')) {
      return;
    }

    const groupsConfig = this.data.championsGroups;
    if (!groupsConfig) {
      this.showToast('No se encontró la configuración de grupos de Champions League', 'error');
      return;
    }

    const groupStandings = {};
    const teamToGroup = {};

    Object.entries(groupsConfig).forEach(([gName, gData]) => {
      groupStandings[gName] = [];
      (gData.teams || []).forEach(teamId => {
        const t = this.getTeamById(teamId);
        if (t) {
          teamToGroup[teamId] = gName;
          groupStandings[gName].push({
            team: t,
            group: gName,
            pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, dg: 0, pts: 0
          });
        }
      });
    });

    const rounds = this.data.fixtures.champions || [];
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
              item1.pj++; item2.pj++;
              item1.gf += s1; item1.gc += s2;
              item2.gf += s2; item2.gc += s1;
              if (s1 > s2) { item1.g++; item1.pts += 3; item2.p++; }
              else if (s1 === s2) { item1.e++; item1.pts += 1; item2.e++; item2.pts += 1; }
              else { item2.g++; item2.pts += 3; item1.p++; }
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

    // 1° y 2° de cada grupo
    const firsts = {};
    const seconds = {};
    const thirds = [];

    const groupNames = ['Grupo A', 'Grupo B', 'Grupo C', 'Grupo D', 'Grupo E', 'Grupo F'];
    groupNames.forEach(gn => {
      const list = groupStandings[gn] || [];
      if (list[0]) firsts[gn] = list[0].team.name;
      if (list[1]) seconds[gn] = list[1].team.name;
      if (list[2]) thirds.push({ ...list[2], originGroup: gn });
    });

    thirds.sort((a, b) => {
      if (b.pts !== a.pts) return b.pts - a.pts;
      if (b.dg !== a.dg) return b.dg - a.dg;
      if (b.gf !== a.gf) return b.gf - a.gf;
      return (a.team.name || '').localeCompare(b.team.name || '');
    });

    const best4Thirds = thirds.slice(0, 4);
    if (Object.keys(groupStandings).length !== 6 || Object.keys(firsts).length < 6 || Object.keys(seconds).length < 6 || best4Thirds.length < 4) {
      return await this.syncDynamicGroupQualifiersToKnockout(true);
    }

    const t3_1 = best4Thirds[0].team.name;
    const t3_2 = best4Thirds[1].team.name;
    const t3_3 = best4Thirds[2].team.name;
    const t3_4 = best4Thirds[3].team.name;

    this.data.championsLeagueMatches = [
      // Octavos de Final (Ida y Vuelta)
      { fase: 'Octavos 1 (Ida)', team1: firsts['Grupo A'], score1: '', team2: t3_4, score2: '', estado: 'Pendiente' },
      { fase: 'Octavos 1 (Vuelta)', team1: t3_4, score1: '', team2: firsts['Grupo A'], score2: '', estado: 'Pendiente' },
      { fase: 'Octavos 2 (Ida)', team1: firsts['Grupo B'], score1: '', team2: t3_3, score2: '', estado: 'Pendiente' },
      { fase: 'Octavos 2 (Vuelta)', team1: t3_3, score1: '', team2: firsts['Grupo B'], score2: '', estado: 'Pendiente' },
      { fase: 'Octavos 3 (Ida)', team1: firsts['Grupo C'], score1: '', team2: seconds['Grupo D'], score2: '', estado: 'Pendiente' },
      { fase: 'Octavos 3 (Vuelta)', team1: seconds['Grupo D'], score1: '', team2: firsts['Grupo C'], score2: '', estado: 'Pendiente' },
      { fase: 'Octavos 4 (Ida)', team1: firsts['Grupo D'], score1: '', team2: seconds['Grupo C'], score2: '', estado: 'Pendiente' },
      { fase: 'Octavos 4 (Vuelta)', team1: seconds['Grupo C'], score1: '', team2: firsts['Grupo D'], score2: '', estado: 'Pendiente' },
      { fase: 'Octavos 5 (Ida)', team1: firsts['Grupo E'], score1: '', team2: t3_2, score2: '', estado: 'Pendiente' },
      { fase: 'Octavos 5 (Vuelta)', team1: t3_2, score1: '', team2: firsts['Grupo E'], score2: '', estado: 'Pendiente' },
      { fase: 'Octavos 6 (Ida)', team1: firsts['Grupo F'], score1: '', team2: t3_1, score2: '', estado: 'Pendiente' },
      { fase: 'Octavos 6 (Vuelta)', team1: t3_1, score1: '', team2: firsts['Grupo F'], score2: '', estado: 'Pendiente' },
      { fase: 'Octavos 7 (Ida)', team1: seconds['Grupo A'], score1: '', team2: seconds['Grupo F'], score2: '', estado: 'Pendiente' },
      { fase: 'Octavos 7 (Vuelta)', team1: seconds['Grupo F'], score1: '', team2: seconds['Grupo A'], score2: '', estado: 'Pendiente' },
      { fase: 'Octavos 8 (Ida)', team1: seconds['Grupo B'], score1: '', team2: seconds['Grupo E'], score2: '', estado: 'Pendiente' },
      { fase: 'Octavos 8 (Vuelta)', team1: seconds['Grupo E'], score1: '', team2: seconds['Grupo B'], score2: '', estado: 'Pendiente' },

      // Cuartos de Final (Ida y Vuelta)
      { fase: 'Cuartos 1 (Ida)', team1: 'Ganador Octavos 1', score1: '', team2: 'Ganador Octavos 2', score2: '', estado: 'Pendiente' },
      { fase: 'Cuartos 1 (Vuelta)', team1: 'Ganador Octavos 2', score1: '', team2: 'Ganador Octavos 1', score2: '', estado: 'Pendiente' },
      { fase: 'Cuartos 2 (Ida)', team1: 'Ganador Octavos 3', score1: '', team2: 'Ganador Octavos 4', score2: '', estado: 'Pendiente' },
      { fase: 'Cuartos 2 (Vuelta)', team1: 'Ganador Octavos 4', score1: '', team2: 'Ganador Octavos 3', score2: '', estado: 'Pendiente' },
      { fase: 'Cuartos 3 (Ida)', team1: 'Ganador Octavos 5', score1: '', team2: 'Ganador Octavos 6', score2: '', estado: 'Pendiente' },
      { fase: 'Cuartos 3 (Vuelta)', team1: 'Ganador Octavos 6', score1: '', team2: 'Ganador Octavos 5', score2: '', estado: 'Pendiente' },
      { fase: 'Cuartos 4 (Ida)', team1: 'Ganador Octavos 7', score1: '', team2: 'Ganador Octavos 8', score2: '', estado: 'Pendiente' },
      { fase: 'Cuartos 4 (Vuelta)', team1: 'Ganador Octavos 8', score1: '', team2: 'Ganador Octavos 7', score2: '', estado: 'Pendiente' },

      // Semifinales (Ida y Vuelta)
      { fase: 'Semifinal 1 (Ida)', team1: 'Ganador Cuartos 1', score1: '', team2: 'Ganador Cuartos 2', score2: '', estado: 'Pendiente' },
      { fase: 'Semifinal 1 (Vuelta)', team1: 'Ganador Cuartos 2', score1: '', team2: 'Ganador Cuartos 1', score2: '', estado: 'Pendiente' },
      { fase: 'Semifinal 2 (Ida)', team1: 'Ganador Cuartos 3', score1: '', team2: 'Ganador Cuartos 4', score2: '', estado: 'Pendiente' },
      { fase: 'Semifinal 2 (Vuelta)', team1: 'Ganador Cuartos 4', score1: '', team2: 'Ganador Cuartos 3', score2: '', estado: 'Pendiente' },

      // Gran Final (Partido Único)
      { fase: 'Final', team1: 'Ganador Semifinal 1', score1: '', team2: 'Ganador Semifinal 2', score2: '', estado: 'Pendiente' }
    ];

    await this.saveData(true);
    this.onCompetitionChange();
    this.showToast('¡16 Clasificados sincronizados a Octavos de Final de Champions League con éxito!', 'success');
  },

  async drawCopaEstelar() {
    if (!this.data || !this.data.teams) return;
    if (!confirm('¿Deseas realizar un nuevo sorteo aleatorio oficial de la Copa Estelar para los 18 clubes (excluyendo Club América y Urawa Red Diamonds)?\\n\\nEsto reseteará los partidos de Copa Estelar a estado Pendiente con el nuevo cuadro sorteado.')) {
      return;
    }

    const eligibleTeams = this.data.teams.filter(t => t.id !== 'clubamerica' && t.id !== 'urawareddiamonds');
    if (eligibleTeams.length < 18) {
      this.showToast('No se encontraron suficientes equipos elegibles para el sorteo', 'error');
      return;
    }

    const shuffled = [...eligibleTeams].map(t => t.name).sort(() => Math.random() - 0.5);

    const matches = [
      { fase: 'Ronda Previa 1', team1: shuffled[0], score1: '', team2: shuffled[1], score2: '', estado: 'Pendiente' },
      { fase: 'Ronda Previa 2', team1: shuffled[2], score1: '', team2: shuffled[3], score2: '', estado: 'Pendiente' },
      { fase: 'Octavos 1', team1: 'Ganador Previa 1', score1: '', team2: shuffled[4], score2: '', estado: 'Pendiente' },
      { fase: 'Octavos 2', team1: 'Ganador Previa 2', score1: '', team2: shuffled[5], score2: '', estado: 'Pendiente' },
      { fase: 'Octavos 3', team1: shuffled[6], score1: '', team2: shuffled[7], score2: '', estado: 'Pendiente' },
      { fase: 'Octavos 4', team1: shuffled[8], score1: '', team2: shuffled[9], score2: '', estado: 'Pendiente' },
      { fase: 'Octavos 5', team1: shuffled[10], score1: '', team2: shuffled[11], score2: '', estado: 'Pendiente' },
      { fase: 'Octavos 6', team1: shuffled[12], score1: '', team2: shuffled[13], score2: '', estado: 'Pendiente' },
      { fase: 'Octavos 7', team1: shuffled[14], score1: '', team2: shuffled[15], score2: '', estado: 'Pendiente' },
      { fase: 'Octavos 8', team1: shuffled[16], score1: '', team2: shuffled[17], score2: '', estado: 'Pendiente' },
      { fase: 'Cuartos 1', team1: 'Ganador Octavos 1', score1: '', team2: 'Ganador Octavos 2', score2: '', estado: 'Pendiente' },
      { fase: 'Cuartos 2', team1: 'Ganador Octavos 3', score1: '', team2: 'Ganador Octavos 4', score2: '', estado: 'Pendiente' },
      { fase: 'Cuartos 3', team1: 'Ganador Octavos 5', score1: '', team2: 'Ganador Octavos 6', score2: '', estado: 'Pendiente' },
      { fase: 'Cuartos 4', team1: 'Ganador Octavos 7', score1: '', team2: 'Ganador Octavos 8', score2: '', estado: 'Pendiente' },
      { fase: 'Semifinal 1', team1: 'Ganador Cuartos 1', score1: '', team2: 'Ganador Cuartos 2', score2: '', estado: 'Pendiente' },
      { fase: 'Semifinal 2', team1: 'Ganador Cuartos 3', score1: '', team2: 'Ganador Cuartos 4', score2: '', estado: 'Pendiente' },
      { fase: 'Final', team1: 'Ganador Semifinal 1', score1: '', team2: 'Ganador Semifinal 2', score2: '', estado: 'Pendiente' }
    ];

    this.data.copaEstelarMatches = matches;
    await this.saveData(true);
    this.onCompetitionChange();
    this.showToast('¡Sorteo aleatorio oficial de Copa Estelar realizado con éxito!', 'success');
  },

  async generateChampionsFixture() {
    if (!this.data || !this.data.teams) return;
    if (!confirm('¿Deseas realizar un nuevo sorteo 100% aleatorio y generar las 5 fechas oficiales de UEFA Champions League para los 26 clubes (2 grupos de 5 y 4 grupos de 4)?\\n\\nEsto regenerará los grupos y el fixture oficial de Champions League.')) {
      return;
    }

    const teams = [...this.data.teams];
    if (teams.length < 26) {
      this.showToast('No se encontraron los 26 clubes en la base de datos', 'error');
      return;
    }

    // 100% random shuffle
    const shuffled = [...teams].sort(() => Math.random() - 0.5);

    const championsGroups = {
      "Grupo A": { name: "Grupo A", size: 5, teams: shuffled.slice(0, 5).map(t => t.id) },
      "Grupo B": { name: "Grupo B", size: 5, teams: shuffled.slice(5, 10).map(t => t.id) },
      "Grupo C": { name: "Grupo C", size: 4, teams: shuffled.slice(10, 14).map(t => t.id) },
      "Grupo D": { name: "Grupo D", size: 4, teams: shuffled.slice(14, 18).map(t => t.id) },
      "Grupo E": { name: "Grupo E", size: 4, teams: shuffled.slice(18, 22).map(t => t.id) },
      "Grupo F": { name: "Grupo F", size: 4, teams: shuffled.slice(22, 26).map(t => t.id) }
    };

    // Helper for 5-team round robin
    const genRR5 = (teamIds) => {
      const fixed = teamIds[0];
      let rotating = [...teamIds.slice(1), 'BYE'];
      const rounds = [];
      for (let r = 0; r < 5; r++) {
        const curr = [fixed, ...rotating];
        const matches = [];
        let resting = null;
        for (let i = 0; i < 3; i++) {
          let t1 = curr[i];
          let t2 = curr[5 - i];
          if (t1 === 'BYE') resting = t2;
          else if (t2 === 'BYE') resting = t1;
          else {
            if ((r + i) % 2 === 1) { const tmp = t1; t1 = t2; t2 = tmp; }
            matches.push([t1, t2]);
          }
        }
        rounds.push({ matches, resting });
        rotating = [rotating[rotating.length - 1], ...rotating.slice(0, rotating.length - 1)];
      }
      return rounds;
    };

    // Helper for 4-team round robin
    const genRR4 = (teamIds) => {
      const fixed = teamIds[0];
      let rotating = teamIds.slice(1);
      const rounds = [];
      for (let r = 0; r < 3; r++) {
        const curr = [fixed, ...rotating];
        const matches = [];
        for (let i = 0; i < 2; i++) {
          let t1 = curr[i];
          let t2 = curr[3 - i];
          if ((r + i) % 2 === 1) { const tmp = t1; t1 = t2; t2 = tmp; }
          matches.push([t1, t2]);
        }
        rounds.push(matches);
        rotating = [rotating[rotating.length - 1], ...rotating.slice(0, rotating.length - 1)];
      }
      return rounds;
    };

    const rrA = genRR5(championsGroups["Grupo A"].teams);
    const rrB = genRR5(championsGroups["Grupo B"].teams);
    const rrC = genRR4(championsGroups["Grupo C"].teams);
    const rrD = genRR4(championsGroups["Grupo D"].teams);
    const rrE = genRR4(championsGroups["Grupo E"].teams);
    const rrF = genRR4(championsGroups["Grupo F"].teams);

    const plan = [
      { j: 1, groups: [["Grupo A", rrA[0].matches, rrA[0].resting], ["Grupo B", rrB[0].matches, rrB[0].resting], ["Grupo C", rrC[0], null], ["Grupo D", rrD[0], null]] },
      { j: 2, groups: [["Grupo A", rrA[1].matches, rrA[1].resting], ["Grupo B", rrB[1].matches, rrB[1].resting], ["Grupo E", rrE[0], null], ["Grupo F", rrF[0], null]] },
      { j: 3, groups: [["Grupo A", rrA[2].matches, rrA[2].resting], ["Grupo B", rrB[2].matches, rrB[2].resting], ["Grupo C", rrC[1], null], ["Grupo E", rrE[1], null]] },
      { j: 4, groups: [["Grupo A", rrA[3].matches, rrA[3].resting], ["Grupo B", rrB[3].matches, rrB[3].resting], ["Grupo D", rrD[1], null], ["Grupo F", rrF[1], null]] },
      { j: 5, groups: [["Grupo A", rrA[4].matches, rrA[4].resting], ["Grupo B", rrB[4].matches, rrB[4].resting], ["Grupo C", rrC[2], null], ["Grupo D", rrD[2], null], ["Grupo E", rrE[2], null], ["Grupo F", rrF[2], null]] }
    ];

    const fixtures = [];
    plan.forEach(p => {
      const restingList = [];
      const matches = [];
      p.groups.forEach(([gName, gMatches, restingTeam]) => {
        if (restingTeam) restingList.push({ group: gName, teamId: restingTeam });
        gMatches.forEach(([t1, t2]) => {
          matches.push({
            id: `champions_j${p.j}_m${matches.length + 1}`,
            jornada: p.j,
            group: gName,
            team1Id: t1,
            team2Id: t2,
            score1: null,
            score2: null,
            played: false,
            events: []
          });
        });
      });
      fixtures.push({
        jornada: p.j,
        name: `Jornada ${p.j}`,
        type: 'ida',
        restingTeams: restingList,
        restingTeamId: restingList[0]?.teamId || null,
        matches: matches
      });
    });

    this.data.championsGroups = championsGroups;
    if (!this.data.fixtures) this.data.fixtures = {};
    this.data.fixtures['champions'] = fixtures;
    this.data.championsLeagueMatches = []; // Eliminatorias pending until groups finish

    await this.saveData(true);
    this.onCompetitionChange();
    this.showToast('¡Sorteo aleatorio oficial y 5 Fechas de Champions League generadas con éxito (26 Clubes, 44 Partidos)!', 'success');
  },

  onMatchTeamChange(teamIndex, teamId) {
    const team = this.getTeamById(teamId);
    if (!team) return;
    const logoEl = document.getElementById(`match-team${teamIndex}-logo`);
    const nameEl = document.getElementById(`match-team${teamIndex}-name`);
    if (logoEl && team.logo) logoEl.src = team.logo;
    if (nameEl) nameEl.textContent = team.name;

    const t1Id = document.getElementById('match-team1-select')?.value;
    const t2Id = document.getElementById('match-team2-select')?.value;
    if (t1Id && t2Id) {
      this.matchEvents = this.matchEvents.filter(ev => ev.teamId === t1Id || ev.teamId === t2Id);
    }

    this.renderAdminEventsRows();
    this.validateAdminEventsVsScores();
  },

  addEventRowForTeam(teamSide, type = 'gol') {
    const team1Id = document.getElementById('match-team1-select')?.value;
    const team2Id = document.getElementById('match-team2-select')?.value;
    const targetTeamId = teamSide === 'team2' ? team2Id : team1Id;
    if (!targetTeamId) {
      this.showToast('Primero selecciona los equipos del partido.', 'warning');
      return;
    }

    const team = this.getTeamById(targetTeamId);
    const posOrder = { 'DC': 1, 'SD': 2, 'SP': 3, 'ED': 4, 'EI': 5, 'MO': 6, 'MC': 7, 'MD': 8, 'MI': 9, 'MCD': 10, 'LD': 11, 'LI': 12, 'DEC': 13, 'PT': 14 };
    const teamPlayers = this.getPlayersByTeam(targetTeamId).slice().sort((a, b) => {
      const diff = (posOrder[a.position] || 99) - (posOrder[b.position] || 99);
      if (diff !== 0) return diff;
      return (a.name || '').localeCompare(b.name || '');
    });

    if (teamPlayers.length === 0) {
      this.showToast(`No hay jugadores registrados en la plantilla de ${team ? team.name : 'este equipo'}.`, 'error');
      return;
    }

    // Comprobar qué jugadores de este equipo ya tienen asignado este tipo de estadística
    const usedPlayerIds = new Set(
      this.matchEvents
        .filter(ev => ev.type === type && (ev.teamId === targetTeamId || this.getPlayerById(ev.playerId)?.teamId === targetTeamId))
        .map(ev => ev.playerId)
    );

    const availablePlayer = teamPlayers.find(p => !usedPlayerIds.has(p.id));
    if (!availablePlayer) {
      this.showToast(`⚠️ Todos los jugadores disponibles de ${team ? team.name : 'este club'} ya tienen registrado un ${type === 'gol' ? 'gol' : 'asistencia'}. Modifica la cantidad en la fila existente en vez de duplicarla.`, 'warning');
      return;
    }

    this.matchEvents.push({
      id: 'ev_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
      playerId: availablePlayer.id,
      teamId: targetTeamId,
      type: type,
      count: 1
    });

    this.renderAdminEventsRows();
    this.validateAdminEventsVsScores();
  },

  addMatchEventRow(initialData = null) {
    if (initialData && initialData.playerId) {
      const g = parseInt(initialData.goals, 10) || 0;
      const a = parseInt(initialData.assists, 10) || 0;
      if (g > 0) {
        this.matchEvents.push({
          id: 'ev_' + Date.now() + '_g_' + Math.random().toString(36).substr(2, 5),
          playerId: initialData.playerId,
          teamId: initialData.teamId || this.getPlayerById(initialData.playerId)?.teamId || '',
          type: 'gol',
          count: g
        });
      }
      if (a > 0) {
        this.matchEvents.push({
          id: 'ev_' + Date.now() + '_a_' + Math.random().toString(36).substr(2, 5),
          playerId: initialData.playerId,
          teamId: initialData.teamId || this.getPlayerById(initialData.playerId)?.teamId || '',
          type: 'asistencia',
          count: a
        });
      }
      this.renderAdminEventsRows();
      this.validateAdminEventsVsScores();
      return;
    }
    this.addEventRowForTeam('team1', 'gol');
  },

  removeMatchEventRow(eventId) {
    this.matchEvents = this.matchEvents.filter(e => e.id !== eventId);
    this.renderAdminEventsRows();
    this.validateAdminEventsVsScores();
  },

  updateAdminEventType(evId, newType) {
    const ev = this.matchEvents.find(e => e.id === evId);
    if (!ev) return;

    const isDuplicate = this.matchEvents.some(e => e.id !== evId && e.playerId === ev.playerId && e.type === newType);
    if (isDuplicate) {
      const p = this.getPlayerById(ev.playerId);
      this.showToast(`⚠️ El jugador ${p ? p.name : ''} ya tiene registrado un ${newType === 'gol' ? 'gol' : 'asistencia'}. Modifica la cantidad en la fila existente.`, 'warning');
    }

    ev.type = newType;
    this.renderAdminEventsRows();
    this.validateAdminEventsVsScores();
  },

  updateAdminEventPlayer(evId, newPlayerId) {
    const ev = this.matchEvents.find(e => e.id === evId);
    if (!ev) return;

    const isDuplicate = this.matchEvents.some(e => e.id !== evId && e.playerId === newPlayerId && e.type === ev.type);
    if (isDuplicate) {
      const p = this.getPlayerById(newPlayerId);
      this.showToast(`⚠️ El jugador ${p ? p.name : ''} ya tiene una fila de ${ev.type === 'autogol' ? 'autogol' : ev.type === 'gol' ? 'gol' : 'asistencia'}. Incrementa la cantidad en esa fila en lugar de agregar otra.`, 'warning');
    }

    ev.playerId = newPlayerId;
    ev.teamId = this.getPlayerById(newPlayerId)?.teamId || ev.teamId;
    this.renderAdminEventsRows();
    this.validateAdminEventsVsScores();
  },

  updateAdminEventCount(evId, countStr) {
    const ev = this.matchEvents.find(e => e.id === evId);
    if (!ev) return;
    ev.count = Math.max(1, parseInt(countStr, 10) || 1);
    this.validateAdminEventsVsScores();
  },

  refreshMatchEventPlayerDropdowns() {
    this.renderAdminEventsRows();
    this.validateAdminEventsVsScores();
  },

  validateDuplicatePlayers() {
    const counts = {};
    this.matchEvents.forEach(ev => {
      if (ev.playerId) {
        const key = `${ev.playerId}_${ev.type}`;
        counts[key] = (counts[key] || 0) + 1;
      }
    });

    const duplicateKeys = new Set(Object.keys(counts).filter(k => counts[k] > 1));
    return duplicateKeys;
  },

  renderAdminEventsRows() {
    const containerT1 = document.getElementById('admin-events-t1-container');
    const containerT2 = document.getElementById('admin-events-t2-container');
    if (!containerT1 || !containerT2) return;

    const team1Id = document.getElementById('match-team1-select')?.value;
    const team2Id = document.getElementById('match-team2-select')?.value;

    const t1 = this.getTeamById(team1Id) || { id: team1Id, name: 'Equipo Local', logo: 'Logos Equipos/default.png' };
    const t2 = this.getTeamById(team2Id) || { id: team2Id, name: 'Equipo Visitante', logo: 'Logos Equipos/default.png' };

    const t1NameEl = document.getElementById('admin-events-t1-name');
    const t2NameEl = document.getElementById('admin-events-t2-name');
    const t1BadgeEl = document.getElementById('admin-events-t1-badge');
    const t2BadgeEl = document.getElementById('admin-events-t2-badge');
    if (t1NameEl) t1NameEl.textContent = t1.name;
    if (t2NameEl) t2NameEl.textContent = t2.name;
    if (t1BadgeEl && t1.logo) t1BadgeEl.src = t1.logo;
    if (t2BadgeEl && t2.logo) t2BadgeEl.src = t2.logo;

    const posOrder = { 'DC': 1, 'SD': 2, 'SP': 3, 'ED': 4, 'EI': 5, 'MO': 6, 'MC': 7, 'MD': 8, 'MI': 9, 'MCD': 10, 'LD': 11, 'LI': 12, 'DEC': 13, 'PT': 14 };
    const sortSquad = (arr) => {
      return [...arr].sort((a, b) => {
        const diff = (posOrder[a.position] || 99) - (posOrder[b.position] || 99);
        if (diff !== 0) return diff;
        return (a.name || '').localeCompare(b.name || '');
      });
    };

    const t1Players = sortSquad(this.getPlayersByTeam(t1.id));
    const t2Players = sortSquad(this.getPlayersByTeam(t2.id));

    this.matchEvents.forEach(ev => {
      if (!ev.id) ev.id = 'ev_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
      if (!ev.teamId) ev.teamId = this.getPlayerById(ev.playerId)?.teamId || t1.id;
    });

    const duplicateKeys = this.validateDuplicatePlayers();

    const renderRowsForTeam = (teamId, teamPlayers, containerEl, emptyClass, emptyText) => {
      const teamEvents = this.matchEvents.filter(ev => {
        const evTeam = ev.teamId || this.getPlayerById(ev.playerId)?.teamId;
        return evTeam === teamId;
      });

      if (teamEvents.length === 0) {
        containerEl.innerHTML = `
          <p style="color: var(--text-muted); text-align: center; padding: 1.25rem; font-size: 0.8rem; margin: 0;" class="${emptyClass}">
            ${emptyText}
          </p>
        `;
        return;
      }

      let html = '';
      teamEvents.forEach(ev => {
        const isGol = ev.type === 'gol';
        const isOwn = ev.type === 'autogol';
        const typeBadgeBg = isOwn ? 'rgba(251,191,36,0.15)' : isGol ? 'rgba(56, 189, 248, 0.15)' : 'rgba(167, 139, 250, 0.15)';
        const typeBadgeColor = isOwn ? '#fbbf24' : isGol ? '#38bdf8' : '#a78bfa';
        const typeIcon = isOwn ? 'fa-arrow-turn-down' : isGol ? 'fa-futbol' : 'fa-hands-clapping';
        const isDuplicate = duplicateKeys.has(`${ev.playerId}_${ev.type}`);

        html += `
          <div style="display: flex; flex-direction: column; gap: 0.35rem; background: ${isDuplicate ? 'rgba(239, 68, 68, 0.12)' : 'rgba(15, 23, 42, 0.75)'}; padding: 0.65rem 0.8rem; border-radius: 8px; border: 1.5px solid ${isDuplicate ? '#ef4444' : 'var(--border-color)'};">
            <div style="display: flex; gap: 0.45rem; align-items: center; flex-wrap: wrap;">
              <!-- Badge de Tipo: Gol o Asistencia -->
              <div style="display: flex; align-items: center; gap: 0.3rem;">
                <span style="background: ${typeBadgeBg}; color: ${typeBadgeColor}; padding: 0.25rem 0.5rem; border-radius: 6px; font-weight: 800; font-size: 0.75rem; display: inline-flex; align-items: center; gap: 0.25rem;">
                  <i class="fa-solid ${typeIcon}"></i> ${isOwn ? 'AUTOGOL → RIVAL' : isGol ? 'GOL' : 'ASIST'}
                </span>
                <select class="form-select form-select-sm" style="font-size: 0.74rem; padding: 0.2rem 0.35rem; font-weight: 700;" onchange="AdminApp.updateAdminEventType('${ev.id}', this.value)">
                  <option value="gol" ${isGol ? 'selected' : ''}>Gol</option>
                  <option value="asistencia" ${ev.type === 'asistencia' ? 'selected' : ''}>Asistencia</option>
                  <option value="autogol" ${isOwn ? 'selected' : ''}>Autogol (a favor del rival)</option>
                </select>
              </div>

              <!-- Selector de Jugador (Exclusivo de este equipo) -->
              <div style="flex: 1; min-width: 170px;">
                <select class="form-select form-select-sm" style="width: 100%; font-weight: 700; font-size: 0.8rem; ${isDuplicate ? 'border-color: #ef4444; color: #fca5a5;' : ''}" onchange="AdminApp.updateAdminEventPlayer('${ev.id}', this.value)">
                  ${teamPlayers.map(p => {
                    const isSelected = (p.id === ev.playerId);
                    const isUsedInOther = this.matchEvents.some(e => e.id !== ev.id && e.playerId === p.id && e.type === ev.type);
                    return `
                      <option value="${p.id}" ${isSelected ? 'selected' : ''} ${isUsedInOther && !isSelected ? 'disabled style="color: #ef4444;"' : ''}>
                        ${isUsedInOther && !isSelected ? '⚠️ (Ya asignado) ' : ''}${p.name} (${p.position || 'JUG'})
                      </option>
                    `;
                  }).join('')}
                </select>
              </div>

              <!-- Cantidad -->
              <div style="display: flex; align-items: center; gap: 0.25rem;">
                <label style="font-size: 0.72rem; color: #94a3b8; font-weight: 700;">Cant:</label>
                <input type="number" min="1" max="15" value="${ev.count || 1}" class="form-control" style="width: 56px; text-align: center; font-weight: 800; padding: 0.2rem; height: auto;" onchange="AdminApp.updateAdminEventCount('${ev.id}', this.value)">
              </div>

              <!-- Eliminar Fila -->
              <button type="button" class="btn btn-secondary btn-sm" style="padding: 0.3rem 0.5rem; color: #ef4444;" onclick="AdminApp.removeMatchEventRow('${ev.id}')" title="Eliminar fila">
                <i class="fa-solid fa-trash-can"></i>
              </button>
            </div>

            ${isDuplicate ? `
              <div style="color: #f87171; font-size: 0.72rem; font-weight: 800; display: flex; align-items: center; gap: 0.35rem; margin-top: 0.15rem;">
                <i class="fa-solid fa-triangle-exclamation"></i> Jugador repetido con esta estadística. Aumenta la cantidad en una sola fila.
              </div>
            ` : ''}
          </div>
        `;
      });

      containerEl.innerHTML = html;
    };

    renderRowsForTeam(t1.id, t1Players, containerT1, 'events-empty-t1', 'Sin goles ni asistencias asignadas al local.');
    renderRowsForTeam(t2.id, t2Players, containerT2, 'events-empty-t2', 'Sin goles ni asistencias asignadas al visitante.');
  },

  validateAdminEventsVsScores() {
    const alertBox = document.getElementById('admin-goals-validation-alert');
    if (!alertBox) return;

    const s1 = parseInt(document.getElementById('match-score1')?.value, 10) || 0;
    const s2 = parseInt(document.getElementById('match-score2')?.value, 10) || 0;
    const t1Id = document.getElementById('match-team1-select')?.value;
    const t2Id = document.getElementById('match-team2-select')?.value;

    const competition = document.getElementById('match-competition')?.value;
    const selectedId = document.getElementById('match-fixture-item-select')?.value;
    const savedMatch = (this.data.fixtures?.[competition] || []).flatMap(r => r.matches || []).find(m => m.id === selectedId);
    if (savedMatch?.tipoResolucion?.startsWith('mesa_') && savedMatch.team1Id === t1Id && savedMatch.team2Id === t2Id && Number(savedMatch.score1) === s1 && Number(savedMatch.score2) === s2 && this.matchEvents.length === 0) {
      alertBox.style.display = 'block';
      alertBox.style.background = 'rgba(245,158,11,0.12)';
      alertBox.style.border = '1px solid rgba(245,158,11,0.4)';
      alertBox.style.color = '#fbbf24';
      alertBox.textContent = 'Mesa administrativa registrada: este resultado no genera goleadores ni asistidores.';
      return;
    }

    let t1Goals = 0;
    let t2Goals = 0;

    this.matchEvents.forEach(ev => {
      if (ev.type === 'gol' || ev.type === 'autogol') {
        const pTeam = ev.teamId || this.getPlayerById(ev.playerId)?.teamId;
        const scoringTeam = ev.type === 'autogol' ? (pTeam === t1Id ? t2Id : t1Id) : pTeam;
        const cnt = parseInt(ev.count, 10) || 1;
        if (scoringTeam === t1Id) t1Goals += cnt;
        else if (scoringTeam === t2Id) t2Goals += cnt;
      }
    });

    const duplicateKeys = this.validateDuplicatePlayers();
    alertBox.style.display = 'block';

    if (duplicateKeys.size > 0) {
      alertBox.style.background = 'rgba(239, 68, 68, 0.15)';
      alertBox.style.border = '1px solid rgba(239, 68, 68, 0.45)';
      alertBox.style.color = '#fca5a5';
      alertBox.innerHTML = `
        <i class="fa-solid fa-triangle-exclamation"></i>
        <strong>Error de Jugadores Repetidos:</strong> Tienes futbolistas repetidos con la misma estadística. 
        Ajusta la cantidad en una sola fila para poder guardar el partido.
      `;
      return;
    }

    const isT1Match = (t1Goals === s1);
    const isT2Match = (t2Goals === s2);

    if (isT1Match && isT2Match) {
      alertBox.style.background = 'rgba(16, 185, 129, 0.15)';
      alertBox.style.border = '1px solid rgba(16, 185, 129, 0.4)';
      alertBox.style.color = '#34d399';
      alertBox.innerHTML = `
        <i class="fa-solid fa-circle-check"></i>
        <strong>Goles Verificados:</strong> Coinciden con el marcador (${t1Goals} local / ${t2Goals} visitante). Listo para guardar.
      `;
    } else {
      alertBox.style.background = 'rgba(245, 158, 11, 0.15)';
      alertBox.style.border = '1px solid rgba(245, 158, 11, 0.4)';
      alertBox.style.color = '#fbbf24';
      alertBox.innerHTML = `
        <i class="fa-solid fa-triangle-exclamation"></i>
        <strong>Aviso de Goles:</strong> Marcador indica (${s1} - ${s2}), pero se han asignado (${t1Goals} - ${t2Goals}) en estadísticas. 
        Si hubo autogol o no asignas todos los goles, aún puedes continuar.
      `;
    }
  },

  syncEventsWithScores() {
    this.validateAdminEventsVsScores();
  },

  // ==========================================
  // VENTANA DE CONFIRMACIÓN PREVIA ANTES DE GUARDAR
  // ==========================================
  openMatchConfirmModal(isAnulacion = false) {
    const modal = document.getElementById('modal-admin-confirm-match');
    if (!modal) return;

    const comp = document.getElementById('match-competition')?.value || 'oro';
    const phase = document.getElementById('match-phase')?.value || '';
    const jornadaNum = document.getElementById('match-jornada-select')?.value || '1';
    const team1Id = document.getElementById('match-team1-select')?.value;
    const team2Id = document.getElementById('match-team2-select')?.value;
    const s1 = parseInt(document.getElementById('match-score1')?.value, 10) || 0;
    const s2 = parseInt(document.getElementById('match-score2')?.value, 10) || 0;

    const t1 = this.getTeamById(team1Id);
    const t2 = this.getTeamById(team2Id);

    const compNames = {
      'oro': 'División Oro',
      'plata': 'División Plata',
      'champions': 'Champions League (Fase Liga)',
      'champions_ko': 'Champions League (Eliminatorias)',
      'estelar': 'Copa Estelar'
    };
    const phaseLabel = (comp === 'estelar' || comp === 'champions_ko') ? phase : `Jornada ${jornadaNum}`;

    const t1LogoEl = document.getElementById('modal-admin-confirm-t1-logo');
    const t2LogoEl = document.getElementById('modal-admin-confirm-t2-logo');
    const t1NameEl = document.getElementById('modal-admin-confirm-t1-name');
    const t2NameEl = document.getElementById('modal-admin-confirm-t2-name');
    const scoreDisp = document.getElementById('modal-admin-confirm-score-display');
    const statusPill = document.getElementById('modal-admin-confirm-status-pill');
    const phaseBadge = document.getElementById('modal-admin-confirm-phase-badge');
    const anuladoAlert = document.getElementById('modal-admin-confirm-anulado-alert');
    const statsWrapper = document.getElementById('modal-admin-confirm-stats-wrapper');
    const statsSummary = document.getElementById('modal-admin-confirm-stats-summary');
    const btnSave = document.getElementById('btn-modal-admin-confirm-save');

    if (t1LogoEl) t1LogoEl.src = t1?.logo || 'Logos Equipos/default.png';
    if (t2LogoEl) t2LogoEl.src = t2?.logo || 'Logos Equipos/default.png';
    if (t1NameEl) t1NameEl.textContent = t1 ? t1.name : 'Local';
    if (t2NameEl) t2NameEl.textContent = t2 ? t2.name : 'Visitante';
    if (phaseBadge) phaseBadge.textContent = `${phaseLabel} • ${compNames[comp] || comp.toUpperCase()}`;

    if (isAnulacion) {
      if (scoreDisp) scoreDisp.textContent = '0 - 0';
      if (statusPill) {
        statusPill.textContent = 'ANULADO';
        statusPill.style.background = 'rgba(239, 68, 68, 0.2)';
        statusPill.style.color = '#f87171';
      }
      if (anuladoAlert) anuladoAlert.style.display = 'block';
      if (statsWrapper) statsWrapper.style.display = 'none';
      if (btnSave) {
        btnSave.innerHTML = '<i class="fa-solid fa-ban"></i> Aceptar y Confirmar Anulación';
        btnSave.style.background = 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)';
      }
    } else {
      if (scoreDisp) scoreDisp.textContent = `${s1} - ${s2}`;
      if (statusPill) {
        statusPill.textContent = 'Marcador Final';
        statusPill.style.background = 'rgba(16, 185, 129, 0.2)';
        statusPill.style.color = '#34d399';
      }
      if (anuladoAlert) anuladoAlert.style.display = 'none';
      if (statsWrapper) statsWrapper.style.display = 'block';
      if (btnSave) {
        btnSave.innerHTML = '<i class="fa-solid fa-check-double"></i> Aceptar y Guardar Partido';
        btnSave.style.background = 'linear-gradient(135deg, #10b981 0%, #059669 100%)';
      }

      const buildTeamStatsHtml = (teamId, teamName) => {
        const teamEvents = this.matchEvents.filter(ev => {
          const evTeam = ev.teamId || this.getPlayerById(ev.playerId)?.teamId;
          return evTeam === teamId;
        });

        const goles = teamEvents.filter(ev => ev.type === 'gol');
        const autogoles = teamEvents.filter(ev => ev.type === 'autogol');
        const asistencias = teamEvents.filter(ev => ev.type === 'asistencia');

        let golesHtml = '<span style="color: #64748b; font-style: italic; font-size: 0.78rem;">Ninguno</span>';
        if (goles.length > 0) {
          golesHtml = goles.map(ev => {
            const p = this.getPlayerById(ev.playerId);
            const countStr = ev.count > 1 ? ` <strong>(x${ev.count})</strong>` : '';
            return `<div style="font-size: 0.8rem; color: #f1f5f9;"><i class="fa-solid fa-futbol" style="color: #38bdf8; font-size: 0.75rem;"></i> ${p ? p.name : 'Desconocido'}${countStr}</div>`;
          }).join('');
        }

        let asistHtml = '<span style="color: #64748b; font-style: italic; font-size: 0.78rem;">Ninguna</span>';
        if (asistencias.length > 0) {
          asistHtml = asistencias.map(ev => {
            const p = this.getPlayerById(ev.playerId);
            const countStr = ev.count > 1 ? ` <strong>(x${ev.count})</strong>` : '';
            return `<div style="font-size: 0.8rem; color: #cbd5e1;"><i class="fa-solid fa-hands-clapping" style="color: #a78bfa; font-size: 0.75rem;"></i> ${p ? p.name : 'Desconocido'}${countStr}</div>`;
          }).join('');
        }

        return `
          <div style="background: rgba(15, 23, 42, 0.7); border: 1px solid rgba(148, 163, 184, 0.15); border-radius: 8px; padding: 0.75rem;">
            <div style="font-weight: 800; font-size: 0.82rem; color: #fff; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 0.35rem; margin-bottom: 0.5rem;">
              ${teamName}
            </div>${autogoles.length ? `<p style="color:#fbbf24">Autogoles a favor del rival: ${autogoles.map(ev=>`${this.escape(this.getPlayerById(ev.playerId)?.name || 'Jugador')} (${ev.count || 1})`).join(', ')} · No suman estadísticas.</p>` : ''}
            <div style="margin-bottom: 0.5rem;">
              <div style="font-size: 0.7rem; font-weight: 800; color: #38bdf8; text-transform: uppercase; margin-bottom: 0.2rem;">Goles:</div>
              ${golesHtml}
            </div>
            <div>
              <div style="font-size: 0.7rem; font-weight: 800; color: #a78bfa; text-transform: uppercase; margin-bottom: 0.2rem;">Asistencias:</div>
              ${asistHtml}
            </div>
          </div>
        `;
      };

      if (statsSummary) {
        statsSummary.innerHTML = `
          ${buildTeamStatsHtml(team1Id, t1 ? t1.name : 'Local')}
          ${buildTeamStatsHtml(team2Id, t2 ? t2.name : 'Visitante')}
        `;
      }
    }

    modal.style.display = 'flex';
  },

  closeMatchConfirmModal() {
    const modal = document.getElementById('modal-admin-confirm-match');
    if (modal) modal.style.display = 'none';
  },

  applyMatchResults() {
    const team1Id = document.getElementById('match-team1-select')?.value;
    const team2Id = document.getElementById('match-team2-select')?.value;

    if (team1Id === team2Id) {
      this.showToast('El equipo local y visitante no pueden ser el mismo', 'error');
      return;
    }

    const duplicateKeys = this.validateDuplicatePlayers();
    if (duplicateKeys && duplicateKeys.size > 0) {
      this.showToast('No se puede continuar: Tienes futbolistas repetidos con la misma estadística. Modifica la cantidad en una sola fila en vez de duplicarla.', 'error');
      return;
    }

    this.pendingAdminPublishType = 'normal';
    this.openMatchConfirmModal(false);
  },

  anularCurrentMatch() {
    const team1Id = document.getElementById('match-team1-select')?.value;
    const team2Id = document.getElementById('match-team2-select')?.value;

    if (!team1Id || !team2Id || team1Id === team2Id) {
      this.showToast('Selecciona los dos equipos para poder anular el partido', 'error');
      return;
    }

    this.pendingAdminPublishType = 'anular';
    this.openMatchConfirmModal(true);
  },

  async executeConfirmedAdminMatch() {
    const btnSave = document.getElementById('btn-modal-admin-confirm-save');
    if (btnSave) {
      btnSave.disabled = true;
      btnSave.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Guardando...';
    }

    try {
      if (this.pendingAdminPublishType === 'anular') {
        await this.executeAnularCurrentMatch();
      } else {
        await this.executeApplyMatchResults();
      }
    } finally {
      if (btnSave) {
        btnSave.disabled = false;
      }
      this.closeMatchConfirmModal();
    }
  },

  async executeApplyMatchResults() {
    const comp = document.getElementById('match-competition').value;
    const phase = document.getElementById('match-phase').value;
    if (comp === 'champions_ko' && typeof LMIChampions12 !== 'undefined' && LMIChampions12.activo(this.data)) {
      const match = (this.data.championsLeagueMatches || []).find(m=>m.fase===phase);
      const known = name => (this.data.teams || []).some(t=>t.name===name);
      if (!match || !known(match.team1) || !known(match.team2)) {
        this.showToast('Esta llave aún no tiene ambos clubes definidos. Completa la fase anterior.', 'error');return;
      }
    }

    const team1Id = document.getElementById('match-team1-select').value;
    const team2Id = document.getElementById('match-team2-select').value;
    const score1 = parseInt(document.getElementById('match-score1').value, 10) || 0;
    const score2 = parseInt(document.getElementById('match-score2').value, 10) || 0;
    const autoStats = document.getElementById('chk-auto-stats').checked;
    const updateBracket = document.getElementById('chk-cup-bracket').checked;

    const team1 = this.getTeamById(team1Id);
    const team2 = this.getTeamById(team2Id);
    if (!team1 || !team2) return;

    // Si el partido ya había sido jugado previamente, revertir estadísticas anteriores antes de sumar las nuevas
    let fMatch = null;
    let fixtureMatchId = null;
    let jornadaNumber = null;
    if (comp === 'oro' || comp === 'plata' || comp === 'champions') {
      jornadaNumber = parseInt(document.getElementById('match-jornada-select').value, 10) || 1;
      fixtureMatchId = document.getElementById('match-fixture-item-select').value;
      const rounds = (this.data && this.data.fixtures) ? (this.data.fixtures[comp] || []) : [];
      if (fixtureMatchId) {
        for (const r of rounds) {
          fMatch = r.matches.find(m => m.id === fixtureMatchId);
          if (fMatch) break;
        }
      }
      if (!fMatch) {
        const r = rounds.find(rd => rd.jornada === jornadaNumber);
        if (r && r.matches) {
          fMatch = r.matches.find(m => (m.team1Id === team1.id && m.team2Id === team2.id) || (m.team1Id === team2.id && m.team2Id === team1.id));
        }
      }
      if (fMatch && fMatch.played && Array.isArray(fMatch.events) && fMatch.events.length > 0) {
        this.revertEventsList(fMatch.events, comp);
      }
    }

    // Serializar y actualizar estadísticas de jugadores
    const serializedEvents = [];
    this.matchEvents.forEach(ev => {
      if (!ev.playerId) return;
      const player = this.getPlayerById(ev.playerId);
      const pName = player ? player.name : 'Desconocido';
      const cnt = parseInt(ev.count, 10) || 1;
      const evTeamId = ev.teamId || player?.teamId || team1Id;

      serializedEvents.push({
        playerId: ev.playerId,
        playerName: pName,
        teamId: evTeamId,
        type: ev.type,
        count: cnt
      });

      if (autoStats && player && ev.type !== 'autogol') {
        if (!player.statsByTeam) player.statsByTeam = {};
        if (evTeamId && !player.statsByTeam[evTeamId]) {
          player.statsByTeam[evTeamId] = {
            teamId: evTeamId,
            teamName: this.getTeamById(evTeamId)?.name || evTeamId,
            goals: 0, assists: 0,
            goals_liga: 0, assists_liga: 0,
            goals_champions: 0, assists_champions: 0,
            goals_estelar: 0, assists_estelar: 0
          };
        }
        const tEntry = evTeamId ? player.statsByTeam[evTeamId] : null;

        if (ev.type === 'gol') {
          player.goals = (player.goals || 0) + cnt;
          if (tEntry) tEntry.goals = (tEntry.goals || 0) + cnt;
          if (comp === 'oro' || comp === 'plata' || comp === 'liga') {
            player.goals_liga = (player.goals_liga || 0) + cnt;
            if (tEntry) tEntry.goals_liga = (tEntry.goals_liga || 0) + cnt;
          } else if (comp === 'champions' || comp === 'champions_ko') {
            player.goals_champions = (player.goals_champions || 0) + cnt;
            if (tEntry) tEntry.goals_champions = (tEntry.goals_champions || 0) + cnt;
          } else if (comp === 'estelar') {
            player.goals_estelar = (player.goals_estelar || 0) + cnt;
            if (tEntry) tEntry.goals_estelar = (tEntry.goals_estelar || 0) + cnt;
          }
        } else if (ev.type === 'asistencia') {
          player.assists = (player.assists || 0) + cnt;
          if (tEntry) tEntry.assists = (tEntry.assists || 0) + cnt;
          if (comp === 'oro' || comp === 'plata' || comp === 'liga') {
            player.assists_liga = (player.assists_liga || 0) + cnt;
            if (tEntry) tEntry.assists_liga = (tEntry.assists_liga || 0) + cnt;
          } else if (comp === 'champions' || comp === 'champions_ko') {
            player.assists_champions = (player.assists_champions || 0) + cnt;
            if (tEntry) tEntry.assists_champions = (tEntry.assists_champions || 0) + cnt;
          } else if (comp === 'estelar') {
            player.assists_estelar = (player.assists_estelar || 0) + cnt;
            if (tEntry) tEntry.assists_estelar = (tEntry.assists_estelar || 0) + cnt;
          }
        }
      }
    });

    // Actualizar cuadro si es Copa Estelar o Eliminatorias de Champions League
    if ((comp === 'estelar' || comp === 'champions_ko') && updateBracket) {
      const matchArray = comp === 'champions_ko' ? this.data.championsLeagueMatches : this.data.copaEstelarMatches;
      if (matchArray) {
        let targetMatch = matchArray.find(m => m.fase && m.fase.toLowerCase() === phase.toLowerCase());
        if (!targetMatch) {
          targetMatch = matchArray.find(m => m.fase && m.fase.toLowerCase().startsWith(phase.toLowerCase()));
        }
        if (!targetMatch) {
          targetMatch = matchArray.find(m => 
            (m.team1 === team1.name && m.team2 === team2.name) ||
            (m.team1 === team2.name && m.team2 === team1.name)
          );
        }

        if (targetMatch) {
          if (targetMatch.estado === 'Finalizado' && Array.isArray(targetMatch.events) && targetMatch.events.length > 0) {
            this.revertEventsList(targetMatch.events, comp);
          }
          targetMatch.team1 = team1.name;
          targetMatch.score1 = String(score1);
          targetMatch.team2 = team2.name;
          targetMatch.score2 = String(score2);
          targetMatch.estado = 'Finalizado';
          targetMatch.annulled = false;
          targetMatch.tipoResolucion = 'disputado';
          targetMatch.events = serializedEvents;
        } else {
          matchArray.push({
            fase: phase,
            team1: team1.name,
            score1: String(score1),
            team2: team2.name,
            score2: String(score2),
            estado: 'Finalizado',
            annulled: false,
            events: serializedEvents
          });
        }

        const isIda = phase.toLowerCase().includes('(ida)');
        const isVuelta = phase.toLowerCase().includes('(vuelta)');
        const tieBase = phase.replace(/\((ida|vuelta)\)/i, '').trim();
        const tieBaseLower = tieBase.toLowerCase();

        const idaMatch = matchArray.find(m => m.fase && m.fase.toLowerCase() === `${tieBaseLower} (ida)`);
        const vueltaMatch = matchArray.find(m => m.fase && m.fase.toLowerCase() === `${tieBaseLower} (vuelta)`);
        const isTwoLegTie = Boolean(idaMatch || vueltaMatch || isIda || isVuelta);

        let resolvedWinnerName = '';
        let winnerSummaryText = '';

        if (isTwoLegTie) {
          if (isIda && vueltaMatch) {
            if (!vueltaMatch.team1 || vueltaMatch.team1.toLowerCase().startsWith('ganador')) vueltaMatch.team1 = team2.name;
            if (!vueltaMatch.team2 || vueltaMatch.team2.toLowerCase().startsWith('ganador')) vueltaMatch.team2 = team1.name;
          } else if (isVuelta && idaMatch) {
            if (!idaMatch.team1 || idaMatch.team1.toLowerCase().startsWith('ganador')) idaMatch.team1 = team2.name;
            if (!idaMatch.team2 || idaMatch.team2.toLowerCase().startsWith('ganador')) idaMatch.team2 = team1.name;
          }

          if (idaMatch && vueltaMatch && idaMatch.estado === 'Finalizado' && vueltaMatch.estado === 'Finalizado') {
            const teamA = idaMatch.team1;
            const teamB = idaMatch.team2;
            const idaScoreA = parseInt(idaMatch.score1, 10) || 0;
            const idaScoreB = parseInt(idaMatch.score2, 10) || 0;
            let vueltaScoreA = 0;
            let vueltaScoreB = 0;
            if (vueltaMatch.team1 === teamB && vueltaMatch.team2 === teamA) {
              vueltaScoreB = parseInt(vueltaMatch.score1, 10) || 0;
              vueltaScoreA = parseInt(vueltaMatch.score2, 10) || 0;
            } else if (vueltaMatch.team1 === teamA && vueltaMatch.team2 === teamB) {
              vueltaScoreA = parseInt(vueltaMatch.score1, 10) || 0;
              vueltaScoreB = parseInt(vueltaMatch.score2, 10) || 0;
            }
            const globalA = idaScoreA + vueltaScoreA;
            const globalB = idaScoreB + vueltaScoreB;
            if (globalA !== globalB) {
              resolvedWinnerName = (globalA > globalB) ? teamA : teamB;
              idaMatch.winner = resolvedWinnerName;
              vueltaMatch.winner = resolvedWinnerName;
              winnerSummaryText = `Global (${globalA}-${globalB})`;
            }
          }
        } else {
          if (score1 !== score2) {
            resolvedWinnerName = score1 > score2 ? team1.name : team2.name;
            if (targetMatch) targetMatch.winner = resolvedWinnerName;
            winnerSummaryText = `(${score1}-${score2})`;
          }
        }

        if (resolvedWinnerName) {
          if (tieBaseLower === 'final' || tieBaseLower.includes('gran final')) {
            const tourneyTitle = comp === 'champions_ko' ? 'UEFA CHAMPIONS LEAGUE' : 'COPA ESTELAR';
            this.showToast(`¡🏆 ${resolvedWinnerName} ES EL NUEVO CAMPEÓN DE LA ${tourneyTitle}!`, 'success');
          } else {
            // 1. Reemplazo automático por placeholder explícito (soporta cualquier tamaño de cuadro: Ronda Previa 1..8, Octavos 1..8, etc.)
            const placeholderToken = `ganador ${tieBaseLower}`;
            let replacedByPlaceholder = false;
            matchArray.forEach(m => {
              if (m.team1 && m.team1.trim().toLowerCase() === placeholderToken) {
                m.team1 = resolvedWinnerName;
                replacedByPlaceholder = true;
              }
              if (m.team2 && m.team2.trim().toLowerCase() === placeholderToken) {
                m.team2 = resolvedWinnerName;
                replacedByPlaceholder = true;
              }
            });

            // 2. Mapeo clásico por posición de llave (en caso de que la siguiente llave ya tuviera otro texto)
            const bracketMapping = {
              'ronda previa 1': { phase: 'octavos 1', teamSlot: 'team1' },
              'ronda previa 2': { phase: 'octavos 2', teamSlot: 'team1' },
              'ronda previa 3': { phase: 'octavos 3', teamSlot: 'team1' },
              'ronda previa 4': { phase: 'octavos 4', teamSlot: 'team1' },
              'ronda previa 5': { phase: 'octavos 5', teamSlot: 'team1' },
              'ronda previa 6': { phase: 'octavos 6', teamSlot: 'team1' },
              'ronda previa 7': { phase: 'octavos 7', teamSlot: 'team1' },
              'ronda previa 8': { phase: 'octavos 8', teamSlot: 'team1' },
              'octavos 1': { phase: 'cuartos 1', teamSlot: 'team1' },
              'octavos 2': { phase: 'cuartos 1', teamSlot: 'team2' },
              'octavos 3': { phase: 'cuartos 2', teamSlot: 'team1' },
              'octavos 4': { phase: 'cuartos 2', teamSlot: 'team2' },
              'octavos 5': { phase: 'cuartos 3', teamSlot: 'team1' },
              'octavos 6': { phase: 'cuartos 3', teamSlot: 'team2' },
              'octavos 7': { phase: 'cuartos 4', teamSlot: 'team1' },
              'octavos 8': { phase: 'cuartos 4', teamSlot: 'team2' },
              'cuartos 1': { phase: 'semifinal 1', teamSlot: 'team1' },
              'cuartos 2': { phase: 'semifinal 1', teamSlot: 'team2' },
              'cuartos 3': { phase: 'semifinal 2', teamSlot: 'team1' },
              'cuartos 4': { phase: 'semifinal 2', teamSlot: 'team2' },
              'semifinal 1': { phase: 'final', teamSlot: 'team1' },
              'semifinal 2': { phase: 'final', teamSlot: 'team2' }
            };

            let dest = bracketMapping[tieBaseLower];
            if (comp === 'champions_ko' && typeof LMIChampions12 !== 'undefined' && LMIChampions12.activo(this.data)) {
              const previa = tieBaseLower.match(/^ronda previa ([1-4])$/);
              if (previa) dest = {phase:`Cuartos ${previa[1]}`,teamSlot:'team2'};
            }
            if (dest && !replacedByPlaceholder) {
              const nextSingle = matchArray.find(m => m.fase && m.fase.toLowerCase() === dest.phase.toLowerCase());
              const nextIda = matchArray.find(m => m.fase && m.fase.toLowerCase() === `${dest.phase.toLowerCase()} (ida)`);
              const nextVuelta = matchArray.find(m => m.fase && m.fase.toLowerCase() === `${dest.phase.toLowerCase()} (vuelta)`);
              const oppSlot = (dest.teamSlot === 'team1') ? 'team2' : 'team1';
              if (nextSingle) nextSingle[dest.teamSlot] = resolvedWinnerName;
              if (nextIda) nextIda[dest.teamSlot] = resolvedWinnerName;
              if (nextVuelta) nextVuelta[oppSlot] = resolvedWinnerName;
            }
            if (dest || replacedByPlaceholder) {
              this.showToast(`¡${resolvedWinnerName} avanzó ${winnerSummaryText} a la siguiente fase!`, 'success');
            }
          }
        }
      }
    }

    // Actualizar partido del fixture si es División Oro, Plata o Champions League
    if (fMatch) {
      fixtureMatchId = fMatch.id;
      fMatch.played = true;
      fMatch.annulled = false;
      fMatch.tipoResolucion = 'disputado';
      fMatch.motivoResolucion = '';
      fMatch.updatedAt = new Date().toISOString();
      fMatch.score1 = score1;
      fMatch.score2 = score2;
      fMatch.events = serializedEvents;
      fMatch.registeredBy = 'Administrador Principal';
      fMatch.registeredAt = new Date().toISOString();
    }

    // Guardar en el Historial de Partidos para poder auditar o deshacer
    const matchRecord = {
      id: `match_${Date.now()}`,
      timestamp: Date.now(),
      date: new Date().toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
      competition: comp,
      jornada: jornadaNumber,
      fixtureMatchId: fixtureMatchId,
      phase: (comp === 'estelar' || comp === 'champions_ko') ? phase : (jornadaNumber ? `Jornada ${jornadaNumber}` : ''),
      team1Id: team1.id,
      team1Name: team1.name,
      team1Logo: team1.logo || '',
      score1: score1,
      team2Id: team2.id,
      team2Name: team2.name,
      team2Logo: team2.logo || '',
      score2: score2,
      events: serializedEvents,
      registeredBy: 'Administrador Principal',
      registeredAt: new Date().toISOString()
    };
    if (!this.data.matchHistory) this.data.matchHistory = [];
    if (fixtureMatchId) this.data.matchHistory = this.data.matchHistory.filter(h => !(h.competition === comp && h.fixtureMatchId === fixtureMatchId));
    this.data.matchHistory.unshift(matchRecord);

    this.renderTopScorers();
    this.renderTeamsView();
    this.renderMatchHistory();
    this.onPendingFilterChange();
    if (comp === 'oro' || comp === 'plata') {
      this.onJornadaChange();
    } else if (comp === 'estelar') {
      let targetFilter = 'all';
      const pl = phase.toLowerCase();
      if (pl.includes('previa') || pl.includes('preliminar')) targetFilter = 'previa';
      else if (pl.includes('octavos')) targetFilter = 'octavos';
      else if (pl.includes('cuartos')) targetFilter = 'cuartos';
      else if (pl.includes('semifinal') || pl.includes('semis')) targetFilter = 'semis';
      else if (pl.includes('final')) targetFilter = 'final';

      const filterSel = document.getElementById('copa-phase-filter-admin');
      if (filterSel) filterSel.value = targetFilter;
      this.renderCopaEstelarAdminBracket(targetFilter);
    }

    // Limpiar eventos y formulario
    this.matchEvents = [];
    document.getElementById('match-score1').value = 0;
    document.getElementById('match-score2').value = 0;
    this.renderAdminEventsRows();
    const alertBox = document.getElementById('admin-goals-validation-alert');
    if (alertBox) alertBox.style.display = 'none';

    // Guardar inmediatamente en data.js
    await this.saveData(true);
    this.renderAdminStandings();
    this.renderPendingMatchesNotice();
    this.renderClubPerformanceView();
    if (comp === 'champions_ko') this.renderChampionsAdminBracket();
    this.showToast(`¡Partido registrado y guardado exitosamente! ${team1.name} ${score1} - ${score2} ${team2.name}.`, 'success');
  },

  async executeAnularCurrentMatch() {
    const comp = document.getElementById('match-competition').value;
    const phase = document.getElementById('match-phase').value;
    const team1Id = document.getElementById('match-team1-select').value;
    const team2Id = document.getElementById('match-team2-select').value;

    const team1 = this.getTeamById(team1Id);
    const team2 = this.getTeamById(team2Id);
    const t1Name = team1 ? team1.name : team1Id;
    const t2Name = team2 ? team2.name : team2Id;

    let fixtureMatchId = null;
    let jornadaNumber = null;
    let fMatch = null;

    if (comp === 'oro' || comp === 'plata' || comp === 'champions') {
      jornadaNumber = parseInt(document.getElementById('match-jornada-select').value, 10) || 1;
      fixtureMatchId = document.getElementById('match-fixture-item-select').value;
      const rounds = (this.data && this.data.fixtures) ? (this.data.fixtures[comp] || []) : [];
      if (fixtureMatchId) {
        for (const r of rounds) {
          fMatch = r.matches.find(m => m.id === fixtureMatchId);
          if (fMatch) break;
        }
      }
      if (!fMatch) {
        const r = rounds.find(rd => rd.jornada === jornadaNumber);
        if (r && r.matches) {
          fMatch = r.matches.find(m => (m.team1Id === team1Id && m.team2Id === team2Id) || (m.team1Id === team2Id && m.team2Id === team1Id));
        }
      }

      if (fMatch) {
        fixtureMatchId = fMatch.id;
        if (fMatch.played && Array.isArray(fMatch.events) && fMatch.events.length > 0) {
          this.revertEventsList(fMatch.events, comp);
        }
        fMatch.played = true;
        fMatch.annulled = true;
      fMatch.tipoResolucion = 'doble_derrota';
        fMatch.score1 = 0;
        fMatch.score2 = 0;
        fMatch.events = [];
        fMatch.registeredBy = 'Administrador Principal';
        fMatch.registeredAt = new Date().toISOString();
      }
    } else if (comp === 'estelar' || comp === 'champions_ko') {
      const matchArray = comp === 'champions_ko' ? this.data.championsLeagueMatches : this.data.copaEstelarMatches;
      if (matchArray) {
        let targetMatch = matchArray.find(m => m.fase && m.fase.toLowerCase() === phase.toLowerCase());
        if (!targetMatch) {
          targetMatch = matchArray.find(m => 
            (m.team1 === t1Name && m.team2 === t2Name) ||
            (m.team1 === t2Name && m.team2 === t1Name)
          );
        }
        if (targetMatch) {
          if (targetMatch.events && targetMatch.events.length > 0) {
            this.revertEventsList(targetMatch.events, comp);
          }
          targetMatch.estado = 'Finalizado';
          targetMatch.annulled = true;
          targetMatch.score1 = '0';
          targetMatch.score2 = '0';
          targetMatch.events = [];
        }
      }
    }

    // Registrar en Historial de Partidos para auditoría
    const matchRecord = {
      id: `match_${Date.now()}`,
      timestamp: Date.now(),
      date: new Date().toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
      competition: comp,
      jornada: jornadaNumber,
      fixtureMatchId: fixtureMatchId,
      phase: (comp === 'estelar' || comp === 'champions_ko') ? phase : (jornadaNumber ? `Jornada ${jornadaNumber}` : ''),
      team1Id: team1Id,
      team1Name: t1Name,
      team1Logo: team1 ? team1.logo : '',
      score1: 0,
      team2Id: team2Id,
      team2Name: t2Name,
      team2Logo: team2 ? team2.logo : '',
      score2: 0,
      annulled: true,
      events: [],
      registeredBy: 'Administrador Principal',
      registeredAt: new Date().toISOString()
    };
    if (!this.data.matchHistory) this.data.matchHistory = [];
    this.data.matchHistory.unshift(matchRecord);

    // Limpiar eventos y formulario
    this.matchEvents = [];
    document.getElementById('match-score1').value = 0;
    document.getElementById('match-score2').value = 0;
    this.renderAdminEventsRows();
    const alertBox = document.getElementById('admin-goals-validation-alert');
    if (alertBox) alertBox.style.display = 'none';

    this.renderTopScorers();
    this.renderTeamsView();
    this.renderMatchHistory();
    this.onPendingFilterChange();
    if (comp === 'oro' || comp === 'plata') {
      this.onJornadaChange();
    }
    this.renderAdminStandings();
    this.renderPendingMatchesNotice();
    this.renderClubPerformanceView();

    await this.saveData(true);
    this.showToast(`¡Partido entre ${t1Name} y ${t2Name} ANULADO con éxito! Registrado como jugado sin puntos.`, 'success');
  },

  revertEventsList(events, comp) {
    if (!Array.isArray(events) || events.length === 0) return;
    events.forEach(ev => {
      if (!ev.playerId) return;
      const player = this.getPlayerById(ev.playerId);
      if (!player) return;

      const count = ev.count || 1;
      const evTeamId = ev.teamId || player.teamId;
      const tEntry = (player.statsByTeam && evTeamId) ? player.statsByTeam[evTeamId] : null;

      if (ev.type === 'gol' || ev.type === 'goal') {
        player.goals = Math.max(0, (player.goals || 0) - count);
        if (tEntry) tEntry.goals = Math.max(0, (tEntry.goals || 0) - count);
        if (comp === 'oro' || comp === 'plata' || comp === 'liga') {
          player.goals_liga = Math.max(0, (player.goals_liga || 0) - count);
          if (tEntry) tEntry.goals_liga = Math.max(0, (tEntry.goals_liga || 0) - count);
        } else if (comp === 'champions' || comp === 'champions_ko') {
          player.goals_champions = Math.max(0, (player.goals_champions || 0) - count);
          if (tEntry) tEntry.goals_champions = Math.max(0, (tEntry.goals_champions || 0) - count);
        } else if (comp === 'estelar') {
          player.goals_estelar = Math.max(0, (player.goals_estelar || 0) - count);
          if (tEntry) tEntry.goals_estelar = Math.max(0, (tEntry.goals_estelar || 0) - count);
        }
      } else if (ev.type === 'asistencia' || ev.type === 'assist') {
        player.assists = Math.max(0, (player.assists || 0) - count);
        if (tEntry) tEntry.assists = Math.max(0, (tEntry.assists || 0) - count);
        if (comp === 'oro' || comp === 'plata' || comp === 'liga') {
          player.assists_liga = Math.max(0, (player.assists_liga || 0) - count);
          if (tEntry) tEntry.assists_liga = Math.max(0, (tEntry.assists_liga || 0) - count);
        } else if (comp === 'champions' || comp === 'champions_ko') {
          player.assists_champions = Math.max(0, (player.assists_champions || 0) - count);
          if (tEntry) tEntry.assists_champions = Math.max(0, (tEntry.assists_champions || 0) - count);
        } else if (comp === 'estelar') {
          player.assists_estelar = Math.max(0, (player.assists_estelar || 0) - count);
          if (tEntry) tEntry.assists_estelar = Math.max(0, (tEntry.assists_estelar || 0) - count);
        }
      }
    });
  },

  renderMatchHistory() {
    const tbody = document.getElementById('match-history-tbody');
    const badge = document.getElementById('lbl-matches-history-count');
    const filterSelect = document.getElementById('history-filter-select');
    const authorSelect = document.getElementById('history-author-filter');
    if (!tbody) return;

    tbody.innerHTML = '';
    const filterVal = filterSelect ? filterSelect.value : 'all';
    const authorVal = authorSelect ? authorSelect.value : 'all';
    const fechaRegistro = m => Number(m.timestamp) || Date.parse(m.updatedAt || m.registeredAt || m.date || '') || 0;
    let matches = [...(this.data.matchHistory || [])].sort((a,b) => fechaRegistro(b)-fechaRegistro(a));
    const esAdministrador = m => !m.registeredBy || ['Administrador Principal','Administrador local'].includes(m.registeredBy);
    
    if (filterVal !== 'all') {
      matches = matches.filter(m => m.competition === filterVal);
    }
    if (authorVal === 'delegates') {
      matches = matches.filter(m => !esAdministrador(m));
    } else if (authorVal === 'admin') {
      matches = matches.filter(esAdministrador);
    }
    if (badge) badge.textContent = `${matches.length} partidos`;

    if (matches.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 2rem;">No hay partidos registrados para esta selección.</td></tr>`;
      return;
    }

    const compLabels = {
      'oro': `<span style="color: var(--lmi-gold); font-weight: 800;"><i class="fa-solid fa-trophy"></i> ${LMISeason.division(this.data,'oro')}</span>`,
      'plata': '<span style="color: #cbd5e1; font-weight: 800;"><i class="fa-solid fa-medal"></i> Div. Plata</span>',
      'liga': '<span style="color: #60a5fa; font-weight: 700;">Liga LMI</span>',
      'champions': '<span style="color: #38bdf8; font-weight: 700;"><i class="fa-solid fa-star"></i> Champions (Liga)</span>',
      'champions_ko': '<span style="color: #38bdf8; font-weight: 800;"><i class="fa-solid fa-trophy"></i> Champions (Eliminatoria)</span>',
      'estelar': '<span style="color: #c084fc; font-weight: 700;"><i class="fa-solid fa-shield"></i> Copa Estelar</span>'
    };

    matches.forEach(m => {
      const compBadge = compLabels[m.competition] || m.competition;
      const phase = m.phase || (m.jornada != null ? `Jornada ${m.jornada}` : '');
      const phaseBadge = phase ? ` <span style="font-size: 0.75rem; color: var(--text-muted);">(${this.escape(phase)})</span>` : '';
      const logo1 = m.team1Logo || this.getTeamById(m.team1Id)?.logo || '';
      const logo2 = m.team2Logo || this.getTeamById(m.team2Id)?.logo || '';
      
      const esMesa = ['mesa_local','mesa_visitante'].includes(m.tipoResolucion);
      const resolucion = esMesa ? `Mesa administrativa · ${m.tipoResolucion === 'mesa_local' ? 'local' : 'visitante'}` : m.tipoResolucion === 'doble_derrota' ? 'Doble derrota administrativa' : '';
      const fecha = m.date && !m.date.includes('T') ? m.date : fechaRegistro(m) ? new Date(fechaRegistro(m)).toLocaleString('es-MX', {dateStyle:'medium',timeStyle:'short'}) : '';
      const eventsSummary = esMesa || m.tipoResolucion === 'doble_derrota'
        ? `<span style="color:#fbbf24;font-weight:700;">${this.escape(resolucion)}</span><br><span>Motivo: ${this.escape(m.motivoResolucion || 'No especificado')}</span><br><span style="color:var(--text-muted);">Sin goles ni asistencias individuales</span>`
        : (m.events && m.events.length > 0)
        ? m.events.map(ev => `${ev.type === 'autogol' ? '↪ Autogol (rival)' : ev.type === 'gol' ? '⚽' : '🎯'} <strong>${this.escape(ev.playerName)}</strong> (${ev.count})`).join(', ')
        : '<span style="color: var(--text-muted); font-size: 0.8rem;">Sin goleadores registrados</span>';

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${compBadge}${phaseBadge}</td>
        <td style="color: var(--text-muted); font-size: 0.82rem; white-space: nowrap;">${this.escape(fecha)}</td>
        <td>
          <div style="display: flex; align-items: center; gap: 0.5rem; font-weight: 700;">
            ${logo1 ? `<img src="${this.escape(logo1)}" style="width: 20px; height: 20px; object-fit: contain;">` : ''}
            <span>${this.escape(m.team1Name || this.getTeamById(m.team1Id)?.name || m.team1Id)}</span>
            <span style="color: var(--text-muted); font-size: 0.8rem;">vs</span>
            ${logo2 ? `<img src="${this.escape(logo2)}" style="width: 20px; height: 20px; object-fit: contain;">` : ''}
            <span>${this.escape(m.team2Name || this.getTeamById(m.team2Id)?.name || m.team2Id)}</span>
          </div>
        </td>
        <td style="text-align: center; font-weight: 900; font-size: 1.15rem; color: ${m.annulled ? '#f87171' : 'var(--lmi-gold)'}; white-space: nowrap;">
          ${m.annulled ? '<span class="badge" style="background: rgba(239, 68, 68, 0.2); color: #f87171; border: 1.5px solid #ef4444; font-size: 0.8rem;">🚫 ANULADO</span>' : `${m.score1} - ${m.score2}`}
        </td>
        <td style="font-size: 0.85rem; line-height: 1.4;">${eventsSummary}</td>
        <td style="font-size: 0.82rem; white-space: nowrap;">
          ${this.renderAuthorBadge(m.registeredBy, m.registeredAt || m.date)}
        </td>
        <td style="text-align: right; white-space: nowrap;">
          <button class="btn btn-danger" style="padding: 0.35rem 0.65rem; font-size: 0.8rem;" onclick="AdminApp.revertMatch('${m.id}')" title="Deshacer partido y revertir goles de jugadores">
            <i class="fa-solid fa-rotate-left"></i> Deshacer
          </button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  },

  renderAuthorBadge(author, timeStr) {
    const isDelegate = author && !['Administrador Principal','Administrador local'].includes(author);
    const name = author || 'Administrador Principal';
    const dateFormatted = timeStr ? (timeStr.includes('T') ? new Date(timeStr).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' }) : timeStr) : '';
    if (isDelegate) {
      return `
        <div style="display: flex; flex-direction: column; gap: 2px;">
          <span class="badge" style="background: rgba(56, 189, 248, 0.15); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.35); font-weight: 800; font-size: 0.74rem;">
            <i class="fa-solid fa-user-pen"></i> ${this.escape(name)}
          </span>
          <span style="font-size: 0.7rem; color: #94a3b8;"><i class="fa-regular fa-clock"></i> ${this.escape(dateFormatted)}</span>
        </div>
      `;
    }
    return `
      <div style="display: flex; flex-direction: column; gap: 2px;">
        <span class="badge" style="background: rgba(255, 209, 0, 0.12); color: var(--lmi-gold); border: 1px solid rgba(255, 209, 0, 0.3); font-weight: 700; font-size: 0.74rem;">
          <i class="fa-solid fa-shield"></i> ${this.escape(name)}
        </span>
        <span style="font-size: 0.7rem; color: #94a3b8;"><i class="fa-regular fa-clock"></i> ${this.escape(dateFormatted)}</span>
      </div>
    `;
  },

  async revertMatch(matchId) {
    if (!this.data || !this.data.matchHistory) return;
    const match = this.data.matchHistory.find(m => m.id === matchId);
    if (!match) return;

    const confirmMsg = `¿Estás seguro de deshacer este partido?\n\n${match.team1Name} ${match.score1} - ${match.score2} ${match.team2Name}\n\nSe restarán automáticamente los goles y asistencias asignados a los jugadores.`;
    if (!confirm(confirmMsg)) return;

    // Revertir goles y asistencias asignados
    let revertedCount = 0;
    if (match.events && match.events.length > 0) {
      match.events.forEach(ev => {
        if (!ev.playerId) return;
        const player = this.getPlayerById(ev.playerId);
        if (!player) return;

        const count = ev.count || 1;
        const evTeamId = ev.teamId || player.teamId;
        const tEntry = (player.statsByTeam && evTeamId) ? player.statsByTeam[evTeamId] : null;

        if (ev.type === 'gol') {
          player.goals = Math.max(0, (player.goals || 0) - count);
          if (tEntry) tEntry.goals = Math.max(0, (tEntry.goals || 0) - count);
          if (match.competition === 'oro' || match.competition === 'plata' || match.competition === 'liga') {
            player.goals_liga = Math.max(0, (player.goals_liga || 0) - count);
            if (tEntry) tEntry.goals_liga = Math.max(0, (tEntry.goals_liga || 0) - count);
          } else if (match.competition === 'champions' || match.competition === 'champions_ko') {
            player.goals_champions = Math.max(0, (player.goals_champions || 0) - count);
            if (tEntry) tEntry.goals_champions = Math.max(0, (tEntry.goals_champions || 0) - count);
          } else if (match.competition === 'estelar') {
            player.goals_estelar = Math.max(0, (player.goals_estelar || 0) - count);
            if (tEntry) tEntry.goals_estelar = Math.max(0, (tEntry.goals_estelar || 0) - count);
          }
        } else if (ev.type === 'asistencia') {
          player.assists = Math.max(0, (player.assists || 0) - count);
          if (tEntry) tEntry.assists = Math.max(0, (tEntry.assists || 0) - count);
          if (match.competition === 'oro' || match.competition === 'plata' || match.competition === 'liga') {
            player.assists_liga = Math.max(0, (player.assists_liga || 0) - count);
            if (tEntry) tEntry.assists_liga = Math.max(0, (tEntry.assists_liga || 0) - count);
          } else if (match.competition === 'champions' || match.competition === 'champions_ko') {
            player.assists_champions = Math.max(0, (player.assists_champions || 0) - count);
            if (tEntry) tEntry.assists_champions = Math.max(0, (tEntry.assists_champions || 0) - count);
          } else if (match.competition === 'estelar') {
            player.assists_estelar = Math.max(0, (player.assists_estelar || 0) - count);
            if (tEntry) tEntry.assists_estelar = Math.max(0, (tEntry.assists_estelar || 0) - count);
          }
        }
        revertedCount += count;
      });
    }

    // Revertir fixture si aplica
    if (match.competition === 'oro' || match.competition === 'plata' || match.competition === 'champions') {
      const rounds = (this.data && this.data.fixtures) ? (this.data.fixtures[match.competition] || []) : [];
      for (const r of rounds) {
        const fm = r.matches.find(m => m.id === match.fixtureMatchId || ((m.team1Id === match.team1Id && m.team2Id === match.team2Id) || (m.team1Id === match.team2Id && m.team2Id === match.team1Id)));
        if (fm) {
          fm.played = false;
          fm.annulled = false;
          fm.tipoResolucion = 'pendiente';
          fm.score1 = null;
          fm.score2 = null;
          fm.events = [];
          break;
        }
      }
    }

    // Eliminar del historial
    this.data.matchHistory = this.data.matchHistory.filter(m => m.id !== matchId);

    this.renderMatchHistory();
    this.renderTopScorers();
    this.renderTeamsView();
    this.onPendingFilterChange();
    if (match.competition === 'oro' || match.competition === 'plata') {
      this.onJornadaChange();
    }
    this.renderAdminStandings();

    // Guardar inmediatamente en data.js
    await this.saveData(true);
    this.showToast(`Partido deshecho con éxito. Se restaron ${revertedCount} estadísticas de los jugadores.`, 'success');
  },

  resetCurrentClubSeasonStats() {
    if (!this.selectedTeamId) return;
    const team = this.getTeamById(this.selectedTeamId);
    if (!team) return;

    const confirmMsg = `¿Deseas reiniciar a CERO (0) todos los goles y asistencias de los jugadores de ${team.name}?\n\nUsa esta opción al comenzar una nueva temporada. Esta acción no se puede deshacer.`;
    if (!confirm(confirmMsg)) return;

    const players = this.getPlayersByTeam(this.selectedTeamId);
    players.forEach(p => {
      p.goals = 0;
      p.assists = 0;
      p.goals_liga = 0;
      p.assists_liga = 0;
      p.goals_champions = 0;
      p.assists_champions = 0;
      p.goals_estelar = 0;
      p.assists_estelar = 0;
      if (p.statsByTeam && p.statsByTeam[this.selectedTeamId]) {
        const s = p.statsByTeam[this.selectedTeamId];
        s.goals = 0;
        s.assists = 0;
        s.goals_liga = 0;
        s.assists_liga = 0;
        s.goals_champions = 0;
        s.assists_champions = 0;
        s.goals_estelar = 0;
        s.assists_estelar = 0;
      }
    });

    this.markDirty();
    this.renderRosterTable();
    this.renderTopScorers();
    this.showToast(`Goles y asistencias de ${team.name} reiniciados a 0 para la nueva temporada.`, 'success');
  },

  openSeasonResetModal() {
    const modal = document.getElementById('modal-season-reset');
    if (modal) {
      modal.style.display = 'flex';
      const input = document.getElementById('reset-modal-season-name');
      if (input) input.value = `Temporada ${(parseInt(String(this.data.season).match(/\d+/)?.[0], 10) || 0) + 1}`;
      document.getElementById('reset-season-format').value = this.data.seasonConfig?.format || 'divisions';
      document.getElementById('reset-season-clubs').innerHTML = (this.data.teams || []).map(t => `<label style="display:flex;align-items:center;gap:12px;margin:8px 0;flex-wrap:wrap"><input type="checkbox" data-season-club="${this.escape(t.id)}" ${!t.hidden && t.division !== 'inactivo' ? 'checked' : ''}> <span style="flex:1">${this.escape(t.name)}</span><select class="form-control" style="width:120px" data-season-division="${this.escape(t.id)}"><option value="oro" ${t.division === 'oro' ? 'selected' : ''}>Oro</option><option value="plata" ${t.division === 'plata' ? 'selected' : ''}>Plata</option></select></label>`).join('');
      this.updateSeasonResetSelection();
    }
  },

  selectSeasonClubs(checked) {
    document.querySelectorAll('[data-season-club]').forEach(el => { el.checked = checked; });
    this.updateSeasonResetSelection();
  },

  updateSeasonResetSelection() {
    const unified = document.getElementById('reset-season-format').value === 'unified';
    document.querySelectorAll('[data-season-division]').forEach(el => { el.disabled = unified; el.hidden = unified; });
    const count = document.querySelectorAll('[data-season-club]:checked').length;
    document.getElementById('reset-season-summary').textContent = `${count} clubes seleccionados · ${unified ? 'Liga unificada' : 'Dos divisiones'}`;
  },

  closeSeasonResetModal() {
    const modal = document.getElementById('modal-season-reset');
    if (modal) modal.style.display = 'none';
  },

  async executeSeasonReset() {
    const targetSeason = (document.getElementById('reset-modal-season-name')?.value || '').trim();
    if (!targetSeason) {
      this.showToast('Ingresa un nombre para la nueva temporada', 'warning');
      return;
    }

    const format = document.getElementById('reset-season-format').value;
    const selected = [...document.querySelectorAll('[data-season-club]:checked')].map(el => el.dataset.seasonClub);
    const assignments = Object.fromEntries([...document.querySelectorAll('[data-season-division]')].map(el => [el.dataset.seasonDivision, format === 'unified' ? 'oro' : el.value]));
    if (selected.length < 2 || (format === 'divisions' && ['oro', 'plata'].some(div => selected.filter(id => assignments[id] === div).length < 2))) {
      this.showToast('Selecciona al menos dos clubes por liga o división.', 'warning');
      return;
    }

    if (!confirm(`¿Confirmas reiniciar las estadísticas de temporada y torneos para comenzar ${targetSeason}?\n\n- Goles y asistencias de todos los jugadores pasarán a 0.\n- Partidos, marcadores y fixtures de la temporada se reiniciarán.\n- EL REGISTRO HISTÓRICO (Sala de Campeones y Balón de Oro) NO SE TOCARÁ.`)) {
      return;
    }

    const previous = this.data;
    try {
      const next = LMISeason.reset(previous, targetSeason, format, selected, assignments);
      // Keep a local downloadable copy before applying a destructive reset.
      const url = URL.createObjectURL(new Blob([JSON.stringify(previous, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `respaldo_${previous.season.replace(/[^a-z0-9_-]/gi, '_')}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      this.data = next;
      if (await this.saveData(true) !== true) {
        this.data = previous;
        this.showToast('No se pudo guardar el reinicio. Los datos anteriores siguen activos.', 'error');
        return;
      }
      this.closeSeasonResetModal();
      this.renderAll();
      LMISeason.bind(this.data);
      this.showToast(`${targetSeason} iniciada. Configura los nuevos calendarios desde el generador.`, 'success');
    } catch (error) {
      this.data = previous;
      this.showToast(error.message, 'error');
    }
  },

  // ==================== TEAMS & ROSTERS STUDIO ====================
  setLogoPreviewBg(type) {
    const box = document.getElementById('team-logo-preview-box');
    if (!box) return;
    if (type === 'checker') {
      box.className = 'checkerboard-bg';
      box.style.background = '';
    } else if (type === 'dark') {
      box.className = '';
      box.style.background = '#0b0f19';
    } else if (type === 'light') {
      box.className = '';
      box.style.background = '#ffffff';
    }
  },

  updateTeamLogoPreview(url) {
    const img = document.getElementById('team-logo-preview-img');
    const empty = document.getElementById('team-logo-preview-empty');
    if (!img) return;
    const cleanUrl = (url || '').trim();
    if (cleanUrl) {
      img.src = cleanUrl;
      img.style.display = 'block';
      if (empty) empty.style.display = 'none';
      img.onerror = () => {
        img.style.display = 'none';
        if (empty) {
          empty.textContent = 'Error al cargar imagen';
          empty.style.display = 'block';
        }
      };
    } else {
      img.style.display = 'none';
      if (empty) {
        empty.textContent = 'Sin imagen';
        empty.style.display = 'block';
      }
    }
  },

  handleLogoFileUpload(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target.result;
      const logoInput = document.getElementById('team-edit-logo');
      if (logoInput) logoInput.value = dataUrl;
      this.updateTeamLogoPreview(dataUrl);
    };
    reader.readAsDataURL(file);
  },

  onTeamSelected(teamId) {
    this.selectedTeamId = teamId;
    const team = this.getTeamById(teamId);
    if (!team) return;

    const nameEl = document.getElementById('team-edit-name');
    if (nameEl) nameEl.value = team.name || '';
    const shortEl = document.getElementById('team-edit-shortname');
    if (shortEl) shortEl.value = team.shortName || '';
    const logoEl = document.getElementById('team-edit-logo');
    if (logoEl) logoEl.value = team.logo || '';
    this.updateTeamLogoPreview(team.logo || '');

    document.getElementById('team-edit-manager').value = team.manager || '';
    document.getElementById('team-edit-stadium').value = team.stadium || '';
    document.getElementById('team-edit-budget').value = team.budget || 0;
    const divEl = document.getElementById('team-edit-division');
    if (divEl) divEl.value = team.division || 'oro';

    this.renderRosterTable();
  },

  async saveTeamDetails() {
    if (!this.selectedTeamId) return;
    const team = this.getTeamById(this.selectedTeamId);
    if (!team) return;

    const nameEl = document.getElementById('team-edit-name');
    const newName = nameEl ? nameEl.value.trim() : team.name;
    const oldName = team.name;

    const shortEl = document.getElementById('team-edit-shortname');
    if (shortEl && shortEl.value.trim()) team.shortName = shortEl.value.trim();

    const logoEl = document.getElementById('team-edit-logo');
    if (logoEl && logoEl.value.trim()) team.logo = logoEl.value.trim();

    team.manager = document.getElementById('team-edit-manager').value.trim();
    team.stadium = document.getElementById('team-edit-stadium').value.trim();

    // Budget handling: soporta tanto millones (ej. 2779) como número completo (2779000000)
    let rawBudget = parseInt(document.getElementById('team-edit-budget').value, 10);
    if (isNaN(rawBudget)) rawBudget = 0;
    if (Math.abs(rawBudget) > 0 && Math.abs(rawBudget) < 100000) {
      rawBudget = rawBudget * 1000000;
    }
    team.budget = rawBudget;

    // Sincronizar presupuesto en budgetDetails
    if (team.budgetDetails) {
      team.budgetDetails.presupuestoFinal = Math.round(rawBudget / 1000000);
      if (newName) team.budgetDetails.teamName = newName;
    }
    if (this.data.teamBudgets && this.data.teamBudgets[team.id]) {
      this.data.teamBudgets[team.id].presupuestoFinal = Math.round(rawBudget / 1000000);
      if (newName) this.data.teamBudgets[team.id].teamName = newName;
    }

    if (newName && newName !== oldName) {
      team.name = newName;
      const curFilter = document.getElementById('team-filter-division') ? document.getElementById('team-filter-division').value : 'all';
      this.populateTeamSelectorByDivision(curFilter);
      this.populateTeamDropdowns();
    }

    const oldDiv = team.division || 'oro';
    const divEl = document.getElementById('team-edit-division');
    if (divEl) team.division = divEl.value;

    if (oldDiv !== team.division) {
      const curFilter = document.getElementById('team-filter-division') ? document.getElementById('team-filter-division').value : 'all';
      this.populateTeamSelectorByDivision(curFilter);
    }

    await this.saveData(true);
    this.showToast(`Datos e identidad de ${team.name} actualizados y guardados.`, 'success');
  },

  // ==================== GESTIÓN DE CLUBES (NUEVO / ELIMINAR) ====================
  openCreateClubModal() {
    document.getElementById('new-club-name').value = '';
    document.getElementById('new-club-shortname').value = '';
    document.getElementById('new-club-division').value = 'plata';
    document.getElementById('new-club-budget').value = '100000000';
    document.getElementById('new-club-manager').value = '';
    document.getElementById('new-club-stadium').value = '';
    document.getElementById('new-club-color1').value = '#3b82f6';
    document.getElementById('new-club-color2').value = '#ffffff';
    const lbl1 = document.getElementById('lbl-color1');
    const lbl2 = document.getElementById('lbl-color2');
    if (lbl1) lbl1.textContent = '#3b82f6';
    if (lbl2) lbl2.textContent = '#ffffff';
    document.getElementById('new-club-logo').value = '';
    document.getElementById('modal-create-club').style.display = 'flex';
  },

  closeCreateClubModal() {
    document.getElementById('modal-create-club').style.display = 'none';
  },

  updateDashboardStats() {
    this.renderDashboard();
  },

  async confirmCreateClub() {
    const nameInput = document.getElementById('new-club-name');
    const name = nameInput ? nameInput.value.trim() : '';
    if (!name) {
      this.showToast('Por favor, ingresa el nombre del club.', 'error');
      if (nameInput) nameInput.focus();
      return;
    }

    // Generar ID normalizado
    let id = name.toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');
    if (!id) id = 'club_' + Date.now();

    if (this.data.teams.some(t => t.id === id)) {
      id = id + '_' + Math.floor(Math.random() * 1000);
    }

    const shortName = document.getElementById('new-club-shortname')?.value.trim().toUpperCase() || name.substring(0, 3).toUpperCase();
    const division = document.getElementById('new-club-division')?.value || 'plata';
    const budget = parseInt(document.getElementById('new-club-budget')?.value, 10) || 100000000;
    const manager = document.getElementById('new-club-manager')?.value.trim() || 'Por definir';
    const stadium = document.getElementById('new-club-stadium')?.value.trim() || 'Estadio Oficial';
    const c1 = document.getElementById('new-club-color1')?.value || '#3b82f6';
    const c2 = document.getElementById('new-club-color2')?.value || '#ffffff';
    let logo = document.getElementById('new-club-logo')?.value.trim();
    if (!logo) {
      logo = `Logos Equipos/${id}.png`;
    }

    const newTeam = {
      id: id,
      name: name,
      shortName: shortName,
      colors: {
        primary: c1,
        secondary: c2,
        bgGradient: `linear-gradient(135deg, ${c1} 0%, #000000 100%)`
      },
      stadium: stadium,
      manager: manager,
      budget: budget,
      initialBudget: budget,
      legendChangeNote: '',
      legendRemoveNote: '',
      leagueRank: this.data.teams.length + 1,
      logo: logo,
      division: division,
      stats: {
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        goalDiff: 0,
        points: 0
      }
    };

    this.data.teams.push(newTeam);
    this.selectedTeamId = id;
    this.isDirty = true;
    this.closeCreateClubModal();

    // Actualizar selectores y vistas
    this.populateTeamSelectorByDivision('all', id);
    this.populateMarketAndModalTeams();
    this.populatePendingFilterTeams();
    this.renderDashboard();

    await this.saveData(true);
    this.showToast(`¡Club "${name}" creado exitosamente! Ahora puedes importarle su plantilla.`, 'success');
  },

  async deleteCurrentTeam() {
    if (!this.selectedTeamId) return;
    const team = this.getTeamById(this.selectedTeamId);
    if (!team) return;

    const countPlayers = this.getPlayersByTeam(this.selectedTeamId).length;
    const confirmMsg = `¿Estás seguro de que deseas eliminar al club "${team.name}" de la liga?\n\nEsta acción también dará de baja a sus ${countPlayers} jugadores registrados.`;
    if (!confirm(confirmMsg)) return;

    this.data.players = this.data.players.filter(p => p.teamId !== this.selectedTeamId);
    this.data.teams = this.data.teams.filter(t => t.id !== this.selectedTeamId);
    this.isDirty = true;

    this.selectedTeamId = this.data.teams[0]?.id || null;
    this.populateTeamSelectorByDivision('all');
    if (this.selectedTeamId) {
      this.onTeamSelected(this.selectedTeamId);
    }
    this.updateDashboardStats();

    await this.saveData(true);
    this.showToast(`Club "${team.name}" eliminado correctamente.`, 'info');
  },

  // ==================== IMPORTADOR DE PLANTILLAS PLAINTEXT ====================
  openPlaintextRosterModal() {
    if (!this.selectedTeamId) {
      this.showToast('Primero selecciona un club.', 'error');
      return;
    }
    const team = this.getTeamById(this.selectedTeamId);
    if (!team) return;

    document.getElementById('plaintext-modal-target-club').textContent = `${team.name} (${(team.division || 'ORO').toUpperCase()})`;
    document.getElementById('plaintext-input-unified').value = '';
    document.getElementById('plaintext-input-names').value = '';
    document.getElementById('plaintext-input-positions').value = '';
    this.setPlaintextMode('unified');
    this.onPlaintextInputChange();
    document.getElementById('modal-plaintext-roster').style.display = 'flex';
  },

  closePlaintextRosterModal() {
    document.getElementById('modal-plaintext-roster').style.display = 'none';
  },

  setPlaintextMode(mode) {
    this.plaintextMode = mode;
    const btnUni = document.getElementById('btn-mode-unified');
    const btnSplit = document.getElementById('btn-mode-split');
    const contUni = document.getElementById('plaintext-container-unified');
    const contSplit = document.getElementById('plaintext-container-split');

    if (mode === 'unified') {
      if (btnUni) {
        btnUni.style.background = 'rgba(255,209,0,0.15)';
        btnUni.style.color = 'var(--lmi-gold)';
        btnUni.style.borderColor = 'var(--lmi-gold)';
      }
      if (btnSplit) {
        btnSplit.style.background = '';
        btnSplit.style.color = '';
        btnSplit.style.borderColor = '';
      }
      if (contUni) contUni.style.display = 'block';
      if (contSplit) contSplit.style.display = 'none';
    } else {
      if (btnSplit) {
        btnSplit.style.background = 'rgba(255,209,0,0.15)';
        btnSplit.style.color = 'var(--lmi-gold)';
        btnSplit.style.borderColor = 'var(--lmi-gold)';
      }
      if (btnUni) {
        btnUni.style.background = '';
        btnUni.style.color = '';
        btnUni.style.borderColor = '';
      }
      if (contSplit) contSplit.style.display = 'block';
      if (contUni) contUni.style.display = 'none';
    }
    this.onPlaintextInputChange();
  },

  normalizePosition(rawPos) {
    if (!rawPos) return 'MC';
    const clean = rawPos.trim().toUpperCase().replace(/[^A-Z]/g, '');
    const map = {
      'POR': 'PT', 'GK': 'PT', 'PO': 'PT', 'ARQ': 'PT', 'PT': 'PT',
      'CT': 'CT', 'CB': 'CT', 'DFC': 'CT', 'C': 'CT', 'DF': 'CT',
      'LD': 'LD', 'RB': 'LD', 'LTD': 'LD',
      'LI': 'LI', 'LB': 'LI', 'LTI': 'LI',
      'MCD': 'MCD', 'DMF': 'MCD', 'DM': 'MCD', 'PVO': 'MCD', 'CD': 'MCD',
      'MC': 'MC', 'CMF': 'MC', 'CM': 'MC', 'CC': 'MC', 'MED': 'MC', 'VOL': 'MC',
      'MD': 'ID', 'RMF': 'ID', 'RM': 'ID', 'ID': 'ID', 'MDD': 'ID',
      'MI': 'II', 'LMF': 'II', 'LM': 'II', 'II': 'II', 'MDI': 'II',
      'MP': 'MP', 'AMF': 'MP', 'CAM': 'MP', 'MO': 'MP', 'AM': 'MP', 'MCO': 'MP',
      'EXD': 'ED', 'ED': 'ED', 'RWF': 'ED', 'RW': 'ED', 'EF': 'ED',
      'EXI': 'EI', 'EI': 'EI', 'LWF': 'EI', 'LW': 'EI', 'EL': 'EI',
      'SD': 'SD', 'SS': 'SD', 'SP': 'SD',
      'DC': 'DC', 'CF': 'DC', 'ST': 'DC', 'DL': 'DC', 'DEL': 'DC'
    };
    return map[clean] || (['PT','CT','LD','LI','MCD','MC','ID','II','MP','SD','ED','EI','DC'].includes(clean) ? clean : 'MC');
  },

  parsePlaintextRoster() {
    const parsed = [];
    if (this.plaintextMode === 'unified') {
      const text = document.getElementById('plaintext-input-unified')?.value || '';
      const lines = text.split(/\r?\n/)
        .map(l => l.trim())
        .filter(l => l.length > 0 && !l.startsWith('##') && !l.startsWith('---') && !l.startsWith('```'));
      
      const posStartRegex = /^(PT|POR|PO|GK|CT|CB|DFC|DF|LD|RB|LI|LB|MCD|DMF|DM|CD|MC|CMF|CM|MD|RMF|RM|MI|LMF|LM|ID|II|MP|MO|AMF|CAM|AM|EXD|ED|RWF|RW|EXI|EI|LWF|LW|SD|SS|DC|CF|ST|DL)[\s:\-]+(.+)$/i;
      const posEndRegex = /^(.+?)\s*[\(\[]\s*(PT|POR|PO|GK|CT|CB|DFC|DF|LD|RB|LI|LB|MCD|DMF|DM|CD|MC|CMF|CM|MD|RMF|RM|MI|LMF|LM|ID|II|MP|MO|AMF|CAM|AM|EXD|ED|RWF|RW|EXI|EI|LWF|LW|SD|SS|DC|CF|ST|DL)\s*[\)\]]$/i;

      lines.forEach(line => {
        let pos = 'MC';
        let name = line;

        const mStart = line.match(posStartRegex);
        if (mStart) {
          pos = this.normalizePosition(mStart[1]);
          name = mStart[2].trim();
        } else {
          const mEnd = line.match(posEndRegex);
          if (mEnd) {
            name = mEnd[1].trim();
            pos = this.normalizePosition(mEnd[2]);
          } else {
            const parts = line.split(/[\t]+/).map(p => p.trim()).filter(Boolean);
            if (parts.length >= 2) {
              if (/^(PT|POR|PO|GK|CT|CB|DFC|DF|LD|RB|LI|LB|MCD|DMF|DM|CD|MC|CMF|CM|MD|RMF|RM|MI|LMF|LM|ID|II|MP|MO|AMF|CAM|AM|EXD|ED|RWF|RW|EXI|EI|LWF|LW|SD|SS|DC|CF|ST|DL)$/i.test(parts[0])) {
                pos = this.normalizePosition(parts[0]);
                name = parts.slice(1).join(' ').trim();
              } else if (/^(PT|POR|PO|GK|CT|CB|DFC|DF|LD|RB|LI|LB|MCD|DMF|DM|CD|MC|CMF|CM|MD|RMF|RM|MI|LMF|LM|ID|II|MP|MO|AMF|CAM|AM|EXD|ED|RWF|RW|EXI|EI|LWF|LW|SD|SS|DC|CF|ST|DL)$/i.test(parts[parts.length - 1])) {
                pos = this.normalizePosition(parts[parts.length - 1]);
                name = parts.slice(0, -1).join(' ').trim();
              }
            }
          }
        }

        // Limpiar comillas o viñetas si las hubiese
        name = name.replace(/^[\s\-\*\•\d\.\)]+/, '').trim();

        if (name) {
          parsed.push({ name: name, position: pos });
        }
      });
    } else {
      const namesText = document.getElementById('plaintext-input-names')?.value || '';
      const posText = document.getElementById('plaintext-input-positions')?.value || '';
      const nameLines = namesText.split(/\r?\n/)
        .map(l => l.trim())
        .filter(l => l.length > 0 && !l.startsWith('##') && !l.startsWith('---') && !l.startsWith('```'));
      const posLines = posText.split(/\r?\n/)
        .map(l => l.trim())
        .filter(l => l.length > 0 && !l.startsWith('##') && !l.startsWith('---') && !l.startsWith('```'));

      nameLines.forEach((name, idx) => {
        const cleanName = name.replace(/^[\s\-\*\•\d\.\)]+/, '').trim();
        const rawPos = posLines[idx] || 'MC';
        if (cleanName) {
          parsed.push({
            name: cleanName,
            position: this.normalizePosition(rawPos)
          });
        }
      });
    }

    return parsed;
  },

  onPlaintextInputChange() {
    const parsed = this.parsePlaintextRoster();
    this.cachedParsedPlayers = parsed;
    this.renderPlaintextPreview(parsed);
  },

  renderPlaintextPreview(players) {
    const tbody = document.getElementById('plaintext-preview-tbody');
    const badge = document.getElementById('plaintext-preview-badge');
    const btnConfirm = document.getElementById('btn-confirm-import-plaintext');

    if (!tbody || !badge || !btnConfirm) return;

    if (!players || players.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">Pega texto en el cuadro superior para previsualizar.</td></tr>`;
      badge.textContent = '0 jugadores detectados';
      btnConfirm.disabled = true;
      return;
    }

    const ptCount = players.filter(p => p.position === 'PT').length;
    const fieldCount = players.length - ptCount;
    badge.innerHTML = `<strong>${players.length}</strong> jugadores detectados <span style="color: #60a5fa;">(${ptCount} PT, ${fieldCount} Campo)</span>`;
    btnConfirm.disabled = false;

    tbody.innerHTML = players.map((p, idx) => `
      <tr>
        <td style="color: var(--text-muted); font-size: 0.8rem; font-weight: 700;">${idx + 1}</td>
        <td><span class="pos-badge pos-${p.position}">${p.position}</span></td>
        <td style="font-weight: 700; color: #fff;">${this.escape(p.name)}</td>
        <td><span class="badge" style="background: rgba(255,255,255,0.08); font-size: 0.72rem; padding: 0.15rem 0.4rem; border-radius: 4px;">Normal</span></td>
      </tr>
    `).join('');
  },

  async applyPlaintextRoster() {
    if (!this.selectedTeamId) return;
    const team = this.getTeamById(this.selectedTeamId);
    if (!team) return;

    const playersToImport = this.cachedParsedPlayers;
    if (!playersToImport || playersToImport.length === 0) {
      this.showToast('No se han detectado jugadores para importar.', 'error');
      return;
    }

    const replaceExisting = document.getElementById('plaintext-chk-replace')?.checked;
    if (replaceExisting) {
      this.data.players = this.data.players.filter(p => p.teamId !== this.selectedTeamId);
    }

    const timestamp = Date.now();
    playersToImport.forEach((p, idx) => {
      const newPlayer = {
        id: `p_${timestamp}_${idx + 1}`,
        name: p.name,
        position: p.position || 'MC',
        teamId: this.selectedTeamId,
        goals: 0,
        assists: 0,
        goals_liga: 0,
        assists_liga: 0,
        goals_champions: 0,
        assists_champions: 0,
        goals_estelar: 0,
        assists_estelar: 0,
        cardType: 'Normal',
        isLegend: false
      };
      this.data.players.push(newPlayer);
    });

    this.isDirty = true;
    this.closePlaintextRosterModal();

    this.renderRosterTable();
    this.updateDashboardStats();

    await this.saveData(true);
    this.showToast(`¡Se importaron exitosamente ${playersToImport.length} jugadores a ${team.name}!`, 'success');
  },

  renderTeamsView() {
    if (!this.selectedTeamId && this.data && this.data.teams && this.data.teams[0]) {
      this.selectedTeamId = this.data.teams[0].id;
    }
    if (this.selectedTeamId) {
      this.onTeamSelected(this.selectedTeamId);
    }
  },

  renderRosterTable(filterText = '') {
    const tbody = document.getElementById('roster-tbody');
    tbody.innerHTML = '';
    if (!this.selectedTeamId || !this.data || !this.data.players) return;

    let players = this.getPlayersByTeam(this.selectedTeamId);
    document.getElementById('lbl-roster-count').textContent = `${players.length} jugadores`;

    if (filterText) {
      const q = filterText.toLowerCase();
      players = players.filter(p => p.name.toLowerCase().includes(q) || (p.position && p.position.toLowerCase().includes(q)));
    }

    if (players.length === 0) {
      tbody.innerHTML = `<tr><td colspan="9" style="text-align: center; color: var(--text-muted); padding: 2rem;">No hay jugadores que coincidan con la búsqueda.</td></tr>`;
      return;
    }

    players.forEach(p => {
      const clubStats = (p.statsByTeam && p.statsByTeam[this.selectedTeamId]) ? p.statsByTeam[this.selectedTeamId] : {
        goals: p.goals || 0,
        assists: p.assists || 0,
        goals_liga: p.goals_liga || 0,
        goals_champions: p.goals_champions || 0,
        goals_estelar: p.goals_estelar || 0
      };
      const hasOtherGoals = (p.goals || 0) > (clubStats.goals || 0);
      const hasOtherAssists = (p.assists || 0) > (clubStats.assists || 0);

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight: 700; color: #fff;">
          ${this.escape(p.name)}
          ${p.isLegend ? '<span style="color: var(--lmi-gold); font-size: 0.75rem; margin-left: 0.3rem;">★ Leyenda</span>' : ''}
        </td>
        <td><span class="pos-badge pos-${p.position || 'MC'}">${p.position || 'MC'}</span></td>
        <td>${clubStats.goals_liga || 0}</td>
        <td>${clubStats.goals_champions || 0}</td>
        <td>${clubStats.goals_estelar || 0}</td>
        <td style="font-weight: 800; color: var(--lmi-gold);">
          ${clubStats.goals || 0}
          ${hasOtherGoals ? `<span style="font-size: 0.72rem; color: #fbbf24; margin-left: 3px;" title="Goles con este club: ${clubStats.goals || 0} | Total acumulado en temporada: ${p.goals || 0} goles">(${p.goals || 0} tot.)</span>` : ''}
        </td>
        <td>
          ${clubStats.assists || 0}
          ${hasOtherAssists ? `<span style="font-size: 0.72rem; color: #38bdf8; margin-left: 3px;" title="Asistencias con este club: ${clubStats.assists || 0} | Total acumulado en temporada: ${p.assists || 0} asist.">(${p.assists || 0} tot.)</span>` : ''}
        </td>
        <td>
          <span style="font-size: 0.75rem; padding: 0.2rem 0.5rem; border-radius: 4px; background: ${p.cardType === 'Leyenda' ? 'rgba(255,209,0,0.15)' : 'rgba(255,255,255,0.08)'}; color: ${p.cardType === 'Leyenda' ? 'var(--lmi-gold)' : 'var(--text-secondary)'}; font-weight: 700;">
            ${p.cardType || 'Normal'}
          </span>
        </td>
        <td style="text-align: right; white-space: nowrap;">
          <button class="btn btn-secondary" style="padding:.35rem .65rem" onclick="AdminApp.showPlayerEventDetail('${p.id}')" title="Ver goles y asistencias por partido">Detalle</button>
          <button class="btn btn-secondary" style="padding: 0.35rem 0.65rem; font-size: 0.8rem; margin-right: 0.3rem;" onclick="AdminApp.openPlayerModal('${p.id}')" title="Editar Jugador">
            <i class="fa-solid fa-pen"></i>
          </button>
          <button class="btn btn-secondary" style="padding: 0.35rem 0.65rem; font-size: 0.8rem; margin-right: 0.3rem;" onclick="AdminApp.quickTransferPlayer('${p.id}')" title="Traspasar a otro club">
            <i class="fa-solid fa-arrow-right-arrow-left"></i>
          </button>
          <button class="btn btn-danger" style="padding: 0.35rem 0.65rem; font-size: 0.8rem;" onclick="AdminApp.deletePlayer('${p.id}')" title="Dar de baja">
            <i class="fa-solid fa-trash"></i>
          </button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  },

  filterRosterTable(query) {
    this.renderRosterTable(query);
  },

  // ==================== PLAYER MODAL ====================
  openPlayerModal(playerId = null) {
    const modal = document.getElementById('modal-player');
    const title = document.getElementById('modal-player-title');
    const idInput = document.getElementById('player-modal-id');

    if (playerId) {
      const player = this.getPlayerById(playerId);
      if (!player) return;
      title.innerHTML = `<i class="fa-solid fa-user-pen"></i> Editar: ${this.escape(player.name)}`;
      idInput.value = player.id;

      document.getElementById('player-modal-name').value = player.name;
      document.getElementById('player-modal-pos').value = player.position || 'MC';
      document.getElementById('player-modal-team').value = player.teamId || this.selectedTeamId;
      document.getElementById('player-modal-goals-liga').value = player.goals_liga || 0;
      document.getElementById('player-modal-goals-champ').value = player.goals_champions || 0;
      document.getElementById('player-modal-goals-estelar').value = player.goals_estelar || 0;
      document.getElementById('player-modal-assists').value = player.assists || 0;
      document.getElementById('player-modal-cardtype').value = player.cardType || 'Normal';
    } else {
      title.innerHTML = `<i class="fa-solid fa-user-plus"></i> Añadir Nuevo Jugador`;
      idInput.value = '';

      document.getElementById('player-modal-name').value = '';
      document.getElementById('player-modal-pos').value = 'MC';
      document.getElementById('player-modal-team').value = this.selectedTeamId || '';
      document.getElementById('player-modal-goals-liga').value = 0;
      document.getElementById('player-modal-goals-champ').value = 0;
      document.getElementById('player-modal-goals-estelar').value = 0;
      document.getElementById('player-modal-assists').value = 0;
      document.getElementById('player-modal-cardtype').value = 'Normal';
    }

    modal.style.display = 'flex';
  },

  closePlayerModal() {
    document.getElementById('modal-player').style.display = 'none';
  },

  async savePlayerFromModal() {
    const id = document.getElementById('player-modal-id').value;
    const name = document.getElementById('player-modal-name').value.trim();
    if (!name) {
      this.showToast('El nombre del jugador es requerido', 'error');
      return;
    }

    const pos = document.getElementById('player-modal-pos').value;
    const teamId = document.getElementById('player-modal-team').value;
    const gLiga = parseInt(document.getElementById('player-modal-goals-liga').value, 10) || 0;
    const gChamp = parseInt(document.getElementById('player-modal-goals-champ').value, 10) || 0;
    const gEstelar = parseInt(document.getElementById('player-modal-goals-estelar').value, 10) || 0;
    const assists = parseInt(document.getElementById('player-modal-assists').value, 10) || 0;
    const cardType = document.getElementById('player-modal-cardtype').value;

    const totalGoals = gLiga + gChamp + gEstelar;

    if (id) {
      // Editar existente
      const player = this.getPlayerById(id);
      if (player) {
        player.name = name;
        player.position = pos;
        player.teamId = teamId;
        player.goals_liga = gLiga;
        player.goals_champions = gChamp;
        player.goals_estelar = gEstelar;
        player.goals = totalGoals;
        player.assists = assists;
        player.cardType = cardType;
        player.isLegend = cardType === 'Leyenda';
      }
    } else {
      // Nuevo jugador
      const newId = `p_${Date.now()}`;
      const newPlayer = {
        id: newId,
        name: name,
        position: pos,
        teamId: teamId || this.selectedTeamId,
        goals_liga: gLiga,
        goals_champions: gChamp,
        goals_estelar: gEstelar,
        goals: totalGoals,
        assists: assists,
        cardType: cardType,
        isLegend: cardType === 'Leyenda'
      };
      this.data.players.push(newPlayer);
    }

    this.closePlayerModal();
    this.renderRosterTable();
    this.renderTopScorers();
    this.renderDashboard();
    await this.saveData(true);
    this.showToast(`Jugador ${name} guardado con éxito.`, 'success');
  },

  async deletePlayer(playerId) {
    const player = this.getPlayerById(playerId);
    if (!player) return;

    if (!confirm(`¿Estás seguro de eliminar a ${player.name} de la plantilla?`)) return;

    this.data.players = this.data.players.filter(p => p.id !== playerId);
    this.renderRosterTable();
    this.renderTopScorers();
    this.renderDashboard();
    await this.saveData(true);
    this.showToast(`Jugador ${player.name} eliminado.`, 'success');
  },

  async quickTransferPlayer(playerId) {
    const player = this.getPlayerById(playerId);
    if (!player) return;

    const teams = this.data.teams.filter(t => t.id !== player.teamId);
    const teamNames = teams.map((t, idx) => `${idx + 1}. ${t.name}`).join('\n');
    const input = prompt(`Traspasar a ${player.name}.\nElige el número del nuevo club:\n\n${teamNames}`);
    if (!input) return;

    const chosenIdx = parseInt(input.trim(), 10) - 1;
    if (isNaN(chosenIdx) || chosenIdx < 0 || chosenIdx >= teams.length) {
      this.showToast('Opción de club inválida.', 'error');
      return;
    }

    const newTeam = teams[chosenIdx];
    const oldTeam = this.getTeamById(player.teamId);

    if (!player.statsByTeam) player.statsByTeam = {};
    if (oldTeam && !player.statsByTeam[oldTeam.id]) {
      player.statsByTeam[oldTeam.id] = {
        teamId: oldTeam.id,
        teamName: oldTeam.name,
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
    if (!player.statsByTeam[newTeam.id]) {
      player.statsByTeam[newTeam.id] = {
        teamId: newTeam.id,
        teamName: newTeam.name,
        goals: 0,
        assists: 0,
        goals_liga: 0,
        assists_liga: 0,
        goals_champions: 0,
        assists_champions: 0,
        goals_estelar: 0,
        assists_estelar: 0
      };
    }

    player.teamId = newTeam.id;

    // Registrar en mercado automáticamente
    this.data.marketMovements.unshift({
      player: player.name,
      type: 'Fichaje',
      fromTeamId: oldTeam ? oldTeam.id : '',
      fromTeamName: oldTeam ? oldTeam.name : 'Libre',
      toTeamId: newTeam.id,
      toTeamName: newTeam.name,
      price: 0,
      seasons: 1,
      details: 'Traspaso directo de plantilla'
    });

    this.renderRosterTable();
    this.renderMarketView();
    await this.saveData(true);
    this.showToast(`${player.name} traspasado a ${newTeam.name}.`, 'success');
  },

  // ==================== MARKET STUDIO ====================
  renderMarketView() {
    const tbody = document.getElementById('market-tbody');
    tbody.innerHTML = '';
    if (!this.data || !this.data.marketMovements) return;

    const movements = this.data.marketMovements;
    document.getElementById('lbl-market-total').textContent = `${movements.length} movimientos`;

    if (movements.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--text-muted); padding: 2rem;">No hay movimientos de mercado registrados.</td></tr>`;
      return;
    }

    movements.forEach((m, idx) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight: 700; color: #fff;">${this.escape(m.player)}</td>
        <td>
          <span style="font-size: 0.78rem; font-weight: 700; padding: 0.2rem 0.55rem; border-radius: 4px; background: rgba(59, 130, 246, 0.15); color: #60a5fa;">
            ${this.escape(m.type || 'Fichaje')}
          </span>
        </td>
        <td>${this.escape(m.fromTeamName || '-')}</td>
        <td>${this.escape(m.toTeamName || '-')}</td>
        <td style="font-weight: 700; color: var(--lmi-gold);">${m.price == null ? 'Sin conciliar' : this.formatMoney(m.price)}</td>
        <td>
          <div style="display: flex; align-items: center; gap: 0.4rem;">
            <input type="number" min="1" max="10" value="${m.seasons || 1}" class="form-control" style="width: 58px; padding: 0.25rem 0.4rem; font-weight: 700; text-align: center;" onchange="AdminApp.quickUpdateMarketSeasons(${idx}, this.value)" title="Modificar temporadas del préstamo">
            <span style="font-size: 0.78rem; color: var(--text-muted);">${(m.seasons || 1) === 1 ? 'temp' : 'temps'}</span>
          </div>
        </td>
        <td style="color: var(--text-secondary); font-size: 0.85rem;">${this.escape(m.details || '')}</td>
        <td style="text-align: right; white-space: nowrap;">
          <div style="display: flex; gap: 0.35rem; justify-content: flex-end;">
            <button class="btn btn-secondary" style="padding: 0.35rem 0.65rem; font-size: 0.8rem;" onclick="AdminApp.openEditMarketModal(${idx})" title="Editar movimiento">
              <i class="fa-solid fa-pen"></i> Editar
            </button>
            <button class="btn btn-danger" style="padding: 0.35rem 0.65rem; font-size: 0.8rem;" onclick="AdminApp.deleteMarketMovement(${idx})" title="Eliminar">
              <i class="fa-solid fa-trash"></i>
            </button>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });
  },

  async quickUpdateMarketSeasons(idx, val) {
    if (!this.data.marketMovements || !this.data.marketMovements[idx]) return;
    const num = parseInt(val, 10) || 1;
    this.data.marketMovements[idx].seasons = num;
    this.markDirty();
    await this.saveData(true);
    this.showToast(`Temporadas de "${this.data.marketMovements[idx].player}" actualizadas a ${num}.`, 'success');
  },

  openEditMarketModal(index) {
    const m = this.data.marketMovements ? this.data.marketMovements[index] : null;
    if (!m) return;

    document.getElementById('edit-market-index').value = index;
    document.getElementById('edit-market-player').value = m.player || '';
    document.getElementById('edit-market-type').value = m.type || 'Fichaje';
    document.getElementById('edit-market-price').value = m.price !== undefined ? m.price : 0;
    document.getElementById('edit-market-seasons').value = m.seasons || 1;
    document.getElementById('edit-market-details').value = m.details || '';

    // Populate team selects
    const fromSel = document.getElementById('edit-market-from-team');
    const toSel = document.getElementById('edit-market-to-team');
    if (fromSel && toSel && this.data.teams) {
      const opts = '<option value="">(Sin club / Libre)</option>' + this.data.teams.map(t => `<option value="${t.id}">${t.name}</option>`).join('');
      fromSel.innerHTML = opts;
      toSel.innerHTML = opts;
      fromSel.value = m.fromTeamId || '';
      toSel.value = m.toTeamId || '';
    }

    const modal = document.getElementById('modal-edit-market');
    if (modal) modal.style.display = 'flex';
  },

  closeEditMarketModal() {
    const modal = document.getElementById('modal-edit-market');
    if (modal) modal.style.display = 'none';
  },

  async saveEditMarketModal() {
    const idx = parseInt(document.getElementById('edit-market-index').value, 10);
    if (isNaN(idx) || idx < 0 || !this.data.marketMovements || !this.data.marketMovements[idx]) return;

    const player = document.getElementById('edit-market-player').value.trim();
    if (!player) {
      this.showToast('El nombre del jugador es requerido.', 'error');
      return;
    }

    const type = document.getElementById('edit-market-type').value;
    const price = parseInt(document.getElementById('edit-market-price').value, 10) || 0;
    const fromTeamId = document.getElementById('edit-market-from-team').value;
    const toTeamId = document.getElementById('edit-market-to-team').value;
    const seasons = parseInt(document.getElementById('edit-market-seasons').value, 10) || 1;
    const details = document.getElementById('edit-market-details').value.trim();

    const fromTeam = this.getTeamById(fromTeamId);
    const toTeam = this.getTeamById(toTeamId);

    const m = this.data.marketMovements[idx];
    m.player = player;
    m.type = type;
    m.price = price;
    m.fromTeamId = fromTeamId;
    m.fromTeamName = fromTeam ? fromTeam.name : (fromTeamId ? fromTeamId : '');
    m.toTeamId = toTeamId;
    m.toTeamName = toTeam ? toTeam.name : (toTeamId ? toTeamId : '');
    m.seasons = seasons;
    m.details = details;

    this.closeEditMarketModal();
    this.renderMarketView();
    this.markDirty();
    await this.saveData(true);
    this.showToast(`Movimiento de "${player}" actualizado correctamente.`, 'success');
  },

  submitMarketMovement() {
    const playerName = document.getElementById('market-player-name').value.trim();
    if (!playerName) {
      this.showToast('El nombre del jugador es requerido', 'error');
      return;
    }

    const type = document.getElementById('market-type').value;
    const price = parseInt(document.getElementById('market-price').value, 10) || 0;
    const fromTeamId = document.getElementById('market-from-team').value;
    const toTeamId = document.getElementById('market-to-team').value;
    const seasons = parseInt(document.getElementById('market-seasons').value, 10) || 1;
    const details = document.getElementById('market-details').value.trim();

    const fromTeam = this.getTeamById(fromTeamId);
    const toTeam = this.getTeamById(toTeamId);

    const autoTransfer = document.getElementById('market-auto-transfer-roster').checked;
    const autoBudget = document.getElementById('market-auto-adjust-budget').checked;

    // Crear movimiento
    const movement = {
      player: playerName,
      type: type,
      fromTeamId: fromTeamId,
      fromTeamName: fromTeam ? fromTeam.name : '',
      toTeamId: toTeamId,
      toTeamName: toTeam ? toTeam.name : '',
      price: price,
      seasons: seasons,
      details: details
    };
    this.data.marketMovements.unshift(movement);

    // Mover de plantilla
    if (autoTransfer) {
      const player = this.data.players.find(p => p.name.toLowerCase() === playerName.toLowerCase());
      if (player) {
        player.teamId = toTeamId;
      }
    }

    // Ajustar presupuestos
    if (autoBudget && price > 0) {
      if (toTeam) toTeam.budget = (toTeam.budget || 0) - price;
      if (fromTeam) fromTeam.budget = (fromTeam.budget || 0) + price;
    }

    this.markDirty();
    this.renderMarketView();
    this.renderTeamsView();
    this.renderDashboard();

    // Reset campos
    document.getElementById('market-player-name').value = '';
    document.getElementById('market-details').value = '';

    this.showToast(`Movimiento registrado: ${playerName} (${type}).`, 'success');
  },

  deleteMarketMovement(index) {
    if (!confirm('¿Eliminar este movimiento del historial de mercado?')) return;
    this.data.marketMovements.splice(index, 1);
    this.markDirty();
    this.renderMarketView();
    this.renderDashboard();
    this.showToast('Movimiento eliminado del historial.', 'success');
  },

  // ==================== TROPHIES & BALLON D'OR STUDIO ====================
  renderTrophiesView() {
    this.renderBdoCards();
    this.renderChampionsTable();
  },

  renderBdoCards() {
    const container = document.getElementById('bdo-cards-container');
    if (!container) return;
    container.innerHTML = '';
    if (!this.data || !this.data.balonOro) return;

    if (this.data.balonOro.length === 0) {
      container.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 2rem;">No hay registros de Balón de Oro guardados.</p>`;
      return;
    }

    this.data.balonOro.forEach((bdo, idx) => {
      const playerName = bdo.player || bdo.jugador || '';
      const teamName = bdo.team || bdo.club || '';
      const seasonName = bdo.season || bdo.temporada || 'Temporada 10';
      const goalsCount = (bdo.goals !== undefined) ? bdo.goals : (bdo.goles || 0);
      const assistsCount = (bdo.assists !== undefined) ? bdo.assists : (bdo.asistencias || 0);
      const imgPath = bdo.image || bdo.imagen || 'Balon de oro/vardy_balon_oro_t12.jpg';
      const descText = bdo.description || bdo.descripcion || '';
      const managerName = bdo.manager || bdo.dt || '';
      const trophiesText = bdo.trophies || bdo.titulos || '';

      const card = document.createElement('div');
      card.className = 'card';
      card.style.background = '#0b1324';
      card.style.border = '1px solid rgba(255, 209, 0, 0.3)';
      card.style.display = 'flex';
      card.style.flexDirection = 'column';
      card.style.gap = '0.85rem';
      card.style.position = 'relative';

      card.innerHTML = `
        <div style="position: relative; width: 100%; height: 210px; border-radius: var(--radius-md); overflow: hidden; background: #000;">
          <img src="${this.escape(imgPath)}" alt="${this.escape(playerName)}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.onerror=null;this.src='Sala de campeones/Balon de oro/trofeo_balon_oro.jpg'">
          <div style="position: absolute; top: 8px; right: 8px; background: rgba(0,0,0,0.75); border: 1px solid var(--lmi-gold); color: var(--lmi-gold); font-size: 0.75rem; font-weight: 800; padding: 0.2rem 0.6rem; border-radius: 99px;">
            ${this.escape(seasonName)}
          </div>
        </div>

        <div style="display: flex; justify-content: space-between; align-items: flex-start;">
          <div>
            <h3 style="font-size: 1.15rem; font-weight: 800; color: #fff; margin-bottom: 0.25rem;">${this.escape(playerName)}</h3>
            <span style="color: var(--lmi-gold); font-weight: 700; font-size: 0.85rem;"><i class="fa-solid fa-shield-halved"></i> ${this.escape(teamName)}</span>
            ${managerName ? `<span style="color: var(--text-muted); font-size: 0.78rem; display: block; margin-top: 0.2rem;"><i class="fa-solid fa-user-tie"></i> DT: ${this.escape(managerName)}</span>` : ''}
          </div>
        </div>

        <div style="display: flex; gap: 0.75rem; background: rgba(255,255,255,0.03); padding: 0.65rem; border-radius: var(--radius-md); font-size: 0.85rem;">
          <div style="flex: 1; text-align: center;">
            <span style="display: block; color: var(--text-muted); font-size: 0.75rem;">GOLES</span>
            <strong style="color: var(--lmi-gold); font-size: 1.1rem;">${goalsCount}</strong>
          </div>
          <div style="width: 1px; background: rgba(255,255,255,0.1);"></div>
          <div style="flex: 1; text-align: center;">
            <span style="display: block; color: var(--text-muted); font-size: 0.75rem;">ASISTENCIAS</span>
            <strong style="color: #60a5fa; font-size: 1.1rem;">${assistsCount}</strong>
          </div>
        </div>

        ${trophiesText ? `<div style="font-size: 0.8rem; color: var(--text-secondary);"><i class="fa-solid fa-trophy" style="color: var(--lmi-gold);"></i> ${this.escape(trophiesText)}</div>` : ''}
        ${descText ? `<p style="font-size: 0.8rem; color: var(--text-muted); line-height: 1.4; margin: 0;">${this.escape(descText)}</p>` : ''}

        <div style="display: flex; justify-content: flex-end; gap: 0.5rem; margin-top: auto; padding-top: 0.75rem; border-top: 1px solid var(--border-color);">
          <button class="btn btn-secondary" style="padding: 0.35rem 0.65rem; font-size: 0.8rem;" onclick="AdminApp.openBdoModal(${idx})">
            <i class="fa-solid fa-pen"></i> Editar
          </button>
          <button class="btn btn-danger" style="padding: 0.35rem 0.65rem; font-size: 0.8rem;" onclick="AdminApp.deleteBdo(${idx})">
            <i class="fa-solid fa-trash"></i>
          </button>
        </div>
      `;
      container.appendChild(card);
    });
  },

  openBdoModal(index = null) {
    const modal = document.getElementById('modal-bdo');
    const title = document.getElementById('modal-bdo-title');
    const idxInput = document.getElementById('bdo-modal-index');
    if (idxInput) idxInput.value = (index !== null && index !== undefined) ? index : -1;

    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };

    if (index !== null && index !== undefined && this.data.balonOro && this.data.balonOro[index]) {
      const bdo = this.data.balonOro[index];
      if (title) title.innerHTML = '<i class="fa-solid fa-pen" style="color: var(--lmi-gold);"></i> Editar Ganador de Balón de Oro';
      setVal('bdo-modal-name', bdo.player || bdo.jugador || '');
      setVal('bdo-modal-club', bdo.team || bdo.club || '');
      setVal('bdo-modal-manager', bdo.manager || bdo.dt || '');
      setVal('bdo-modal-season', bdo.season || bdo.temporada || '');
      setVal('bdo-modal-goals', (bdo.goals !== undefined) ? bdo.goals : (bdo.goles || 0));
      setVal('bdo-modal-assists', (bdo.assists !== undefined) ? bdo.assists : (bdo.asistencias || 0));
      setVal('bdo-modal-image', bdo.image || bdo.imagen || '');
      setVal('bdo-modal-trophies', bdo.trophies || bdo.titulos || '');
      setVal('bdo-modal-desc', bdo.description || bdo.descripcion || '');
    } else {
      if (title) title.innerHTML = '<i class="fa-solid fa-award" style="color: var(--lmi-gold);"></i> Añadir Ganador de Balón de Oro';
      setVal('bdo-modal-name', '');
      setVal('bdo-modal-club', '');
      setVal('bdo-modal-manager', '');
      setVal('bdo-modal-season', LMISeason.title(this.data));
      setVal('bdo-modal-goals', 0);
      setVal('bdo-modal-assists', 0);
      setVal('bdo-modal-image', 'Balon de oro/vardy_balon_oro_t12.jpg');
      setVal('bdo-modal-trophies', '');
      setVal('bdo-modal-desc', '');
    }

    if (modal) modal.style.display = 'flex';
  },

  closeBdoModal() {
    const modal = document.getElementById('modal-bdo');
    if (modal) modal.style.display = 'none';
  },

  async saveBdoFromModal() {
    const idxEl = document.getElementById('bdo-modal-index');
    const idx = idxEl ? parseInt(idxEl.value, 10) : -1;

    const getVal = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
    const jugador = getVal('bdo-modal-name');
    const club = getVal('bdo-modal-club');
    const dt = getVal('bdo-modal-manager');
    const temporada = getVal('bdo-modal-season');
    const goles = parseInt(getVal('bdo-modal-goals'), 10) || 0;
    const asistencias = parseInt(getVal('bdo-modal-assists'), 10) || 0;
    const imagen = getVal('bdo-modal-image') || 'Balon de oro/vardy_balon_oro_t12.jpg';
    const trofeos = getVal('bdo-modal-trophies');
    const descripcion = getVal('bdo-modal-desc');

    if (!jugador) {
      this.showToast('El nombre del jugador es requerido.', 'error');
      return;
    }

    // Auto match teamLogo
    let teamLogo = '';
    if (this.data && this.data.teams) {
      const matchTeam = this.data.teams.find(t => t.name.toLowerCase() === club.toLowerCase() || t.id === club.toLowerCase().replace(/\s+/g, ''));
      if (matchTeam) teamLogo = matchTeam.logo;
    }
    if (!teamLogo && club.toLowerCase().includes('como')) {
      teamLogo = 'Logos Equipos/como.webp';
    }

    const bdoObj = {
      id: (idx >= 0 && this.data.balonOro[idx]?.id) ? this.data.balonOro[idx].id : ('bdo-' + Date.now()),
      season: temporada,
      temporada: temporada,
      player: jugador,
      jugador: jugador,
      team: club,
      club: club,
      teamLogo: teamLogo,
      manager: dt,
      dt: dt,
      image: imagen,
      imagen: imagen,
      goals: goles,
      goles: goles,
      assists: asistencias,
      asistencias: asistencias,
      trophies: trofeos,
      titulos: trofeos,
      description: descripcion,
      descripcion: descripcion
    };

    if (!this.data.balonOro) this.data.balonOro = [];

    if (idx >= 0 && this.data.balonOro[idx]) {
      this.data.balonOro[idx] = Object.assign(this.data.balonOro[idx], bdoObj);
    } else {
      this.data.balonOro.push(bdoObj);
    }

    this.closeBdoModal();
    this.renderBdoCards();
    this.renderDashboard();
    this.markDirty();
    await this.saveData(true);
    this.showToast(`Registro de Balón de Oro guardado para ${jugador}.`, 'success');
  },

  async deleteBdo(index) {
    if (!confirm('¿Eliminar este registro de Balón de Oro?')) return;
    this.data.balonOro.splice(index, 1);
    this.renderBdoCards();
    this.renderDashboard();
    await this.saveData(true);
    this.showToast('Registro eliminado.', 'success');
  },

  renderChampionsTable() {
    const tbody = document.getElementById('champions-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    if (!this.data || !this.data.champions) return;

    if (this.data.champions.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-muted); padding: 2rem;">No hay campeones registrados.</td></tr>`;
      return;
    }

    this.data.champions.forEach((champ, idx) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight: 700; color: var(--lmi-gold);">${this.escape(champ.torneo || 'Liga LMI')}</td>
        <td style="font-weight: 800; color: #fff;">${this.escape(champ.ganador || '')}</td>
        <td>
          <div style="display: flex; align-items: center; gap: 0.5rem;">
            <input type="number" min="1" max="99" value="${champ.cantidad || 1}" class="form-control" style="width: 70px; padding: 0.35rem 0.5rem;" onchange="AdminApp.updateChampionCount(${idx}, this.value)">
            <span>títulos</span>
          </div>
        </td>
        <td style="text-align: right;">
          <button class="btn btn-danger" style="padding: 0.35rem 0.65rem; font-size: 0.8rem;" onclick="AdminApp.deleteChampionRow(${idx})">
            <i class="fa-solid fa-trash"></i>
          </button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  },

  async updateChampionCount(index, val) {
    if (!this.data.champions[index]) return;
    this.data.champions[index].cantidad = parseInt(val, 10) || 1;
    await this.saveData(true);
  },

  async addChampionRow() {
    const torneo = prompt('Nombre del Torneo (ej: Liga LMI, Champions League, Copa Estelar):', 'Liga LMI');
    if (!torneo) return;
    const ganador = prompt('Nombre del Mánager / DT Campeón (sin arroba):');
    if (!ganador) return;
    const cantidad = parseInt(prompt('Cantidad de títulos ganados:', '1'), 10) || 1;

    if (!this.data.champions) this.data.champions = [];
    this.data.champions.push({
      torneo: torneo.trim(),
      ganador: ganador.trim().replace(/^@/, ''),
      cantidad: cantidad
    });

    this.renderChampionsTable();
    await this.saveData(true);
    this.showToast(`Campeón ${ganador} agregado.`, 'success');
  },

  async deleteChampionRow(index) {
    if (!confirm('¿Eliminar este registro de campeón?')) return;
    this.data.champions.splice(index, 1);
    this.renderChampionsTable();
    await this.saveData(true);
    this.showToast('Campeón eliminado.', 'success');
  },

  // ==================== MODAL: DEPLOY GIT ====================
  async syncWithCloud() {
    this.setStatus('Sincronizando con GitHub...', 'loading');
    const syncBtn = document.getElementById('btn-sync-cloud');
    if (syncBtn) {
      syncBtn.disabled = true;
      syncBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Sincronizando...</span>';
    }

    try {
      const base = await this.getApiBase();
      const res = await fetch(`${base}/api/sync`, { 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: Servidor no responde`);
      }
      const result = await res.json();
      if (!result.success) {
        throw new Error(result.error || result.output || 'Fallo en git pull');
      }

      // Recargar datos desde el archivo actualizado
      await this.loadData();
      this.renderAll();
      this.setStatus('Sincronizado con GitHub', 'ready');
      this.showToast('✅ ¡Datos sincronizados! Los partidos registrados por tus delegados en la web ya están en tu Admin Hub.', 'success');
    } catch (err) {
      console.error('Error sincronizando:', err);
      this.setStatus('Error al sincronizar', 'error');
      this.showToast(`No se pudo sincronizar: Asegúrate de tener admin.bat abierto. (${err.message})`, 'error');
    } finally {
      if (syncBtn) {
        syncBtn.disabled = false;
        syncBtn.innerHTML = '<i class="fa-solid fa-arrows-rotate"></i> <span>Sincronizar Nube</span>';
      }
    }
  },

  openDeployModal() {
    const modal = document.getElementById('modal-deploy');
    const consoleEl = document.getElementById('deploy-console');
    consoleEl.textContent = 'Listo para desplegar a GitHub Pages.\nPresiona "Iniciar Despliegue Ahora".';
    modal.style.display = 'flex';
  },

  closeDeployModal() {
    document.getElementById('modal-deploy').style.display = 'none';
  },

  async runDeploy() {
    const consoleEl = document.getElementById('deploy-console');
    const btn = document.getElementById('btn-run-deploy');
    const commitMsg = document.getElementById('deploy-commit-msg').value.trim() || 'Actualizacion LMI';

    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Desplegando...';
    consoleEl.textContent = '== INICIANDO DESPLIEGUE EN PRODUCCIÓN ==\nGuardando cambios locales primero...\n';

    try {
      // 1. Guardar primero
      await this.saveData(true);
      consoleEl.textContent += '✓ Archivos data.js y Registro Balon de Oro sincronizados.\n';
      consoleEl.textContent += 'Ejecutando: git add, commit y push...\n\n';

      // 2. Ejecutar Git en el servidor
      const base = await this.getApiBase();
      const res = await fetch(`${base}/api/deploy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: commitMsg })
      });

      const result = await res.json();
      if (!res.ok || result.error) {
        throw new Error(result.error || result.output || 'Error en git push');
      }

      consoleEl.textContent += result.output || '✓ Git push ejecutado con éxito.\n';
      consoleEl.textContent += '\n====================================\n';
      consoleEl.textContent += '🚀 ¡DESPLIEGUE COMPLETADO CON ÉXITO!\n';
      consoleEl.textContent += 'Tus cambios estarán en vivo en GitHub Pages en 1-2 minutos.\n';

      this.showToast('¡Despliegue a producción completado!', 'success');
    } catch (err) {
      console.error('Error en deploy:', err);
      consoleEl.textContent += `\n❌ ERROR EN EL DESPLIEGUE:\n${err.message}\n`;
      this.showToast(`Error de despliegue: ${err.message}`, 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> Iniciar Despliegue Ahora';
    }
  },

  exportBackup() {
    if (!this.data) return;
    const str = JSON.stringify(this.data, null, 2);
    const blob = new Blob([str], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lmi_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    this.showToast('Respaldo descargado como archivo JSON.', 'success');
  },

  // ==================== HELPERS & TOAST ====================
  getTeamById(id) {
    if (!this.data || !this.data.teams) return null;
    return this.data.teams.find(t => t.id === id) || null;
  },

  getPlayerById(id) {
    if (!this.data || !this.data.players) return null;
    return this.data.players.find(p => p.id === id) || null;
  },

  getPlayersByTeam(teamId) {
    if (!this.data || !this.data.players || !teamId) return [];
    const tid = String(teamId).trim().toLowerCase();
    return this.data.players.filter(p => p.teamId && String(p.teamId).trim().toLowerCase() === tid);
  },

  formatMoney(amount) {
    return '$' + (amount || 0).toLocaleString('es-MX');
  },

  escape(str) {
    if (!str) return '';
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  },

  showToast(message, type = 'info') {
    const box = document.getElementById('toast-box');
    if (!box) return;

    const toast = document.createElement('div');
    toast.className = 'toast';
    
    let icon = '<i class="fa-solid fa-circle-info" style="color: #38bdf8;"></i>';
    if (type === 'success') {
      toast.style.borderLeftColor = 'var(--lmi-green)';
      icon = '<i class="fa-solid fa-circle-check" style="color: var(--lmi-green);"></i>';
    } else if (type === 'error') {
      toast.style.borderLeftColor = 'var(--lmi-red)';
      icon = '<i class="fa-solid fa-triangle-exclamation" style="color: var(--lmi-red);"></i>';
    } else if (type === 'warning') {
      toast.style.borderLeftColor = 'var(--lmi-gold)';
      icon = '<i class="fa-solid fa-triangle-exclamation" style="color: var(--lmi-gold);"></i>';
    }

    toast.innerHTML = `${icon}<span>${this.escape(message)}</span>`;
    box.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  },

  // ==================== AVANZAR EQUIPO EN CUADROS ELIMINATORIOS ====================
  openAdvanceTeamModal(comp = null, phase = null, teamName = null) {
    const modal = document.getElementById('modal-advance-bracket-team');
    if (!modal) return;

    if (!comp) {
      const currentComp = document.getElementById('match-competition')?.value;
      comp = (currentComp === 'estelar') ? 'estelar' : 'champions_ko';
    }

    const compSel = document.getElementById('advance-modal-competition');
    if (compSel) compSel.value = comp;

    this.populateAdvanceModalPhases(comp, phase, teamName);
    modal.style.display = 'flex';
  },

  closeAdvanceTeamModal() {
    const modal = document.getElementById('modal-advance-bracket-team');
    if (modal) modal.style.display = 'none';
  },

  populateAdvanceModalPhases(comp, selectedPhase = null, selectedTeam = null) {
    const phaseSel = document.getElementById('advance-modal-phase');
    const teamSel = document.getElementById('advance-modal-team');
    if (!phaseSel || !teamSel || !this.data) return;

    const matchArray = comp === 'champions_ko' ? (this.data.championsLeagueMatches || []) : (this.data.copaEstelarMatches || []);
    const nonFinalMatches = matchArray.filter(m => m.fase && m.fase.toLowerCase() !== 'final' && !m.fase.toLowerCase().includes('gran final'));

    phaseSel.innerHTML = '';
    nonFinalMatches.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m.fase;
      const t1 = m.team1 || 'Por clasificar';
      const t2 = m.team2 || 'Por clasificar';
      opt.textContent = `${m.fase}: ${t1} vs ${t2}`;
      phaseSel.appendChild(opt);
    });

    if (selectedPhase && nonFinalMatches.some(m => m.fase.toLowerCase() === selectedPhase.toLowerCase())) {
      const found = nonFinalMatches.find(m => m.fase.toLowerCase() === selectedPhase.toLowerCase());
      if (found) phaseSel.value = found.fase;
    } else if (nonFinalMatches.length > 0) {
      phaseSel.value = nonFinalMatches[0].fase;
    }

    this.onAdvanceModalPhaseChange(selectedTeam);
  },

  onAdvanceModalPhaseChange(selectedTeam = null) {
    const compSel = document.getElementById('advance-modal-competition');
    const phaseSel = document.getElementById('advance-modal-phase');
    const teamSel = document.getElementById('advance-modal-team');
    const destInfo = document.getElementById('advance-modal-dest-info');
    if (!compSel || !phaseSel || !teamSel || !this.data) return;

    const comp = compSel.value;
    const phase = phaseSel.value;
    const matchArray = comp === 'champions_ko' ? (this.data.championsLeagueMatches || []) : (this.data.copaEstelarMatches || []);
    const match = matchArray.find(m => m.fase && m.fase.toLowerCase() === phase.toLowerCase());

    teamSel.innerHTML = '';
    if (match) {
      const teams = [match.team1, match.team2].filter(Boolean);
      teams.forEach(tName => {
        const isPlaceholder = tName.toLowerCase().startsWith('ganador') || tName.toLowerCase().startsWith('por ');
        const opt = document.createElement('option');
        opt.value = tName;
        opt.textContent = isPlaceholder ? `${tName} (Placeholder)` : tName;
        teamSel.appendChild(opt);
      });

      if (selectedTeam && teams.includes(selectedTeam)) {
        teamSel.value = selectedTeam;
      } else {
        const realTeam = teams.find(t => !t.toLowerCase().startsWith('ganador') && !t.toLowerCase().startsWith('por '));
        if (realTeam) teamSel.value = realTeam;
      }
    }

    const mapping = this.getBracketPhaseMapping(comp, phase);
    if (destInfo) {
      if (mapping) {
        destInfo.innerHTML = `El equipo avanzará a: <strong style="color: #38bdf8;">${mapping.phase.toUpperCase()}</strong> (como <em>${mapping.teamSlot === 'team1' ? 'Local' : 'Visitante'}</em>)`;
      } else {
        destInfo.innerHTML = `<span style="color: #fca5a5;">No se encontró fase siguiente para esta llave.</span>`;
      }
    }
  },

  getBracketPhaseMapping(comp, phase) {
    const copaMapping = {
      'ronda previa 1': { phase: 'octavos 1', teamSlot: 'team1' },
      'ronda previa 2': { phase: 'octavos 2', teamSlot: 'team1' },
      'octavos 1': { phase: 'cuartos 1', teamSlot: 'team1' },
      'octavos 2': { phase: 'cuartos 1', teamSlot: 'team2' },
      'octavos 3': { phase: 'cuartos 2', teamSlot: 'team1' },
      'octavos 4': { phase: 'cuartos 2', teamSlot: 'team2' },
      'octavos 5': { phase: 'cuartos 3', teamSlot: 'team1' },
      'octavos 6': { phase: 'cuartos 3', teamSlot: 'team2' },
      'octavos 7': { phase: 'cuartos 4', teamSlot: 'team1' },
      'octavos 8': { phase: 'cuartos 4', teamSlot: 'team2' },
      'cuartos 1': { phase: 'semifinal 1', teamSlot: 'team1' },
      'cuartos 2': { phase: 'semifinal 1', teamSlot: 'team2' },
      'cuartos 3': { phase: 'semifinal 2', teamSlot: 'team1' },
      'cuartos 4': { phase: 'semifinal 2', teamSlot: 'team2' },
      'semifinal 1': { phase: 'final', teamSlot: 'team1' },
      'semifinal 2': { phase: 'final', teamSlot: 'team2' }
    };

    const champMapping = {
      'octavos 1': { phase: 'cuartos 1', teamSlot: 'team1' },
      'octavos 2': { phase: 'cuartos 1', teamSlot: 'team2' },
      'octavos 3': { phase: 'cuartos 2', teamSlot: 'team1' },
      'octavos 4': { phase: 'cuartos 2', teamSlot: 'team2' },
      'octavos 5': { phase: 'cuartos 3', teamSlot: 'team1' },
      'octavos 6': { phase: 'cuartos 3', teamSlot: 'team2' },
      'octavos 7': { phase: 'cuartos 4', teamSlot: 'team1' },
      'octavos 8': { phase: 'cuartos 4', teamSlot: 'team2' },
      'cuartos 1': { phase: 'semifinal 1', teamSlot: 'team1' },
      'cuartos 2': { phase: 'semifinal 1', teamSlot: 'team2' },
      'cuartos 3': { phase: 'semifinal 2', teamSlot: 'team1' },
      'cuartos 4': { phase: 'semifinal 2', teamSlot: 'team2' },
      'semifinal 1': { phase: 'final', teamSlot: 'team1' },
      'semifinal 2': { phase: 'final', teamSlot: 'team2' }
    };

    const mapping = comp === 'champions_ko' ? champMapping : copaMapping;
    const pLower = (phase || '').toLowerCase();
    const targetKey = Object.keys(mapping).find(k => pLower.startsWith(k));
    return targetKey ? mapping[targetKey] : null;
  },

  async confirmAdvanceTeam() {
    const compSel = document.getElementById('advance-modal-competition');
    const phaseSel = document.getElementById('advance-modal-phase');
    const teamSel = document.getElementById('advance-modal-team');
    const reasonSel = document.getElementById('advance-modal-reason');
    if (!compSel || !phaseSel || !teamSel || !this.data) return;

    const comp = compSel.value;
    const phase = phaseSel.value;
    const teamName = teamSel.value;
    const reason = reasonSel ? reasonSel.value : 'Pase Directo';

    if (!teamName) {
      this.showToast('Selecciona un equipo para avanzar', 'error');
      return;
    }

    const mapping = this.getBracketPhaseMapping(comp, phase);
    if (!mapping) {
      this.showToast('No se encontró llave de destino para esta fase', 'error');
      return;
    }

    const matchArray = comp === 'champions_ko' ? this.data.championsLeagueMatches : this.data.copaEstelarMatches;
    const currentMatch = matchArray.find(m => m.fase && m.fase.toLowerCase() === phase.toLowerCase());
    if (!currentMatch) {
      this.showToast('No se encontró el partido actual', 'error');
      return;
    }

    if (!confirm(`¿Confirmas avanzar a ${teamName} a ${mapping.phase.toUpperCase()} (${mapping.teamSlot === 'team1' ? 'Local' : 'Visitante'}) por ${reason}?`)) {
      return;
    }

    if (comp === 'champions_ko') {
      const isDestFinal = mapping.phase.toLowerCase() === 'final';
      if (isDestFinal) {
        const destMatch = matchArray.find(m => m.fase && m.fase.toLowerCase() === 'final');
        if (destMatch) destMatch[mapping.teamSlot] = teamName;
      } else {
        const nextIda = matchArray.find(m => m.fase && m.fase.toLowerCase() === `${mapping.phase.toLowerCase()} (ida)`);
        const nextVuelta = matchArray.find(m => m.fase && m.fase.toLowerCase() === `${mapping.phase.toLowerCase()} (vuelta)`);
        const oppSlot = (mapping.teamSlot === 'team1') ? 'team2' : 'team1';
        if (nextIda) nextIda[mapping.teamSlot] = teamName;
        if (nextVuelta) nextVuelta[oppSlot] = teamName;
      }

      // Finalizar ambas llaves de la eliminatoria actual si son Ida y Vuelta
      const tieBase = phase.replace(/\((ida|vuelta)\)/i, '').trim();
      const idaMatch = matchArray.find(m => m.fase && m.fase.toLowerCase() === `${tieBase.toLowerCase()} (ida)`);
      const vueltaMatch = matchArray.find(m => m.fase && m.fase.toLowerCase() === `${tieBase.toLowerCase()} (vuelta)`);

      const markLegPase = (leg) => {
        if (!leg) return;
        leg.estado = 'Finalizado';
        leg.winner = teamName;
        if (leg.team1 === teamName) {
          leg.score1 = 'Pase';
          leg.score2 = leg.score2 || '-';
          if (!leg.team2 || leg.team2.toLowerCase().startsWith('ganador')) leg.team2 = 'Sin Rival (W.O.)';
        } else {
          leg.score2 = 'Pase';
          leg.score1 = leg.score1 || '-';
          if (!leg.team1 || leg.team1.toLowerCase().startsWith('ganador')) leg.team1 = 'Sin Rival (W.O.)';
        }
      };

      if (idaMatch || vueltaMatch) {
        markLegPase(idaMatch);
        markLegPase(vueltaMatch);
      } else {
        markLegPase(currentMatch);
      }
    } else {
      // Copa Estelar
      const nextMatch = matchArray.find(m => m.fase && m.fase.toLowerCase().startsWith(mapping.phase.toLowerCase()));
      if (nextMatch) nextMatch[mapping.teamSlot] = teamName;

      currentMatch.estado = 'Finalizado';
      currentMatch.winner = teamName;
      if (currentMatch.team1 === teamName) {
        currentMatch.score1 = 'Pase';
        currentMatch.score2 = currentMatch.score2 || '-';
        if (!currentMatch.team2 || currentMatch.team2.toLowerCase().startsWith('ganador')) {
          currentMatch.team2 = 'Sin Rival (No jugaron)';
        }
      } else {
        currentMatch.score2 = 'Pase';
        currentMatch.score1 = currentMatch.score1 || '-';
        if (!currentMatch.team1 || currentMatch.team1.toLowerCase().startsWith('ganador')) {
          currentMatch.team1 = 'Sin Rival (No jugaron)';
        }
      }
    }

    this.closeAdvanceTeamModal();

    if (comp === 'champions_ko') {
      this.renderChampionsAdminBracket();
    } else {
      this.renderCopaEstelarAdminBracket();
    }

    await this.saveData(true);
    this.showToast(`¡${teamName} avanzó con éxito a ${mapping.phase.toUpperCase()}!`, 'success');
  },

  // ==================== CENTRO DE CONTROL WEB ====================
  ensureWebConfig() {
    if (!this.data) return;
    if (!this.data.webConfig) {
      this.data.webConfig = {
        seasonTitle: this.data.season || 'Temporada 13',
        leagueSubtitle: 'Liga Máster Internacional • Fútbol Competitivo',
        bannerAnnouncement: {
          enabled: false,
          text: '¡Período de Renovaciones Abierto! Envía tu informe al administrador',
          type: 'info'
        },
        tabs: [
          { id: 'dashboard', label: 'Resumen', icon: 'fa-chart-pie', enabled: true },
          { id: 'posiciones', label: 'Clasificación', icon: 'fa-table-list', enabled: true },
          { id: 'stats', label: 'Estadísticas', icon: 'fa-chart-column', enabled: true },
          { id: 'teams', label: 'Equipos', icon: 'fa-shield-halved', enabled: true },
          { id: 'sala-campeones', label: 'Palmarés', icon: 'fa-crown', enabled: true },
          { id: 'copa-estelar', label: 'Copa Estelar', icon: 'fa-star', enabled: true },
          { id: 'uefa-champions', label: 'Champions League', icon: 'fa-trophy', enabled: true },
          { id: 'mercado', label: 'Mercado', icon: 'fa-arrow-right-arrow-left', enabled: true },
          { id: 'renovaciones', label: 'Renovaciones', icon: 'fa-calculator', enabled: true },
          { id: 'buscador', label: 'Buscador de Jugadores', icon: 'fa-magnifying-glass', enabled: true },
          { id: 'rules', label: 'Reglamento', icon: 'fa-book-open', enabled: true }
        ],
        calculatorSettings: {
          defaultRenovationPrice: 5000000,
          currencySymbol: '$',
          allowCustomPrices: true
        }
      };
    }
  },

  renderWebControlView() {
    if (!this.data) return;
    this.ensureWebConfig();
    const cfg = this.data.webConfig;

    // Campos generales
    const seasonInput = document.getElementById('web-config-season');
    if (seasonInput && document.activeElement !== seasonInput) {
      seasonInput.value = cfg.seasonTitle || this.data.season || '';
    }

    const subtitleInput = document.getElementById('web-config-subtitle');
    if (subtitleInput && document.activeElement !== subtitleInput) {
      subtitleInput.value = cfg.leagueSubtitle || '';
    }

    const bannerChk = document.getElementById('web-config-announcement-enabled');
    if (bannerChk) {
      bannerChk.checked = !!(cfg.bannerAnnouncement && cfg.bannerAnnouncement.enabled);
    }

    const bannerTxt = document.getElementById('web-config-announcement-text');
    if (bannerTxt && document.activeElement !== bannerTxt) {
      bannerTxt.value = (cfg.bannerAnnouncement && cfg.bannerAnnouncement.text) || '';
    }

    const bannerType = document.getElementById('web-config-announcement-type');
    if (bannerType) {
      bannerType.value = (cfg.bannerAnnouncement && cfg.bannerAnnouncement.type) || 'info';
    }


    // Contadores de clubes para generadores de fechas
    const oroCount = (this.data.teams || []).filter(t => (t.division || '').toLowerCase() === 'oro').length;
    const plataCount = (this.data.teams || []).filter(t => (t.division || '').toLowerCase() === 'plata' && (!!AdminApp.data.seasonConfig || t.id !== 'vascodagama') && !t.hidden).length;
    const elOro = document.getElementById('gen-oro-count');
    if (elOro) elOro.textContent = oroCount;
    const elPlata = document.getElementById('gen-plata-count');
    if (elPlata) elPlata.textContent = plataCount;

    const oroJornadasIda = oroCount % 2 === 0 ? oroCount - 1 : oroCount;
    const plataJornadasIda = plataCount % 2 === 0 ? plataCount - 1 : plataCount;
    const btnOroIda = document.getElementById('btn-gen-oro-ida');
    const btnOroDoble = document.getElementById('btn-gen-oro-doble');
    const btnPlataIda = document.getElementById('btn-gen-plata-ida');
    const btnPlataDoble = document.getElementById('btn-gen-plata-doble');
    if (btnOroIda) btnOroIda.innerHTML = `<i class="fa-solid fa-calendar-plus"></i> Generar Solo Ida (${oroJornadasIda} Jornadas)`;
    if (btnOroDoble) btnOroDoble.innerHTML = `<i class="fa-solid fa-calendar-days"></i> Ida y Vuelta (${oroJornadasIda * 2} Jornadas)`;
    if (btnPlataIda) btnPlataIda.innerHTML = `<i class="fa-solid fa-calendar-plus"></i> Generar Solo Ida (${plataJornadasIda} Jornadas)`;
    if (btnPlataDoble) btnPlataDoble.innerHTML = `<i class="fa-solid fa-calendar-days"></i> Ida y Vuelta (${plataJornadasIda * 2} Jornadas)`;

    // Renderizar tarjetas de pestañas
    const grid = document.getElementById('web-tabs-control-grid');
    if (!grid) return;
    grid.innerHTML = '';

    (cfg.tabs || []).forEach(tab => {
      const card = document.createElement('div');
      card.className = `web-tab-item ${tab.enabled ? 'active' : ''}`;
      card.innerHTML = `
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.6rem;">
          <div style="display: flex; align-items: center; gap: 0.6rem;">
            <div style="width: 32px; height: 32px; border-radius: 8px; background: rgba(56, 189, 248, 0.12); display: flex; align-items: center; justify-content: center; color: #38bdf8;">
              <i class="fa-solid ${tab.icon || 'fa-circle'}"></i>
            </div>
            <div>
              <div style="font-size: 0.88rem; font-weight: 700; color: #fff;">${this.escape(tab.label)}</div>
              <div style="font-size: 0.72rem; color: var(--text-muted); font-family: monospace;">#${tab.id}</div>
            </div>
          </div>
          <label class="lmi-switch">
            <input type="checkbox" ${tab.enabled ? 'checked' : ''} onchange="AdminApp.toggleWebTab('${tab.id}', this.checked)">
            <span class="lmi-slider"></span>
          </label>
        </div>
        <div style="display: flex; align-items: center; gap: 0.5rem; margin-top: 0.5rem;">
          <input type="text" class="form-control" style="font-size: 0.8rem; padding: 0.35rem 0.6rem; height: auto;" value="${this.escape(tab.label)}" placeholder="Nombre de pestaña" onchange="AdminApp.updateWebTabLabel('${tab.id}', this.value)">
        </div>
        <div style="display: flex; align-items: center; justify-content: space-between; margin-top: 0.5rem; font-size: 0.75rem;">
          <span style="color: ${tab.enabled ? 'var(--lmi-green)' : 'var(--text-muted)'}; font-weight: 600;">
            <i class="fa-solid ${tab.enabled ? 'fa-eye' : 'fa-eye-slash'}"></i> ${tab.enabled ? 'Visible en la Web' : 'Oculta al Público'}
          </span>
        </div>
      `;
      grid.appendChild(card);
    });

    // Renderizar control de jornadas de delegados para División Plata
    this.renderPlataDelegatesControl();
    this.renderPlataDelegatesSecurityControl();
  },

  toggleWebTab(tabId, enabled) {
    this.ensureWebConfig();
    const tab = (this.data.webConfig.tabs || []).find(t => t.id === tabId);
    if (tab) {
      tab.enabled = !!enabled;
      this.markDirty();
      this.renderWebControlView();
      this.showToast(`Pestaña "${tab.label}" ${tab.enabled ? 'activada' : 'desactivada'} en la web`, 'info');
    }
  },

  updateWebTabLabel(tabId, newLabel) {
    this.ensureWebConfig();
    const tab = (this.data.webConfig.tabs || []).find(t => t.id === tabId);
    if (tab && newLabel && newLabel.trim()) {
      tab.label = newLabel.trim();
      this.markDirty();
      this.renderWebControlView();
      this.showToast(`Nombre de pestaña actualizado a "${tab.label}"`, 'info');
    }
  },

  toggleAllWebTabs(enabled) {
    this.ensureWebConfig();
    (this.data.webConfig.tabs || []).forEach(t => {
      t.enabled = enabled;
    });
    this.markDirty();
    this.renderWebControlView();
    this.showToast(enabled ? 'Todas las pestañas de la web han sido activadas.' : 'Todas las pestañas han sido desactivadas.', 'info');
  },

  onWebConfigChange() {
    this.ensureWebConfig();
    const seasonInput = document.getElementById('web-config-season');
    if (seasonInput) {
      this.data.webConfig.seasonTitle = seasonInput.value.trim();
      this.data.season = seasonInput.value.trim();
      LMISeason.bind(this.data);
    }

    const subtitleInput = document.getElementById('web-config-subtitle');
    if (subtitleInput) {
      this.data.webConfig.leagueSubtitle = subtitleInput.value.trim();
    }

    const bannerChk = document.getElementById('web-config-announcement-enabled');
    const bannerTxt = document.getElementById('web-config-announcement-text');
    const bannerType = document.getElementById('web-config-announcement-type');
    if (bannerChk && bannerTxt && bannerType) {
      this.data.webConfig.bannerAnnouncement = {
        enabled: bannerChk.checked,
        text: bannerTxt.value.trim(),
        type: bannerType.value
      };
    }

    this.markDirty();
  },

  // ==================== GESTIÓN DE DELEGADOS DIVISIÓN PLATA ====================
  initPlataDelegatesConfig() {
    if (!this.data) return;
    if (!this.data.plataDelegatesConfig) {
      this.data.plataDelegatesConfig = {};
    }
    const cfg = this.data.plataDelegatesConfig;
    if (!Array.isArray(cfg.allowedJornadas)) {
      cfg.allowedJornadas = [1];
    }
    if (typeof cfg.allowAllJornadas !== 'boolean') {
      cfg.allowAllJornadas = false;
    }
    if (!cfg.adminPin) {
      cfg.adminPin = '9999';
    }
    if (!Array.isArray(cfg.delegates) || cfg.delegates.length === 0) {
      cfg.delegates = [
        { id: 'del1', name: 'Delegado Plata 1', pin: '1234' },
        { id: 'del2', name: 'Delegado Plata 2', pin: '5678' },
        { id: 'del3', name: 'Delegado Plata 3', pin: '9012' }
      ];
    } else {
      const defaultPins = ['1234', '5678', '9012'];
      cfg.delegates = cfg.delegates.map((d, i) => {
        if (typeof d === 'string') {
          return { id: `del${i+1}`, name: d, pin: defaultPins[i] || '1234' };
        }
        return d;
      });
    }
  },

  renderPlataDelegatesControl() {
    this.initPlataDelegatesConfig();
    const cfg = this.data.plataDelegatesConfig;
    const grid = document.getElementById('plata-jornadas-chip-grid');
    const allowAllChk = document.getElementById('chk-plata-allow-all');
    const statusBadge = document.getElementById('lbl-plata-delegates-status');
    if (!grid) return;

    if (allowAllChk) {
      allowAllChk.checked = !!cfg.allowAllJornadas;
    }

    const totalJornadas = 26;
    const allowedSet = new Set(cfg.allowedJornadas || []);
    const countAllowed = cfg.allowAllJornadas ? totalJornadas : allowedSet.size;

    if (statusBadge) {
      if (cfg.allowAllJornadas) {
        statusBadge.textContent = '🟢 Todas las 26 Fechas Habilitadas';
        statusBadge.style.background = 'rgba(16, 185, 129, 0.2)';
        statusBadge.style.color = '#34d399';
        statusBadge.style.borderColor = '#10b981';
      } else if (countAllowed === 0) {
        statusBadge.textContent = '🔒 Todas las Fechas Bloqueadas';
        statusBadge.style.background = 'rgba(239, 68, 68, 0.2)';
        statusBadge.style.color = '#f87171';
        statusBadge.style.borderColor = '#ef4444';
      } else {
        statusBadge.textContent = `🟢 ${countAllowed} Fecha${countAllowed > 1 ? 's' : ''} Habilitada${countAllowed > 1 ? 's' : ''}`;
        statusBadge.style.background = 'rgba(16, 185, 129, 0.2)';
        statusBadge.style.color = '#34d399';
        statusBadge.style.borderColor = '#10b981';
      }
    }

    grid.innerHTML = '';
    for (let j = 1; j <= totalJornadas; j++) {
      const isAllowed = cfg.allowAllJornadas || allowedSet.has(j);
      const chip = document.createElement('div');
      chip.className = 'plata-jornada-chip';
      chip.style.padding = '0.45rem 0.6rem';
      chip.style.borderRadius = '6px';
      chip.style.cursor = 'pointer';
      chip.style.fontSize = '0.78rem';
      chip.style.fontWeight = '700';
      chip.style.display = 'flex';
      chip.style.alignItems = 'center';
      chip.style.justifyContent = 'space-between';
      chip.style.transition = 'all 0.15s ease';

      if (isAllowed) {
        chip.style.background = 'rgba(16, 185, 129, 0.15)';
        chip.style.border = '1px solid #10b981';
        chip.style.color = '#34d399';
        chip.innerHTML = `<span>Jornada ${j}</span> <i class="fa-solid fa-unlock" style="font-size: 0.72rem;"></i>`;
        chip.title = `Jornada ${j} habilitada para delegados. Haz clic para bloquearla.`;
      } else {
        chip.style.background = 'rgba(15, 23, 42, 0.6)';
        chip.style.border = '1px solid rgba(255, 255, 255, 0.1)';
        chip.style.color = '#64748b';
        chip.innerHTML = `<span>Jornada ${j}</span> <i class="fa-solid fa-lock" style="font-size: 0.72rem; color: #ef4444;"></i>`;
        chip.title = `Jornada ${j} bloqueada. Haz clic para habilitarla.`;
      }

      chip.onclick = () => this.togglePlataJornada(j);
      grid.appendChild(chip);
    }
  },

  togglePlataJornada(jornadaNum) {
    this.initPlataDelegatesConfig();
    const cfg = this.data.plataDelegatesConfig;
    if (cfg.allowAllJornadas) {
      cfg.allowAllJornadas = false;
      cfg.allowedJornadas = Array.from({ length: 26 }, (_, i) => i + 1);
    }
    const idx = cfg.allowedJornadas.indexOf(jornadaNum);
    if (idx >= 0) {
      cfg.allowedJornadas.splice(idx, 1);
    } else {
      cfg.allowedJornadas.push(jornadaNum);
      cfg.allowedJornadas.sort((a, b) => a - b);
    }
    this.renderPlataDelegatesControl();
    this.markDirty();
  },

  onPlataAllowAllChange() {
    this.initPlataDelegatesConfig();
    const chk = document.getElementById('chk-plata-allow-all');
    this.data.plataDelegatesConfig.allowAllJornadas = !!chk.checked;
    this.renderPlataDelegatesControl();
    this.markDirty();
  },

  setPlataJornadasPreset(preset) {
    this.initPlataDelegatesConfig();
    const cfg = this.data.plataDelegatesConfig;
    cfg.allowAllJornadas = false;
    if (preset === 'only1') {
      cfg.allowedJornadas = [1];
    } else if (preset === '1to3') {
      cfg.allowedJornadas = [1, 2, 3];
    } else if (preset === '1to5') {
      cfg.allowedJornadas = [1, 2, 3, 4, 5];
    } else if (preset === '1to10') {
      cfg.allowedJornadas = Array.from({ length: 10 }, (_, i) => i + 1);
    } else if (preset === 'blockAll') {
      cfg.allowedJornadas = [];
    }
    this.renderPlataDelegatesControl();
    this.markDirty();
    this.showToast(`Preset aplicado para Delegados Plata: ${preset}. Recuerda guardar cambios.`, 'info');
  },

  async savePlataDelegatesConfig() {
    this.initPlataDelegatesConfig();
    await this.saveData(true);
    this.showToast('¡Configuración de fechas guardada en data.js local!', 'success');
    if (confirm('✅ Fechas guardadas localmente.\n\n¿Deseas PUBLICAR en GitHub Pages ahora mismo para que tus delegados ya las tengan habilitadas en producción?')) {
      this.openDeployModal();
    }
  },

  renderPlataDelegatesSecurityControl() {
    this.initPlataDelegatesConfig();
    const cfg = this.data.plataDelegatesConfig;
    const delegates = cfg.delegates || [];

    const container = document.getElementById('plata-delegates-dynamic-container');
    const countStatus = document.getElementById('lbl-delegates-count-status');
    const elGhToken = document.getElementById('cfg-github-token-input');
    const elSyncBadge = document.getElementById('lbl-github-sync-status');

    if (countStatus) {
      const activeCount = delegates.filter(d => d.active !== false).length;
      countStatus.textContent = `${activeCount} de ${delegates.length} activos`;
    }

    if (container) {
      if (delegates.length === 0) {
        container.innerHTML = `
          <div style="grid-column: 1/-1; text-align: center; padding: 1.5rem; background: rgba(0,0,0,0.25); border: 1px dashed rgba(255,255,255,0.1); border-radius: 8px; color: #94a3b8;">
            No hay delegados configurados. Haz clic en <strong>+ Añadir Delegado</strong> para crear el primero.
          </div>
        `;
      } else {
        container.innerHTML = delegates.map((d, idx) => {
          const isActive = d.active !== false;
          const cardBorder = isActive ? 'rgba(56, 189, 248, 0.35)' : 'rgba(239, 68, 68, 0.3)';
          const cardBg = isActive ? 'rgba(0,0,0,0.35)' : 'rgba(239, 68, 68, 0.05)';
          const statusPill = isActive
            ? '<span class="badge" style="background: rgba(16, 185, 129, 0.2); color: #34d399; border: 1px solid #10b981; font-size: 0.72rem; padding: 0.15rem 0.45rem;">🟢 Activo</span>'
            : '<span class="badge" style="background: rgba(239, 68, 68, 0.2); color: #f87171; border: 1px solid #ef4444; font-size: 0.72rem; padding: 0.15rem 0.45rem;">🔴 Inactivo</span>';

          return `
            <div style="background: ${cardBg}; border: 1px solid ${cardBorder}; border-radius: 8px; padding: 1rem; display: flex; flex-direction: column; gap: 0.65rem; transition: all 0.2s ease;">
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <div style="display: flex; align-items: center; gap: 0.4rem;">
                  <strong style="color: #38bdf8; font-size: 0.85rem;"><i class="fa-solid fa-user-circle"></i> Delegado #${idx + 1}</strong>
                  ${statusPill}
                </div>
                <div style="display: flex; align-items: center; gap: 0.4rem;">
                  <button type="button" class="btn btn-secondary btn-sm" onclick="AdminApp.togglePlataDelegateActive(${idx})" style="padding: 0.2rem 0.5rem; font-size: 0.72rem;" title="${isActive ? 'Desactivar delegado' : 'Activar delegado'}">
                    ${isActive ? '<i class="fa-solid fa-toggle-on" style="color: #34d399;"></i> Desactivar' : '<i class="fa-solid fa-toggle-off" style="color: #64748b;"></i> Activar'}
                  </button>
                  <button type="button" class="btn btn-secondary btn-sm" onclick="AdminApp.deletePlataDelegate(${idx})" style="padding: 0.2rem 0.5rem; font-size: 0.72rem; color: #ef4444;" title="Eliminar delegado">
                    <i class="fa-solid fa-trash-can"></i>
                  </button>
                </div>
              </div>

              <div>
                <label style="display: block; font-size: 0.72rem; font-weight: 700; color: #94a3b8; margin-bottom: 0.25rem;">Nombre del Delegado:</label>
                <input type="text" class="form-input form-input-sm" style="width: 100%; font-weight: 800; font-size: 0.85rem;" value="${d.name || ''}" placeholder="Ej. Daniel..." onchange="AdminApp.updatePlataDelegateField(${idx}, 'name', this.value)" />
              </div>

              <div>
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.25rem;">
                  <label style="font-size: 0.72rem; font-weight: 700; color: #94a3b8;">PIN de Acceso:</label>
                  <span style="font-size: 0.68rem; color: #64748b;">(4 a 8 caracteres)</span>
                </div>
                <input type="text" class="form-input form-input-sm" style="width: 100%; font-weight: 800; font-size: 0.85rem; letter-spacing: 2px;" value="${d.pin || '1234'}" maxlength="8" onchange="AdminApp.updatePlataDelegateField(${idx}, 'pin', this.value)" />
              </div>
            </div>
          `;
        }).join('');
      }
    }

    const savedToken = localStorage.getItem('lmi_github_token') || '';
    if (elGhToken) elGhToken.value = savedToken;

    const elInviteDisplay = document.getElementById('cfg-plata-invite-display');
    if (elInviteDisplay) {
      if (savedToken && (savedToken.startsWith('ghp_') || savedToken.startsWith('github_pat_') || savedToken.length > 20)) {
        const b64 = btoa(savedToken);
        elInviteDisplay.value = `https://dekaossv.github.io/LMI---Plataforma/admin_plata.html#invite=${encodeURIComponent(b64)}`;
      } else {
        elInviteDisplay.value = '';
      }
    }

    if (elSyncBadge) {
      if (savedToken && (savedToken.startsWith('ghp_') || savedToken.startsWith('github_pat_') || savedToken.length > 20)) {
        elSyncBadge.textContent = '🟢 Token Configurado';
        elSyncBadge.style.background = 'rgba(16, 185, 129, 0.2)';
        elSyncBadge.style.color = '#34d399';
        elSyncBadge.style.borderColor = '#10b981';
      } else {
        elSyncBadge.textContent = '⚪ Token No Configurado';
        elSyncBadge.style.background = 'rgba(148, 163, 184, 0.2)';
        elSyncBadge.style.color = '#cbd5e1';
        elSyncBadge.style.borderColor = '#94a3b8';
      }
    }
  },

  addPlataDelegate() {
    this.initPlataDelegatesConfig();
    const cfg = this.data.plataDelegatesConfig;
    if (!Array.isArray(cfg.delegates)) cfg.delegates = [];

    const newIndex = cfg.delegates.length + 1;
    cfg.delegates.push({
      id: `del_${Date.now()}`,
      name: `Delegado ${newIndex}`,
      pin: String(1000 + Math.floor(Math.random() * 9000)),
      active: true
    });

    this.renderPlataDelegatesSecurityControl();
    this.markDirty();
    this.showToast(`Delegado #${newIndex} añadido. Recuerda guardar cambios.`, 'info');
  },

  togglePlataDelegateActive(index) {
    this.initPlataDelegatesConfig();
    const cfg = this.data.plataDelegatesConfig;
    if (cfg.delegates && cfg.delegates[index]) {
      const current = cfg.delegates[index].active !== false;
      cfg.delegates[index].active = !current;
      this.renderPlataDelegatesSecurityControl();
      this.markDirty();
      this.showToast(`${cfg.delegates[index].name} ahora está ${!current ? '🟢 Activo' : '🔴 Inactivo'}.`, 'info');
    }
  },

  deletePlataDelegate(index) {
    this.initPlataDelegatesConfig();
    const cfg = this.data.plataDelegatesConfig;
    if (cfg.delegates && cfg.delegates[index]) {
      const delName = cfg.delegates[index].name;
      if (confirm(`¿Estás seguro de eliminar el perfil de "${delName}"?`)) {
        cfg.delegates.splice(index, 1);
        this.renderPlataDelegatesSecurityControl();
        this.markDirty();
        this.showToast(`Perfil de "${delName}" eliminado.`, 'info');
      }
    }
  },

  updatePlataDelegateField(index, field, value) {
    this.initPlataDelegatesConfig();
    const cfg = this.data.plataDelegatesConfig;
    if (cfg.delegates && cfg.delegates[index]) {
      cfg.delegates[index][field] = value.trim();
      this.markDirty();
    }
  },

  async savePlataDelegatesSecurityConfig() {
    this.initPlataDelegatesConfig();
    await this.saveData(true);
    this.showToast('¡Configuración de delegados guardada exitosamente en data.js local!', 'success');
    if (confirm('✅ Delegados guardados localmente.\n\n¿Deseas PUBLICAR en GitHub Pages ahora mismo para que tus delegados puedan ingresar con sus nuevos PINs en producción?')) {
      this.openDeployModal();
    }
  },

  saveLocalGitHubToken(val) {
    const token = (val || '').trim();
    if (token) {
      localStorage.setItem('lmi_github_token', token);
      this.showToast('Token de GitHub guardado en tu navegador local.', 'info');
    } else {
      localStorage.removeItem('lmi_github_token');
    }
    this.renderPlataDelegatesSecurityControl();
  },

  toggleGitHubTokenVisibility() {
    const input = document.getElementById('cfg-github-token-input');
    const icon = document.getElementById('icon-gh-token-eye');
    if (!input) return;
    if (input.type === 'password') {
      input.type = 'text';
      if (icon) icon.className = 'fa-solid fa-eye-slash';
    } else {
      input.type = 'password';
      if (icon) icon.className = 'fa-solid fa-eye';
    }
  },

  async testGitHubConnection() {
    const token = document.getElementById('cfg-github-token-input')?.value.trim() || localStorage.getItem('lmi_github_token') || '';
    const resLbl = document.getElementById('lbl-github-test-result');
    if (!token) {
      this.showToast('Primero ingresa un Personal Access Token de GitHub.', 'warning');
      if (resLbl) {
        resLbl.textContent = '❌ No has introducido ningún token.';
        resLbl.style.color = '#ef4444';
      }
      return;
    }

    if (resLbl) {
      resLbl.textContent = '⏳ Probando conexión con GitHub API...';
      resLbl.style.color = '#38bdf8';
    }

    try {
      const res = await fetch('https://api.github.com/repos/DekaosSv/LMI---Plataforma', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/vnd.github+json'
        }
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(`HTTP ${res.status}: ${err.message || 'Token inválido o sin permisos'}`);
      }

      const repo = await res.json();
      const perms = repo.permissions || {};
      const canPush = perms.push || false;

      if (resLbl) {
        if (canPush) {
          resLbl.innerHTML = `✅ Conexión exitosa. El token tiene permisos de escritura (push) en <strong>${repo.full_name}</strong>.`;
          resLbl.style.color = '#34d399';
        } else {
          resLbl.innerHTML = `⚠️ Conexión establecida con <strong>${repo.full_name}</strong>, pero el token no parece tener permiso de escritura (push). Asegúrate de marcar 'repo' o 'contents:write'.`;
          resLbl.style.color = '#f59e0b';
        }
      }
      this.showToast('¡Prueba de conexión con GitHub completada!', 'success');
      localStorage.setItem('lmi_github_token', token);
      this.renderPlataDelegatesSecurityControl();
    } catch (err) {
      console.error('Error probando conexión con GitHub:', err);
      if (resLbl) {
        resLbl.textContent = `❌ Falló la conexión: ${err.message}`;
        resLbl.style.color = '#ef4444';
      }
      this.showToast(`Error de conexión con GitHub: ${err.message}`, 'error');
    }
  },

  copyPlataInviteLink() {
    const token = document.getElementById('cfg-github-token-input')?.value.trim() || localStorage.getItem('lmi_github_token') || '';
    if (!token) {
      this.showToast('Primero ingresa tu Token de GitHub en el campo inferior para generar el enlace de invitación.', 'warning');
      document.getElementById('cfg-github-token-input')?.focus();
      return;
    }

    localStorage.setItem('lmi_github_token', token);

    // Codificar en Base64 para pasar de forma limpia en el hash
    const b64 = btoa(token);
    // El enlace para los delegados SIEMPRE debe ser el de GitHub Pages online
    const inviteUrl = `https://dekaossv.github.io/LMI---Plataforma/admin_plata.html#invite=${encodeURIComponent(b64)}`;

    const elInviteDisplay = document.getElementById('cfg-plata-invite-display');
    if (elInviteDisplay) elInviteDisplay.value = inviteUrl;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(inviteUrl).then(() => {
        this.showToast('📋 ¡Enlace de invitación copiado al portapapeles! Envíalo a tus compañeros delegados.', 'success');
      }).catch(() => {
        prompt('Copia este enlace de invitación para tus delegados:', inviteUrl);
      });
    } else {
      prompt('Copia este enlace de invitación para tus delegados:', inviteUrl);
    }
  },

  buildRoundRobin(teamIds, twoLegs = false) {
    const teams = [...teamIds];
    const hasOdd = teams.length % 2 !== 0;
    if (hasOdd) {
      teams.push('__BYE__');
    }
    const n = teams.length;
    const roundsCount = n - 1;
    const matchesPerRound = n / 2;
    const fixed = teams[0];
    let rotating = teams.slice(1);

    const rounds = [];
    for (let r = 0; r < roundsCount; r++) {
      const current = [fixed, ...rotating];
      const matches = [];
      let restingTeamId = null;
      for (let m = 0; m < matchesPerRound; m++) {
        let t1 = current[m];
        let t2 = current[n - 1 - m];
        if (m === 0 && r % 2 === 1) {
          const tmp = t1; t1 = t2; t2 = tmp;
        } else if (m > 0 && (r + m) % 2 === 1) {
          const tmp = t1; t1 = t2; t2 = tmp;
        }
        if (t1 === '__BYE__') {
          restingTeamId = t2;
        } else if (t2 === '__BYE__') {
          restingTeamId = t1;
        } else {
          matches.push({
            id: `match_r${r + 1}_m${matches.length + 1}`,
            jornada: r + 1,
            team1Id: t1,
            team2Id: t2,
            score1: null,
            score2: null,
            played: false,
            events: []
          });
        }
      }
      const roundObj = {
        jornada: r + 1,
        name: `Jornada ${r + 1}`,
        type: 'ida',
        matches: matches
      };
      if (restingTeamId) roundObj.restingTeamId = restingTeamId;
      rounds.push(roundObj);
      rotating = [rotating[rotating.length - 1], ...rotating.slice(0, rotating.length - 1)];
    }

    if (twoLegs) {
      for (let r = 0; r < roundsCount; r++) {
        const idaRound = rounds[r];
        const vueltaMatches = idaRound.matches.map((m, idx) => ({
          id: `match_r${roundsCount + r + 1}_m${idx + 1}`,
          jornada: roundsCount + r + 1,
          team1Id: m.team2Id,
          team2Id: m.team1Id,
          score1: null,
          score2: null,
          played: false,
          events: []
        }));
        const vueltaRoundObj = {
          jornada: roundsCount + r + 1,
          name: `Jornada ${roundsCount + r + 1}`,
          type: 'vuelta',
          matches: vueltaMatches
        };
        if (idaRound.restingTeamId) vueltaRoundObj.restingTeamId = idaRound.restingTeamId;
        rounds.push(vueltaRoundObj);
      }
    }

    return rounds;
  },

  async generateDivisionFixture(divisionKey, twoLegs = false) {
    if (LMISeason.unified(this.data) && divisionKey === 'plata') divisionKey = 'oro';
    if (!this.data || !this.data.teams) return;
    const divName = LMISeason.division(this.data, divisionKey);
    const legText = twoLegs ? 'Ida y Vuelta' : 'Solo Ida';

    if (!confirm(`¿Deseas generar el calendario oficial de ${divName} (${legText})?\n\nEsto creará las fechas oficiales round-robin para todos los clubes de esta división y guardará los cambios.`)) {
      return;
    }

    const eligible = this.data.teams.filter(t => (t.division || '').toLowerCase() === divisionKey.toLowerCase() && !t.hidden && (!!AdminApp.data.seasonConfig || t.id !== 'vascodagama'));
    if (eligible.length < 2) {
      this.showToast(`No hay suficientes clubes en ${divName} para generar calendario`, 'error');
      return;
    }

    const teamIds = eligible.map(t => t.id);
    const fixtureRounds = this.buildRoundRobin(teamIds, twoLegs);

    // Formatear IDs oficiales
    fixtureRounds.forEach(round => {
      round.matches.forEach((m, idx) => {
        m.id = `${divisionKey}_j${round.jornada}_m${idx + 1}`;
      });
    });

    if (!this.data.fixtures) this.data.fixtures = {};
    this.data.fixtures[divisionKey] = fixtureRounds;

    await this.saveData(true);
    this.onCompetitionChange();
    this.showToast(`¡Calendario oficial de ${divName} (${fixtureRounds.length} Jornadas) generado y guardado exitosamente!`, 'success');
  },

  // ==================== MÓDULO REGISTRO IDA Y VUELTA (CARABOBO & RANGERS) ====================
  idaVueltaState: {
    currentSeries: null,
    idaMatch: null,
    vueltaMatch: null,
    idaEvents: [],
    vueltaEvents: []
  },

  initIdaVueltaModule() {
    const seriesSel = document.getElementById('iv-series-select');
    if (!seriesSel || !this.data || !this.data.teams) return;

    const carabobo = this.getTeamById('carabobofutbolclub');
    const rangers = this.getTeamById('rangersfootballclub');
    if (!carabobo || !rangers) return;

    // Obtener rivales de Plata (excluyendo Carabobo, Rangers y Vasco)
    const plataRivals = this.data.teams.filter(t => 
      (t.division || '').toLowerCase() === 'plata' && 
      !t.hidden && 
      t.id !== 'carabobofutbolclub' && 
      t.id !== 'rangersfootballclub' &&
      (!!AdminApp.data.seasonConfig || t.id !== 'vascodagama')
    ).sort((a, b) => (a.name || '').localeCompare(b.name || ''));

    const prevVal = seriesSel.value;
    seriesSel.innerHTML = '';

    // 1. Serie Directa
    const optDirect = document.createElement('option');
    optDirect.value = 'direct__carabobofutbolclub__rangersfootballclub';
    optDirect.textContent = '🔥 SERIE DIRECTA: Carabobo FC vs Rangers FC (Ida y Vuelta)';
    seriesSel.appendChild(optDirect);

    // 2. Carabobo vs Rivales Plata
    const grpCarabobo = document.createElement('optgroup');
    grpCarabobo.label = '🇻🇪 Carabobo FC — Series de Ida y Vuelta';
    plataRivals.forEach(riv => {
      const opt = document.createElement('option');
      opt.value = `series__carabobofutbolclub__${riv.id}`;
      opt.textContent = `Carabobo FC vs ${riv.name} (Ida y Vuelta)`;
      grpCarabobo.appendChild(opt);
    });
    seriesSel.appendChild(grpCarabobo);

    // 3. Rangers vs Rivales Plata
    const grpRangers = document.createElement('optgroup');
    grpRangers.label = '🏴󠁧󠁢󠁳󠁣󠁴󠁿 Rangers FC — Series de Ida y Vuelta';
    plataRivals.forEach(riv => {
      const opt = document.createElement('option');
      opt.value = `series__rangersfootballclub__${riv.id}`;
      opt.textContent = `Rangers FC vs ${riv.name} (Ida y Vuelta)`;
      grpRangers.appendChild(opt);
    });
    seriesSel.appendChild(grpRangers);

    if (prevVal && Array.from(seriesSel.options).some(o => o.value === prevVal)) {
      seriesSel.value = prevVal;
    }

    this.onIdaVueltaSeriesChange();
    this.renderIdaVueltaMatchesTable();
  },

  refreshIdaVueltaView() {
    this.initIdaVueltaModule();
    this.showToast('Enfrentamientos actualizados', 'info');
  },

  onIdaVueltaSeriesChange() {
    const seriesSel = document.getElementById('iv-series-select');
    if (!seriesSel || !this.data || !this.data.fixtures) return;

    const val = seriesSel.value;
    if (!val) return;

    const parts = val.split('__');
    const t1Id = parts[1];
    const t2Id = parts[2];
    const t1 = this.getTeamById(t1Id);
    const t2 = this.getTeamById(t2Id);
    if (!t1 || !t2) return;

    this.idaVueltaState.currentSeries = { t1Id, t2Id, t1, t2 };

    // Buscar los partidos en fixtures.plata
    const rounds = this.data.fixtures.plata || [];
    let idaM = null;
    let vueltaM = null;

    for (const r of rounds) {
      for (const m of (r.matches || [])) {
        if ((m.team1Id === t1Id && m.team2Id === t2Id) || (m.team1Id === t2Id && m.team2Id === t1Id)) {
          if (!idaM) {
            idaM = { ...m, roundJornada: r.jornada, roundType: r.type || (r.jornada <= 13 ? 'ida' : 'vuelta') };
          } else if (!vueltaM) {
            vueltaM = { ...m, roundJornada: r.jornada, roundType: r.type || (r.jornada <= 13 ? 'ida' : 'vuelta') };
          }
        }
      }
    }

    if (idaM && vueltaM && idaM.roundJornada > vueltaM.roundJornada) {
      const temp = idaM;
      idaM = vueltaM;
      vueltaM = temp;
    }

    this.idaVueltaState.idaMatch = idaM;
    this.idaVueltaState.vueltaMatch = vueltaM;
    this.idaVueltaState.idaEvents = idaM && Array.isArray(idaM.events) ? JSON.parse(JSON.stringify(idaM.events)) : [];
    this.idaVueltaState.vueltaEvents = vueltaM && Array.isArray(vueltaM.events) ? JSON.parse(JSON.stringify(vueltaM.events)) : [];

    this.renderIdaVueltaSeriesBanner(t1, t2, idaM, vueltaM);
    this.populateIdaCard(t1, t2, idaM);
    this.populateVueltaCard(t1, t2, vueltaM);
  },

  renderIdaVueltaSeriesBanner(t1, t2, idaM, vueltaM) {
    const banner = document.getElementById('iv-series-banner');
    if (!banner) return;

    let aggregateText = 'Serie Por Jugar';
    let s1Total = 0;
    let s2Total = 0;
    let anyPlayed = false;

    if (idaM && idaM.played && idaM.score1 !== null && idaM.score2 !== null) {
      anyPlayed = true;
      if (idaM.team1Id === t1.id) {
        s1Total += parseInt(idaM.score1, 10) || 0;
        s2Total += parseInt(idaM.score2, 10) || 0;
      } else {
        s2Total += parseInt(idaM.score1, 10) || 0;
        s1Total += parseInt(idaM.score2, 10) || 0;
      }
    }

    if (vueltaM && vueltaM.played && vueltaM.score1 !== null && vueltaM.score2 !== null) {
      anyPlayed = true;
      if (vueltaM.team1Id === t1.id) {
        s1Total += parseInt(vueltaM.score1, 10) || 0;
        s2Total += parseInt(vueltaM.score2, 10) || 0;
      } else {
        s2Total += parseInt(vueltaM.score1, 10) || 0;
        s1Total += parseInt(vueltaM.score2, 10) || 0;
      }
    }

    if (anyPlayed) {
      aggregateText = `Marcador Global: ${t1.name} ${s1Total} - ${s2Total} ${t2.name}`;
    }

    banner.innerHTML = `
      <div style="display: flex; align-items: center; gap: 1rem;">
        <div style="display: flex; align-items: center; gap: 0.6rem;">
          <img src="${this.escape(t1.logo)}" alt="" style="width: 36px; height: 36px; object-fit: contain;">
          <span style="font-weight: 800; font-size: 1.05rem; color: #ffffff;">${this.escape(t1.name)}</span>
        </div>
        <span style="font-weight: 900; color: #94a3b8; font-size: 0.9rem;">VS</span>
        <div style="display: flex; align-items: center; gap: 0.6rem;">
          <img src="${this.escape(t2.logo)}" alt="" style="width: 36px; height: 36px; object-fit: contain;">
          <span style="font-weight: 800; font-size: 1.05rem; color: #ffffff;">${this.escape(t2.name)}</span>
        </div>
      </div>
      <div style="display: flex; align-items: center; gap: 0.75rem;">
        <span class="badge" style="background: rgba(250, 204, 21, 0.15); border: 1.5px solid #facc15; color: #facc15; font-size: 0.88rem; font-weight: 800; padding: 0.35rem 0.85rem; border-radius: 99px;">
          ${aggregateText}
        </span>
      </div>
    `;
  },

  populateIdaCard(t1, t2, idaM) {
    const badge = document.getElementById('iv-ida-jornada-badge');
    const t1Logo = document.getElementById('iv-ida-t1-logo');
    const t1Name = document.getElementById('iv-ida-t1-name');
    const t2Logo = document.getElementById('iv-ida-t2-logo');
    const t2Name = document.getElementById('iv-ida-t2-name');
    const sc1 = document.getElementById('iv-ida-score1');
    const sc2 = document.getElementById('iv-ida-score2');

    const homeTeam = idaM ? this.getTeamById(idaM.team1Id) || t1 : t1;
    const awayTeam = idaM ? this.getTeamById(idaM.team2Id) || t2 : t2;

    if (badge) badge.textContent = idaM ? `Jornada ${idaM.roundJornada}` : 'Jornada --';
    if (t1Logo) t1Logo.src = homeTeam.logo || 'Logos Equipos/default.png';
    if (t1Name) t1Name.textContent = homeTeam.name;
    if (t2Logo) t2Logo.src = awayTeam.logo || 'Logos Equipos/default.png';
    if (t2Name) t2Name.textContent = awayTeam.name;

    if (sc1) sc1.value = (idaM && idaM.played && idaM.score1 !== null) ? idaM.score1 : 0;
    if (sc2) sc2.value = (idaM && idaM.played && idaM.score2 !== null) ? idaM.score2 : 0;

    this.renderIdaVueltaEventsList('ida');
  },

  populateVueltaCard(t1, t2, vueltaM) {
    const badge = document.getElementById('iv-vuelta-jornada-badge');
    const t1Logo = document.getElementById('iv-vuelta-t1-logo');
    const t1Name = document.getElementById('iv-vuelta-t1-name');
    const t2Logo = document.getElementById('iv-vuelta-t2-logo');
    const t2Name = document.getElementById('iv-vuelta-t2-name');
    const sc1 = document.getElementById('iv-vuelta-score1');
    const sc2 = document.getElementById('iv-vuelta-score2');

    const homeTeam = vueltaM ? this.getTeamById(vueltaM.team1Id) || t2 : t2;
    const awayTeam = vueltaM ? this.getTeamById(vueltaM.team2Id) || t1 : t1;

    if (badge) badge.textContent = vueltaM ? `Jornada ${vueltaM.roundJornada}` : 'Jornada --';
    if (t1Logo) t1Logo.src = homeTeam.logo || 'Logos Equipos/default.png';
    if (t1Name) t1Name.textContent = homeTeam.name;
    if (t2Logo) t2Logo.src = awayTeam.logo || 'Logos Equipos/default.png';
    if (t2Name) t2Name.textContent = awayTeam.name;

    if (sc1) sc1.value = (vueltaM && vueltaM.played && vueltaM.score1 !== null) ? vueltaM.score1 : 0;
    if (sc2) sc2.value = (vueltaM && vueltaM.played && vueltaM.score2 !== null) ? vueltaM.score2 : 0;

    this.renderIdaVueltaEventsList('vuelta');
  },

  renderIdaVueltaEventsList(phase) {
    const goalsCont = document.getElementById(`iv-${phase}-goals-container`);
    const assistsCont = document.getElementById(`iv-${phase}-assists-container`);
    if (!goalsCont || !assistsCont) return;

    const events = (phase === 'ida') ? this.idaVueltaState.idaEvents : this.idaVueltaState.vueltaEvents;
    const m = (phase === 'ida') ? this.idaVueltaState.idaMatch : this.idaVueltaState.vueltaMatch;
    const t1Id = m ? m.team1Id : (this.idaVueltaState.currentSeries ? this.idaVueltaState.currentSeries.t1Id : null);
    const t2Id = m ? m.team2Id : (this.idaVueltaState.currentSeries ? this.idaVueltaState.currentSeries.t2Id : null);

    const eligiblePlayers = (this.data.players || []).filter(p => p.teamId === t1Id || p.teamId === t2Id);

    const buildRows = (evType, container) => {
      container.innerHTML = '';
      const list = events.filter(e => e.type === evType);
      if (list.length === 0) {
        container.innerHTML = `<span style="font-size: 0.75rem; color: #64748b; font-style: italic;">Sin ${evType === 'gol' ? 'goles registrados' : 'asistencias registradas'}</span>`;
        return;
      }

      list.forEach((ev) => {
        const row = document.createElement('div');
        row.style.cssText = 'display: flex; align-items: center; gap: 0.4rem; background: #0c1c38; padding: 0.35rem 0.5rem; border-radius: 6px; border: 1px solid rgba(255,255,255,0.06);';

        const sel = document.createElement('select');
        sel.className = 'form-select';
        sel.style.cssText = 'flex: 1; padding: 0.25rem 0.4rem; font-size: 0.8rem; font-weight: 700;';
        eligiblePlayers.forEach(p => {
          const opt = document.createElement('option');
          opt.value = p.id;
          const pTeam = this.getTeamById(p.teamId);
          opt.textContent = `${p.name} (${pTeam ? pTeam.shortName || pTeam.name : ''})`;
          if (p.id === ev.playerId) opt.selected = true;
          sel.appendChild(opt);
        });
        sel.onchange = (e) => {
          const chosenP = eligiblePlayers.find(p => p.id === e.target.value);
          if (chosenP) {
            ev.playerId = chosenP.id;
            ev.playerName = chosenP.name;
            ev.teamId = chosenP.teamId;
          }
        };

        const cnt = document.createElement('input');
        cnt.type = 'number';
        cnt.min = '1';
        cnt.max = '20';
        cnt.value = ev.count || 1;
        cnt.className = 'form-control';
        cnt.style.cssText = 'width: 45px; padding: 0.25rem; font-size: 0.8rem; text-align: center; font-weight: 800;';
        cnt.onchange = (e) => {
          ev.count = parseInt(e.target.value, 10) || 1;
        };

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn btn-secondary';
        delBtn.innerHTML = '✕';
        delBtn.style.cssText = 'padding: 0.2rem 0.45rem; font-size: 0.75rem; color: #f87171;';
        delBtn.onclick = () => {
          const evIdx = events.indexOf(ev);
          if (evIdx > -1) {
            events.splice(evIdx, 1);
            this.renderIdaVueltaEventsList(phase);
          }
        };

        row.appendChild(sel);
        row.appendChild(cnt);
        row.appendChild(delBtn);
        container.appendChild(row);
      });
    };

    buildRows('gol', goalsCont);
    buildRows('asistencia', assistsCont);
  },

  addIdaVueltaEvent(phase, type) {
    const events = (phase === 'ida') ? this.idaVueltaState.idaEvents : this.idaVueltaState.vueltaEvents;
    const m = (phase === 'ida') ? this.idaVueltaState.idaMatch : this.idaVueltaState.vueltaMatch;
    if (!this.idaVueltaState.currentSeries) return;

    const t1Id = m ? m.team1Id : this.idaVueltaState.currentSeries.t1Id;
    const t2Id = m ? m.team2Id : this.idaVueltaState.currentSeries.t2Id;
    const eligiblePlayers = (this.data.players || []).filter(p => p.teamId === t1Id || p.teamId === t2Id);
    if (eligiblePlayers.length === 0) {
      this.showToast('No hay jugadores disponibles para estos clubes', 'warning');
      return;
    }

    const firstP = eligiblePlayers[0];
    events.push({
      playerId: firstP.id,
      playerName: firstP.name,
      teamId: firstP.teamId,
      type: type,
      count: 1
    });

    this.renderIdaVueltaEventsList(phase);
  },

  async saveIdaVueltaMatch(phase, silent = false) {
    const m = (phase === 'ida') ? this.idaVueltaState.idaMatch : this.idaVueltaState.vueltaMatch;
    const sc1El = document.getElementById(`iv-${phase}-score1`);
    const sc2El = document.getElementById(`iv-${phase}-score2`);
    if (!sc1El || !sc2El || !this.data || !this.data.fixtures) return false;

    const s1 = parseInt(sc1El.value, 10);
    const s2 = parseInt(sc2El.value, 10);
    if (isNaN(s1) || isNaN(s2)) {
      this.showToast('Introduce marcadores válidos', 'error');
      return false;
    }

    const events = (phase === 'ida') ? this.idaVueltaState.idaEvents : this.idaVueltaState.vueltaEvents;

    const rounds = this.data.fixtures.plata || [];
    let matchObj = null;

    if (m && m.id) {
      for (const r of rounds) {
        matchObj = (r.matches || []).find(match => match.id === m.id);
        if (matchObj) break;
      }
    }

    if (!matchObj && this.idaVueltaState.currentSeries) {
      const { t1Id, t2Id } = this.idaVueltaState.currentSeries;
      for (const r of rounds) {
        const isTargetJornada = (phase === 'ida') ? (r.jornada <= 13) : (r.jornada > 13);
        if (isTargetJornada) {
          matchObj = (r.matches || []).find(match => 
            (match.team1Id === t1Id && match.team2Id === t2Id) ||
            (match.team1Id === t2Id && match.team2Id === t1Id)
          );
          if (matchObj) break;
        }
      }
    }

    if (!matchObj) {
      this.showToast(`No se encontró el partido de ${phase.toUpperCase()} en el fixture de División Plata`, 'error');
      return false;
    }

    if (matchObj.played && Array.isArray(matchObj.events)) {
      matchObj.events.forEach(ev => {
        const player = (this.data.players || []).find(p => p.id === ev.playerId);
        if (player) {
          const evTeamId = ev.teamId || player.teamId;
          const tEntry = (player.statsByTeam && evTeamId) ? player.statsByTeam[evTeamId] : null;
          const cnt = ev.count || 1;
          if (ev.type === 'gol') {
            player.goals_liga = Math.max(0, (player.goals_liga || 0) - cnt);
            player.goals = Math.max(0, (player.goals || 0) - cnt);
            if (tEntry) {
              tEntry.goals_liga = Math.max(0, (tEntry.goals_liga || 0) - cnt);
              tEntry.goals = Math.max(0, (tEntry.goals || 0) - cnt);
            }
          } else if (ev.type === 'asistencia') {
            player.assists_liga = Math.max(0, (player.assists_liga || 0) - cnt);
            player.assists = Math.max(0, (player.assists || 0) - cnt);
            if (tEntry) {
              tEntry.assists_liga = Math.max(0, (tEntry.assists_liga || 0) - cnt);
              tEntry.assists = Math.max(0, (tEntry.assists || 0) - cnt);
            }
          }
        }
      });
    }

    matchObj.score1 = s1;
    matchObj.score2 = s2;
    matchObj.played = true;
    matchObj.events = JSON.parse(JSON.stringify(events));

    events.forEach(ev => {
      const player = (this.data.players || []).find(p => p.id === ev.playerId);
      if (player) {
        const evTeamId = ev.teamId || player.teamId;
        if (!player.statsByTeam) player.statsByTeam = {};
        if (evTeamId && !player.statsByTeam[evTeamId]) {
          player.statsByTeam[evTeamId] = {
            teamId: evTeamId,
            teamName: this.getTeamById(evTeamId)?.name || evTeamId,
            goals: 0, assists: 0,
            goals_liga: 0, assists_liga: 0,
            goals_champions: 0, assists_champions: 0,
            goals_estelar: 0, assists_estelar: 0
          };
        }
        const tEntry = evTeamId ? player.statsByTeam[evTeamId] : null;
        const cnt = ev.count || 1;

        if (ev.type === 'gol') {
          player.goals_liga = (player.goals_liga || 0) + cnt;
          player.goals = (player.goals || 0) + cnt;
          if (tEntry) {
            tEntry.goals_liga = (tEntry.goals_liga || 0) + cnt;
            tEntry.goals = (tEntry.goals || 0) + cnt;
          }
        } else if (ev.type === 'asistencia') {
          player.assists_liga = (player.assists_liga || 0) + cnt;
          player.assists = (player.assists || 0) + cnt;
          if (tEntry) {
            tEntry.assists_liga = (tEntry.assists_liga || 0) + cnt;
            tEntry.assists = (tEntry.assists || 0) + cnt;
          }
        }
      }
    });

    if (!this.data.matchHistory) this.data.matchHistory = [];
    const t1 = this.getTeamById(matchObj.team1Id);
    const t2 = this.getTeamById(matchObj.team2Id);
    this.data.matchHistory.unshift({
      id: `hist_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      date: new Date().toISOString().split('T')[0],
      competition: 'plata',
      team1: t1 ? t1.name : matchObj.team1Id,
      team2: t2 ? t2.name : matchObj.team2Id,
      score1: s1,
      score2: s2,
      scorers: events.filter(e => e.type === 'gol').map(e => `${e.playerName} (${e.count})`),
      assisters: events.filter(e => e.type === 'asistencia').map(e => `${e.playerName} (${e.count})`)
    });

    await this.saveData(true);

    this.renderAdminStandings();
    this.renderTopScorers();
    this.renderMatchHistory();
    this.onIdaVueltaSeriesChange();
    this.renderIdaVueltaMatchesTable();

    if (!silent) {
      this.showToast(`¡Partido de ${phase.toUpperCase()} guardado con éxito!`, 'success');
    }
    return true;
  },

  async saveFullIdaVueltaSeries() {
    const s1 = await this.saveIdaVueltaMatch('ida', true);
    const s2 = await this.saveIdaVueltaMatch('vuelta', true);

    if (s1 || s2) {
      this.showToast('¡Serie de Ida y Vuelta guardada exitosamente en data.js!', 'success');
    }
  },

  renderIdaVueltaMatchesTable() {
    const tbody = document.getElementById('iv-matches-table-tbody');
    if (!tbody || !this.data || !this.data.fixtures) return;

    const filterTeam = document.getElementById('iv-filter-team')?.value || 'all';
    const targetTeams = (filterTeam === 'all') 
      ? ['carabobofutbolclub', 'rangersfootballclub'] 
      : [filterTeam];

    const rounds = this.data.fixtures.plata || [];
    const matchesList = [];

    rounds.forEach(r => {
      (r.matches || []).forEach(m => {
        if (targetTeams.includes(m.team1Id) || targetTeams.includes(m.team2Id)) {
          matchesList.push({
            ...m,
            jornada: r.jornada,
            phaseLabel: r.jornada <= 13 ? 'Ida' : 'Vuelta'
          });
        }
      });
    });

    matchesList.sort((a, b) => a.jornada - b.jornada);

    if (matchesList.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding: 2rem; color: #94a3b8;">No se encontraron partidos programados para estos clubes.</td></tr>`;
      return;
    }

    tbody.innerHTML = matchesList.map(m => {
      const t1 = this.getTeamById(m.team1Id) || { name: m.team1Id, logo: 'Logos Equipos/default.png' };
      const t2 = this.getTeamById(m.team2Id) || { name: m.team2Id, logo: 'Logos Equipos/default.png' };
      const isPlayed = !!m.played;
      const scoreStr = isPlayed ? `${m.score1} - ${m.score2}` : 'vs';
      const statusBadge = isPlayed 
        ? `<span class="badge" style="background: rgba(74, 222, 128, 0.15); color: #4ade80; border: 1px solid #22c55e;">Finalizado</span>`
        : `<span class="badge" style="background: rgba(250, 204, 21, 0.15); color: #facc15; border: 1px solid #eab308;">Pendiente</span>`;

      return `
        <tr>
          <td style="text-align: center; font-weight: 800; color: #38bdf8;">Jornada ${m.jornada}</td>
          <td style="text-align: center;">
            <span style="font-size: 0.72rem; font-weight: 800; padding: 0.15rem 0.45rem; border-radius: 4px; background: ${m.phaseLabel === 'Ida' ? 'rgba(16, 185, 129, 0.2); color: #34d399;' : 'rgba(56, 189, 248, 0.2); color: #38bdf8;'}">${m.phaseLabel}</span>
          </td>
          <td>
            <div style="display: flex; align-items: center; gap: 0.5rem;">
              <img src="${this.escape(t1.logo)}" alt="" style="width: 22px; height: 22px; object-fit: contain;">
              <span style="font-weight: 700;">${this.escape(t1.name)}</span>
            </div>
          </td>
          <td style="text-align: center; font-weight: 900; font-size: 1.05rem; color: ${isPlayed ? '#ffd100' : '#94a3b8'};">${scoreStr}</td>
          <td>
            <div style="display: flex; align-items: center; gap: 0.5rem;">
              <img src="${this.escape(t2.logo)}" alt="" style="width: 22px; height: 22px; object-fit: contain;">
              <span style="font-weight: 700;">${this.escape(t2.name)}</span>
            </div>
          </td>
          <td style="text-align: center;">${statusBadge}</td>
          <td style="text-align: right;">
            <button class="btn btn-secondary" onclick="AdminApp.loadIdaVueltaMatch('${m.id}')" style="padding: 0.25rem 0.6rem; font-size: 0.75rem; font-weight: 700;">
              <i class="fa-solid fa-pen-to-square"></i> Cargar
            </button>
          </td>
        </tr>
      `;
    }).join('');
  },

  loadIdaVueltaMatch(matchId) {
    if (!this.data || !this.data.fixtures) return;
    const rounds = this.data.fixtures.plata || [];
    let targetM = null;
    for (const r of rounds) {
      targetM = (r.matches || []).find(m => m.id === matchId);
      if (targetM) break;
    }
    if (!targetM) return;

    const seriesSel = document.getElementById('iv-series-select');
    if (!seriesSel) return;

    const t1 = targetM.team1Id;
    const t2 = targetM.team2Id;

    if ((t1 === 'carabobofutbolclub' && t2 === 'rangersfootballclub') || (t1 === 'rangersfootballclub' && t2 === 'carabobofutbolclub')) {
      seriesSel.value = 'direct__carabobofutbolclub__rangersfootballclub';
    } else if (t1 === 'carabobofutbolclub' || t2 === 'carabobofutbolclub') {
      const rival = (t1 === 'carabobofutbolclub') ? t2 : t1;
      seriesSel.value = `series__carabobofutbolclub__${rival}`;
    } else if (t1 === 'rangersfootballclub' || t2 === 'rangersfootballclub') {
      const rival = (t1 === 'rangersfootballclub') ? t2 : t1;
      seriesSel.value = `series__rangersfootballclub__${rival}`;
    }

    this.onIdaVueltaSeriesChange();

    const banner = document.getElementById('iv-series-banner');
    if (banner) {
      banner.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    this.showToast('Enfrentamiento cargado en el formulario', 'info');
  },

  // =========================================================================
  // MERCADO DE MITAD DE TEMPORADA & CONCILIACIÓN GLOBAL DE PLANTILLAS
  // =========================================================================

  normalizePlayerKey(name) {
    if (!name) return '';
    return name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s*\([pPcC]\)\s*$/, '')
      .replace(/[^a-zA-Z0-9]/g, '')
      .toLowerCase();
  },

  isLoanMarker(name) {
    return /\s*\(\s*p\s*\)\s*$/i.test(String(name || ''));
  },

  stripLoanMarker(name) {
    return String(name || '').replace(/\s*\(\s*p\s*\)\s*$/i, '').trim();
  },

  ensureLoanState() {
    if (!this.data.loanContracts) this.data.loanContracts = [];
    return this.data.loanContracts;
  },

  getPlayerOwnerTeamId(player) {
    if (!player) return '';
    if (player.ownerTeamId) return player.ownerTeamId;
    if (player.isLoaned && !player.ownerTeamId) return '';
    const contract = (this.data.loanContracts || []).find(c =>
      (c.status === 'active' || c.status === 'pending') && (c.playerId === player.id || this.normalizePlayerKey(c.player) === this.normalizePlayerKey(player.name))
    );
    if (contract && contract.ownerTeamId) return contract.ownerTeamId;
    const movement = (this.data.marketMovements || []).find(m =>
      (m.type || '').toLowerCase().includes('prestamo') && this.arePlayersEquivalent(m.player, player.name).match && (m.ownerTeamId || m.fromTeamId)
    );
    return movement ? (movement.ownerTeamId || movement.fromTeamId || '') : '';
  },

  buildMidseasonDeal(alta, baja, details) {
    const existing = (this.data.players || []).find(p =>
      p.id === alta.resolvedPlayerId || this.normalizePlayerKey(p.name) === this.normalizePlayerKey(alta.name)
    );
    const isLoan = Boolean(alta.isLoaned);
    const ownerTeamId = isLoan ? this.getPlayerOwnerTeamId(existing) : '';
    const sourceTeamId = isLoan ? ownerTeamId : baja.fromTeamId;
    if (isLoan && !ownerTeamId) {
      this.addMidseasonReviewItem({ kind: 'propietario de préstamo desconocido', entryName: alta.name, teamId: alta.toTeamId, teamName: alta.toTeamName, reason: 'La marca (P) exige identificar manualmente el club propietario antes de aplicar.' });
    }
    const source = this.getTeamById(sourceTeamId);
    return {
      player: alta.name, playerId: existing ? existing.id : null,
      position: alta.position || baja.position || 'MC',
      fromTeamId: sourceTeamId, fromTeamName: source ? source.name : baja.fromTeamName,
      currentFromTeamId: baja.fromTeamId, currentFromTeamName: baja.fromTeamName,
      toTeamId: alta.toTeamId, toTeamName: alta.toTeamName,
      ownerTeamId, type: isLoan ? 'Prestamo' : 'Fichaje', seasons: 1, price: 0,
      details, originalPlayer: baja,
      loanClause: { type: 'none', amount: 0, decisionTeamId: alta.toTeamId, expiresSeason: '', status: 'pending', notes: '' }
    };
  },

  createLoanContract(deal, player) {
    const contracts = this.ensureLoanState();
    const id = deal.loanContractId || `loan_${player.id}_${Date.now()}`;
    const existing = contracts.find(c => c.id === id);
    const clause = deal.loanClause || {};
    const record = {
      id, playerId: player.id, player: player.name,
      ownerTeamId: deal.ownerTeamId, currentTeamId: deal.toTeamId,
      ownerTeamName: (this.getTeamById(deal.ownerTeamId) || {}).name || deal.fromTeamName || '',
      currentTeamName: deal.toTeamName || '', seasons: Number(deal.seasons || 1),
      clauseType: clause.type || 'none', clauseAmount: Number(clause.amount || 0),
      decisionTeamId: clause.decisionTeamId || deal.toTeamId,
      expiresSeason: clause.expiresSeason || '', status: clause.status || 'pending',
      notes: clause.notes || deal.details || '', createdAt: existing ? existing.createdAt : new Date().toISOString(), updatedAt: new Date().toISOString()
    };
    if (existing) Object.assign(existing, record); else contracts.push(record);
    deal.loanContractId = id;
    return record;
  },

  updateLoanClause(contractId, field, value) {
    const contract = this.ensureLoanState().find(c => c.id === contractId);
    if (!contract) return;
    if (field === 'status' && value === 'executed' && (!contract.ownerTeamId || contract.clauseType === 'none')) {
      this.showToast('Confirma el propietario y la cláusula antes de ejecutar la compra.', 'error');
      return;
    }
    contract[field] = field === 'clauseAmount' ? (Number(value) || 0) : value;
    contract.updatedAt = new Date().toISOString();
    if (field === 'status' && value === 'executed') {
      const player = (this.data.players || []).find(p => p.id === contract.playerId);
      if (player) {
        player.ownerTeamId = contract.currentTeamId;
        player.teamId = contract.currentTeamId;
        player.loanedToTeamId = null;
        player.isLoaned = false;
      }
    }
    this.markDirty();
    this.recordMidseasonEvent('loan_clause_updated', { contractId, field, value });
    this.renderLoanClauses();
  },

  renderLoanClauses() {
    const container = document.getElementById('midseason-loan-clauses');
    if (!container) return;
    const pending = this.ensureLoanState().filter(c => (c.status === 'pending' || c.status === 'active') && c.clauseType !== 'none');
    if (!pending.length) { container.innerHTML = '<div style="color:var(--text-muted);">No hay cláusulas de préstamo pendientes.</div>'; return; }
    container.innerHTML = pending.map(c => `<div style="padding:.7rem;border:1px solid rgba(168,85,247,.4);border-radius:8px;margin-bottom:.5rem;">
      <strong>${this.escape(c.player)}</strong> · ${this.escape(c.ownerTeamName)} → ${this.escape(c.currentTeamName)}
      <span style="color:#c4b5fd;font-size:.8rem;">${this.escape(c.clauseType)} ${c.clauseAmount ? `$${c.clauseAmount}M` : ''} · vence: ${this.escape(c.expiresSeason || 'sin definir')}</span>
      <div style="margin-top:.45rem;display:flex;gap:.4rem;flex-wrap:wrap;"><button class="btn btn-success" onclick="AdminApp.updateLoanClause('${c.id}','status','executed')">Ejecutada</button><button class="btn btn-secondary" onclick="AdminApp.updateLoanClause('${c.id}','status','rejected')">Rechazada</button><button class="btn btn-danger" onclick="AdminApp.updateLoanClause('${c.id}','status','expired')">Vencida</button></div>
    </div>`).join('');
  },

  levenshtein(s1, s2) {
    const m = s1.length;
    const n = s2.length;
    const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      }
    }
    return dp[m][n];
  },

  arePlayersEquivalent(nameA, nameB) {
    if (!nameA || !nameB) return { match: false, score: 0 };

    const norm = (s) => (s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s*\([pPcC]\)\s*$/, '')
      .replace(/[^a-zA-Z0-9\s]/g, ' ')
      .trim()
      .toLowerCase();

    const cleanA = norm(nameA).replace(/\s+/g, '');
    const cleanB = norm(nameB).replace(/\s+/g, '');

    if (cleanA === cleanB) return { match: true, score: 1.0, reason: 'exact' };

    // 1. Alias / Suffix normalization (junior/jr, de/da/del/van/von/der)
    const normAliases = (str) => {
      return norm(str)
        .replace(/\bjunior\b/g, 'jr')
        .replace(/\bda\b|\bde\b|\bdel\b|\bvan\b|\bvon\b|\bder\b/g, '')
        .replace(/\s+/g, '');
    };
    if (normAliases(nameA) === normAliases(nameB)) {
      return { match: true, score: 0.98, reason: 'alias' };
    }

    // 2. Levenshtein distance on compact strings
    const dist = this.levenshtein(cleanA, cleanB);
    const maxLen = Math.max(cleanA.length, cleanB.length);
    const ratio = 1 - (dist / maxLen);

    if (dist === 1 && maxLen >= 5) {
      return { match: true, score: 0.95, reason: 'typo_1' };
    }
    if (dist === 2 && maxLen >= 7) {
      return { match: true, score: 0.88, reason: 'typo_2' };
    }
    if (dist <= 3 && maxLen >= 12 && ratio >= 0.78) {
      return { match: true, score: ratio, reason: 'typo_3' };
    }

    // 3. Token-based matching (Surname + First name initial / single surname)
    const tokensA = norm(nameA).split(/\s+/).filter(Boolean);
    const tokensB = norm(nameB).split(/\s+/).filter(Boolean);

    if (tokensA.length > 0 && tokensB.length > 0) {
      const lastA = tokensA[tokensA.length - 1];
      const lastB = tokensB[tokensB.length - 1];

      // Exact last name match with at least 4 letters
      if (lastA === lastB && lastA.length >= 4) {
        if (tokensA.length === 1 || tokensB.length === 1) {
          return { match: true, score: 0.88, reason: 'single_surname' };
        }
        const firstA = tokensA[0];
        const firstB = tokensB[0];
        if (firstA[0] === firstB[0] && (firstA.length === 1 || firstB.length === 1 || this.levenshtein(firstA, firstB) <= 2)) {
          return { match: true, score: 0.90, reason: 'initial_surname' };
        }
      }

      // Fuzzy last name (e.g. bekenbauer vs beckenbauer, mavropano vs mavropanos)
      if (lastA && lastB && this.levenshtein(lastA, lastB) <= 1 && lastA.length >= 5) {
        if (tokensA.length === 1 || tokensB.length === 1) {
          return { match: true, score: 0.86, reason: 'fuzzy_surname' };
        }
        const firstA = tokensA[0];
        const firstB = tokensB[0];
        if (this.levenshtein(firstA, firstB) <= 2) {
          return { match: true, score: 0.89, reason: 'fuzzy_full' };
        }
      }
    }

    // 4. Substring containment
    if (cleanA.includes(cleanB) || cleanB.includes(cleanA)) {
      const minLen = Math.min(cleanA.length, cleanB.length);
      if (minLen / maxLen >= 0.65 && minLen >= 6) {
        return { match: true, score: 0.82, reason: 'substring' };
      }
    }

    return { match: false, score: ratio };
  },

  findDuplicatePlayersInDb() {
    if (!this.data || !this.data.players) return [];
    const seen = {};
    const teamsMap = {};
    const activeTeamIds = new Set();
    if (this.data.teams) {
      this.data.teams.forEach(t => {
        teamsMap[t.id] = t.name;
        if (!t.hidden && t.division !== 'inactivo') {
          activeTeamIds.add(t.id);
        }
      });
    }

    // Casos autorizados por la administración que no deben disparar alertas
    const authorizedKeys = new Set(['carlespuyol', 'lewishall']);

    this.data.players.forEach(p => {
      if (p.teamId && !activeTeamIds.has(p.teamId)) return;
      const norm = this.normalizePlayerKey(p.name);
      if (!norm || norm.startsWith('reserva') || norm.includes('faltajugador') || norm.includes('pendiente') || norm === 'sinasignar') return;
      if (authorizedKeys.has(norm)) return;
      if (!seen[norm]) seen[norm] = [];
      seen[norm].push({
        id: p.id,
        name: p.name,
        position: p.position,
        teamId: p.teamId,
        teamName: teamsMap[p.teamId] || p.teamId || 'Sin Club',
        goals: p.goals || 0,
        assists: p.assists || 0,
        cardType: p.cardType || 'Normal'
      });
    });

    const duplicates = [];
    Object.keys(seen).forEach(k => {
      if (seen[k].length > 1) {
        duplicates.push({
          key: k,
          playerName: seen[k][0].name,
          count: seen[k].length,
          occurrences: seen[k]
        });
      }
    });

    return duplicates;
  },

  // El mercado se conserva localmente mientras data.js sea la fuente de verdad.
  // Nunca se usa una coincidencia aproximada para cambiar una plantilla sin revisión.
  ensureMidseasonAudit() {
    if (!this.data.midseasonMarketAudit) {
      this.data.midseasonMarketAudit = { version: 1, cuts: [], events: [], applications: [] };
    }
    return this.data.midseasonMarketAudit;
  },

  recordMidseasonEvent(type, payload = {}) {
    const audit = this.ensureMidseasonAudit();
    audit.events.push({ id: `msa_${Date.now()}_${audit.events.length + 1}`, type, at: new Date().toISOString(), ...payload });
  },

  findPlayerCandidates(name, limit = 5) {
    const candidates = (this.data.players || []).map(player => {
      const result = this.arePlayersEquivalent(player.name, name);
      return { player, score: result.score || 0, reason: result.reason || 'sin_coincidencia', match: result.match };
    }).filter(c => c.match).sort((a, b) => b.score - a.score);
    return candidates.slice(0, limit);
  },

  addMidseasonReviewItem(item) {
    const exists = this.midseason.reviewItems.some(existing =>
      existing.teamId === item.teamId && existing.entryName === item.entryName && existing.kind === item.kind && existing.status === 'open'
    );
    if (!exists) this.midseason.reviewItems.push({ id: `review_${Date.now()}_${this.midseason.reviewItems.length + 1}`, status: 'open', ...item });
  },

  resolveMidseasonReviewItem(id, action, playerId = '') {
    const item = this.midseason.reviewItems.find(x => x.id === id);
    if (!item) return;
    if (action === 'link' && !playerId) {
      this.showToast('Selecciona un jugador existente para vincular.', 'error');
      return;
    }
    item.status = 'resolved';
    item.resolution = action;
    item.playerId = playerId || null;
    item.resolvedAt = new Date().toISOString();
    const draft = this.midseason.draftRosters[item.teamId];
    if (draft) {
      const alta = (draft.altas || []).find(p => p.reviewId === id || p.name === item.entryName);
      if (alta) {
        if (action === 'link') {
          const player = (this.data.players || []).find(p => p.id === playerId);
          if (player) Object.assign(alta, { ...player, name: alta.name, position: alta.position || player.position, resolvedPlayerId: player.id });
        }
        if (action === 'create') alta.createNew = true;
        if (action === 'free' || action === 'reject') alta.excluded = true;
      }
    }
    this.recordMidseasonEvent('review_resolved', { reviewId: id, action, playerId: playerId || null });
    this.renderReviewInbox();
    this.renderMidseasonDiffCard(draft, true);
  },

  resolveMidseasonLoanOwner(id, ownerTeamId) {
    const item = this.midseason.reviewItems.find(x => x.id === id);
    if (!item || !ownerTeamId) return;
    const draft = this.midseason.draftRosters[item.teamId];
    if (draft) {
      [draft.kept || [], draft.altas || [], draft.newPlayers || []].forEach(list => list.filter(p => p.name === item.entryName).forEach(p => { p.ownerTeamId = ownerTeamId; p.isLoaned = true; }));
    }
    item.status = 'resolved'; item.resolution = 'owner_set'; item.ownerTeamId = ownerTeamId; item.resolvedAt = new Date().toISOString();
    this.recordMidseasonEvent('loan_owner_resolved', { reviewId: id, ownerTeamId });
    this.renderReviewInbox();
  },

  renderReviewInbox() {
    const container = document.getElementById('midseason-review-inbox');
    const count = document.getElementById('midseason-review-count');
    if (!container) return;
    const open = this.midseason.reviewItems.filter(item => item.status === 'open');
    if (count) count.textContent = open.length;
    if (!open.length) {
      container.innerHTML = '<div style="color:#a7f3d0;font-weight:700;">Sin casos pendientes de revisión.</div>';
      return;
    }
    container.innerHTML = open.map(item => {
      const suggested = this.findPlayerCandidates(item.entryName);
      const candidateIds = new Set(suggested.map(c => c.player.id));
      const allCandidates = suggested.concat((this.data.players || []).filter(player => !candidateIds.has(player.id)).map(player => ({ player, score: 0 })));
      const options = allCandidates.map(c => `<option value="${this.escape(c.player.id)}">${this.escape(c.player.name)} · ${this.escape((this.getTeamById(c.player.teamId) || {}).name || 'Libre')}${c.score ? ` (${Math.round(c.score * 100)}%)` : ''}</option>`).join('');
      const ownerOptions = (this.data.teams || []).map(team => `<option value="${team.id}">${this.escape(team.name)}</option>`).join('');
      return `<div style="padding:.8rem;border:1px solid rgba(245,158,11,.45);border-radius:8px;background:rgba(245,158,11,.06);margin-bottom:.65rem;">
        <div style="font-weight:800;color:#fff;">${this.escape(item.entryName)} <span style="color:#fbbf24;font-size:.78rem;">${this.escape(item.kind)}</span></div>
        <div style="font-size:.8rem;color:var(--text-muted);margin:.25rem 0 .6rem;">${this.escape(item.reason || 'Requiere una decisión manual')} · ${this.escape(item.teamName || '')}</div>
        <div style="display:flex;gap:.45rem;flex-wrap:wrap;align-items:center;">
          <select id="review-candidate-${item.id}" class="form-select" style="max-width:350px;font-size:.8rem;"><option value="">Vincular con jugador existente…</option>${options}</select>
          <button class="btn btn-secondary" onclick="AdminApp.resolveMidseasonReviewItem('${item.id}','link',document.getElementById('review-candidate-${item.id}').value)">Vincular</button>
          <button class="btn btn-secondary" onclick="AdminApp.resolveMidseasonReviewItem('${item.id}','create')">Crear jugador</button>
          <button class="btn btn-secondary" onclick="AdminApp.resolveMidseasonReviewItem('${item.id}','free')">Marcar libre</button>
          <button class="btn btn-danger" onclick="AdminApp.resolveMidseasonReviewItem('${item.id}','reject')">Excluir</button>
          ${item.kind.includes('propietario') ? `<select id="review-owner-${item.id}" class="form-select" style="max-width:230px;"><option value="">Club propietario…</option>${ownerOptions}</select><button class="btn btn-secondary" onclick="AdminApp.resolveMidseasonLoanOwner('${item.id}',document.getElementById('review-owner-${item.id}').value)">Confirmar propietario</button>` : ''}
        </div></div>`;
    }).join('');
  },

  updateMidseasonFinance(field, value) {
    const draft = this.midseason.draftRosters[this.midseason.currentTeamId];
    if (!draft) return;
    draft.finance = draft.finance || {};
    draft.finance[field] = Number(value) || 0;
    draft.finance.touched = true;
    this.renderMidseasonFinance(draft);
  },

  parseMidseasonFinanceReport() {
    const draft = this.midseason.draftRosters[this.midseason.currentTeamId];
    if (!draft) return;
    const text = document.getElementById('midseason-finance-report')?.value || '';
    const result = document.getElementById('midseason-finance-report-result');
    const lines = text.replace(/\\\s*\r?\n/g, '\n').split(/\r?\n/);
    const labels = [
      ['initial', /^saldo antes de mercado\s*:\s*(\d+(?:[.,]\d+)?)\s*m?\s*$/i],
      ['income', /^ingresos totales\s*:\s*(\d+(?:[.,]\d+)?)\s*m?\s*$/i],
      ['expenses', /^gastos totales\s*:\s*(\d+(?:[.,]\d+)?)\s*m?\s*$/i],
      ['reportedFinal', /^saldo declarado\s*:\s*(\d+(?:[.,]\d+)?)\s*m?\s*$/i]
    ];
    const parsed = {};
    const loans = [];
    const errors = [];
    lines.forEach((raw, index) => {
      const line = raw.replace(/\*\*/g, '').replace(/\\\s*$/, '').trim();
      if (!line || /^pr[eé]stamos\s*:\s*(?:0\s*m?|ninguno|sin pr[eé]stamos)?\s*$/i.test(line)) return;
      const label = labels.find(([, pattern]) => pattern.test(line));
      if (label) {
        if (parsed[label[0]] !== undefined) errors.push(`Línea ${index + 1}: campo repetido.`);
        parsed[label[0]] = Number(line.match(label[1])[1].replace(',', '.'));
        return;
      }
      const incoming = line.match(/^<---\s+(.+?)\s+\(([^)]+)\)(.*)$/);
      const outgoing = line.match(/^(.+?)\s+\(([^)]+)\)\s*--->(.*)$/);
      if (incoming || outgoing) {
        const match = incoming || outgoing;
        loans.push({ direction: incoming ? 'incoming' : 'outgoing', player: match[1].trim(), otherClub: match[2].trim(), notes: match[3].trim(), rawLine: raw, line: index + 1 });
      } else errors.push(`Línea ${index + 1}: formato no reconocido: ${line}`);
    });
    labels.forEach(([field]) => { if (parsed[field] === undefined) errors.push(`Falta ${field}.`); });
    if (parsed.initial !== undefined && Math.abs(parsed.initial - draft.originalBudget) > 0.001) errors.push(`Saldo inicial declarado: ${parsed.initial}M; presupuesto guardado del club: ${draft.originalBudget}M. Revisa si seleccionaste el club correcto o corrige el reporte.`);
    if (labels.every(([field]) => parsed[field] !== undefined) && Math.abs(parsed.initial + parsed.income - parsed.expenses - parsed.reportedFinal) > 0.001) errors.push(`El saldo calculado es ${parsed.initial + parsed.income - parsed.expenses}M y el declarado es ${parsed.reportedFinal}M.`);
    if (errors.length) {
      if (result) { result.textContent = errors.join(' · '); result.style.color = '#f87171'; }
      return;
    }
    draft.finance = { ...draft.finance, ...parsed, touched: true };
    draft.financeReport = text;
    draft.loanDeclarations = loans;
    ['initial', 'income', 'expenses', 'reportedFinal'].forEach(field => { const input = document.getElementById(`midseason-finance-${field}`); if (input) input.value = parsed[field]; });
    this.renderMidseasonFinance(draft);
    if (result) { result.textContent = `Reporte válido · ${loans.length} préstamo(s) declarado(s). Guarda el progreso del club.`; result.style.color = '#34d399'; }
  },

  renderMidseasonFinance(draft) {
    const finance = draft && draft.finance;
    const summary = document.getElementById('midseason-finance-summary');
    if (!finance || !summary) return;
    const calculated = Number(finance.initial || 0) + Number(finance.income || 0) - Number(finance.expenses || 0);
    const difference = Number(finance.reportedFinal || 0) - calculated;
    summary.textContent = `Calculado: $${calculated.toLocaleString()}M · Declarado: $${Number(finance.reportedFinal || 0).toLocaleString()}M · Diferencia: $${difference.toLocaleString()}M`;
    summary.style.color = difference === 0 ? '#34d399' : '#f87171';
  },

  getMidseasonTransferNet(teamId) {
    return (this.midseason.detectedDeals || []).reduce((total, deal) => {
      const price = Number(deal.price || 0);
      if (deal.toTeamId === teamId) total -= price;
      if (deal.fromTeamId === teamId) total += price;
      return total;
    }, 0);
  },

  validateMidseasonMarket() {
    const errors = [];
    const pendingCases = (this.midseason.marketCases || []).filter(record => record.pending && record.pending.length);
    if (pendingCases.length) errors.push(`${pendingCases.length} expediente(s) con datos pendientes.`);
    const open = this.midseason.reviewItems.filter(item => item.status === 'open');
    if (open.length) errors.push(`${open.length} caso(s) pendiente(s) en la bandeja de revisión.`);
    (this.midseason.detectedDeals || []).filter(deal => deal.type === 'Prestamo').forEach(deal => {
      if (!deal.ownerTeamId) errors.push(`${deal.player}: falta identificar el club propietario del préstamo.`);
      const clause = deal.loanClause || {};
      if (clause.type && clause.type !== 'none' && !clause.expiresSeason) errors.push(`${deal.player}: una cláusula de compra requiere temporada de vencimiento.`);
      if (clause.type && clause.type !== 'none' && !clause.decisionTeamId) errors.push(`${deal.player}: falta definir quién decide la cláusula.`);
    });
    (this.data.teams || []).forEach(team => {
      const draft = this.midseason.draftRosters[team.id];
      if (!draft || draft.status === 'pending') errors.push(`${team.name}: falta confirmar la plantilla.`);
      const finance = draft && draft.finance;
      if (!finance || !finance.touched) errors.push(`${team.name}: falta confirmar el desglose financiero.`);
      else {
        const expected = Number(finance.initial || 0) + Number(finance.income || 0) - Number(finance.expenses || 0) + this.getMidseasonTransferNet(team.id);
        if (Number(finance.reportedFinal || 0) !== expected) errors.push(`${team.name}: el saldo financiero no cuadra ($${expected}M calculado).`);
      }
    });
    const finalPlayers = [];
    Object.values(this.midseason.draftRosters).forEach(draft => (draft.newPlayers || []).filter(p => !p.excluded).forEach(p => finalPlayers.push({ name: p.name, teamName: draft.teamName })));
    const duplicateKeys = new Map();
    finalPlayers.forEach(p => { const key = this.normalizePlayerKey(p.name); duplicateKeys.set(key, (duplicateKeys.get(key) || 0) + 1); });
    const duplicates = [...duplicateKeys.entries()].filter(([, amount]) => amount > 1);
    if (duplicates.length) errors.push(`Persisten ${duplicates.length} jugador(es) duplicado(s) entre plantillas.`);
    return errors;
  },

  detectCurrentDuplicates(showAlert = false) {
    const dups = this.findDuplicatePlayersInDb();
    const alertBox = document.getElementById('midseason-duplicate-alert');
    const alertTitle = document.getElementById('midseason-duplicate-alert-title');
    const alertDesc = document.getElementById('midseason-duplicate-alert-desc');

    if (alertBox) {
      if (dups.length > 0) {
        alertBox.style.display = 'block';
        if (alertTitle) alertTitle.textContent = `⚠️ Se detectaron ${dups.length} jugadores duplicados en la base de datos actual`;
        if (alertDesc) alertDesc.textContent = dups.map(d => `${d.playerName} (${d.occurrences.map(o => o.teamName).join(' y ')})`).join(' • ');
      } else {
        alertBox.style.display = 'none';
      }
    }

    if (showAlert) {
      if (dups.length > 0) {
        this.showDuplicatesModal();
        this.showToast(`Auditoría: ${dups.length} jugadores duplicados encontrados.`, 'error');
      } else {
        this.showToast('¡Felicidades! 0 jugadores duplicados en toda la liga.', 'success');
      }
    }

    return dups;
  },

  showDuplicatesModal() {
    const dups = this.findDuplicatePlayersInDb();
    const list = document.getElementById('duplicates-modal-list');
    if (!list) return;

    if (dups.length === 0) {
      list.innerHTML = `<div style="text-align: center; color: #10b981; padding: 2rem; font-weight: 700;"><i class="fa-solid fa-check-circle" style="font-size: 2rem; margin-bottom: 0.5rem; display: block;"></i> No hay jugadores duplicados en la base de datos.</div>`;
    } else {
      list.innerHTML = dups.map(d => `
        <div style="background: rgba(239, 68, 68, 0.08); border: 1px solid rgba(239, 68, 68, 0.3); border-radius: 8px; padding: 1rem;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
            <h4 style="color: #fff; font-size: 1rem; font-weight: 800;">
              ${this.escape(d.playerName)} <span class="badge" style="background: rgba(239,68,68,0.2); color: #f87171;">${d.count} clubes</span>
            </h4>
          </div>
          <p style="color: var(--text-muted); font-size: 0.8rem; margin-bottom: 0.6rem;">Elige en cuál club debe permanecer el jugador (se unificará eliminando la copia del otro club):</p>
          <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
            ${d.occurrences.map(occ => `
              <button class="btn btn-secondary" style="font-size: 0.82rem; padding: 0.4rem 0.75rem; border-color: #10b981;" onclick="AdminApp.resolveDuplicateDirect('${this.escape(d.key)}', '${occ.teamId}')">
                <i class="fa-solid fa-check" style="color: #10b981;"></i> Dejar en <strong>${this.escape(occ.teamName)}</strong> (${occ.position})
              </button>
            `).join('')}
          </div>
        </div>
      `).join('');
    }

    const modal = document.getElementById('modal-duplicates');
    if (modal) modal.style.display = 'flex';
  },

  closeDuplicatesModal() {
    const modal = document.getElementById('modal-duplicates');
    if (modal) modal.style.display = 'none';
  },

  async resolveDuplicateDirect(normKey, keepTeamId) {
    if (!this.data || !this.data.players) return;
    const targetKey = normKey.toLowerCase();
    
    // Find main player in keepTeamId
    let keptPlayer = null;
    const toRemoveIds = [];

    this.data.players.forEach(p => {
      if (this.normalizePlayerKey(p.name) === targetKey) {
        if (p.teamId === keepTeamId && !keptPlayer) {
          keptPlayer = p;
        } else {
          // Accumulate any goals/assists that might have been recorded on the duplicate
          if (keptPlayer) {
            keptPlayer.goals = (keptPlayer.goals || 0) + (p.goals || 0);
            keptPlayer.assists = (keptPlayer.assists || 0) + (p.assists || 0);
            keptPlayer.goals_liga = (keptPlayer.goals_liga || 0) + (p.goals_liga || 0);
            keptPlayer.assists_liga = (keptPlayer.assists_liga || 0) + (p.assists_liga || 0);
          }
          toRemoveIds.push(p.id);
        }
      }
    });

    if (toRemoveIds.length > 0) {
      this.data.players = this.data.players.filter(p => !toRemoveIds.includes(p.id));
      this.markDirty();
      await this.saveData(true);
      this.renderTeamsView();
      this.detectCurrentDuplicates();
      this.showDuplicatesModal();
      this.showToast(`Duplicado de "${keptPlayer ? keptPlayer.name : normKey}" resuelto con éxito.`, 'success');
    }
  },

  initMidseasonMarketView() {
    if (!this.data || !this.data.teams) return;
    this.ensureMidseasonAudit();
    if (this.midseason.hydratedData !== this.data) {
      this.midseason.hydratedData = this.data;
      this.midseason.draftRosters = {};
      const stored = this.data.midseasonMarketState;
      if (stored && stored.version === 1 && stored.clubs) {
        this.data.teams.forEach(team => {
          const saved = stored.clubs[team.id];
          if (saved && saved.teamId === team.id && saved.season === this.data.season && Array.isArray(saved.originalPlayers) && saved.originalBudget !== undefined && saved.originalBudgetDetails !== undefined) {
            this.midseason.draftRosters[team.id] = JSON.parse(JSON.stringify(saved));
          }
        });
      }
      this.data.teams.forEach(team => {
        if (this.midseason.draftRosters[team.id]) return;
        const teamPlayers = this.data.players.filter(p => p.teamId === team.id);
        const budget = (this.data.teamBudgets || {})[team.id] || team.budgetDetails || {};
        const initial = Number(Number.isFinite(team.budget) ? team.budget / 1000000 : (budget.presupuestoFinal ?? 0));
        this.midseason.draftRosters[team.id] = {
          teamId: team.id,
          teamName: team.name,
          season: this.data.season,
          stage: 1,
          originalBudget: initial,
          originalBudgetDetails: JSON.parse(JSON.stringify(budget)),
          status: 'pending', // 'pending' | 'unchanged' | 'modified'
          originalPlayers: teamPlayers.map(p => ({ ...p })),
          newPlayers: teamPlayers.map(p => ({ ...p })),
          rawText: '',
          altas: [],
          bajas: [],
          kept: teamPlayers.map(p => ({ ...p })),
          finance: { initial, income: 0, expenses: 0, reportedFinal: initial, touched: false }
        };
      });
    }

    // Set first team if none
    if (!this.midseason.currentTeamId && this.data.teams.length > 0) {
      this.midseason.currentTeamId = this.data.teams[0].id;
    }

    this.renderMidseasonClubSelectors();
    this.detectCurrentDuplicates();
    const selectedDraft = this.midseason.draftRosters[this.midseason.currentTeamId];
    this.setMidseasonStep(selectedDraft && selectedDraft.stage < 4 ? Math.min(selectedDraft.stage, 3) : 1);
    this.renderCurrentMidseasonTeam();
  },

  async persistMidseasonDraft(teamId, retried = false) {
    const draft = this.midseason.draftRosters[teamId];
    if (!draft || this.providerMode !== 'legacy') {
      this.showToast('El guardado local requiere el proveedor data.js.', 'error');
      return false;
    }
    const snapshot = JSON.parse(JSON.stringify({ ...draft, season: this.data.season, updatedAt: new Date().toISOString() }));
    try {
      const base = await this.getApiBase();
      const response = await fetch(`${base}/api/market/draft`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ teamId, draft: snapshot }) });
      const result = await response.json();
      if (!response.ok && !retried && result.error?.includes('La copia original no coincide con los datos actuales')) {
        const freshResponse = await fetch(`${base}/api/data?_t=${Date.now()}`, { cache: 'no-store' });
        if (!freshResponse.ok) throw new Error('No se pudieron recargar los datos actuales del club.');
        const fresh = await freshResponse.json();
        if (fresh.midseasonMarketState?.clubs?.[teamId]) throw new Error('Otro borrador de este club ya fue guardado. Recarga la página para revisarlo.');
        const currentTeam = (fresh.teams || []).find(team => team.id === teamId);
        if (!currentTeam) throw new Error('El club ya no existe en los datos actuales.');
        const currentPlayers = (fresh.players || []).filter(player => player.teamId === teamId);
        const currentBudgetDetails = (fresh.teamBudgets || {})[teamId] || currentTeam.budgetDetails || {};
        const currentBudget = Number(Number.isFinite(currentTeam.budget) ? currentTeam.budget / 1000000 : (currentBudgetDetails.presupuestoFinal ?? 0));
        this.data.players = fresh.players;
        this.data.teams = fresh.teams;
        this.data.teamBudgets = fresh.teamBudgets;
        this.data.midseasonMarketState = fresh.midseasonMarketState;
        const oldBudget = draft.originalBudget;
        draft.originalPlayers = JSON.parse(JSON.stringify(currentPlayers));
        draft.originalBudget = currentBudget;
        draft.originalBudgetDetails = JSON.parse(JSON.stringify(currentBudgetDetails));
        if (oldBudget !== currentBudget) draft.finance = { initial: currentBudget, income: 0, expenses: 0, reportedFinal: currentBudget, touched: false };
        if (draft.status === 'modified') {
          if (!this.analyzeCurrentClubChanges()) return false;
        } else if (draft.status === 'unchanged') {
          draft.newPlayers = currentPlayers.map(player => ({ ...player }));
          draft.kept = draft.newPlayers.map(player => ({ ...player }));
          draft.altas = [];
          draft.bajas = [];
        } else {
          draft.newPlayers = currentPlayers.map(player => ({ ...player }));
          draft.kept = draft.newPlayers.map(player => ({ ...player }));
        }
        const persisted = await this.persistMidseasonDraft(teamId, true);
        if (persisted) this.showToast('Plantilla de referencia actualizada y borrador guardado.', 'success');
        return persisted;
      }
      if (!response.ok || !result.success) throw new Error(result.error || `HTTP ${response.status}`);
      this.data.midseasonMarketState = this.data.midseasonMarketState || { version: 1, clubs: {} };
      this.data.midseasonMarketState.clubs[teamId] = snapshot;
      draft.updatedAt = snapshot.updatedAt;
      return true;
    } catch (error) {
      this.showToast(`No se guardó el borrador de ${draft.teamName}: ${error.message}`, 'error');
      return false;
    }
  },

  async rebaseCurrentClubBudget() {
    const teamId = this.midseason.currentTeamId;
    const report = document.getElementById('midseason-finance-report')?.value || '';
    try {
      const base = await this.getApiBase();
      const response = await fetch(`${base}/api/market/rebase-budget`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ teamId }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || `HTTP ${response.status}`);
      this.midseason.draftRosters[teamId] = result.draft;
      this.midseason.draftRosters[teamId].financeReport = report || result.draft.financeReport || '';
      this.data.midseasonMarketState.clubs[teamId] = result.draft;
      this.renderCurrentMidseasonTeam();
      this.showToast('Saldo inicial sincronizado con el presupuesto público. Interpreta de nuevo el reporte.', 'success');
    } catch (error) { this.showToast(`No se pudo sincronizar: ${error.message}`, 'error'); }
  },

  setMidseasonStep(stepNum) {
    this.midseason.step = stepNum;

    // Update buttons
    const s1Btn = document.getElementById('midseason-nav-step-1');
    const s2Btn = document.getElementById('midseason-nav-step-2');
    const s3Btn = document.getElementById('midseason-nav-step-3');

    [s1Btn, s2Btn, s3Btn].forEach((btn, idx) => {
      if (!btn) return;
      btn.classList.toggle('active', (idx + 1) === stepNum);
      btn.classList.toggle('completed', (idx + 1) < stepNum);
    });

    const c1 = document.getElementById('midseason-step-1-container');
    const c2 = document.getElementById('midseason-step-2-container');
    const c3 = document.getElementById('midseason-step-3-container');

    if (c1) c1.style.display = stepNum === 1 ? 'block' : 'none';
    if (c2) c2.style.display = stepNum === 2 ? 'block' : 'none';
    if (c3) c3.style.display = stepNum === 3 ? 'block' : 'none';

    if (stepNum === 3) {
      this.renderActiveLoansReport();
      this.renderLoanClauses();
      this.renderMarketReserve();
    }
  },

  renderMarketReserve() {
    const container = document.getElementById('midseason-market-reserve');
    if (!container) return;
    container.replaceChildren();
    const items = this.data.marketReserve || [];
    if (!items.length) { container.textContent = 'Sin registros pendientes.'; return; }
    items.forEach(item => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:.5rem;align-items:center;flex-wrap:wrap;padding:.5rem;border-bottom:1px solid var(--border-color)';
      const label = document.createElement('span'); label.textContent = `${item.player || 'Jugador'} · ${item.reason || ''} · ${item.otherClub || item.fromTeamId || ''}`; row.appendChild(label);
      const status = document.createElement('select'); status.className = 'form-select';
      [['pending', 'Pendiente'], ['possible', 'Posible coincidencia'], ['conflict', 'Conflicto'], ['conciliated', 'Conciliado'], ['resolved', 'Resuelto manualmente'], ['discarded', 'Descartado']].forEach(([value, name]) => { const option = document.createElement('option'); option.value = value; option.textContent = name; option.selected = item.status === value; status.appendChild(option); });
      row.appendChild(status);
      const notes = document.createElement('input'); notes.className = 'form-control'; notes.placeholder = 'Notas de conciliación'; notes.value = item.notes || ''; row.appendChild(notes);
      const save = document.createElement('button'); save.className = 'btn btn-secondary'; save.textContent = 'Guardar';
      save.onclick = () => this.updateMarketReserve(item.id, status.value, notes.value); row.appendChild(save);
      container.appendChild(row);
    });
  },

  async updateMarketReserve(id, status, notes) {
    try {
      const base = await this.getApiBase();
      const response = await fetch(`${base}/api/market/reserve`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, status, notes }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || `HTTP ${response.status}`);
      this.data.marketReserve = result.data.marketReserve;
      this.data.midseasonMarketAudit = result.data.midseasonMarketAudit;
      this.renderMarketReserve();
      this.showToast('Reserva actualizada.', 'success');
    } catch (error) { this.showToast(`No se guardó la reserva: ${error.message}`, 'error'); }
  },

  renderMidseasonClubSelectors() {
    const sel = document.getElementById('midseason-team-select');
    const pills = document.getElementById('midseason-clubs-pills');
    if (!sel || !pills || !this.data || !this.data.teams) return;

    let confirmedCount = 0;
    const totalTeams = this.data.teams.length;

    sel.innerHTML = this.data.teams.map(t => {
      const draft = this.midseason.draftRosters[t.id];
      const status = draft ? draft.status : 'pending';
      let icon = '⚪';
      if (status === 'unchanged') icon = '🟢';
      else if (status === 'modified') icon = '🔄';
      else if (status === 'finished') { icon = '✅'; confirmedCount++; }
      const stageLabel = draft && draft.updatedAt ? (status === 'finished' ? 'Finalizado' : status === 'unchanged' ? 'No modificar' : `Etapa ${draft.stage || 1}`) : 'Sin iniciar';
      return `<option value="${t.id}" ${t.id === this.midseason.currentTeamId ? 'selected' : ''}>${icon} ${this.escape(t.name)} · ${stageLabel}</option>`;
    }).join('');

    pills.innerHTML = this.data.teams.map(t => {
      const draft = this.midseason.draftRosters[t.id];
      const status = draft ? draft.status : 'pending';
      const isActive = t.id === this.midseason.currentTeamId;
      let extraClass = '';
      if (status === 'unchanged' || status === 'finished') extraClass = 'status-done';
      else if (status === 'modified') extraClass = 'status-modified';
      if (isActive) extraClass += ' active';

      let shortLabel = t.shortName || t.name;
      if (shortLabel.length > 15) shortLabel = shortLabel.substring(0, 14) + '…';

      return `<button class="club-nav-pill ${extraClass}" onclick="AdminApp.onMidseasonTeamSelected('${t.id}')">${shortLabel}</button>`;
    }).join('');

    const progText = document.getElementById('midseason-progress-text');
    if (progText) progText.textContent = `${confirmedCount} / ${totalTeams} confirmados`;

    const summaryLine = document.getElementById('midseason-summary-line');
    if (summaryLine) {
      let totalBajas = 0;
      Object.values(this.midseason.draftRosters).forEach(d => {
        if (d.bajas) totalBajas += d.bajas.length;
      });
      summaryLine.textContent = `Clubes confirmados: ${confirmedCount} de ${totalTeams} | Jugadores en Reserva de Mercado: ${totalBajas}`;
    }
  },

  onMidseasonTeamSelected(teamId) {
    this.midseason.currentTeamId = teamId;
    const draft = this.midseason.draftRosters[teamId];
    this.setMidseasonStep(draft && draft.stage < 4 ? Math.min(draft.stage, 3) : 1);
    this.renderMidseasonClubSelectors();
    this.renderCurrentMidseasonTeam();
    if (this.midseason.step === 2) this.renderMarketCases();
  },

  navigateMidseasonClub(delta) {
    if (!this.data || !this.data.teams) return;
    const currentIdx = this.data.teams.findIndex(t => t.id === this.midseason.currentTeamId);
    let nextIdx = currentIdx + delta;
    if (nextIdx < 0) nextIdx = this.data.teams.length - 1;
    if (nextIdx >= this.data.teams.length) nextIdx = 0;
    this.onMidseasonTeamSelected(this.data.teams[nextIdx].id);
  },

  renderCurrentMidseasonTeam() {
    const teamId = this.midseason.currentTeamId;
    const team = this.getTeamById(teamId);
    if (!team) return;

    const draft = this.midseason.draftRosters[teamId];
    const publicBudget = Number.isFinite(team.budget) ? team.budget / 1000000 : Number((this.data.teamBudgets || {})[teamId]?.presupuestoFinal);
    const budgetNotice = document.getElementById('midseason-budget-source-notice');
    const rebaseButton = document.getElementById('midseason-rebase-budget-btn');
    if (budgetNotice) budgetNotice.textContent = `Presupuesto público del club: ${publicBudget}M · saldo inicial del borrador: ${draft.originalBudget}M.`;
    if (rebaseButton) rebaseButton.style.display = Number.isFinite(publicBudget) && Math.abs(publicBudget - draft.originalBudget) > 0.001 && draft.status !== 'finished' ? 'inline-flex' : 'none';
    const progressBtn = document.getElementById('midseason-save-progress-btn');
    if (progressBtn) progressBtn.innerHTML = `<i class="fa-solid fa-floppy-disk"></i> ${draft.updatedAt ? 'Guardar progreso' : 'Iniciar actualización'}`;

    // Info header
    const nameEl = document.getElementById('midseason-club-name');
    const divEl = document.getElementById('midseason-club-division');
    const logoEl = document.getElementById('midseason-club-logo');
    const badgeEl = document.getElementById('midseason-current-club-badge');

    if (nameEl) nameEl.textContent = team.name;
    if (divEl) divEl.textContent = `División ${(team.division || 'ORO').toUpperCase()} • DT: ${team.dt || 'Sin DT'}`;
    if (logoEl) logoEl.src = team.logo || 'Imagenes/placeholder.png';

    if (badgeEl) {
      if (draft.status === 'finished') {
        badgeEl.textContent = '✅ Corte finalizado';
        badgeEl.style.background = 'rgba(16, 185, 129, 0.15)';
        badgeEl.style.color = '#10b981';
      } else if (draft.status === 'unchanged') {
        badgeEl.textContent = '🟢 No modificar';
        badgeEl.style.background = 'rgba(16, 185, 129, 0.15)';
        badgeEl.style.color = '#10b981';
      } else if (draft.status === 'modified') {
        badgeEl.textContent = `🔄 Con Cambios (+${draft.altas.length} / -${draft.bajas.length})`;
        badgeEl.style.background = 'rgba(59, 130, 246, 0.15)';
        badgeEl.style.color = '#60a5fa';
      } else {
        badgeEl.textContent = draft.updatedAt ? `⚪ Borrador · etapa ${draft.stage || 1}` : '⚪ Sin iniciar';
        badgeEl.style.background = 'rgba(255, 255, 255, 0.08)';
        badgeEl.style.color = 'var(--text-secondary)';
      }
    }

    // Render current roster
    const currentListEl = document.getElementById('midseason-current-players-list');
    const currentCountEl = document.getElementById('midseason-current-count');
    const originalPlayers = draft.originalPlayers || [];

    if (currentCountEl) currentCountEl.textContent = `${originalPlayers.length} jugadores`;

    if (currentListEl) {
      currentListEl.innerHTML = originalPlayers.map((p, idx) => `
        <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.35rem 0.5rem; background: rgba(255,255,255,0.03); border-radius: 4px; font-size: 0.85rem;">
          <div style="display: flex; align-items: center; gap: 0.5rem;">
            <span style="color: var(--text-muted); font-size: 0.75rem; width: 20px;">${idx + 1}</span>
            <span class="pos-badge pos-${p.position || 'MC'}" style="font-size: 0.72rem; padding: 0.1rem 0.4rem;">${p.position || 'MC'}</span>
            <span style="color: #fff; font-weight: 700;">${this.escape(p.name)}</span>
          </div>
          <span style="color: var(--text-muted); font-size: 0.75rem;">${p.goals || 0}G / ${p.assists || 0}A</span>
        </div>
      `).join('');
    }

    // Set textarea content
    const textarea = document.getElementById('midseason-plaintext-input');
    if (textarea) {
      if (draft.rawText) {
        textarea.value = draft.rawText;
      } else if (draft.status === 'unchanged') {
        textarea.value = originalPlayers.map(p => `${p.position || 'MC'} ${p.name}`).join('\n');
      } else {
        textarea.value = '';
      }
      this.onMidseasonInputChanged();
    }
    ['initial', 'income', 'expenses', 'reportedFinal'].forEach(field => {
      const input = document.getElementById(`midseason-finance-${field}`);
      if (input) input.value = draft.finance ? (draft.finance[field] || 0) : 0;
    });
    const report = document.getElementById('midseason-finance-report');
    if (report) report.value = draft.financeReport || '';
    this.renderMidseasonFinance(draft);

    // Render diff card if modified
    this.renderMidseasonDiffCard(draft);
  },

  copyCurrentRosterToNew() {
    const draft = this.midseason.draftRosters[this.midseason.currentTeamId];
    if (!draft || !draft.originalPlayers) return;

    const formatted = draft.originalPlayers.map(p => `${p.position || 'MC'} ${p.name}`).join('\n');
    const textarea = document.getElementById('midseason-plaintext-input');
    if (textarea) {
      textarea.value = formatted;
      this.onMidseasonInputChanged();
      this.showToast('Plantilla actual copiada al editor. Ahora puedes modificar las altas y bajas.', 'info');
    }
  },

  async saveMidseasonProgress() {
    const draft = this.midseason.draftRosters[this.midseason.currentTeamId];
    if (!draft) return;
    draft.rawText = document.getElementById('midseason-plaintext-input')?.value || '';
    draft.financeReport = document.getElementById('midseason-finance-report')?.value || '';
    draft.status = 'pending';
    draft.stage = 1;
    if (!await this.persistMidseasonDraft(draft.teamId)) return;
    this.renderMidseasonClubSelectors();
    this.showToast(`Progreso de ${draft.teamName} guardado.`, 'success');
  },

  onMidseasonInputChanged() {
    const text = document.getElementById('midseason-plaintext-input')?.value || '';
    const badge = document.getElementById('midseason-new-count-badge');
    if (!badge) return;

    const lines = text.split(/\r?\n/)
      .map(l => l.trim())
      .filter(l => l.length > 0 && !l.startsWith('##') && !l.startsWith('---'));

    const ptCount = lines.filter(l => /^(PT|POR|PO|GK)[\s:\-]|[\(\[]\s*(PT|POR|PO|GK)\s*[\)\]]$/i.test(l)).length;

    badge.textContent = `${lines.length} jugadores (${ptCount} PT)`;
    if (lines.length > 0) {
      badge.style.background = 'rgba(16, 185, 129, 0.15)';
      badge.style.borderColor = '#10b981';
      badge.style.color = '#10b981';
    } else {
      badge.style.background = 'rgba(245, 158, 11, 0.15)';
      badge.style.borderColor = 'rgba(245, 158, 11, 0.4)';
      badge.style.color = '#f59e0b';
    }
  },

  async markCurrentClubUnchanged() {
    const teamId = this.midseason.currentTeamId;
    const team = this.getTeamById(teamId);
    if (!team) return;

    const draft = this.midseason.draftRosters[teamId];
    const previous = JSON.parse(JSON.stringify(draft));
    draft.status = 'unchanged';
    draft.newPlayers = draft.originalPlayers.map(p => ({ ...p }));
    draft.rawText = draft.originalPlayers.map(p => `${p.position || 'MC'} ${p.name}`).join('\n');
    draft.altas = [];
    draft.bajas = [];
    draft.kept = draft.originalPlayers.map(p => ({ ...p }));
    draft.finance = { initial: draft.originalBudget, income: 0, expenses: 0, reportedFinal: draft.originalBudget, touched: false };
    draft.stage = 4;
    if (!await this.persistMidseasonDraft(teamId)) { this.midseason.draftRosters[teamId] = previous; return; }
    this.recordMidseasonEvent('roster_confirmed_unchanged', { teamId, teamName: team.name });

    this.renderMidseasonClubSelectors();
    this.renderCurrentMidseasonTeam();
    this.showToast(`Plantilla de "${team.name}" confirmada SIN CAMBIOS.`, 'success');

    // Auto advance to next pending club if available
    setTimeout(() => {
      const nextPending = this.data.teams.find(t => this.midseason.draftRosters[t.id]?.status === 'pending');
      if (nextPending) {
        this.onMidseasonTeamSelected(nextPending.id);
      }
    }, 300);
  },

  parseMidseasonPlaintext(text) {
    const parsed = [];
    const lines = text.split(/\r?\n/)
      .map(l => l.trim())
      .filter(l => l.length > 0 && !l.startsWith('##') && !l.startsWith('---'));

    const posStartRegex = /^(PT|POR|PO|GK|CT|CB|DFC|DF|LD|RB|LI|LB|MCD|DMF|DM|CD|MC|CMF|CM|MD|RMF|RM|MI|LMF|LM|ID|II|MP|MO|AMF|CAM|AM|EXD|ED|RWF|RW|EXI|EI|LWF|LW|SD|SS|DC|CF|ST|DL)[\s:\-]+(.+)$/i;
    const posEndRegex = /^(.+?)\s*[\(\[]\s*(PT|POR|PO|GK|CT|CB|DFC|DF|LD|RB|LI|LB|MCD|DMF|DM|CD|MC|CMF|CM|MD|RMF|RM|MI|LMF|LM|ID|II|MP|MO|AMF|CAM|AM|EXD|ED|RWF|RW|EXI|EI|LWF|LW|SD|SS|DC|CF|ST|DL)\s*[\)\]]$/i;

    lines.forEach(line => {
      let pos = 'MC';
      let name = line;
      let parserAmbiguous = false;

      const mStart = line.match(posStartRegex);
      if (mStart) {
        const proposedName = mStart[2].trim();
        // No recortar nombres como "MI Kel…": un prefijo sólo es posición si deja
        // un nombre claramente utilizable (varias palabras o al menos cinco letras).
        if (proposedName.split(/\s+/).length > 1 || proposedName.length >= 5) {
          pos = this.normalizePosition(mStart[1]);
          name = proposedName;
        } else parserAmbiguous = true;
      } else {
        const mEnd = line.match(posEndRegex);
        if (mEnd) {
          name = mEnd[1].trim();
          pos = this.normalizePosition(mEnd[2]);
        }
      }

      name = name.replace(/^[\s\-\*\•\d\.\)]+/, '').trim();
      if (name) {
        const isLoaned = this.isLoanMarker(name);
        parsed.push({ rawLine: line, name: this.stripLoanMarker(name), position: pos, isLoaned, parserSuspicious: name.length < 4, parserAmbiguous });
      }
    });

    return parsed;
  },

  getGlobalExactCandidates(name) {
    const key = this.normalizePlayerKey(name);
    return (this.data.players || []).filter(player => this.normalizePlayerKey(player.name) === key);
  },

  caseKeyForEntry(entry, candidates) {
    return candidates.length === 1 ? `player:${candidates[0].id}` : `name:${this.normalizePlayerKey(entry.name)}`;
  },

  buildMarketCases() {
    const cases = new Map();
    const referencedPlayers = new Set();
    (this.data.teams || []).forEach(team => {
      const draft = this.midseason.draftRosters[team.id];
      if (!draft || draft.status !== 'modified') return;
      (draft && draft.newPlayers || []).filter(player => !player.excluded).forEach(entry => {
        const exact = this.getGlobalExactCandidates(entry.name);
        const key = this.caseKeyForEntry(entry, exact);
        let record = cases.get(key);
        if (!record) {
          const player = exact.length === 1 ? exact[0] : null;
          record = {
            id: `case_${key.replace(/[^a-zA-Z0-9:_-]/g, '_')}`,
            key, rawLines: [], name: entry.name, position: entry.position, playerId: player ? player.id : null,
            candidate: player || null, confidence: player ? 'exacta' : (exact.length > 1 ? 'múltiple' : 'sin coincidencia'),
            evidence: player ? 'Nombre normalizado único en toda la liga.' : (exact.length > 1 ? 'Hay más de una identidad con el mismo nombre.' : 'No existe una identidad exacta.'),
            previousTeamId: player ? player.teamId : null, ownerTeamId: player ? this.getPlayerOwnerTeamId(player) : '',
            destinationTeamIds: [], occurrences: [], classification: 'alta_libre', pending: [], loanClause: null, decisions: []
          };
          cases.set(key, record);
        }
        record.rawLines.push(entry.rawLine || entry.name);
        record.destinationTeamIds.push(team.id);
        record.occurrences.push({ teamId: team.id, entry, draft });
        if (record.playerId) { entry.resolvedPlayerId = record.playerId; referencedPlayers.add(record.playerId); }
        if (entry.parserSuspicious) record.pending.push('Revisar formato: el nombre parece demasiado corto tras analizar posición.');
        if (entry.parserAmbiguous) record.pending.push('Prefijo de posición ambiguo: se conservó la línea original sin recortar el nombre.');
        if (exact.length > 1) record.pending.push('Identidad duplicada: selecciona el jugador correcto.');
        if (!exact.length) {
          const fuzzy = this.findPlayerCandidates(entry.name);
          if (fuzzy.length) { record.confidence = 'aproximada'; record.evidence = `Candidato: ${fuzzy[0].player.name} (${Math.round(fuzzy[0].score * 100)}%).`; record.pending.push('Confirma la identidad aproximada o crea un jugador.'); }
          else record.pending.push('Crea el jugador o marca la entrada como libre/excluida.');
        }
      });
    });
    cases.forEach(record => {
      record.destinationTeamIds = [...new Set(record.destinationTeamIds)];
      const destination = record.destinationTeamIds[0] || null;
      if (record.destinationTeamIds.length > 1) record.pending.push('El jugador aparece en más de una plantilla final.');
      const hasLoanMarker = record.occurrences.some(o => o.entry.isLoaned);
      if (record.playerId && record.previousTeamId === destination && !hasLoanMarker) record.classification = 'permanece';
      else if (hasLoanMarker || (record.candidate && record.candidate.isLoaned)) {
        record.classification = 'prestamo';
        if (!record.ownerTeamId) record.pending.push('Selecciona el club propietario del préstamo.');
        record.loanClause = { type: 'none', amount: 0, decisionTeamId: destination, expiresSeason: '', status: 'pending', notes: '' };
      } else if (record.playerId && record.previousTeamId !== destination) record.classification = 'traspaso';
      else if (!record.playerId) record.classification = 'alta_libre';
    });
    (this.data.players || []).forEach(player => {
      if (!player.teamId || referencedPlayers.has(player.id)) return;
      const sourceDraft = this.midseason.draftRosters[player.teamId];
      if (!sourceDraft || sourceDraft.status !== 'modified') return;
      const key = `player:${player.id}`;
      cases.set(key, { id: `case_${player.id}`, key, rawLines: [], name: player.name, position: player.position, playerId: player.id, candidate: player, confidence: 'exacta', evidence: 'No aparece en ninguna plantilla final.', previousTeamId: player.teamId, ownerTeamId: this.getPlayerOwnerTeamId(player), destinationTeamIds: [], occurrences: [], classification: 'baja', pending: [], loanClause: null, decisions: [] });
    });
    return [...cases.values()];
  },

  goToCaseConciliation() {
    this.midseason.reviewItems = []; // tickets v1 no son compatibles con el expediente único.
    this.midseason.marketCases = this.buildMarketCases();
    this.midseason.marketCases.forEach(record => {
      const teamId = record.destinationTeamIds[0];
      const saved = this.midseason.draftRosters[teamId]?.caseDecisions?.[record.key];
      if (!saved) return;
      record.playerId = saved.playerId;
      record.candidate = saved.playerId ? (this.data.players || []).find(p => p.id === saved.playerId) : null;
      record.confidence = saved.confidence;
      record.ownerTeamId = saved.ownerTeamId;
      record.classification = saved.classification;
      record.loanClause = saved.loanClause;
      record.pending = saved.pending;
      record.decisions = saved.decisions;
      record.occurrences.forEach(o => { o.entry.resolvedPlayerId = saved.playerId; o.entry.createNew = saved.confidence === 'nuevo'; });
    });
    this.midseason.detectedDeals = this.midseason.marketCases.filter(c => c.classification === 'traspaso' || c.classification === 'prestamo').map(c => {
      const destinationTeamId = c.destinationTeamIds[0];
      const destination = this.getTeamById(destinationTeamId);
      const previous = this.getTeamById(c.previousTeamId);
      const owner = this.getTeamById(c.ownerTeamId);
      return { caseId: c.id, player: c.name, playerId: c.playerId, position: c.position, type: c.classification === 'prestamo' ? 'Prestamo' : 'Fichaje', fromTeamId: c.classification === 'prestamo' ? c.ownerTeamId : c.previousTeamId, fromTeamName: (c.classification === 'prestamo' ? owner : previous || {}).name || '', currentFromTeamId: c.previousTeamId, toTeamId: destinationTeamId, toTeamName: destination ? destination.name : '', ownerTeamId: c.ownerTeamId, price: 0, seasons: 1, details: 'Expediente de mercado', originalPlayer: c.candidate, loanClause: c.loanClause };
    });
    this.midseason.freeAgents = this.midseason.marketCases.filter(c => c.classification === 'baja');
    this.midseason.newExternal = this.midseason.marketCases.filter(c => c.classification === 'alta_libre');
    this.renderConciliationStep();
    this.setMidseasonStep(2);
  },

  updateMarketCase(id, field, value) {
    const record = (this.midseason.marketCases || []).find(c => c.id === id);
    if (!record) return;
    if (field === 'playerId') {
      const player = (this.data.players || []).find(p => p.id === value);
      if (player) {
        record.playerId = player.id; record.candidate = player; record.previousTeamId = player.teamId;
        record.confidence = 'manual'; record.evidence = 'Identidad confirmada manualmente.';
        record.pending = record.pending.filter(x => !/identidad|crea el jugador|confirma/i.test(x));
        record.occurrences.forEach(o => { o.entry.resolvedPlayerId = player.id; });
        const destination = record.destinationTeamIds[0];
        record.classification = record.occurrences.some(o => o.entry.isLoaned) ? 'prestamo' : (player.teamId === destination ? 'permanece' : 'traspaso');
        if (record.classification === 'prestamo') { record.ownerTeamId = this.getPlayerOwnerTeamId(player); if (!record.ownerTeamId) record.pending.push('Selecciona el club propietario del préstamo.'); }
      }
    } else if (field === 'ownerTeamId') {
      record.ownerTeamId = value; record.pending = record.pending.filter(x => !x.includes('propietario'));
    } else if (field === 'classification') {
      record.classification = value;
      if (value === 'prestamo') {
        record.loanClause = record.loanClause || { type: 'none', amount: 0, decisionTeamId: record.destinationTeamIds[0], expiresSeason: '', status: 'pending', notes: '' };
        if (!record.ownerTeamId && !record.pending.some(x => x.includes('propietario'))) record.pending.push('Selecciona el club propietario del préstamo.');
      }
    }
    else if (field.startsWith('clause.')) { record.loanClause = record.loanClause || {}; record.loanClause[field.slice(7)] = value; }
    else if (field === 'create') { record.playerId = null; record.confidence = 'nuevo'; record.occurrences.forEach(o => { o.entry.createNew = true; }); record.pending = record.pending.filter(x => !/identidad|crea el jugador|confirma/i.test(x)); }
    else if (field === 'free') { record.playerId = null; record.confidence = 'nuevo'; record.classification = 'alta_libre'; record.occurrences.forEach(o => { o.entry.createNew = true; }); record.pending = record.pending.filter(x => !/identidad|crea el jugador|confirma/i.test(x)); }
    else if (field === 'exclude') { record.classification = 'excluido'; record.pending = []; record.occurrences.forEach(o => { o.entry.excluded = true; }); }
    if ((record.classification === 'traspaso' || record.classification === 'prestamo') && record.playerId && !this.midseason.detectedDeals.some(deal => deal.caseId === id)) {
      const destinationTeamId = record.destinationTeamIds[0];
      const fromTeamId = record.classification === 'prestamo' ? record.ownerTeamId : record.previousTeamId;
      const from = this.getTeamById(fromTeamId); const to = this.getTeamById(destinationTeamId);
      this.midseason.detectedDeals.push({ caseId: id, player: record.name, playerId: record.playerId, position: record.position, type: record.classification === 'prestamo' ? 'Prestamo' : 'Fichaje', fromTeamId, fromTeamName: from ? from.name : '', currentFromTeamId: record.previousTeamId, toTeamId: destinationTeamId, toTeamName: to ? to.name : '', ownerTeamId: record.ownerTeamId, price: 0, seasons: 1, details: 'Expediente de mercado', originalPlayer: record.candidate, loanClause: record.loanClause });
    }
    this.midseason.detectedDeals.forEach(deal => {
      if (deal.caseId !== id) return;
      deal.playerId = record.playerId;
      deal.ownerTeamId = record.ownerTeamId;
      if (record.ownerTeamId) { const owner = this.getTeamById(record.ownerTeamId); deal.fromTeamId = record.ownerTeamId; deal.fromTeamName = owner ? owner.name : ''; }
      deal.loanClause = record.loanClause;
    });
    this.midseason.freeAgents = this.midseason.marketCases.filter(c => c.classification === 'baja');
    this.midseason.newExternal = this.midseason.marketCases.filter(c => c.classification === 'alta_libre');
    record.decisions.push({ field, value, at: new Date().toISOString() });
    const draft = this.midseason.draftRosters[record.destinationTeamIds[0]];
    if (draft) {
      draft.caseDecisions = draft.caseDecisions || {};
      draft.caseDecisions[record.key] = { playerId: record.playerId, confidence: record.confidence, ownerTeamId: record.ownerTeamId, classification: record.classification, loanClause: record.loanClause, pending: record.pending, decisions: record.decisions };
    }
    this.renderConciliationStep();
    this.setMidseasonStep(2);
  },

  renderMarketCases() {
    const container = document.getElementById('midseason-review-inbox');
    const count = document.getElementById('midseason-review-count');
    if (!container) return;
    const records = (this.midseason.marketCases || []).filter(c => c.destinationTeamIds.includes(this.midseason.currentTeamId) || (c.classification === 'baja' && c.previousTeamId === this.midseason.currentTeamId));
    const summary = document.getElementById('midseason-club-confirm-summary');
    const draft = this.midseason.draftRosters[this.midseason.currentTeamId];
    if (summary && draft) {
      const counts = records.reduce((result, record) => { result[record.classification] = (result[record.classification] || 0) + 1; return result; }, {});
      const finance = draft.finance || {};
      summary.textContent = `${draft.teamName}: ${draft.originalPlayers.length} → ${(draft.newPlayers || []).filter(p => !p.excluded).length} jugadores · ${counts.traspaso || 0} traspasos · ${counts.prestamo || 0} préstamos · ${counts.alta_libre || 0} altas libres · ${counts.baja || 0} bajas · ${records.filter(c => c.pending.length).length} pendientes · presupuesto ${draft.originalBudget}M → ${finance.reportedFinal ?? '—'}M.`;
    }
    const shown = this.midseason.caseFilter === 'all' ? records : records.filter(c => c.pending.length);
    if (count) count.textContent = records.filter(c => c.pending.length).length;
    const options = (this.data.players || []).map(p => `<option value="${p.id}">${this.escape(p.name)}</option>`).join('');
    const clubs = (this.data.teams || []).map(t => `<option value="${t.id}">${this.escape(t.name)}</option>`).join('');
    const byClub = new Map(); shown.forEach(c => { const club = c.destinationTeamIds[0] || c.previousTeamId || 'sin_club'; if (!byClub.has(club)) byClub.set(club, []); byClub.get(club).push(c); });
    container.innerHTML = `<div style="margin-bottom:.75rem;display:flex;gap:.5rem;align-items:center;"><button class="btn btn-secondary" onclick="AdminApp.midseason.caseFilter='pending';AdminApp.renderMarketCases()">Pendientes (${records.filter(c=>c.pending.length).length})</button><button class="btn btn-secondary" onclick="AdminApp.midseason.caseFilter='all';AdminApp.renderMarketCases()">Todos (${records.length})</button></div>` + [...byClub.entries()].map(([clubId, items]) => `<section style="margin-bottom:1rem;"><h4 style="color:#93c5fd;">${this.escape((this.getTeamById(clubId) || {}).name || 'Bajas / libres')} · ${items.length}</h4>${items.map(c => `<article style="padding:.8rem;border:1px solid ${c.pending.length ? 'rgba(245,158,11,.5)' : 'rgba(16,185,129,.35)'};border-radius:8px;margin:.5rem 0;background:rgba(15,23,42,.45);"><strong>${this.escape(c.name)}</strong> <span style="font-size:.75rem;color:#a7f3d0;">${this.escape(c.classification)} · ${this.escape(c.confidence)}</span><div style="font-size:.78rem;color:var(--text-muted);">${this.escape(c.evidence)} · línea: ${this.escape(c.rawLines[0] || '—')}</div><div style="font-size:.8rem;color:#fbbf24;">${c.pending.map(message => this.escape(message)).join(' · ') || 'Sin acción pendiente'}</div>${c.classification === 'prestamo' ? `<div style="display:flex;gap:.35rem;flex-wrap:wrap;margin-top:.55rem;padding:.5rem;background:rgba(168,85,247,.08);border-radius:6px;"><select class="form-select" onchange="AdminApp.updateMarketCase('${c.id}','clause.type',this.value)"><option value="none" ${(c.loanClause || {}).type === 'none' ? 'selected' : ''}>Sin cláusula</option><option value="option" ${(c.loanClause || {}).type === 'option' ? 'selected' : ''}>Opción</option><option value="obligation" ${(c.loanClause || {}).type === 'obligation' ? 'selected' : ''}>Obligación</option></select><input class="form-control" style="max-width:110px;" type="number" placeholder="Importe" value="${(c.loanClause || {}).amount || 0}" onchange="AdminApp.updateMarketCase('${c.id}','clause.amount',this.value)"><input class="form-control" style="max-width:130px;" placeholder="Vencimiento" value="${this.escape((c.loanClause || {}).expiresSeason || '')}" onchange="AdminApp.updateMarketCase('${c.id}','clause.expiresSeason',this.value)"></div>` : ''}${c.pending.length ? `<div style="display:flex;gap:.4rem;flex-wrap:wrap;margin-top:.5rem;"><select id="case-player-${c.id}" class="form-select"><option value="">Vincular identidad…</option>${options}</select><button class="btn btn-secondary" onclick="AdminApp.updateMarketCase('${c.id}','playerId',document.getElementById('case-player-${c.id}').value)">Vincular</button><button class="btn btn-secondary" onclick="AdminApp.updateMarketCase('${c.id}','create','1')">Crear</button>${c.classification === 'prestamo' ? `<select id="case-owner-${c.id}" class="form-select"><option value="">Propietario…</option>${clubs}</select><button class="btn btn-secondary" onclick="AdminApp.updateMarketCase('${c.id}','ownerTeamId',document.getElementById('case-owner-${c.id}').value)">Confirmar propietario</button>` : ''}</div>` : ''}</article>`).join('')}</section>`).join('');
    const articles = container.querySelectorAll('article');
    shown.forEach((record, index) => {
      const article = articles[index];
      if (!article || record.classification === 'baja') return;
      const controls = document.createElement('div');
      controls.style.cssText = 'display:flex;gap:.4rem;flex-wrap:wrap;margin-top:.5rem';
      const select = document.createElement('select');
      select.className = 'form-select';
      ['permanece', 'alta_libre', 'traspaso', 'prestamo', 'retorno'].forEach(kind => {
        const option = document.createElement('option'); option.value = kind; option.textContent = kind; option.selected = record.classification === kind; select.appendChild(option);
      });
      select.onchange = () => this.updateMarketCase(record.id, 'classification', select.value);
      controls.appendChild(select);
      if (record.pending.length) {
        const free = document.createElement('button'); free.className = 'btn btn-secondary'; free.textContent = 'Registrar libre'; free.onclick = () => this.updateMarketCase(record.id, 'free', ''); controls.appendChild(free);
        const exclude = document.createElement('button'); exclude.className = 'btn btn-danger'; exclude.textContent = 'Excluir'; exclude.onclick = () => this.updateMarketCase(record.id, 'exclude', ''); controls.appendChild(exclude);
      }
      if (record.classification === 'prestamo') {
        const owner = document.createElement('select'); owner.className = 'form-select';
        const empty = document.createElement('option'); empty.value = ''; empty.textContent = 'Club propietario…'; owner.appendChild(empty);
        (this.data.teams || []).forEach(team => { const option = document.createElement('option'); option.value = team.id; option.textContent = team.name; option.selected = record.ownerTeamId === team.id; owner.appendChild(option); });
        owner.onchange = () => this.updateMarketCase(record.id, 'ownerTeamId', owner.value); controls.appendChild(owner);
        const notes = document.createElement('input'); notes.className = 'form-control'; notes.placeholder = 'Notas de cláusula'; notes.value = record.loanClause?.notes || ''; notes.onchange = () => this.updateMarketCase(record.id, 'clause.notes', notes.value); controls.appendChild(notes);
        const decider = document.createElement('select'); decider.className = 'form-select';
        (this.data.teams || []).forEach(team => { const option = document.createElement('option'); option.value = team.id; option.textContent = `Decide: ${team.name}`; option.selected = record.loanClause?.decisionTeamId === team.id; decider.appendChild(option); });
        decider.onchange = () => this.updateMarketCase(record.id, 'clause.decisionTeamId', decider.value); controls.appendChild(decider);
      }
      article.appendChild(controls);
    });
  },

  analyzeCurrentClubChanges() {
    const teamId = this.midseason.currentTeamId;
    const team = this.getTeamById(teamId);
    const draft = this.midseason.draftRosters[teamId];
    if (!draft) return null;

    const text = document.getElementById('midseason-plaintext-input')?.value || '';
    if (!text.trim()) {
      this.showToast('Primero pega la lista de jugadores en el cuadro de texto.', 'error');
      return null;
    }

    const parsedList = this.parseMidseasonPlaintext(text);
    const originalPlayers = draft.originalPlayers || [];

    const usedOriginalIndices = new Set();
    const usedParsedIndices = new Set();
    const kept = [];
    const correctedNames = [];

    // Pass 1: Exact normalized match
    parsedList.forEach((p, pIdx) => {
      const k = this.normalizePlayerKey(p.name);
      const oIdx = originalPlayers.findIndex((orig, idx) => !usedOriginalIndices.has(idx) && this.normalizePlayerKey(orig.name) === k);
      if (oIdx !== -1) {
        usedOriginalIndices.add(oIdx);
        usedParsedIndices.add(pIdx);
        kept.push({
          ...originalPlayers[oIdx],
          name: p.name,
          position: p.position,
          isLoaned: p.isLoaned || Boolean(this.getPlayerOwnerTeamId(originalPlayers[oIdx]))
        });
      }
    });

    // Pass 2: Smart fuzzy / Typo / Alias match on remaining
    parsedList.forEach((p, pIdx) => {
      if (usedParsedIndices.has(pIdx)) return;

      let bestMatch = null;
      let bestScore = 0;
      let bestOIdx = -1;

      originalPlayers.forEach((orig, oIdx) => {
        if (usedOriginalIndices.has(oIdx)) return;
        const res = this.arePlayersEquivalent(orig.name, p.name);
        if (res.match && res.score > bestScore) {
          bestScore = res.score;
          bestMatch = orig;
          bestOIdx = oIdx;
        }
      });

      if (bestMatch && bestOIdx !== -1 && bestScore >= 0.98) {
        usedOriginalIndices.add(bestOIdx);
        usedParsedIndices.add(pIdx);
        correctedNames.push({
          originalName: bestMatch.name,
          newName: p.name,
          position: p.position,
          score: Math.round(bestScore * 100)
        });
        kept.push({
          ...bestMatch,
          name: p.name, // adopt the clean new name
          position: p.position,
          isLoaned: p.isLoaned || Boolean(this.getPlayerOwnerTeamId(bestMatch))
        });
      }
      else if (bestMatch && bestOIdx !== -1) {
        const reviewId = `review_${teamId}_${pIdx}_${Date.now()}`;
        this.addMidseasonReviewItem({ id: reviewId, kind: 'coincidencia ambigua', entryName: p.name, teamId, teamName: team.name, reason: `Coincidencia aproximada con ${bestMatch.name} (${Math.round(bestScore * 100)}%).` });
        p.reviewId = reviewId;
      }
    });

    // Altas (parsed players with no match)
    const altas = [];
    parsedList.forEach((p, pIdx) => {
      if (!usedParsedIndices.has(pIdx)) {
        if (!p.reviewId) {
          const candidates = this.findPlayerCandidates(p.name);
          const reviewId = `review_${teamId}_${pIdx}_${Date.now()}`;
          this.addMidseasonReviewItem({ id: reviewId, kind: candidates.length ? 'posible jugador existente' : 'no encontrado', entryName: p.name, teamId, teamName: team.name, reason: candidates.length ? 'Puede corresponder a un jugador existente; confirma antes de aplicar.' : 'No se encontró una coincidencia segura.' });
          p.reviewId = reviewId;
        }
        altas.push(p);
      }
    });

    // Bajas (original players with no match)
    const bajas = [];
    originalPlayers.forEach((orig, oIdx) => {
      if (!usedOriginalIndices.has(oIdx)) {
        bajas.push(orig);
      }
    });

    draft.rawText = text;
    draft.altas = altas;
    draft.bajas = bajas;
    draft.kept = kept;
    draft.correctedNames = correctedNames;
    draft.newPlayers = [...kept, ...altas];
    draft.newPlayers.forEach(player => {
      if (!player.isLoaned) return;
      player.ownerTeamId = player.ownerTeamId || this.getPlayerOwnerTeamId(player);
      if (!player.ownerTeamId) {
        this.addMidseasonReviewItem({ kind: 'propietario de préstamo desconocido', entryName: player.name, teamId, teamName: team.name, reason: 'La marca (P) requiere confirmar el club propietario.' });
      }
    });

    this.renderMidseasonDiffCard(draft, true);

    // Visual feedback
    if (altas.length === 0 && bajas.length === 0) {
      if (correctedNames.length > 0) {
        this.showToast(`Plantilla de ${team.name}: Coinciden los ${kept.length} jugadores (${correctedNames.length} con corrección tipográfica/alias).`, 'success');
      } else {
        this.showToast(`Plantilla de ${team.name}: 100% idéntica (los ${kept.length} jugadores coinciden, 0 altas, 0 bajas).`, 'success');
      }
    } else {
      this.showToast(`Comparación: +${altas.length} altas y -${bajas.length} bajas detectadas en ${team.name}.`, 'info');
    }

    const diffCard = document.getElementById('midseason-club-diff-card');
    if (diffCard) {
      diffCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    return draft;
  },

  renderMidseasonDiffCard(draft, isExplicit = false) {
    const diffCard = document.getElementById('midseason-club-diff-card');
    if (!diffCard) return;

    if (!draft) {
      diffCard.style.display = 'none';
      return;
    }

    // Only hide if not explicitly compared, pending, no text, and no changes
    if (!isExplicit && draft.status === 'pending' && !draft.rawText && draft.altas.length === 0 && draft.bajas.length === 0) {
      diffCard.style.display = 'none';
      return;
    }

    diffCard.style.display = 'block';
    const titleEl = document.getElementById('midseason-diff-club-title');
    const badgeEl = document.getElementById('midseason-diff-status-badge');
    const altasCount = document.getElementById('midseason-diff-altas-count');
    const bajasCount = document.getElementById('midseason-diff-bajas-count');
    const keptCount = document.getElementById('midseason-diff-kept-count');
    const altasList = document.getElementById('midseason-diff-altas-list');
    const bajasList = document.getElementById('midseason-diff-bajas-list');
    const keptList = document.getElementById('midseason-diff-kept-list');
    const corrBox = document.getElementById('midseason-diff-corrections-box');
    const corrList = document.getElementById('midseason-corrections-list');
    const corrTitle = document.getElementById('midseason-corrections-count-title');
    const identicalBox = document.getElementById('midseason-diff-identical-box');

    if (titleEl) titleEl.textContent = draft.teamName;
    if (altasCount) altasCount.textContent = draft.altas.length;
    if (bajasCount) bajasCount.textContent = draft.bajas.length;
    if (keptCount) keptCount.textContent = draft.kept.length;

    const isIdentical = (draft.altas.length === 0 && draft.bajas.length === 0);

    // Render automatically corrected names
    if (corrBox && corrList) {
      if (draft.correctedNames && draft.correctedNames.length > 0) {
        corrBox.style.display = 'block';
        if (corrTitle) corrTitle.textContent = `${draft.correctedNames.length} nombres vinculados con corrección tipográfica o variante:`;
        corrList.innerHTML = draft.correctedNames.map(c => `
          <span style="display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.3rem 0.6rem; border-radius: 6px; background: rgba(59, 130, 246, 0.2); border: 1px solid rgba(59, 130, 246, 0.4); font-size: 0.8rem; color: #93c5fd;">
            <span class="pos-badge pos-${c.position}">${c.position}</span>
            <span style="color: #fca5a5; text-decoration: line-through;">${this.escape(c.originalName)}</span>
            <i class="fa-solid fa-arrow-right" style="font-size: 0.7rem; color: #60a5fa;"></i>
            <strong style="color: #fff;">${this.escape(c.newName)}</strong>
            <span style="color: #a7f3d0; font-size: 0.72rem; font-weight: 700;">(${c.score}%)</span>
          </span>
        `).join('');
      } else {
        corrBox.style.display = 'none';
      }
    }

    // Render Identical Box
    if (identicalBox) {
      if (isIdentical && draft.kept.length > 0) {
        identicalBox.style.display = 'block';
      } else {
        identicalBox.style.display = 'none';
      }
    }

    if (badgeEl) {
      if (isIdentical) {
        badgeEl.textContent = '✓ Plantilla 100% idéntica';
        badgeEl.className = 'badge';
        badgeEl.style.background = 'rgba(16, 185, 129, 0.2)';
        badgeEl.style.border = '1px solid #10b981';
        badgeEl.style.color = '#10b981';
      } else {
        badgeEl.textContent = `+${draft.altas.length} altas / -${draft.bajas.length} bajas`;
        badgeEl.className = 'badge';
        badgeEl.style.background = 'rgba(59, 130, 246, 0.2)';
        badgeEl.style.border = '1px solid #3b82f6';
        badgeEl.style.color = '#60a5fa';
      }
    }

    if (altasList) {
      altasList.innerHTML = draft.altas.length > 0
        ? draft.altas.map((p, aIdx) => `
            <span class="diff-chip diff-chip-alta">
              + ${p.position} ${this.escape(p.name)}
            </span>
          `).join('')
        : '<span style="color: #10b981; font-size: 0.8rem; font-weight: 600;"><i class="fa-solid fa-check"></i> Sin altas (0)</span>';
    }

    if (bajasList) {
      bajasList.innerHTML = draft.bajas.length > 0
        ? draft.bajas.map((p, bIdx) => `
            <span class="diff-chip diff-chip-baja" style="display: inline-flex; align-items: center; gap: 0.35rem;">
              - ${p.position} ${this.escape(p.name)}
              ${draft.altas.length > 0 ? `
                <button class="btn btn-secondary" style="padding: 0.1rem 0.4rem; font-size: 0.7rem; line-height: 1; border-color: rgba(255,255,255,0.25);" onclick="AdminApp.promptManualLinkBaja('${draft.teamId}', ${bIdx})" title="Vincular manualmente con una de las altas si es el mismo jugador">
                  🔗 Vincular
                </button>
              ` : ''}
            </span>
          `).join('')
        : '<span style="color: #10b981; font-size: 0.8rem; font-weight: 600;"><i class="fa-solid fa-check"></i> Sin bajas (0)</span>';
    }

    if (keptList) {
      keptList.innerHTML = draft.kept.length > 0
        ? draft.kept.map(p => `<span class="diff-chip diff-chip-kept">${p.position} ${this.escape(p.name)}</span>`).join('')
        : '<span style="color: var(--text-muted); font-size: 0.8rem;">0</span>';
    }
  },

  promptManualLinkBaja(teamId, bajaIdx) {
    const draft = this.midseason.draftRosters[teamId];
    if (!draft || !draft.bajas[bajaIdx] || draft.altas.length === 0) return;
    const baja = draft.bajas[bajaIdx];
    this.addMidseasonReviewItem({ kind: 'vinculación manual requerida', entryName: baja.name, teamId, teamName: draft.teamName, reason: 'Elige el jugador correcto desde la bandeja de revisión; no se usa una selección por texto.' });
    this.goToConciliationStep();
    this.showToast('La vinculación se movió a la bandeja de revisión.', 'info');
  },

  linkBajaToAltaManually(teamId, bajaIdx, altaIdx) {
    const draft = this.midseason.draftRosters[teamId];
    if (!draft) return;

    const baja = draft.bajas.splice(bajaIdx, 1)[0];
    const alta = draft.altas.splice(altaIdx, 1)[0];

    if (!draft.correctedNames) draft.correctedNames = [];
    draft.correctedNames.push({
      originalName: baja.name,
      newName: alta.name,
      position: alta.position,
      score: 100
    });

    draft.kept.push({
      ...baja,
      name: alta.name,
      position: alta.position
    });

    draft.newPlayers = [...draft.kept, ...draft.altas];
    this.renderMidseasonDiffCard(draft);
    this.showToast(`"${baja.name}" vinculado exitosamente con "${alta.name}".`, 'success');
  },

  async saveCurrentClubDraft() {
    const raw = document.getElementById('midseason-plaintext-input')?.value || '';
    const seen = new Set();
    for (const [index, source] of raw.split(/\r?\n/).entries()) {
      const line = source.trim();
      if (!line) continue;
      const match = line.match(/^(PT|CT|LI|LD|MCD|MC|MP|II|ID|ED|EI|SD|DC) (.+)$/i);
      const name = match ? this.stripLoanMarker(match[2]).trim() : '';
      const identity = this.normalizePlayerKey(name);
      if (!match || !identity || seen.has(identity)) {
        this.showToast(`Línea ${index + 1}: ${line || '(vacía)'} · ${!match ? 'posición o formato inválido' : !identity ? 'nombre vacío' : 'jugador duplicado'}.`, 'error');
        return;
      }
      seen.add(identity);
    }
    const draft = this.analyzeCurrentClubChanges();
    if (!draft) return;
    draft.financeReport = document.getElementById('midseason-finance-report')?.value || '';

    draft.status = 'modified';
    draft.stage = 2;
    draft.finance = draft.finance || { initial: 0, income: 0, expenses: 0, reportedFinal: 0, touched: false };
    if (!await this.persistMidseasonDraft(draft.teamId)) return;
    this.recordMidseasonEvent('roster_submitted', { teamId: draft.teamId, teamName: draft.teamName, rawText: draft.rawText, finance: { ...draft.finance } });
    this.renderMidseasonClubSelectors();
    this.renderCurrentMidseasonTeam();
    this.showToast(`Plantilla de "${draft.teamName}" guardada en el borrador (+${draft.altas.length} / -${draft.bajas.length}).`, 'success');

    // Auto navigate to next pending
    setTimeout(() => {
      const nextPending = this.data.teams.find(t => this.midseason.draftRosters[t.id]?.status === 'pending');
      if (nextPending) {
        this.onMidseasonTeamSelected(nextPending.id);
      }
    }, 400);
  },

  async resetMidseasonDraft() {
    const teamId = this.midseason.currentTeamId;
    const team = this.getTeamById(teamId);
    if (!team || !confirm(`¿Reiniciar únicamente el borrador de ${team.name}?`)) return;
    try {
      const base = await this.getApiBase();
      const response = await fetch(`${base}/api/market/draft`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ teamId, reset: true }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || `HTTP ${response.status}`);
      if (this.data.midseasonMarketState?.clubs) delete this.data.midseasonMarketState.clubs[teamId];
      this.midseason.hydratedData = null;
      this.initMidseasonMarketView();
      this.showToast(`Borrador de ${team.name} reiniciado.`, 'info');
    } catch (error) {
      this.showToast(`No se pudo reiniciar: ${error.message}`, 'error');
    }
  },

  goToConciliationStep() {
    return this.goToCaseConciliation();
    /* Flujo v1 conservado temporalmente abajo para compatibilidad de lectura. */
    // Collect all bajas across all clubs
    const allBajas = [];
    const allAltas = [];
    const teamsMap = {};
    if (this.data.teams) {
      this.data.teams.forEach(t => teamsMap[t.id] = t);
    }

    // Default any pending clubs to unchanged
    this.data.teams.forEach(team => {
      let draft = this.midseason.draftRosters[team.id];
      if (!draft || draft.status === 'pending') {
        const teamPlayers = this.data.players.filter(p => p.teamId === team.id);
        draft = {
          teamId: team.id,
          teamName: team.name,
          status: 'unchanged',
          originalPlayers: teamPlayers.map(p => ({ ...p })),
          newPlayers: teamPlayers.map(p => ({ ...p })),
          rawText: '',
          altas: [],
          bajas: [],
          kept: teamPlayers.map(p => ({ ...p }))
        };
        this.midseason.draftRosters[team.id] = draft;
      }

      if (draft.bajas) {
        draft.bajas.forEach(b => {
          allBajas.push({
            ...b,
            fromTeamId: team.id,
            fromTeamName: team.name,
            key: this.normalizePlayerKey(b.name)
          });
        });
      }

      if (draft.altas) {
        draft.altas.forEach(a => {
          allAltas.push({
            ...a,
            toTeamId: team.id,
            toTeamName: team.name,
            key: this.normalizePlayerKey(a.name)
          });
        });
      }
    });

    // Also include any pre-existing duplicates that might need resolution
    const currentDuplicates = this.findDuplicatePlayersInDb();
    currentDuplicates.forEach(dup => {
      // If a player appears in multiple teams, check which team kept them in draft
      const keptInTeams = [];
      dup.occurrences.forEach(occ => {
        const d = this.midseason.draftRosters[occ.teamId];
        if (d && d.newPlayers.some(p => this.normalizePlayerKey(p.name) === dup.key)) {
          keptInTeams.push(occ.teamId);
        }
      });
      // If kept in only one team, register the departure from other teams
      if (keptInTeams.length === 1) {
        const keptTid = keptInTeams[0];
        dup.occurrences.forEach(occ => {
          if (occ.teamId !== keptTid && !allBajas.some(b => b.key === dup.key && b.fromTeamId === occ.teamId)) {
            allBajas.push({
              ...occ,
              fromTeamId: occ.teamId,
              fromTeamName: occ.teamName,
              key: dup.key
            });
          }
        });
      }
    });

    // Match Altas with Bajas
    const detectedDeals = [];
    const usedBajaIndices = new Set();
    const usedAltaIndices = new Set();

    // Una marca (P) puede llegar sin que el club propietario lo liste en este corte.
    // Se busca la identidad existente y se prepara una cesión; nunca se clasifica como libre automáticamente.
    allAltas.forEach((alta, aIdx) => {
      if (!alta.isLoaned) return;
      const player = (this.data.players || []).find(p => this.normalizePlayerKey(p.name) === alta.key);
      if (!player || player.teamId === alta.toTeamId) return;
      const currentTeam = this.getTeamById(player.teamId);
      detectedDeals.push(this.buildMidseasonDeal(alta, {
        ...player, fromTeamId: player.teamId, fromTeamName: currentTeam ? currentTeam.name : '', position: player.position
      }, 'Cesión indicada con (P) en la plantilla final'));
      usedAltaIndices.add(aIdx);
    });

    // Pass 1: exact normalized match
    allAltas.forEach((alta, aIdx) => {
      if (usedAltaIndices.has(aIdx)) return;
      const bIdx = allBajas.findIndex((baja, idx) => !usedBajaIndices.has(idx) && baja.key === alta.key);
      if (bIdx !== -1) {
        const baja = allBajas[bIdx];
        usedBajaIndices.add(bIdx);
        usedAltaIndices.add(aIdx);

        detectedDeals.push(this.buildMidseasonDeal(alta, baja, 'Movimiento de mercado de mitad de temporada'));
      }
    });

    // Pass 2: smart fuzzy / typo match on remaining
    allAltas.forEach((alta, aIdx) => {
      if (usedAltaIndices.has(aIdx)) return;

      let bestBIdx = -1;
      let bestScore = 0;
      allBajas.forEach((baja, bIdx) => {
        if (usedBajaIndices.has(bIdx)) return;
        const res = this.arePlayersEquivalent(baja.name, alta.name);
        if (res.match && res.score > bestScore) {
          bestScore = res.score;
          bestBIdx = bIdx;
        }
      });

      if (bestBIdx !== -1 && bestScore >= 0.98) {
        const baja = allBajas[bestBIdx];
        usedBajaIndices.add(bestBIdx);
        usedAltaIndices.add(aIdx);

        detectedDeals.push(this.buildMidseasonDeal(alta, baja, baja.name !== alta.name ? `Movimiento (nombre unificado: "${baja.name}" ➔ "${alta.name}")` : 'Movimiento de mercado de mitad de temporada'));
      } else if (bestBIdx !== -1) {
        this.addMidseasonReviewItem({
          kind: 'traspaso ambiguo', entryName: alta.name, teamId: alta.toTeamId, teamName: alta.toTeamName,
          reason: `Posible salida de ${allBajas[bestBIdx].fromTeamName}; confirma la identidad antes de crear el movimiento.`
        });
      }
    });

    const freeAgents = allBajas.filter((_, idx) => !usedBajaIndices.has(idx));
    const newExternal = allAltas.filter((_, idx) => !usedAltaIndices.has(idx));

    this.midseason.detectedDeals = detectedDeals;
    this.midseason.freeAgents = freeAgents;
    this.midseason.newExternal = newExternal;

    this.renderConciliationStep();
    this.renderReviewInbox();
    this.setMidseasonStep(2);
  },

  renderConciliationStep() {
    if (this.midseason.marketCases && this.midseason.marketCases.length) {
      this.renderMarketCases();
      ['midseason-deals-container', 'midseason-free-agents-container', 'midseason-new-external-container'].forEach(id => {
        const element = document.getElementById(id);
        const card = element && element.closest('.card');
        if (card) card.style.display = 'none';
      });
      return;
    }
    const deals = this.midseason.detectedDeals || [];
    const free = this.midseason.freeAgents || [];
    const external = this.midseason.newExternal || [];

    const dealsCount = document.getElementById('midseason-deals-count');
    const freeCount = document.getElementById('midseason-free-agents-count');
    const extCount = document.getElementById('midseason-new-external-count');

    if (dealsCount) dealsCount.textContent = deals.length;
    if (freeCount) freeCount.textContent = free.length;
    if (extCount) extCount.textContent = external.length;

    // Render Deals
    const dealsContainer = document.getElementById('midseason-deals-container');
    if (dealsContainer) {
      if (deals.length === 0) {
        dealsContainer.innerHTML = `<div style="text-align: center; color: var(--text-muted); padding: 1.5rem;">No se detectaron transferencias directas entre clubes.</div>`;
      } else {
        dealsContainer.innerHTML = deals.map((d, idx) => `
          <div class="deal-card">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.75rem; margin-bottom: 0.75rem;">
              <div style="display: flex; align-items: center; gap: 0.75rem;">
                <span class="pos-badge pos-${d.position}">${d.position}</span>
                <h4 style="color: #fff; font-size: 1.05rem; font-weight: 800; margin: 0;">${this.escape(d.player)}</h4>
                <div style="display: flex; align-items: center; gap: 0.4rem; font-size: 0.88rem;">
                  <strong style="color: #f87171;">${this.escape(d.fromTeamName)}</strong>
                  <i class="fa-solid fa-arrow-right" style="color: #f59e0b; font-size: 0.75rem;"></i>
                  <strong style="color: #34d399;">${this.escape(d.toTeamName)}</strong>
                </div>
              </div>
              <span class="badge" style="background: rgba(16, 185, 129, 0.15); color: #10b981; font-size: 0.75rem;">
                <i class="fa-solid fa-shield-check"></i> ${d.originalPlayer ? (d.originalPlayer.goals || 0) : 0} Goles / ${d.originalPlayer ? (d.originalPlayer.assists || 0) : 0} Asistencias conservados
              </span>
            </div>

            <div class="grid-4" style="gap: 0.75rem; align-items: flex-end;">
              <div class="form-group" style="margin: 0;">
                <label style="font-size: 0.78rem;">Tipo de Negocio</label>
                <select class="form-select" style="font-size: 0.85rem; padding: 0.35rem 0.6rem;" onchange="AdminApp.updateMidseasonDeal(${idx}, 'type', this.value)">
                  <option value="Fichaje" ${d.type === 'Fichaje' ? 'selected' : ''}>Fichaje Definitivo (Venta/Compra)</option>
                  <option value="Prestamo" ${d.type === 'Prestamo' ? 'selected' : ''}>Préstamo / Cesión Temporal</option>
                  <option value="Intercambio" ${d.type === 'Intercambio' ? 'selected' : ''}>Intercambio / Trueque</option>
                  <option value="Regreso de Préstamo" ${d.type === 'Regreso de Préstamo' ? 'selected' : ''}>Regreso de Préstamo</option>
                </select>
              </div>

              <div class="form-group" style="margin: 0;">
                <label style="font-size: 0.78rem;">Temporadas (Préstamo)</label>
                <input type="number" min="1" max="5" value="${d.seasons || 1}" class="form-control" style="font-size: 0.85rem; padding: 0.35rem 0.6rem; text-align: center;" onchange="AdminApp.updateMidseasonDeal(${idx}, 'seasons', parseInt(this.value, 10))">
              </div>

              <div class="form-group" style="margin: 0;">
                <label style="font-size: 0.78rem;">Costo / Precio ($)</label>
                <input type="number" value="${d.price || 0}" class="form-control" style="font-size: 0.85rem; padding: 0.35rem 0.6rem;" onchange="AdminApp.updateMidseasonDeal(${idx}, 'price', parseInt(this.value, 10))">
              </div>

              <div class="form-group" style="margin: 0;">
                <label style="font-size: 0.78rem;">Cláusula / Detalles</label>
                <input type="text" value="${this.escape(d.details || '')}" placeholder="Opcional..." class="form-control" style="font-size: 0.85rem; padding: 0.35rem 0.6rem;" onchange="AdminApp.updateMidseasonDeal(${idx}, 'details', this.value)">
              </div>
            </div>
            ${d.type === 'Prestamo' ? `<div class="grid-4" style="gap:.75rem;margin-top:.75rem;align-items:flex-end;background:rgba(168,85,247,.06);padding:.65rem;border-radius:7px;">
              <div class="form-group" style="margin:0;"><label style="font-size:.78rem;">Club propietario</label><select class="form-select" onchange="AdminApp.updateMidseasonDeal(${idx},'ownerTeamId',this.value)"><option value="">Seleccionar propietario…</option>${(this.data.teams || []).map(t => `<option value="${t.id}" ${d.ownerTeamId === t.id ? 'selected' : ''}>${this.escape(t.name)}</option>`).join('')}</select></div>
              <div class="form-group" style="margin:0;"><label style="font-size:.78rem;">Cláusula</label><select class="form-select" onchange="AdminApp.updateMidseasonLoanClause(${idx},'type',this.value)"><option value="none" ${(d.loanClause || {}).type === 'none' ? 'selected' : ''}>Sin cláusula</option><option value="option" ${(d.loanClause || {}).type === 'option' ? 'selected' : ''}>Opción de compra</option><option value="obligation" ${(d.loanClause || {}).type === 'obligation' ? 'selected' : ''}>Obligación de compra</option></select></div>
              <div class="form-group" style="margin:0;"><label style="font-size:.78rem;">Importe cláusula</label><input type="number" value="${(d.loanClause || {}).amount || 0}" class="form-control" onchange="AdminApp.updateMidseasonLoanClause(${idx},'amount',this.value)"></div>
              <div class="form-group" style="margin:0;"><label style="font-size:.78rem;">Vence en temporada</label><input type="text" value="${this.escape((d.loanClause || {}).expiresSeason || '')}" class="form-control" onchange="AdminApp.updateMidseasonLoanClause(${idx},'expiresSeason',this.value)"></div>
              <div class="form-group" style="margin:0;"><label style="font-size:.78rem;">Decide</label><select class="form-select" onchange="AdminApp.updateMidseasonLoanClause(${idx},'decisionTeamId',this.value)">${(this.data.teams || []).map(t => `<option value="${t.id}" ${(d.loanClause || {}).decisionTeamId === t.id ? 'selected' : ''}>${this.escape(t.name)}</option>`).join('')}</select></div>
              <div class="form-group" style="margin:0;grid-column:span 3;"><label style="font-size:.78rem;">Notas de cláusula</label><input type="text" value="${this.escape((d.loanClause || {}).notes || '')}" class="form-control" onchange="AdminApp.updateMidseasonLoanClause(${idx},'notes',this.value)"></div>
            </div>` : ''}
          </div>
        `).join('');
      }
    }

    // Render Free Agents
    const freeContainer = document.getElementById('midseason-free-agents-container');
    if (freeContainer) {
      if (free.length === 0) {
        freeContainer.innerHTML = `<span style="color: var(--text-muted); font-size: 0.85rem;">Ningún jugador quedó libre en este mercado.</span>`;
      } else {
        freeContainer.innerHTML = free.map(f => `
          <div style="background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.3); border-radius: 6px; padding: 0.4rem 0.75rem; font-size: 0.85rem; display: flex; align-items: center; gap: 0.5rem;">
            <span class="pos-badge pos-${f.position}">${f.position}</span>
            <strong style="color: #fff;">${this.escape(f.name)}</strong>
            <span style="color: #f87171; font-size: 0.75rem;">(Ex ${this.escape(f.fromTeamName)})</span>
          </div>
        `).join('');
      }
    }

    // Render External
    const extContainer = document.getElementById('midseason-new-external-container');
    if (extContainer) {
      if (external.length === 0) {
        extContainer.innerHTML = `<span style="color: var(--text-muted); font-size: 0.85rem;">No hay fichajes externos nuevos.</span>`;
      } else {
        extContainer.innerHTML = external.map(e => `
          <div style="background: rgba(59, 130, 246, 0.1); border: 1px solid rgba(59, 130, 246, 0.3); border-radius: 6px; padding: 0.4rem 0.75rem; font-size: 0.85rem; display: flex; align-items: center; gap: 0.5rem;">
            <span class="pos-badge pos-${e.position}">${e.position}</span>
            <strong style="color: #fff;">${this.escape(e.name)}</strong>
            <span style="color: #60a5fa; font-size: 0.75rem;">(Hacia ${this.escape(e.toTeamName)})</span>
          </div>
        `).join('');
      }
    }
  },

  updateMidseasonDeal(idx, field, value) {
    if (!this.midseason.detectedDeals || !this.midseason.detectedDeals[idx]) return;
    this.midseason.detectedDeals[idx][field] = value;
    if (field === 'ownerTeamId') {
      const owner = this.getTeamById(value);
      this.midseason.detectedDeals[idx].fromTeamId = value;
      this.midseason.detectedDeals[idx].fromTeamName = owner ? owner.name : '';
    }
    const current = this.midseason.draftRosters[this.midseason.currentTeamId];
    if (current) this.renderMidseasonFinance(current);
    this.recordMidseasonEvent('deal_updated', { index: idx, field, value });
  },

  updateMidseasonLoanClause(idx, field, value) {
    const deal = (this.midseason.detectedDeals || [])[idx];
    if (!deal) return;
    deal.loanClause = deal.loanClause || { type: 'none', amount: 0, decisionTeamId: deal.toTeamId, expiresSeason: '', status: 'pending', notes: '' };
    deal.loanClause[field] = field === 'amount' ? (Number(value) || 0) : value;
    this.recordMidseasonEvent('loan_clause_drafted', { index: idx, field, value });
  },

  async saveMarketReview() {
    const teamId = this.midseason.currentTeamId;
    const draft = this.midseason.draftRosters[teamId];
    if (!draft) return false;
    if (!await this.persistMidseasonDraft(teamId)) return false;
    this.showToast(`Revisión de ${draft.teamName} guardada.`, 'success');
    return true;
  },

  async confirmCurrentClubMarket() {
    const teamId = this.midseason.currentTeamId;
    const draft = this.midseason.draftRosters[teamId];
    if (!draft) return;
    if (draft.status === 'finished') {
      this.showToast('Este corte ya está confirmado.', 'info');
      return;
    }
    if (draft.status !== 'modified' && draft.status !== 'unchanged') {
      this.showToast('Guarda primero la plantilla del club.', 'error');
      return;
    }
    if (draft.status === 'modified' && !(this.midseason.marketCases || []).length) this.goToCaseConciliation();
    const cases = (this.midseason.marketCases || []).filter(c => c.destinationTeamIds.includes(teamId));
    if (cases.some(c => c.pending.length || c.destinationTeamIds.length !== 1)) {
      this.showToast('Resuelve los expedientes pendientes de este club.', 'error');
      this.setMidseasonStep(2);
      return;
    }
    if (!await this.persistMidseasonDraft(teamId)) return;
    if (!confirm(`¿Confirmar el corte de ${draft.teamName} y actualizar su plantilla y presupuesto públicos?`)) return;
    try {
      const base = await this.getApiBase();
      const compact = cases.map(c => ({ name: c.name, playerId: c.playerId, confidence: c.confidence, classification: c.classification, ownerTeamId: c.ownerTeamId, destinationTeamIds: c.destinationTeamIds, pending: c.pending, loanClause: c.loanClause, decisions: c.decisions }));
      const response = await fetch(`${base}/api/market/confirm`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ teamId, cases: compact }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || `HTTP ${response.status}`);
      await this.loadData();
      this.midseason.currentTeamId = teamId;
      this.initMidseasonMarketView();
      this.showToast(`Corte de ${draft.teamName} confirmado.`, 'success');
    } catch (error) {
      this.showToast(`No se confirmó el club: ${error.message}`, 'error');
    }
  },

  async applyAllMidseasonMarket() {
    return this.confirmCurrentClubMarket();
    const validationErrors = this.validateMidseasonMarket();
    if (validationErrors.length) {
      this.renderConciliationStep();
      this.showToast(`No se puede aplicar el mercado: ${validationErrors[0]}`, 'error');
      return;
    }
    if (!confirm('⚠️ ¿Confirmas aplicar todos los cambios del Mercado de Mitad de Temporada a la base de datos?\n\n• Se actualizarán las plantillas confirmadas.\n• Se preservarán los goles y asistencias de los jugadores traspasados.\n• Se bloquearon los duplicados y casos pendientes.\n• Se guardará auditoría local del corte.')) {
      return;
    }

    this.setStatus('Aplicando mercado...', 'loading');

    // 1. Map of original players by normalized key and by ID to retain stats
    const masterPlayersMap = {};
    const masterPlayersById = {};
    (this.data.players || []).forEach(p => {
      masterPlayersById[p.id] = p;
      const k = this.normalizePlayerKey(p.name);
      if (!masterPlayersMap[k]) {
        masterPlayersMap[k] = p;
      }
    });

    const deals = this.midseason.detectedDeals || [];

    // 2. Build new clean players list
    const newGlobalPlayers = [];
    const timestamp = Date.now();
    let counter = 1;

    this.data.teams.forEach(team => {
      const draft = this.midseason.draftRosters[team.id];
      const playersList = (draft && draft.newPlayers && draft.newPlayers.length > 0)
        ? draft.newPlayers
        : this.data.players.filter(p => p.teamId === team.id);

      playersList.filter(item => !item.excluded).forEach(item => {
        // Priority 1: Direct match by existing Player ID
        let original = null;
        if (item.id && masterPlayersById[item.id]) {
          original = masterPlayersById[item.id];
        } else if (item.id && (item.goals !== undefined || item.assists !== undefined)) {
          original = item;
        }

        // Priority 2: Direct match by normalized name
        if (!original && !item.createNew) {
          const k = this.normalizePlayerKey(item.name);
          original = masterPlayersMap[k];
        }

        // Priority 3: Match from conciliated deals (transferred players)
        if (!original && !item.createNew && deals.length > 0) {
          const deal = deals.find(d => this.arePlayersEquivalent(d.player, item.name).match);
          if (deal && deal.originalPlayer) {
            original = deal.originalPlayer;
          }
        }

        // Priority 4: Fuzzy matching across all historical players
        if (!original && !item.createNew) {
          for (const p of (this.data.players || [])) {
            if (this.arePlayersEquivalent(p.name, item.name).match) {
              original = p;
              break;
            }
          }
        }

        if (original) {
          // Retain 100% of stats and history, update teamId and clean name/position
          newGlobalPlayers.push({
            ...original,
            name: item.name,
            position: item.position || original.position || 'MC',
            teamId: team.id,
            ownerTeamId: item.ownerTeamId || original.ownerTeamId || this.getPlayerOwnerTeamId(original) || (item.isLoaned ? '' : team.id),
            isLoaned: Boolean(item.isLoaned || original.isLoaned),
            loanedToTeamId: item.isLoaned ? team.id : (original.loanedToTeamId || null)
          });
        } else {
          // Brand new external player entering the league
          newGlobalPlayers.push({
            id: `p_${timestamp}_${counter++}`,
            name: item.name,
            position: item.position || 'MC',
            teamId: team.id,
            ownerTeamId: item.ownerTeamId || (item.isLoaned ? '' : team.id),
            isLoaned: Boolean(item.isLoaned),
            loanedToTeamId: item.isLoaned ? team.id : null,
            goals: 0,
            assists: 0,
            goals_liga: 0,
            assists_liga: 0,
            goals_champions: 0,
            assists_champions: 0,
            goals_estelar: 0,
            assists_estelar: 0,
            cardType: 'Normal',
            isLegend: false
          });
        }
      });
    });

    newGlobalPlayers.forEach(player => { if (!player.ownerTeamId && !player.isLoaned) player.ownerTeamId = player.teamId; });

    // Replace players array in data
    this.data.players = newGlobalPlayers;

    // La pertenencia actual (teamId) y la propiedad (ownerTeamId) son independientes.
    deals.forEach(deal => {
      const player = this.data.players.find(p => p.id === deal.playerId || this.normalizePlayerKey(p.name) === this.normalizePlayerKey(deal.player));
      if (!player) return;
      if (deal.type === 'Prestamo') {
        player.ownerTeamId = deal.ownerTeamId;
        player.loanedToTeamId = deal.toTeamId;
        player.isLoaned = true;
        this.createLoanContract(deal, player);
      } else if (deal.type === 'Fichaje' || deal.type === 'Intercambio') {
        player.ownerTeamId = deal.toTeamId;
        player.loanedToTeamId = null;
        player.isLoaned = false;
      }
    });

    // 3. Register movements in data.marketMovements
    if (!this.data.marketMovements) {
      this.data.marketMovements = [];
    }

    deals.forEach(d => {
      this.data.marketMovements.unshift({
        player: d.player,
        type: d.type || 'Fichaje',
        fromTeamId: d.fromTeamId,
        fromTeamName: d.fromTeamName,
        ownerTeamId: d.ownerTeamId || (d.type === 'Prestamo' ? d.fromTeamId : d.toTeamId),
        currentFromTeamId: d.currentFromTeamId || d.fromTeamId,
        toTeamId: d.toTeamId,
        toTeamName: d.toTeamName,
        price: d.price || 0,
        seasons: d.seasons || 1,
        details: d.details || 'Mercado de mitad de temporada',
        loanContractId: d.loanContractId || null,
        loanClause: d.loanClause || null
      });
    });

    // El saldo final del corte sustituye el presupuesto visible solo después de pasar todas las validaciones.
    this.data.teams.forEach(team => {
      const finance = this.midseason.draftRosters[team.id].finance;
      if (!this.data.teamBudgets) this.data.teamBudgets = {};
      const budget = this.data.teamBudgets[team.id] || { teamId: team.id, excelName: team.name };
      budget.presupuestoFinal = Number(finance.reportedFinal || 0);
      budget.midseasonBreakdown = { ...finance, transferNet: this.getMidseasonTransferNet(team.id) };
      this.data.teamBudgets[team.id] = budget;
      team.budget = budget.presupuestoFinal * 1000000;
    });
    const audit = this.ensureMidseasonAudit();
    audit.cuts.push(...this.data.teams.map(team => ({ teamId: team.id, teamName: team.name, at: new Date().toISOString(), roster: (this.midseason.draftRosters[team.id].newPlayers || []).filter(p => !p.excluded).map(p => ({ id: p.id || null, name: p.name, position: p.position })), finance: { ...this.midseason.draftRosters[team.id].finance } })));
    audit.applications.push({ id: `apply_${Date.now()}`, at: new Date().toISOString(), movements: deals.map(d => ({ ...d })), cases: (this.midseason.marketCases || []).map(c => ({ id: c.id, playerId: c.playerId, name: c.name, classification: c.classification, pending: c.pending, ownerTeamId: c.ownerTeamId, destinationTeamIds: c.destinationTeamIds })), status: 'applied' });
    this.recordMidseasonEvent('market_applied', { deals: deals.length });

    // 4. Save to data.js
    await this.saveData(true);

    // 5. Update metrics
    const metricTeams = document.getElementById('midseason-metric-teams');
    const metricTransfers = document.getElementById('midseason-metric-transfers');
    const metricLoans = document.getElementById('midseason-metric-loans');
    const metricDups = document.getElementById('midseason-metric-duplicates');

    if (metricTeams) metricTeams.textContent = `${this.data.teams.length} / ${this.data.teams.length}`;
    if (metricTransfers) metricTransfers.textContent = deals.filter(d => d.type !== 'Prestamo').length;
    if (metricLoans) metricLoans.textContent = (this.data.marketMovements || []).filter(m => (m.type || '').toLowerCase().includes('prestamo')).length;
    if (metricDups) metricDups.textContent = '0 (Limpio)';

    // 6. Refresh views
    this.renderTeamsView();
    this.renderMarketView();
    this.renderDashboard();
    this.renderActiveLoansReport();
    this.setMidseasonStep(3);
    this.showToast('¡Mercado de mitad de temporada aplicado y sincronizado exitosamente!', 'success');
  },

  renderActiveLoansReport() {
    const tbody = document.getElementById('midseason-loans-tbody');
    if (!tbody || !this.data || !this.data.marketMovements) return;

    // La ficha actual decide si la cesión sigue vigente; el historial puede
    // contener préstamos cancelados o ya comprados.
    const contracts = this.ensureLoanState().filter(c => c.status === 'pending' || c.status === 'active');
    const loanMovements = (this.data.players || []).filter(p => p.isLoaned && p.teamId).map(p => {
      const contract = contracts.find(c => c.playerId === p.id);
      const movement = (this.data.marketMovements || []).find(m =>
        (m.playerId === p.id || this.normalizePlayerKey(m.player) === this.normalizePlayerKey(p.name)) &&
        m.toTeamId === p.teamId && /pr[eé]stamo/i.test(m.type || '')
      );
      const ownerId = p.ownerTeamId || contract?.ownerTeamId || '';
      return {
        player: p.name, playerId: p.id, ownerTeamId: ownerId,
        fromTeamId: ownerId, fromTeamName: this.getTeamById(ownerId)?.name || 'Propietario pendiente',
        toTeamId: p.teamId, toTeamName: this.getTeamById(p.teamId)?.name || p.teamId,
        seasons: contract?.seasons || movement?.seasons || null,
        details: contract?.notes || movement?.details || 'Condiciones pendientes de conciliar',
        status: ownerId ? 'active' : 'pending', clauseType: contract?.clauseType || 'none',
        expiresSeason: contract?.expiresSeason || ''
      };
    });

    // Check which player is currently active in the destination team
    const playersMap = {};
    (this.data.players || []).forEach(p => {
      playersMap[this.normalizePlayerKey(p.name)] = p;
    });

    if (loanMovements.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 2rem;">No hay jugadores a préstamo activos actualmente en la liga.</td></tr>`;
      return;
    }

    this.midseason.loansReport = loanMovements;

    tbody.innerHTML = loanMovements.map((m, idx) => {
      const p = playersMap[this.normalizePlayerKey(m.player)];

      return `
        <tr>
          <td style="color: var(--text-muted); font-size: 0.8rem; font-weight: 700;">${idx + 1}</td>
          <td style="font-weight: 700; color: #fff;">
            ${this.escape(m.player)}
            ${p ? `<span class="pos-badge pos-${p.position}" style="margin-left: 0.4rem; font-size: 0.7rem; padding: 0.1rem 0.35rem;">${p.position}</span>` : ''}
          </td>
          <td style="color: #f87171; font-weight: 600;">${this.escape(m.fromTeamName || '-')}</td>
          <td style="color: #34d399; font-weight: 700;">${this.escape(m.toTeamName || '-')}</td>
          <td>
            <span class="badge" style="background: rgba(245, 158, 11, 0.15); color: #f59e0b; border: 1px solid rgba(245, 158, 11, 0.4); font-size: 0.8rem; font-weight: 700;">
              ${m.seasons ? `${m.seasons} ${m.seasons === 1 ? 'temporada' : 'temporadas'}` : 'Plazo por confirmar'}
            </span>
          </td>
          <td style="color: var(--text-secondary); font-size: 0.85rem;">${this.escape(m.details || 'Sin cláusulas adicionales')}</td>
          <td>
            <span class="badge" style="background: rgba(16, 185, 129, 0.15); color: #10b981; font-size: 0.75rem;">
              <i class="fa-solid fa-circle-check"></i> ${m.ownerTeamId ? 'Activo' : 'Propietario pendiente'}
            </span>
          </td>
        </tr>
      `;
    }).join('');
  },

  copyLoansReportToClipboard() {
    const loans = this.midseason.loansReport || [];
    if (loans.length === 0) {
      this.showToast('No hay préstamos activos para copiar.', 'info');
      return;
    }

    let report = `📋 REPORTE OFICIAL LMI - PRÉSTAMOS ACTIVOS (${this.data.season || 'TEMPORADA ACTUAL'})\n`;
    report += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
    loans.forEach((l, idx) => {
      report += `⚽ ${l.player} | ${l.fromTeamName} ➔ ${l.toTeamName} (${l.seasons ? l.seasons + ' temp' : 'plazo pendiente'})${l.details ? ' • ' + l.details : ''}\n`;
    });
    report += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
    report += `Total de jugadores a préstamo activos: ${loans.length}\n`;
    report += `Liga Máster Internacional • Web Oficial`;

    navigator.clipboard.writeText(report).then(() => {
      this.showToast('¡Reporte de préstamos copiado al portapapeles! Listo para enviar a Telegram.', 'success');
    }).catch(err => {
      this.showToast('No se pudo copiar automáticamente: ' + err, 'error');
    });
  },

  // ==================== PRESUPUESTOS Y FINANZAS (TEMP 13) ====================
  ensureTeamBudgets() {
    if (!this.data) return;
    if (!this.data.teamBudgets) {
      this.data.teamBudgets = {};
    }
  },

  renderBudgetsView() {
    if (!this.data) return;
    this.ensureTeamBudgets();

    const tbody = document.getElementById('budgets-tbody');
    if (!tbody) return;

    const query = (document.getElementById('budget-search-input')?.value || '').toLowerCase().trim();
    const activeTeams = (this.data.teams || []).filter(t => !t.hidden && t.division !== 'inactivo');

    let totalPrizes = 0;
    let totalRenov = 0;
    let totalMass = 0;
    let countVisible = 0;

    activeTeams.forEach(t => {
      const b = (this.data.teamBudgets && this.data.teamBudgets[t.id]) || t.budgetDetails;
      if (b) {
        if (b.webVisible === true) countVisible++;
        totalPrizes += Number(b.balanceTemporada || 0);
        totalRenov += Number(b.gastosRenovaciones || 0);
        totalMass += Number(b.presupuestoFinal || 0);
      }
    });

    // Actualizar métricas
    const elClubs = document.getElementById('b-stat-total-clubs');
    const elPrizes = document.getElementById('b-stat-total-prizes');
    const elRenov = document.getElementById('b-stat-total-renov');
    const elMass = document.getElementById('b-stat-total-mass');

    if (elClubs) elClubs.textContent = `${countVisible} / ${activeTeams.length}`;
    if (elPrizes) elPrizes.textContent = `$${totalPrizes.toLocaleString()}M`;
    if (elRenov) elRenov.textContent = `$${totalRenov.toLocaleString()}M`;
    if (elMass) elMass.textContent = `$${totalMass.toLocaleString()}M`;

    // Filtrar por buscador
    const filteredTeams = activeTeams.filter(t => {
      if (!query) return true;
      return t.name.toLowerCase().includes(query) || (t.id || '').toLowerCase().includes(query);
    });

    if (filteredTeams.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; padding: 2rem; color: var(--text-muted);">No se encontraron clubes coincidentes.</td></tr>`;
      return;
    }

    tbody.innerHTML = filteredTeams.map((t, idx) => {
      const b = (this.data.teamBudgets && this.data.teamBudgets[t.id]) || t.budgetDetails;
      const isOro = (t.division || '').toLowerCase() === 'oro';
      const divBadge = isOro
        ? `<span style="font-size: 0.72rem; font-weight: 800; background: rgba(217, 119, 6, 0.15); color: #fbbf24; border: 1px solid rgba(217, 119, 6, 0.3); padding: 0.15rem 0.5rem; border-radius: 4px;">ORO</span>`
        : `<span style="font-size: 0.72rem; font-weight: 800; background: rgba(148, 163, 184, 0.15); color: #cbd5e1; border: 1px solid rgba(148, 163, 184, 0.3); padding: 0.15rem 0.5rem; border-radius: 4px;">PLATA</span>`;

      if (!b) {
        return `
          <tr>
            <td style="color: var(--text-muted); font-size: 0.85rem;">${idx + 1}</td>
            <td>
              <div style="display: flex; align-items: center; gap: 0.6rem;">
                <img src="${this.escape(t.logo || 'Logos Equipos/default.png')}" style="width: 28px; height: 28px; object-fit: contain;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
                <span style="font-weight: 700; color: #fff;">${this.escape(t.name)}</span>
              </div>
            </td>
            <td>${divBadge}</td>
            <td colspan="4" style="text-align: center; color: var(--text-muted); font-style: italic; font-size: 0.85rem;">Sin presupuesto asignado</td>
            <td style="text-align: center;">
              <button class="btn btn-secondary" style="font-size: 0.78rem; padding: 0.3rem 0.65rem;" onclick="AdminApp.openEditBudgetModal('${t.id}')">
                <i class="fa-solid fa-plus"></i> Asignar
              </button>
            </td>
          </tr>
        `;
      }

      const balColor = Number(b.balanceTemporada) >= 0 ? '#34d399' : '#f87171';
      const balSign = Number(b.balanceTemporada) >= 0 ? '+' : '';

      return `
        <tr>
          <td style="color: var(--text-muted); font-size: 0.85rem;">${idx + 1}</td>
          <td>
            <div style="display: flex; align-items: center; gap: 0.6rem;">
              <img src="${this.escape(t.logo || 'Logos Equipos/default.png')}" style="width: 28px; height: 28px; object-fit: contain;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
              <div>
                <span style="font-weight: 700; color: #fff;">${this.escape(t.name)}</span>
                <div style="font-size: 0.72rem; color: var(--text-muted);">${b.excelName || ''}</div>
              </div>
            </div>
          </td>
          <td>${divBadge}</td>
          <td style="text-align: right; font-weight: 700; color: #94a3b8;">$${Number(b.presupuestoAnterior || 0).toLocaleString()}M</td>
          <td style="text-align: right; font-weight: 700; color: ${b.gastosRenovaciones > 0 ? '#f87171' : '#64748b'};">
            ${b.gastosRenovaciones > 0 ? '-$' + Number(b.gastosRenovaciones).toLocaleString() + 'M' : '$0M'}
          </td>
          <td style="text-align: right; font-weight: 800; color: ${balColor};">
            ${balSign}$${Number(b.balanceTemporada || 0).toLocaleString()}M
          </td>
          <td style="text-align: right; font-weight: 900; color: #fbbf24; font-size: 1rem;">
            $${Number(b.presupuestoFinal || 0).toLocaleString()}M
          </td>
          <td style="text-align: center;">
            <span style="display: block; color: ${b.webVisible === true ? '#34d399' : '#94a3b8'}; font-size: 0.72rem; margin-bottom: 0.3rem;">${b.webVisible === true ? 'Visible en web' : 'Oculta en web'}</span>
            <button class="btn btn-secondary" style="font-size: 0.78rem; padding: 0.3rem 0.65rem;" onclick="AdminApp.openEditBudgetModal('${t.id}')">
              <i class="fa-solid fa-pen"></i> Editar
            </button>
            <button class="btn btn-secondary" style="font-size: 0.72rem; padding: 0.3rem 0.5rem; margin-left: 0.25rem;" onclick="AdminApp.toggleBudgetCardVisibility('${t.id}')">${b.webVisible === true ? 'Deshabilitar' : 'Habilitar'}</button>
          </td>
        </tr>
      `;
    }).join('');
  },

  filterBudgetsTable(val) {
    this.renderBudgetsView();
  },

  toggleBudgetCardVisibility(teamId) {
    this.ensureTeamBudgets();
    const team = (this.data.teams || []).find(t => t.id === teamId);
    const b = team && ((this.data.teamBudgets && this.data.teamBudgets[teamId]) || team.budgetDetails);
    if (!b) return;
    b.webVisible = b.webVisible !== true;
    this.data.teamBudgets[teamId] = b;
    team.budgetDetails = b;
    this.markDirty();
    this.renderBudgetsView();
    this.showToast(`Tarjeta de ${team.name} ${b.webVisible ? 'habilitada' : 'deshabilitada'}. Guarda los cambios para publicarlos.`, 'success');
  },

  openEditBudgetModal(teamId) {
    if (!this.data) return;
    this.ensureTeamBudgets();
    const team = (this.data.teams || []).find(t => t.id === teamId);
    if (!team) return;

    let b = (this.data.teamBudgets && this.data.teamBudgets[teamId]) || team.budgetDetails;
    if (!b) {
      b = {
        excelName: team.name,
        teamId: team.id,
        season: LMISeason.title(this.data),
        presupuestoAnterior: 500,
        gastosRenovaciones: 0,
        ingresos: {
          liga: { posicion: null, premio: 0, goleadores: 0, asistidores: 0 },
          copaEstelar: { fase: null, premio: 0, goleadorAsistidor: 0 },
          champions: { fase: null, premio: 0, goleadorAsistidor: 0 },
          pretemporada: 0,
          adicionales: 0
        },
        balanceTemporada: 0,
        presupuestoFinal: 500
      };
    }

    const ing = b.ingresos || {};
    const liga = ing.liga || {};
    const copa = ing.copaEstelar || {};
    const champ = ing.champions || {};

    document.getElementById('modal-budget-team-id').value = team.id;
    document.getElementById('modal-budget-team-name').textContent = team.name;
    document.getElementById('modal-b-web-visible').checked = b.webVisible === true;

    document.getElementById('modal-b-ant').value = b.presupuestoAnterior !== undefined ? b.presupuestoAnterior : 0;
    document.getElementById('modal-b-renov').value = b.gastosRenovaciones !== undefined ? b.gastosRenovaciones : 0;

    document.getElementById('modal-b-liga-pos').value = liga.posicion || '';
    document.getElementById('modal-b-liga-prem').value = liga.premio !== undefined ? liga.premio : 0;
    document.getElementById('modal-b-liga-gol').value = liga.goleadores !== undefined ? liga.goleadores : 0;
    document.getElementById('modal-b-liga-asis').value = liga.asistidores !== undefined ? liga.asistidores : 0;
    document.getElementById('modal-b-pretemp').value = ing.pretemporada !== undefined ? ing.pretemporada : 0;

    document.getElementById('modal-b-copa-pos').value = copa.fase || '';
    document.getElementById('modal-b-copa-prem').value = copa.premio !== undefined ? copa.premio : 0;
    document.getElementById('modal-b-copa-gol-asis').value = copa.goleadorAsistidor !== undefined ? copa.goleadorAsistidor : 0;

    document.getElementById('modal-b-champ-pos').value = champ.fase || '';
    document.getElementById('modal-b-champ-prem').value = champ.premio !== undefined ? champ.premio : 0;
    document.getElementById('modal-b-champ-gol-asis').value = champ.goleadorAsistidor !== undefined ? champ.goleadorAsistidor : 0;
    document.getElementById('modal-b-adic').value = ing.adicionales !== undefined ? ing.adicionales : 0;

    this.calcLiveBudgetModal();

    const modal = document.getElementById('modal-edit-budget');
    if (modal) modal.style.display = 'flex';
  },

  closeEditBudgetModal() {
    const modal = document.getElementById('modal-edit-budget');
    if (modal) modal.style.display = 'none';
  },

  calcLiveBudgetModal() {
    const ant = parseFloat(document.getElementById('modal-b-ant')?.value) || 0;
    const renov = parseFloat(document.getElementById('modal-b-renov')?.value) || 0;

    const ligaPrem = parseFloat(document.getElementById('modal-b-liga-prem')?.value) || 0;
    const ligaGol = parseFloat(document.getElementById('modal-b-liga-gol')?.value) || 0;
    const ligaAsis = parseFloat(document.getElementById('modal-b-liga-asis')?.value) || 0;
    const pretemp = parseFloat(document.getElementById('modal-b-pretemp')?.value) || 0;
    const copaPrem = parseFloat(document.getElementById('modal-b-copa-prem')?.value) || 0;
    const copaGolAsis = parseFloat(document.getElementById('modal-b-copa-gol-asis')?.value) || 0;

    const champPrem = parseFloat(document.getElementById('modal-b-champ-prem')?.value) || 0;
    const champGolAsis = parseFloat(document.getElementById('modal-b-champ-gol-asis')?.value) || 0;
    const adic = parseFloat(document.getElementById('modal-b-adic')?.value) || 0;

    const seasonGain = ligaPrem + ligaGol + ligaAsis + copaPrem + copaGolAsis + pretemp + champPrem + champGolAsis + adic;
    const finalBudget = ant - renov + seasonGain;

    const elFinal = document.getElementById('modal-live-final-budget');
    const elBal = document.getElementById('modal-live-season-balance');

    if (elFinal) elFinal.textContent = `$${finalBudget.toLocaleString()}M`;
    if (elBal) {
      elBal.textContent = `${seasonGain >= 0 ? '+' : ''}$${seasonGain.toLocaleString()}M`;
      elBal.style.color = seasonGain >= 0 ? '#34d399' : '#f87171';
    }

    return { ant, renov, seasonGain, finalBudget, ligaPrem, ligaGol, ligaAsis, copaPrem, copaGolAsis, pretemp, champPrem, champGolAsis, adic };
  },

  saveBudgetModal() {
    const teamId = document.getElementById('modal-budget-team-id')?.value;
    if (!teamId || !this.data) return;

    this.ensureTeamBudgets();
    const team = (this.data.teams || []).find(t => t.id === teamId);
    if (!team) return;

    const c = this.calcLiveBudgetModal();
    const ligaPos = parseInt(document.getElementById('modal-b-liga-pos')?.value, 10) || null;
    const champFase = document.getElementById('modal-b-champ-pos')?.value.trim() || null;
    const copaFase = document.getElementById('modal-b-copa-pos')?.value.trim() || null;

    const updated = {
      excelName: team.name,
      teamId: team.id,
      season: LMISeason.title(this.data),
      webVisible: document.getElementById('modal-b-web-visible').checked,
      presupuestoAnterior: c.ant,
      gastosRenovaciones: c.renov,
      ingresos: {
        liga: {
          posicion: ligaPos,
          premio: c.ligaPrem,
          goleadores: c.ligaGol,
          asistidores: c.ligaAsis
        },
        copaEstelar: { fase: copaFase, premio: c.copaPrem, goleadorAsistidor: c.copaGolAsis },
        champions: {
          fase: champFase,
          premio: c.champPrem,
          goleadorAsistidor: c.champGolAsis
        },
        pretemporada: c.pretemp,
        adicionales: c.adic
      },
      balanceTemporada: c.seasonGain,
      presupuestoFinal: c.finalBudget
    };

    this.data.teamBudgets[team.id] = updated;
    team.budgetDetails = updated;
    team.budget = c.finalBudget * 1000000;

    this.markDirty();
    this.closeEditBudgetModal();
    this.renderBudgetsView();
    this.showToast(`Presupuesto de ${team.name} actualizado: $${c.finalBudget}M USD.`, 'success');
  },



  // ==================== RULETA & AUDITORÍA DE TOKENS ====================
  ruletaTicketsFilter: 'all',
  lastGeneratedTicket: null,

  renderRuletaAdminView() {
    if (!this.data) return;

    if (!this.data.ruletaConfig) {
      this.data.ruletaConfig = {
        costOro: 150,
        costPlata: 75,
        bridgeWebhookUrl: '',
        telegramBotToken: '',
        telegramChatId: '',
        itemsOro: [],
        itemsPlata: []
      };
    }
    if (!this.data.ruletaTickets) this.data.ruletaTickets = [];
    if (!this.data.ruletaHistory) this.data.ruletaHistory = [];

    // 1. Actualizar KPIs
    const totalSpins = this.data.ruletaHistory.length;
    const availableTickets = this.data.ruletaTickets.filter(t => t.status === 'DISPONIBLE').length;
    
    let netDrain = 0;
    this.data.ruletaHistory.forEach(h => {
      netDrain += (h.delta || 0);
    });
    const signDrain = netDrain >= 0 ? `+$${netDrain}M` : `-$${Math.abs(netDrain)}M`;

    const elSpins = document.getElementById('kpi-ruleta-total-spins');
    if (elSpins) elSpins.textContent = totalSpins;

    const elAvail = document.getElementById('kpi-ruleta-available-tickets');
    if (elAvail) elAvail.textContent = availableTickets;

    const elDrain = document.getElementById('kpi-ruleta-net-drain');
    if (elDrain) {
      elDrain.textContent = signDrain;
      elDrain.style.color = netDrain >= 0 ? '#34d399' : '#f87171';
    }

    // 2. Poblar selectores de clubes
    this.populateRuletaClubDropdowns();

    // 3. Cargar Webhook URL
    const elWebhook = document.getElementById('admin-ruleta-webhook-url');
    if (elWebhook && !elWebhook.value) {
      elWebhook.value = this.data.ruletaConfig.bridgeWebhookUrl || '';
    }

    // 4. Renderizar Tablas
    this.renderRuletaTicketsTable();
    this.renderRuletaHistoryTable();
  },

  populateRuletaClubDropdowns() {
    if (!this.data || !Array.isArray(this.data.teams)) return;

    const genSelect = document.getElementById('admin-ruleta-gen-club');
    const directSelect = document.getElementById('admin-ruleta-direct-club');

    const optionsHtml = this.data.teams
      .filter(t => !t.hidden && t.division !== 'inactivo')
      .map(t => {
        const divTag = (t.division || 'oro').toUpperCase();
        const budgetM = t.budget ? Math.round(t.budget / 1000000) : (t.budgetDetails ? t.budgetDetails.presupuestoFinal : 0);
        return `<option value="${t.id}" data-div="${t.division || 'oro'}">${t.name} [${divTag}] (Presp: $${budgetM}M)</option>`;
      }).join('');

    if (genSelect && genSelect.children.length === 0) {
      genSelect.innerHTML = optionsHtml;
      this.onRuletaGenClubChange();
    }
    if (directSelect && directSelect.children.length === 0) {
      directSelect.innerHTML = optionsHtml;
    }
  },

  onRuletaGenClubChange() {
    const genSelect = document.getElementById('admin-ruleta-gen-club');
    const divSelect = document.getElementById('admin-ruleta-gen-div');
    if (!genSelect || !divSelect) return;

    const opt = genSelect.options[genSelect.selectedIndex];
    if (opt) {
      const clubDiv = opt.getAttribute('data-div') || 'oro';
      divSelect.value = clubDiv.toLowerCase();
    }
  },

  generateRuletaTicket() {
    if (!this.data) return;

    const genSelect = document.getElementById('admin-ruleta-gen-club');
    const divSelect = document.getElementById('admin-ruleta-gen-div');
    const prefixInput = document.getElementById('admin-ruleta-gen-prefix');

    if (!genSelect || !genSelect.value) {
      this.showToast('Selecciona un club para generar el ticket', 'warning');
      return;
    }

    const clubId = genSelect.value;
    const club = this.data.teams.find(t => t.id === clubId);
    const division = divSelect ? divSelect.value : 'oro';
    
    // Generar código único
    let prefix = (prefixInput?.value || '').trim().toUpperCase();
    if (!prefix) {
      const short = (club?.shortName || club?.name.substring(0, 3) || 'LMI').toUpperCase().replace(/[^A-Z]/g, '');
      const divShort = division === 'oro' ? 'ORO' : 'PL';
      prefix = `${short}-${divShort}`;
    }

    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const code = `${prefix}-${randomNum}`;

    const newTicket = {
      id: `TICK-${Date.now()}`,
      code: code,
      ticket: code,
      teamId: clubId,
      teamName: club ? club.name : clubId,
      division: division,
      status: 'DISPONIBLE',
      createdAt: new Date().toISOString(),
      usedAt: null,
      spinResult: null
    };

    if (!this.data.ruletaTickets) this.data.ruletaTickets = [];
    this.data.ruletaTickets.unshift(newTicket);

    this.lastGeneratedTicket = newTicket;

    // Mostrar en resultado
    const resBox = document.getElementById('admin-ruleta-generated-result-box');
    const lblCode = document.getElementById('admin-ruleta-lbl-code');
    if (resBox && lblCode) {
      lblCode.textContent = code;
      resBox.style.display = 'block';
    }

    this.markDirty();
    this.saveData(true);
    this.renderRuletaAdminView();
    this.showToast(`¡Ticket ${code} generado exitosamente para ${club?.name}!`, 'success');
  },

  copyGeneratedTicketMessage() {
    if (!this.lastGeneratedTicket) return;
    const t = this.lastGeneratedTicket;
    const cost = t.division === 'oro' ? 150 : 75;
    const msg = `🎰 *LIGA MASTER INTERNACIONAL - TICKET DE RULETA* 🎟️\n\n` +
      `¡Hola DT de *${t.teamName}*! Se ha generado tu acceso oficial para la ruleta:\n\n` +
      `🛡️ *Club:* ${t.teamName}\n` +
      `🏆 *Ruleta:* División ${t.division.toUpperCase()} (-$${cost}M)\n` +
      `🔑 *Tu Ticket de Tiro:* \`${t.code}\`\n\n` +
      `📲 *Instrucciones:*\n` +
      `1. Entra a la web oficial: https://dekaossv.github.io/LMI---Plataforma/\n` +
      `2. Ve a la sección *Ruleta* en el menú principal.\n` +
      `3. Selecciona tu club e ingresa tu ticket exacto: \`${t.code}\`\n` +
      `4. ¡Presiona GIRAR y mucha suerte!\n\n` +
      `⚠️ *Nota:* Cada ticket es de uso único y se quema automáticamente al girar.`;

    navigator.clipboard.writeText(msg).then(() => {
      this.showToast('¡Mensaje para el DT copiado al portapapeles! Listo para enviar por WhatsApp.', 'success');
    }).catch(() => {
      alert(msg);
    });
  },

  deleteRuletaTicket(ticketId) {
    if (!confirm('¿Estás seguro de eliminar o revocar este ticket?')) return;
    this.data.ruletaTickets = (this.data.ruletaTickets || []).filter(t => t.id !== ticketId && t.code !== ticketId);
    this.markDirty();
    this.saveData(true);
    this.renderRuletaAdminView();
    this.showToast('Ticket eliminado correctamente', 'success');
  },

  filterRuletaTickets(filter) {
    this.ruletaTicketsFilter = filter;
    this.renderRuletaTicketsTable();
  },

  renderRuletaTicketsTable() {
    const tbody = document.getElementById('admin-ruleta-tickets-tbody');
    if (!tbody || !this.data) return;

    let list = this.data.ruletaTickets || [];
    if (this.ruletaTicketsFilter !== 'all') {
      list = list.filter(t => t.status === this.ruletaTicketsFilter);
    }

    if (list.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" style="text-align: center; padding: 2rem; color: #64748b;">
            <i class="fa-solid fa-ticket" style="font-size: 1.5rem; margin-bottom: 0.5rem; display: block;"></i>
            No hay tickets registrados con el filtro actual. Genera uno nuevo arriba.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = list.map(t => {
      const isAvailable = t.status === 'DISPONIBLE';
      const statusBadge = isAvailable
        ? '<span style="background: rgba(16, 185, 129, 0.2); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.4); padding: 0.2rem 0.6rem; border-radius: 999px; font-weight: 800; font-size: 0.72rem;"><i class="fa-solid fa-circle-check"></i> DISPONIBLE</span>'
        : '<span style="background: rgba(148, 163, 184, 0.15); color: #94a3b8; border: 1px solid rgba(148, 163, 184, 0.3); padding: 0.2rem 0.6rem; border-radius: 999px; font-weight: 800; font-size: 0.72rem;"><i class="fa-solid fa-fire"></i> USADO</span>';

      const divBadge = t.division === 'oro'
        ? '<span style="color: #fbbf24; font-weight: 800;"><i class="fa-solid fa-crown"></i> Oro</span>'
        : '<span style="color: #cbd5e1; font-weight: 800;"><i class="fa-solid fa-medal"></i> Plata</span>';

      const created = t.createdAt ? new Date(t.createdAt).toLocaleDateString() : '-';
      const used = t.usedAt ? new Date(t.usedAt).toLocaleString() : '<span style="color: #64748b;">Pendiente</span>';
      const outcome = t.spinResult ? `<strong style="color: #38bdf8;">${t.spinResult.name}</strong> (${t.spinResult.val})` : '<span style="color: #64748b;">-</span>';

      return `
        <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
          <td style="padding: 0.75rem; font-family: monospace; font-weight: 900; color: #fff; font-size: 0.95rem;">
            ${t.code || t.ticket}
          </td>
          <td style="padding: 0.75rem; font-weight: 700; color: #f1f5f9;">${t.teamName}</td>
          <td style="padding: 0.75rem;">${divBadge}</td>
          <td style="padding: 0.75rem;">${statusBadge}</td>
          <td style="padding: 0.75rem; color: #94a3b8; font-size: 0.8rem;">${created}</td>
          <td style="padding: 0.75rem; color: #94a3b8; font-size: 0.8rem;">${used}</td>
          <td style="padding: 0.75rem;">${outcome}</td>
          <td style="padding: 0.75rem; text-align: center;">
            <button class="btn-danger" onclick="AdminApp.deleteRuletaTicket('${t.id || t.code}')" style="padding: 0.35rem 0.65rem; font-size: 0.75rem;" title="Eliminar / Revocar Ticket">
              <i class="fa-solid fa-trash"></i>
            </button>
          </td>
        </tr>
      `;
    }).join('');
  },

  renderRuletaHistoryTable() {
    const tbody = document.getElementById('admin-ruleta-history-tbody');
    if (!tbody || !this.data) return;

    const list = this.data.ruletaHistory || [];
    if (list.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; padding: 2rem; color: #64748b;">
            <i class="fa-solid fa-clock-rotate-left" style="font-size: 1.5rem; margin-bottom: 0.5rem; display: block;"></i>
            Aún no se han registrado giros en la temporada actual.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = list.map(h => {
      const dateStr = h.timestamp ? new Date(h.timestamp).toLocaleString() : '-';
      const divBadge = h.division === 'oro'
        ? '<span style="color: #fbbf24; font-weight: 800;">Oro</span>'
        : '<span style="color: #cbd5e1; font-weight: 800;">Plata</span>';
      
      const prizeName = h.prize ? h.prize.name : 'Premio';
      const prizeVal = h.prize ? h.prize.val : '';
      const signDelta = (h.delta || 0) >= 0 ? `+${h.delta}M` : `${h.delta}M`;
      const deltaColor = (h.delta || 0) >= 0 ? '#34d399' : '#f87171';

      return `
        <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
          <td style="padding: 0.75rem; color: #94a3b8; font-size: 0.8rem;">${dateStr}</td>
          <td style="padding: 0.75rem; font-weight: 800; color: #fff;">${h.teamName}</td>
          <td style="padding: 0.75rem;">${divBadge}</td>
          <td style="padding: 0.75rem; font-family: monospace; font-size: 0.8rem; color: #94a3b8;">${h.ticketCode || '-'}</td>
          <td style="padding: 0.75rem; color: #38bdf8; font-weight: 700;">${prizeName} <span style="color: #fff; font-size: 0.8rem;">(${prizeVal})</span></td>
          <td style="padding: 0.75rem; font-weight: 800; color: ${deltaColor};">$${signDelta}</td>
          <td style="padding: 0.75rem; font-weight: 900; color: #fff;">$${h.newBudget || '-'}M</td>
        </tr>
      `;
    }).join('');
  },

  saveRuletaWebhookUrl() {
    const input = document.getElementById('admin-ruleta-webhook-url');
    if (!input || !this.data) return;
    if (!this.data.ruletaConfig) this.data.ruletaConfig = {};
    this.data.ruletaConfig.bridgeWebhookUrl = input.value.trim();
    this.markDirty();
    this.saveData(true);
    this.showToast('URL de Webhook actualizada', 'success');
  },

  async sendTestTelegramMessage() {
    const input = document.getElementById('admin-ruleta-test-msg');
    const msg = (input?.value || '🎰 Prueba de Ruleta LMI a Telegram').trim();

    const token = this.data?.ruletaConfig?.telegramBotToken || '';
    const chatId = this.data?.ruletaConfig?.telegramChatId || '';

    if (!token || !chatId) {
      this.showToast('Configura el Token y Chat ID de Telegram en Control Web antes de probar.', 'warning');
      return;
    }

    this.showToast('Enviando mensaje de prueba a Telegram...', 'loading');

    try {
      const url = `https://api.telegram.org/bot${token}/sendMessage`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: `🔔 *LMI ADMIN HUB - TEST TELEGRAM*\n\n${msg}\n\n📅 _${new Date().toLocaleString()}_`,
          parse_mode: 'Markdown'
        })
      });

      const json = await res.json();
      if (json.ok) {
        this.showToast('¡Mensaje enviado con éxito a tu Telegram personal!', 'success');
      } else {
        throw new Error(json.description || 'Error de API');
      }
    } catch (err) {
      console.error('Error Telegram:', err);
      this.showToast(`Error al enviar a Telegram: ${err.message}`, 'error');
    }
  },

  executeAdminDirectSpin() {
    if (!this.data) return;

    const clubSelect = document.getElementById('admin-ruleta-direct-club');
    const divSelect = document.getElementById('admin-ruleta-direct-div');

    if (!clubSelect || !clubSelect.value) {
      this.showToast('Selecciona un club para girar', 'warning');
      return;
    }

    const clubId = clubSelect.value;
    const division = divSelect ? divSelect.value : 'oro';
    const club = this.data.teams.find(t => t.id === clubId);

    const cfg = this.data.ruletaConfig || {};
    const cost = division === 'oro' ? (cfg.costOro || 150) : (cfg.costPlata || 75);
    const items = division === 'oro' ? (cfg.itemsOro || []) : (cfg.itemsPlata || []);

    if (items.length === 0) {
      this.showToast('No hay casillas configuradas para esta ruleta', 'error');
      return;
    }

    const winningIndex = Math.floor(Math.random() * items.length);
    const winner = items[winningIndex];

    const currentBudgetM = club ? (club.budget ? Math.round(club.budget / 1000000) : (club.budgetDetails ? club.budgetDetails.presupuestoFinal : 0)) : 0;
    const netDelta = winner.delta;
    const newBudgetM = currentBudgetM + netDelta;

    // Aplicar a los presupuestos
    if (club) {
      club.budget = newBudgetM * 1000000;
      if (club.budgetDetails) club.budgetDetails.presupuestoFinal = newBudgetM;
    }
    if (this.data.teamBudgets && this.data.teamBudgets[clubId]) {
      this.data.teamBudgets[clubId].presupuestoFinal = newBudgetM;
    }

    const directTicketCode = `ADMIN-DIRECT-${Math.floor(1000 + Math.random() * 9000)}`;

    // Registrar en Historial
    if (!this.data.ruletaHistory) this.data.ruletaHistory = [];
    this.data.ruletaHistory.unshift({
      id: `SPIN-${Date.now()}`,
      ticketCode: directTicketCode,
      teamId: clubId,
      teamName: club ? club.name : clubId,
      division: division,
      cost: cost,
      prize: winner,
      delta: netDelta,
      prevBudget: currentBudgetM,
      newBudget: newBudgetM,
      timestamp: new Date().toISOString()
    });

    // Enviar alerta a Telegram
    try {
      const token = cfg.telegramBotToken || '';
      const chatId = cfg.telegramChatId || '';
      if (!token || !chatId) {
        // Sin token configurado, no enviamos alerta directa
        return;
      }
      const sign = netDelta >= 0 ? `+${netDelta}` : `${netDelta}`;
      fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: `🎰 *GIRO DIRECTO DESDE ADMIN HUB*\n\n` +
            `🛡️ *Club:* ${club ? club.name : clubId}\n` +
            `🏆 *Ruleta:* División ${division.toUpperCase()} (-$${cost}M)\n` +
            `🎯 *Resultado:* ${winner.name} (${winner.val})\n` +
            `💼 *Detalle:* ${winner.desc}\n` +
            `💰 *Balance Giro:* ${sign}M\n` +
            `🏦 *Nuevo Presupuesto:* $${newBudgetM}M USD\n` +
            `📅 *Fecha:* ${new Date().toLocaleString()}\n` +
            `👤 _Operado manualmente por el Administrador_`,
          parse_mode: 'Markdown'
        })
      }).catch(e => console.log('Telegram notice:', e));
    } catch (e) {}

    // Mostrar resultado en panel
    const resBox = document.getElementById('admin-ruleta-direct-result-box');
    const resTitle = document.getElementById('admin-ruleta-direct-result-title');
    const resDesc = document.getElementById('admin-ruleta-direct-result-desc');
    const resAcc = document.getElementById('admin-ruleta-direct-result-acc');

    if (resTitle) resTitle.innerHTML = `<i class="fa-solid fa-trophy"></i> ¡Resultado: ${winner.name} (${winner.val})!`;
    if (resDesc) resDesc.textContent = `${winner.tag}: ${winner.desc}`;
    if (resAcc) {
      const sign = netDelta >= 0 ? `+${netDelta}` : `${netDelta}`;
      resAcc.innerHTML = `Club: <strong>${club ? club.name : clubId}</strong> | Balance: <strong style="color: ${netDelta >= 0 ? '#34d399' : '#f87171'};">$${sign}M</strong> | Nuevo Presupuesto: <strong>$${newBudgetM}M USD</strong>`;
    }
    if (resBox) resBox.style.display = 'block';

    this.markDirty();
    this.saveData(true);
    this.renderRuletaAdminView();
    this.renderBudgetsView();
    this.showToast(`¡Giro registrado! ${club ? club.name : clubId} obtuvo: ${winner.name} ($${winner.val})`, 'success');
  },

  // ==================== AVISO DE FECHAS Y PARTIDOS PENDIENTES ====================
  pendingNoticeExpanded: true,

  togglePendingNoticeDetails() {
    this.pendingNoticeExpanded = !this.pendingNoticeExpanded;
    this.renderPendingMatchesNotice();
  },

  loadPendingMatchFromNotice(comp, jornadaNum, matchId, phase) {
    const compSel = document.getElementById('match-competition');
    if (compSel && compSel.value !== comp) {
      compSel.value = comp;
      this.onCompetitionChange();
    }

    if (comp === 'oro' || comp === 'plata' || comp === 'champions') {
      const jornadaSel = document.getElementById('match-jornada-select');
      if (jornadaSel && jornadaNum) {
        jornadaSel.value = jornadaNum;
        this.onJornadaChange();
      }
      const fixtureSel = document.getElementById('match-fixture-item-select');
      if (fixtureSel && matchId) {
        fixtureSel.value = matchId;
        this.onFixtureMatchSelect(matchId);
      }
    } else if (phase) {
      const phaseSel = document.getElementById('match-phase');
      if (phaseSel) {
        phaseSel.value = phase;
        this.onPhaseChange();
      }
    }

    const duelBox = document.querySelector('.match-duel-box');
    if (duelBox) {
      duelBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    this.showToast('Partido cargado en el formulario de registro.', 'info');
  },

  renderPendingMatchesNotice() {
    const container = document.getElementById('pending-matches-notice');
    if (!container || !this.data) return;

    const comp = document.getElementById('match-competition')?.value || 'oro';
    const compLabels = {
      oro: 'División Oro',
      plata: 'División Plata',
      champions: 'Champions League (Grupos)',
      champions_ko: 'Champions League (Eliminatorias)',
      estelar: 'Copa Estelar'
    };
    const compName = ['oro','plata'].includes(comp) ? LMISeason.division(this.data, comp) : (compLabels[comp] || comp);
    container.dataset.expanded = String(this.pendingNoticeExpanded);

    let totalPending = 0;
    const pendingGroups = []; // { label, jornadaNum, items: [{ matchId, phase, t1Name, t1Logo, t2Name, t2Logo, group }] }

    if (comp === 'oro' || comp === 'plata' || comp === 'champions') {
      const rounds = (this.data.fixtures && this.data.fixtures[comp]) || [];
      rounds.forEach(r => {
        const unplayed = (r.matches || []).filter(m => !m.played || m.score1 == null || m.score2 == null);
        if (unplayed.length > 0) {
          totalPending += unplayed.length;
          pendingGroups.push({
            label: r.name || `Jornada ${r.jornada}`,
            shortLabel: comp === 'champions' ? `F${r.jornada}` : `J${r.jornada}`,
            jornadaNum: r.jornada,
            items: unplayed.map(m => {
              const t1 = this.getTeamById(m.team1Id) || { name: m.team1Id, logo: 'Logos Equipos/default.png' };
              const t2 = this.getTeamById(m.team2Id) || { name: m.team2Id, logo: 'Logos Equipos/default.png' };
              return {
                matchId: m.id,
                phase: null,
                group: m.group || '',
                t1Name: t1.name,
                t1Logo: t1.logo || 'Logos Equipos/default.png',
                t2Name: t2.name,
                t2Logo: t2.logo || 'Logos Equipos/default.png'
              };
            })
          });
        }
      });
    } else {
      const koMatches = comp === 'champions_ko' ? (this.data.championsLeagueMatches || []) : (this.data.copaEstelarMatches || []);
      const unplayed = koMatches.filter(m => !m.estado || m.estado.toLowerCase() !== 'finalizado');
      if (unplayed.length > 0) {
        totalPending = unplayed.length;
        pendingGroups.push({
          label: 'Eliminatorias Pendientes',
          shortLabel: `${unplayed.length} llaves`,
          jornadaNum: null,
          items: unplayed.map(m => {
            const t1 = (this.data.teams || []).find(t => (t.name || '').toLowerCase() === (m.team1 || '').toLowerCase());
            const t2 = (this.data.teams || []).find(t => (t.name || '').toLowerCase() === (m.team2 || '').toLowerCase());
            return {
              matchId: null,
              phase: m.fase,
              group: m.fase,
              t1Name: m.team1 || 'Por definir',
              t1Logo: t1?.logo || 'Logos Equipos/default.png',
              t2Name: m.team2 || 'Por definir',
              t2Logo: t2?.logo || 'Logos Equipos/default.png',
              canLoad: !!t1 && !!t2
            };
          })
        });
      }
    }

    if (totalPending === 0) {
      container.innerHTML = `
        <div style="background: rgba(16, 185, 129, 0.1); border: 1px solid rgba(16, 185, 129, 0.35); border-radius: 10px; padding: 0.75rem 1rem; display: flex; align-items: center; gap: 0.65rem; color: #34d399; font-size: 0.88rem; font-weight: 700;">
          <i class="fa-solid fa-circle-check" style="font-size: 1.1rem;"></i>
          <span>¡Todo al día en ${compName}! No quedan fechas ni partidos pendientes por registrar.</span>
        </div>
      `;
      return;
    }

    const datesSummaryPills = pendingGroups.map(g => `
      <span style="display: inline-flex; align-items: center; gap: 0.3rem; background: rgba(245, 158, 11, 0.18); border: 1px solid rgba(245, 158, 11, 0.45); color: #fde68a; padding: 0.2rem 0.55rem; border-radius: 99px; font-size: 0.76rem; font-weight: 800;">
        ${g.label} <span style="background: rgba(0,0,0,0.35); padding: 0.05rem 0.38rem; border-radius: 99px; color: #fff;">${g.items.length}</span>
      </span>
    `).join('');

    let detailsHtml = '';
    if (this.pendingNoticeExpanded) {
      const groupsBlocks = pendingGroups.map(g => {
        const matchChips = g.items.map(item => `
          <button type="button" class="pending-match-button" ${item.canLoad === false ? 'disabled' : ''} aria-label="Cargar ${this.escape(g.label)}: ${this.escape(item.t1Name)} vs ${this.escape(item.t2Name)}" onclick="AdminApp.loadPendingMatchFromNotice('${comp}', ${g.jornadaNum ? g.jornadaNum : 'null'}, ${item.matchId ? `'${item.matchId}'` : 'null'}, ${item.phase ? `'${item.phase.replace(/'/g, "\\'")}'` : 'null'})"
            style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; background: rgba(15, 23, 42, 0.85); border: 1px solid rgba(148, 163, 184, 0.22); border-radius: 8px; padding: 0.45rem 0.7rem; color: #e2e8f0; font-size: 0.8rem; font-weight: 700; cursor: pointer; text-align: left; transition: border-color 0.15s;"
            onmouseover="this.style.borderColor='#f59e0b'" onmouseout="this.style.borderColor='rgba(148, 163, 184, 0.22)'" title="Clic para cargar este partido">
            <div style="display: flex; align-items: center; gap: 0.4rem; min-width: 0; flex: 1;">
              ${item.group ? `<span style="font-size: 0.68rem; color: #38bdf8; font-weight: 800; flex-shrink: 0;">[${item.group}]</span>` : ''}
              <img src="${item.t1Logo}" style="width: 18px; height: 18px; object-fit: contain; flex-shrink: 0;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
              <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${item.t1Name}</span>
              <span style="color: #94a3b8; font-size: 0.72rem; flex-shrink: 0;">vs</span>
              <img src="${item.t2Logo}" style="width: 18px; height: 18px; object-fit: contain; flex-shrink: 0;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
              <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${item.t2Name}</span>
            </div>
            <span style="font-size: 0.7rem; color: #f59e0b; font-weight: 800; flex-shrink: 0;">${item.canLoad === false ? 'Por definir' : 'Cargar ↗'}</span>
          </button>
        `).join('');

        return `
          <div style="margin-top: 0.75rem;">
            <div style="font-size: 0.78rem; font-weight: 800; color: #fbbf24; text-transform: uppercase; letter-spacing: 0.4px; margin-bottom: 0.4rem;">
              <i class="fa-solid fa-calendar-day"></i> ${g.label} (${g.items.length} pendiente${g.items.length > 1 ? 's' : ''})
            </div>
            <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 290px), 1fr)); gap: 0.45rem;">
              ${matchChips}
            </div>
          </div>
        `;
      }).join('');

      detailsHtml = `
        <div style="margin-top: 0.75rem; padding-top: 0.75rem; border-top: 1px solid rgba(245, 158, 11, 0.25); max-height: 320px; overflow-y: auto; padding-right: 0.25rem;">
          ${groupsBlocks}
        </div>
      `;
    }

    const datesLabel = (comp === 'oro' || comp === 'plata' || comp === 'champions')
      ? `en <strong>${pendingGroups.length}</strong> fecha${pendingGroups.length > 1 ? 's' : ''}`
      : 'en cuadro eliminatorio';

    container.innerHTML = `
      <div style="background: linear-gradient(135deg, rgba(245, 158, 11, 0.13) 0%, rgba(217, 119, 6, 0.08) 100%); border: 1.5px solid rgba(245, 158, 11, 0.5); border-radius: 10px; padding: 0.85rem 1.1rem;">
        <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.75rem;">
          <div style="display: flex; align-items: flex-start; gap: 0.75rem; flex: 1; min-width: 240px;">
            <div style="width: 36px; height: 36px; border-radius: 8px; background: rgba(245, 158, 11, 0.2); display: flex; align-items: center; justify-content: center; color: #fbbf24; font-size: 1.1rem; flex-shrink: 0;">
              <i class="fa-solid fa-triangle-exclamation"></i>
            </div>
            <div>
              <div style="font-size: 0.92rem; font-weight: 800; color: #fff;">
                Pendientes en ${compName}: <span style="color: #fbbf24;">${totalPending} partido${totalPending > 1 ? 's' : ''}</span> ${datesLabel}
              </div>
              <div class="pending-round-pills" style="display: flex; flex-wrap: wrap; gap: 0.35rem; margin-top: 0.45rem;">
                ${datesSummaryPills}
              </div>
            </div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" onclick="AdminApp.togglePendingNoticeDetails()" style="border-color: rgba(245, 158, 11, 0.5); color: #fde68a; font-weight: 800; padding: 0.45rem 0.9rem; flex-shrink: 0;">
            <i class="fa-solid ${this.pendingNoticeExpanded ? 'fa-chevron-up' : 'fa-chevron-down'}"></i>
            ${this.pendingNoticeExpanded ? 'Ocultar Equipos' : 'Ver Equipos y Fechas'}
          </button>
        </div>
        ${detailsHtml}
      </div>
    `;
  },

  // ==================== EDITOR DE ESTADÍSTICAS DE JUGADORES ====================
  initPlayerStatsEditor() {
    const teamSel = document.getElementById('stats-editor-team');
    if (teamSel && this.data && this.data.teams) {
      const prev = teamSel.value || 'all';
      teamSel.innerHTML = '<option value="all">-- Todos los Clubes --</option>';
      const sortedTeams = [...this.data.teams]
        .filter(t => !t.hidden && t.division !== 'inactivo' && (!!AdminApp.data.seasonConfig || t.id !== 'vascodagama'))
        .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      sortedTeams.forEach(t => {
        const opt = document.createElement('option');
        opt.value = t.id;
        opt.textContent = `${t.name} (${(t.division || 'oro').toUpperCase()})`;
        teamSel.appendChild(opt);
      });
      if (prev === 'all' || sortedTeams.some(t => t.id === prev)) {
        teamSel.value = prev;
      }
    }
    this.renderPlayerStatsEditor();
  },

  resetPlayerStatsFilters() {
    const searchEl = document.getElementById('stats-editor-search');
    const divEl = document.getElementById('stats-editor-div');
    const teamEl = document.getElementById('stats-editor-team');
    const activeEl = document.getElementById('stats-editor-only-active');
    if (searchEl) searchEl.value = '';
    if (divEl) divEl.value = 'all';
    if (teamEl) teamEl.value = 'all';
    if (activeEl) activeEl.checked = false;
    this.renderPlayerStatsEditor();
  },

  normalizeSearchText(str) {
    return (str || '').toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  },

  renderPlayerStatsEditor() {
    const tbody = document.getElementById('stats-editor-tbody');
    const badge = document.getElementById('stats-editor-count-badge');
    if (!tbody || !this.data || !this.data.players) return;

    const query = this.normalizeSearchText(document.getElementById('stats-editor-search')?.value || '');
    const divFilter = document.getElementById('stats-editor-div')?.value || 'all';
    const teamFilter = document.getElementById('stats-editor-team')?.value || 'all';
    const onlyActive = !!document.getElementById('stats-editor-only-active')?.checked;

    const teamMap = {};
    (this.data.teams || []).forEach(t => { teamMap[t.id] = t; });

    let filtered = this.data.players.filter(p => {
      const team = teamMap[p.teamId];
      if (!team || team.hidden || team.division === 'inactivo') return false;
      const tDiv = (team.division || 'oro').toLowerCase();

      if (divFilter !== 'all' && tDiv !== divFilter) return false;
      if (teamFilter !== 'all' && p.teamId !== teamFilter) return false;

      const gTot = (p.goals_liga || 0) + (p.goals_champions || 0) + (p.goals_estelar || 0);
      const aTot = (p.assists_liga || 0) + (p.assists_champions || 0) + (p.assists_estelar || 0);
      if (onlyActive && gTot === 0 && aTot === 0 && (p.goals || 0) === 0 && (p.assists || 0) === 0) {
        return false;
      }

      if (query) {
        const pName = this.normalizeSearchText(p.name);
        const tName = this.normalizeSearchText(team.name);
        if (!pName.includes(query) && !tName.includes(query)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      const ga = (a.goals || 0) - (b.goals || 0);
      if (ga !== 0) return -ga;
      const aa = (a.assists || 0) - (b.assists || 0);
      if (aa !== 0) return -aa;
      return (a.name || '').localeCompare(b.name || '');
    });

    const totalMatched = filtered.length;
    if (badge) {
      badge.textContent = `${totalMatched} jugador${totalMatched === 1 ? '' : 'es'}`;
    }

    const isUnfiltered = !query && teamFilter === 'all' && divFilter === 'all' && !onlyActive;
    const limit = isUnfiltered ? 60 : 150;
    const visible = filtered.slice(0, limit);

    if (visible.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="10" style="text-align: center; padding: 2rem; color: #94a3b8; font-size: 0.9rem;">
            No se encontraron jugadores con los filtros seleccionados.
          </td>
        </tr>
      `;
      return;
    }

    const numInputStyle = 'width: 56px; text-align: center; padding: 0.3rem 0.25rem; background: #0b1120; border: 1px solid rgba(148, 163, 184, 0.3); border-radius: 6px; color: #fff; font-weight: 700; font-size: 0.85rem;';

    let rowsHtml = visible.map(p => {
      const team = teamMap[p.teamId] || { name: p.teamId, logo: 'Logos Equipos/default.png', division: 'oro' };
      const divBadgeColor = (team.division || 'oro').toLowerCase() === 'plata' ? '#94a3b8' : '#facc15';
      const gLiga = p.goals_liga ?? p.goals ?? 0;
      const aLiga = p.assists_liga ?? p.assists ?? 0;
      const gUcl = p.goals_champions ?? 0;
      const aUcl = p.assists_champions ?? 0;
      const gCopa = p.goals_estelar ?? 0;
      const aCopa = p.assists_estelar ?? 0;
      const gTot = gLiga + gUcl + gCopa;
      const aTot = aLiga + aUcl + aCopa;

      return `
        <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);" id="stats-row-${p.id}">
          <td style="padding: 0.6rem 0.6rem;">
            <div style="display: flex; align-items: center; gap: 0.45rem;">
              <span class="badge" style="background: rgba(56, 189, 248, 0.15); color: #38bdf8; font-size: 0.68rem; font-weight: 800; min-width: 34px; text-align: center;">${p.position || 'JUG'}</span>
              <span style="font-weight: 700; color: #fff; font-size: 0.88rem;">${p.name}</span><button type="button" class="btn btn-secondary btn-sm" onclick="AdminApp.showPlayerEventDetail('${p.id}')">Detalle</button>
            </div>
          </td>
          <td style="padding: 0.6rem 0.6rem;">
            <div style="display: flex; align-items: center; gap: 0.45rem;">
              <img src="${team.logo || 'Logos Equipos/default.png'}" style="width: 22px; height: 22px; object-fit: contain;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
              <span style="font-size: 0.82rem; color: #cbd5e1; font-weight: 600;">${team.name}</span>
              <span style="font-size: 0.65rem; font-weight: 800; color: ${divBadgeColor}; text-transform: uppercase;">${team.division || 'oro'}</span>
            </div>
          </td>
          <td style="padding: 0.5rem 0.35rem; text-align: center;">
            <input type="number" min="0" id="st-gl-${p.id}" value="${gLiga}" style="${numInputStyle}" oninput="AdminApp.updatePlayerStatsPreview('${p.id}')">
          </td>
          <td style="padding: 0.5rem 0.35rem; text-align: center;">
            <input type="number" min="0" id="st-al-${p.id}" value="${aLiga}" style="${numInputStyle}" oninput="AdminApp.updatePlayerStatsPreview('${p.id}')">
          </td>
          <td style="padding: 0.5rem 0.35rem; text-align: center;">
            <input type="number" min="0" id="st-gu-${p.id}" value="${gUcl}" style="${numInputStyle}" oninput="AdminApp.updatePlayerStatsPreview('${p.id}')">
          </td>
          <td style="padding: 0.5rem 0.35rem; text-align: center;">
            <input type="number" min="0" id="st-au-${p.id}" value="${aUcl}" style="${numInputStyle}" oninput="AdminApp.updatePlayerStatsPreview('${p.id}')">
          </td>
          <td style="padding: 0.5rem 0.35rem; text-align: center;">
            <input type="number" min="0" id="st-gc-${p.id}" value="${gCopa}" style="${numInputStyle}" oninput="AdminApp.updatePlayerStatsPreview('${p.id}')">
          </td>
          <td style="padding: 0.5rem 0.35rem; text-align: center;">
            <input type="number" min="0" id="st-ac-${p.id}" value="${aCopa}" style="${numInputStyle}" oninput="AdminApp.updatePlayerStatsPreview('${p.id}')">
          </td>
          <td style="padding: 0.5rem 0.5rem; text-align: center;">
            <span id="st-tot-${p.id}" style="font-weight: 900; font-size: 0.85rem; color: #fde047;">${gTot}G / ${aTot}A</span>
          </td>
          <td style="padding: 0.5rem 0.6rem; text-align: center; white-space: nowrap;">
            <button type="button" class="btn btn-success btn-sm" onclick="AdminApp.savePlayerStatsRow('${p.id}')" style="padding: 0.32rem 0.65rem; font-size: 0.78rem; font-weight: 800;" title="Guardar estadísticas de ${p.name}">
              <i class="fa-solid fa-floppy-disk"></i> Guardar
            </button>
            <button type="button" class="btn btn-secondary btn-sm" onclick="AdminApp.resetPlayerStatsRow('${p.id}')" style="padding: 0.32rem 0.5rem; font-size: 0.78rem; color: #fca5a5;" title="Poner en 0 todas sus estadísticas">
              <i class="fa-solid fa-eraser"></i>
            </button>
          </td>
        </tr>
      `;
    }).join('');

    if (totalMatched > visible.length) {
      rowsHtml += `
        <tr>
          <td colspan="10" style="text-align: center; padding: 0.9rem; color: #94a3b8; font-size: 0.82rem; background: rgba(15, 23, 42, 0.5);">
            Mostrando <strong>${visible.length}</strong> de <strong>${totalMatched}</strong> jugadores. Usa el buscador o selecciona un club para ver resultados específicos.
          </td>
        </tr>
      `;
    }

    tbody.innerHTML = rowsHtml;
  },

  updatePlayerStatsPreview(playerId) {
    const val = (id) => Math.max(0, parseInt(document.getElementById(id)?.value, 10) || 0);
    const gTot = val(`st-gl-${playerId}`) + val(`st-gu-${playerId}`) + val(`st-gc-${playerId}`);
    const aTot = val(`st-al-${playerId}`) + val(`st-au-${playerId}`) + val(`st-ac-${playerId}`);
    const totEl = document.getElementById(`st-tot-${playerId}`);
    if (totEl) {
      totEl.textContent = `${gTot}G / ${aTot}A`;
      totEl.style.color = '#38bdf8';
    }
  },

  async savePlayerStatsRow(playerId) {
    const player = this.getPlayerById(playerId);
    if (!player) return;

    const val = (id) => Math.max(0, parseInt(document.getElementById(id)?.value, 10) || 0);
    const gLiga = val(`st-gl-${playerId}`);
    const aLiga = val(`st-al-${playerId}`);
    const gUcl = val(`st-gu-${playerId}`);
    const aUcl = val(`st-au-${playerId}`);
    const gCopa = val(`st-gc-${playerId}`);
    const aCopa = val(`st-ac-${playerId}`);

    const gTot = gLiga + gUcl + gCopa;
    const aTot = aLiga + aUcl + aCopa;

    player.goals_liga = gLiga;
    player.assists_liga = aLiga;
    player.goals_champions = gUcl;
    player.assists_champions = aUcl;
    player.goals_estelar = gCopa;
    player.assists_estelar = aCopa;
    player.goals = gTot;
    player.assists = aTot;

    // Sincronizar statsByTeam manteniendo intactos los registros de clubes anteriores si existen
    if (!player.statsByTeam) player.statsByTeam = {};
    const teamId = player.teamId;
    if (teamId) {
      let otherGL = 0, otherAL = 0, otherGU = 0, otherAU = 0, otherGC = 0, otherAC = 0;
      Object.values(player.statsByTeam).forEach(entry => {
        if (entry.teamId !== teamId) {
          otherGL += (entry.goals_liga || 0);
          otherAL += (entry.assists_liga || 0);
          otherGU += (entry.goals_champions || 0);
          otherAU += (entry.assists_champions || 0);
          otherGC += (entry.goals_estelar || 0);
          otherAC += (entry.assists_estelar || 0);
        }
      });

      const curGL = Math.max(0, gLiga - otherGL);
      const curAL = Math.max(0, aLiga - otherAL);
      const curGU = Math.max(0, gUcl - otherGU);
      const curAU = Math.max(0, aUcl - otherAU);
      const curGC = Math.max(0, gCopa - otherGC);
      const curAC = Math.max(0, aCopa - otherAC);

      const teamObj = this.getTeamById(teamId);
      player.statsByTeam[teamId] = {
        teamId,
        teamName: teamObj ? teamObj.name : teamId,
        goals_liga: curGL,
        assists_liga: curAL,
        goals_champions: curGU,
        assists_champions: curAU,
        goals_estelar: curGC,
        assists_estelar: curAC,
        goals: curGL + curGU + curGC,
        assists: curAL + curAU + curAC
      };
    }

    const totEl = document.getElementById(`st-tot-${playerId}`);
    if (totEl) {
      totEl.textContent = `${gTot}G / ${aTot}A`;
      totEl.style.color = '#fde047';
    }

    this.markDirty();
    await this.saveData(true);
    this.renderDashboard();
    this.renderTopScorers();
    this.renderTeamsView();
    this.showToast(`✅ Estadísticas de ${player.name} guardadas (${gTot}G / ${aTot}A).`, 'success');
  },

  async resetPlayerStatsRow(playerId) {
    const player = this.getPlayerById(playerId);
    if (!player) return;
    if (!confirm(`¿Seguro que deseas poner en 0 todos los goles y asistencias de ${player.name}?`)) return;

    ['st-gl-', 'st-al-', 'st-gu-', 'st-au-', 'st-gc-', 'st-ac-'].forEach(prefix => {
      const el = document.getElementById(`${prefix}${playerId}`);
      if (el) el.value = 0;
    });
    if (player.statsByTeam) {
      player.statsByTeam = {};
    }
    await this.savePlayerStatsRow(playerId);
  },

  // =========================================================================
  // SUB-NAVEGACIÓN DE CONTROL WEB Y ADMINISTRADOR
  // =========================================================================
  switchWebControlSubTab(tab = 'all') {
    const tabs = ['all', 'web', 'admin', 'system'];
    tabs.forEach(t => {
      const btn = document.getElementById(`wc-tab-btn-${t}`);
      if (btn) btn.classList.toggle('active', t === tab);
    });

    const panelWeb = document.getElementById('wc-panel-web');
    const panelAdmin = document.getElementById('wc-panel-admin');
    const panelSystem = document.getElementById('wc-panel-system');

    if (panelWeb) panelWeb.style.display = (tab === 'all' || tab === 'web') ? 'block' : 'none';
    if (panelAdmin) panelAdmin.style.display = (tab === 'all' || tab === 'admin') ? 'block' : 'none';
    if (panelSystem) panelSystem.style.display = (tab === 'all' || tab === 'system') ? 'block' : 'none';
  },

  // =========================================================================
  // MÓDULO: GENERADOR DINÁMICO DE TORNEOS, FECHAS Y ELIMINATORIAS
  // =========================================================================
  tgenSelectedTeamIds: new Set(),
  tgenInitialized: false,
  tgenLastPlan: null,

  getActiveSelectableTeams() {
    if (!this.data || !Array.isArray(this.data.teams)) return [];
    return this.data.teams.filter(t => !t.hidden && (!!AdminApp.data.seasonConfig || t.id !== 'vascodagama'));
  },

  initTournamentGeneratorView() {
    if (!this.data || !this.data.teams) return;
    if (!this.tgenInitialized) {
      this.tgenInitialized = true;
      this.onTgenCompetitionChange();
      return;
    }
    this.onTgenFormatChange();
    this.renderTgenTeamsGrid();
  },

  onTgenCompetitionChange() {
    const comp = document.getElementById('tgen-competition')?.value || 'oro';
    const formatSel = document.getElementById('tgen-format');
    const legsSel = document.getElementById('tgen-legs');
    const groupsCountSel = document.getElementById('tgen-groups-count');
    const koStageSel = document.getElementById('tgen-ko-stage');
    const koLegsSel = document.getElementById('tgen-ko-legs');

    const previewCard = document.getElementById('tgen-preview-card');
    if (previewCard) previewCard.style.display = 'none';
    this.tgenLastPlan = null;

    if (comp === 'oro') {
      if (formatSel) formatSel.value = 'league';
      if (legsSel) legsSel.value = 'single';
      this.selectTgenTeamsPreset('oro');
    } else if (comp === 'plata') {
      if (formatSel) formatSel.value = 'league';
      if (legsSel) legsSel.value = 'single';
      this.selectTgenTeamsPreset('plata');
    } else if (comp === 'champions') {
      if (formatSel) formatSel.value = 'groups_knockout';
      if (legsSel) legsSel.value = 'single';
      if (groupsCountSel) groupsCountSel.value = 'auto';
      if (koStageSel) koStageSel.value = '16';
      if (koLegsSel) koLegsSel.value = 'two_legs_final_single';
      this.selectTgenTeamsPreset('all');
    } else if (comp === 'estelar') {
      if (formatSel) formatSel.value = 'knockout_only';
      if (koStageSel) koStageSel.value = 'auto';
      if (koLegsSel) koLegsSel.value = 'single';
      this.selectTgenTeamsPreset('all');
    }

    this.onTgenFormatChange();
  },

  onTgenFormatChange() {
    const format = document.getElementById('tgen-format')?.value || 'league';
    const boxLeagueLegs = document.getElementById('tgen-box-league-legs');
    const boxGroupsCount = document.getElementById('tgen-box-groups-count');
    const boxKoQualifiers = document.getElementById('tgen-box-ko-qualifiers');
    const boxKoLegs = document.getElementById('tgen-box-ko-legs');

    if (boxLeagueLegs) {
      boxLeagueLegs.style.display = (format === 'league' || format === 'groups_knockout' || format === 'league_playoffs') ? 'block' : 'none';
    }
    if (boxGroupsCount) {
      boxGroupsCount.style.display = (format === 'groups_knockout') ? 'block' : 'none';
    }
    if (boxKoQualifiers) {
      boxKoQualifiers.style.display = (format === 'groups_knockout' || format === 'league_playoffs') ? 'block' : 'none';
    }
    if (boxKoLegs) {
      boxKoLegs.style.display = (format === 'groups_knockout' || format === 'knockout_only' || format === 'league_playoffs') ? 'block' : 'none';
    }

    const previewCard = document.getElementById('tgen-preview-card');
    if (previewCard) previewCard.style.display = 'none';
    this.tgenLastPlan = null;

    this.updateTgenSummary();
  },

  selectTgenTeamsPreset(preset) {
    const allTeams = this.getActiveSelectableTeams();
    this.tgenSelectedTeamIds = new Set();

    if (preset === 'all') {
      allTeams.forEach(t => this.tgenSelectedTeamIds.add(t.id));
    } else if (preset === 'oro') {
      allTeams.filter(t => (t.division || 'oro') === 'oro').forEach(t => this.tgenSelectedTeamIds.add(t.id));
    } else if (preset === 'plata') {
      allTeams.filter(t => (t.division || 'oro') === 'plata').forEach(t => this.tgenSelectedTeamIds.add(t.id));
    } else if (preset === 'top16') {
      const sorted = [...allTeams].sort((a, b) => {
        const dA = (a.division || 'oro') === 'oro' ? 0 : 1;
        const dB = (b.division || 'oro') === 'oro' ? 0 : 1;
        if (dA !== dB) return dA - dB;
        return (a.name || '').localeCompare(b.name || '');
      });
      sorted.slice(0, 16).forEach(t => this.tgenSelectedTeamIds.add(t.id));
    } else if (preset === 'top8') {
      const sorted = [...allTeams].sort((a, b) => {
        const dA = (a.division || 'oro') === 'oro' ? 0 : 1;
        const dB = (b.division || 'oro') === 'oro' ? 0 : 1;
        if (dA !== dB) return dA - dB;
        return (a.name || '').localeCompare(b.name || '');
      });
      sorted.slice(0, 8).forEach(t => this.tgenSelectedTeamIds.add(t.id));
    }

    const previewCard = document.getElementById('tgen-preview-card');
    if (previewCard) previewCard.style.display = 'none';
    this.tgenLastPlan = null;

    this.renderTgenTeamsGrid();
  },

  toggleTgenTeam(teamId) {
    if (this.tgenSelectedTeamIds.has(teamId)) {
      this.tgenSelectedTeamIds.delete(teamId);
    } else {
      this.tgenSelectedTeamIds.add(teamId);
    }
    const previewCard = document.getElementById('tgen-preview-card');
    if (previewCard) previewCard.style.display = 'none';
    this.tgenLastPlan = null;

    this.renderTgenTeamsGrid();
  },

  renderTgenTeamsGrid() {
    const grid = document.getElementById('tgen-teams-grid');
    const countBadge = document.getElementById('tgen-selected-count');
    if (countBadge) countBadge.textContent = `${this.tgenSelectedTeamIds.size} seleccionados`;
    if (!grid) return;

    const searchQ = (document.getElementById('tgen-team-search')?.value || '').trim().toLowerCase();
    const allTeams = this.getActiveSelectableTeams().slice().sort((a, b) => {
      const dA = (a.division || 'oro') === 'oro' ? 0 : 1;
      const dB = (b.division || 'oro') === 'oro' ? 0 : 1;
      if (dA !== dB) return dA - dB;
      return (a.name || '').localeCompare(b.name || '');
    });

    const filtered = searchQ
      ? allTeams.filter(t => (t.name || '').toLowerCase().includes(searchQ) || (t.division || '').toLowerCase().includes(searchQ))
      : allTeams;

    if (filtered.length === 0) {
      grid.innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 1.5rem; color: #94a3b8;">No se encontraron clubes con ese filtro.</div>`;
      this.updateTgenSummary();
      return;
    }

    grid.innerHTML = filtered.map(team => {
      const isSelected = this.tgenSelectedTeamIds.has(team.id);
      const isOro = (team.division || 'oro') === 'oro';
      const divBadge = isOro
        ? `<span style="font-size: 0.65rem; font-weight: 800; padding: 0.1rem 0.4rem; border-radius: 99px; background: rgba(245, 158, 11, 0.2); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.35);">ORO</span>`
        : `<span style="font-size: 0.65rem; font-weight: 800; padding: 0.1rem 0.4rem; border-radius: 99px; background: rgba(148, 163, 184, 0.2); color: #cbd5e1; border: 1px solid rgba(148, 163, 184, 0.35);">PLATA</span>`;

      return `
        <div class="tgen-team-card ${isSelected ? 'selected' : ''}" onclick="AdminApp.toggleTgenTeam('${this.escape(team.id)}')">
          <div style="width: 18px; height: 18px; border-radius: 4px; border: 1.5px solid ${isSelected ? '#38bdf8' : 'rgba(148,163,184,0.4)'}; background: ${isSelected ? '#0284c7' : 'transparent'}; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 0.7rem; flex-shrink: 0;">
            ${isSelected ? '<i class="fa-solid fa-check"></i>' : ''}
          </div>
          <img src="${this.escape(team.logo || 'Logos Equipos/default.png')}" alt="" style="width: 24px; height: 24px; object-fit: contain; flex-shrink: 0;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
          <span style="font-size: 0.82rem; font-weight: 700; color: ${isSelected ? '#ffffff' : '#94a3b8'}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1;">${this.escape(team.name)}</span>
          ${divBadge}
        </div>
      `;
    }).join('');

    this.updateTgenSummary();
  },

  generateBergerRoundRobin(teamIds, legsMode = 'single') {
    const cleanIds = [...teamIds];
    if (cleanIds.length < 2) return [];

    if (cleanIds.length % 2 !== 0) {
      cleanIds.push('BYE');
    }

    const total = cleanIds.length;
    const numRounds = total - 1;
    const half = total / 2;

    const fixed = cleanIds[0];
    let rotating = cleanIds.slice(1);
    const singleRounds = [];

    for (let r = 0; r < numRounds; r++) {
      const currentOrder = [fixed, ...rotating];
      const matches = [];
      let restingTeamId = null;

      for (let i = 0; i < half; i++) {
        let t1 = currentOrder[i];
        let t2 = currentOrder[total - 1 - i];

        if (t1 === 'BYE') {
          restingTeamId = t2;
        } else if (t2 === 'BYE') {
          restingTeamId = t1;
        } else {
          if ((r + i) % 2 === 1) {
            const tmp = t1;
            t1 = t2;
            t2 = tmp;
          }
          matches.push([t1, t2]);
        }
      }

      singleRounds.push({
        jornada: r + 1,
        type: 'ida',
        restingTeamId,
        matches
      });

      rotating = [rotating[rotating.length - 1], ...rotating.slice(0, rotating.length - 1)];
    }

    if (legsMode === 'ucl_5') {
      return singleRounds.slice(0, Math.min(5, singleRounds.length));
    }

    if (legsMode === 'double') {
      const vueltaRounds = singleRounds.map((sr, idx) => ({
        jornada: numRounds + idx + 1,
        type: 'vuelta',
        restingTeamId: sr.restingTeamId,
        matches: sr.matches.map(([t1, t2]) => [t2, t1])
      }));
      return [...singleRounds, ...vueltaRounds];
    }

    return singleRounds;
  },

  generateDynamicKnockoutBracket(participantNames, koLegsMode = 'single', targetStartStage = 'auto') {
    const names = [...participantNames];
    const total = names.length;
    if (total < 2) return [];

    const addTie = (list, faseBase, teamA, teamB, isFinalRound = false) => {
      const useTwoLegs = isFinalRound
        ? (koLegsMode === 'two_legs_all')
        : (koLegsMode === 'two_legs_final_single' || koLegsMode === 'two_legs_all');

      if (useTwoLegs) {
        list.push({
          fase: `${faseBase} (Ida)`,
          team1: teamA,
          score1: '',
          team2: teamB,
          score2: '',
          estado: 'Pendiente'
        });
        list.push({
          fase: `${faseBase} (Vuelta)`,
          team1: teamB,
          score1: '',
          team2: teamA,
          score2: '',
          estado: 'Pendiente'
        });
      } else {
        list.push({
          fase: faseBase,
          team1: teamA,
          score1: '',
          team2: teamB,
          score2: '',
          estado: 'Pendiente'
        });
      }
    };

    // Determinar potencia de 2 base para el cuadro principal (máximo 16 para Octavos)
    let mainBracketSize = 16;
    if (targetStartStage !== 'auto') {
      const parsed = parseInt(targetStartStage, 10);
      if ([16, 8, 4, 2].includes(parsed)) {
        mainBracketSize = parsed;
      }
    } else {
      if (total >= 16) mainBracketSize = 16;
      else if (total >= 8) mainBracketSize = 8;
      else if (total >= 4) mainBracketSize = 4;
      else mainBracketSize = 2;
    }

    const koMatches = [];
    let mainStageParticipants = [];

    if (total > mainBracketSize) {
      // Generar Ronda Previa para reducir `total` clubes exactamente a `mainBracketSize`
      const prelimTiesCount = Math.min(mainBracketSize, total - mainBracketSize);
      const directCount = mainBracketSize - prelimTiesCount;
      const directTeams = names.slice(0, directCount);
      const prelimTeams = names.slice(directCount, directCount + prelimTiesCount * 2);

      const prelimWinners = [];
      for (let i = 0; i < prelimTiesCount; i++) {
        const tieName = `Ronda Previa ${i + 1}`;
        const tA = prelimTeams[i * 2] || 'Por clasificar';
        const tB = prelimTeams[i * 2 + 1] || 'Por clasificar';
        addTie(koMatches, tieName, tA, tB, false);
        prelimWinners.push(`Ganador ${tieName}`);
      }

      // Intercalar clasificados directos con ganadores de Ronda Previa para que las primeras llaves reciban a los ganadores de Previa
      let dIdx = 0;
      for (let i = 0; i < prelimWinners.length; i++) {
        mainStageParticipants.push(prelimWinners[i]);
        if (dIdx < directTeams.length) {
          mainStageParticipants.push(directTeams[dIdx++]);
        }
      }
      while (dIdx < directTeams.length) {
        mainStageParticipants.push(directTeams[dIdx++]);
      }
    } else {
      mainStageParticipants = names.slice(0, mainBracketSize);
      while (mainStageParticipants.length < mainBracketSize) {
        mainStageParticipants.push('Por clasificar');
      }
    }

    // Construir fases desde mainBracketSize hasta la Gran Final
    const stageConfig = [
      { size: 16, prefix: 'Octavos', count: 8 },
      { size: 8, prefix: 'Cuartos', count: 4 },
      { size: 4, prefix: 'Semifinal', count: 2 },
      { size: 2, prefix: 'Final', count: 1 }
    ];

    let currentSlots = mainStageParticipants;
    let started = false;

    for (const st of stageConfig) {
      if (st.size === mainBracketSize) started = true;
      if (!started) continue;

      const nextSlots = [];
      for (let i = 1; i <= st.count; i++) {
        const isFinal = (st.size === 2);
        const tieName = isFinal ? 'Final' : `${st.prefix} ${i}`;
        const tA = currentSlots[(i - 1) * 2] || 'Por clasificar';
        const tB = currentSlots[(i - 1) * 2 + 1] || 'Por clasificar';
        addTie(koMatches, tieName, tA, tB, isFinal);
        nextSlots.push(`Ganador ${tieName}`);
      }
      currentSlots = nextSlots;
    }

    return koMatches;
  },

  buildDynamicTournamentPlan() {
    const comp = document.getElementById('tgen-competition')?.value || 'oro';
    const format = document.getElementById('tgen-format')?.value || 'league';
    const seeding = document.getElementById('tgen-seeding')?.value || 'random';
    const legsMode = document.getElementById('tgen-legs')?.value || 'single';
    const groupsCountOpt = document.getElementById('tgen-groups-count')?.value || 'auto';
    const koStageOpt = document.getElementById('tgen-ko-stage')?.value || 'auto';
    const koLegsMode = document.getElementById('tgen-ko-legs')?.value || 'single';

    const allTeams = this.getActiveSelectableTeams();
    let selectedTeams = allTeams.filter(t => this.tgenSelectedTeamIds.has(t.id));

    if (seeding === 'random') {
      selectedTeams = [...selectedTeams].sort(() => Math.random() - 0.5);
    } else {
      selectedTeams = [...selectedTeams].sort((a, b) => {
        const dA = (a.division || 'oro') === 'oro' ? 0 : 1;
        const dB = (b.division || 'oro') === 'oro' ? 0 : 1;
        if (dA !== dB) return dA - dB;
        return (a.name || '').localeCompare(b.name || '');
      });
    }

    const N = selectedTeams.length;
    const plan = {
      comp,
      format,
      seeding,
      legsMode,
      groupsCountOpt,
      koStageOpt,
      koLegsMode,
      teams: selectedTeams,
      groups: null,
      fixtures: [],
      koMatches: [],
      totalLeagueMatches: 0,
      totalKoMatches: 0
    };

    if (N < 2) return plan;

    if (format === 'league' || format === 'league_playoffs') {
      const rawRounds = this.generateBergerRoundRobin(selectedTeams.map(t => t.id), legsMode);
      plan.fixtures = rawRounds.map(r => {
        const matches = r.matches.map(([t1, t2], idx) => ({
          id: `${comp}_j${r.jornada}_m${idx + 1}`,
          jornada: r.jornada,
          team1Id: t1,
          team2Id: t2,
          score1: null,
          score2: null,
          played: false,
          events: []
        }));
        plan.totalLeagueMatches += matches.length;
        return {
          jornada: r.jornada,
          name: `Jornada ${r.jornada}`,
          type: r.type,
          restingTeamId: r.restingTeamId || null,
          matches
        };
      });

      if (format === 'league_playoffs') {
        let koSize = koStageOpt === 'auto' ? (N >= 16 ? 8 : (N >= 8 ? 4 : 2)) : parseInt(koStageOpt, 10);
        if (koSize > N) koSize = Math.pow(2, Math.floor(Math.log2(N)));
        const seededPlaceholders = [];
        for (let i = 1; i <= koSize / 2; i++) {
          seededPlaceholders.push(`${i}° Liga Regular`);
          seededPlaceholders.push(`${koSize + 1 - i}° Liga Regular`);
        }
        plan.koMatches = this.generateDynamicKnockoutBracket(seededPlaceholders, koLegsMode, String(koSize));
        plan.totalKoMatches = plan.koMatches.length;
      }
    } else if (format === 'groups_knockout') {
      let numGroups = 4;
      if (groupsCountOpt !== 'auto') {
        numGroups = Math.max(2, Math.min(8, parseInt(groupsCountOpt, 10) || 4));
      } else {
        // Six groups are required from 18 clubs onward so that first place,
        // second place and the best third-place teams can fill a round of 16.
        if (N >= 18) numGroups = 6;
        else if (N >= 16) numGroups = 4;
        else if (N >= 9) numGroups = 3;
        else numGroups = 2;
      }
      if (numGroups > Math.floor(N / 2)) {
        numGroups = Math.max(1, Math.floor(N / 2));
      }

      const groupLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
      const groupsObj = {};
      const baseSize = Math.floor(N / numGroups);
      const extra = N % numGroups;

      let cursor = 0;
      const perGroupSchedules = {};
      let maxGroupRounds = 0;

      for (let g = 0; g < numGroups; g++) {
        const gName = `Grupo ${groupLetters[g] || (g + 1)}`;
        const gSize = baseSize + (g < extra ? 1 : 0);
        const gTeamIds = selectedTeams.slice(cursor, cursor + gSize).map(t => t.id);
        cursor += gSize;

        groupsObj[gName] = {
          name: gName,
          size: gSize,
          teams: gTeamIds
        };

        const gSchedule = this.generateBergerRoundRobin(gTeamIds, legsMode === 'double' ? 'double' : 'single');
        perGroupSchedules[gName] = gSchedule;
        if (gSchedule.length > maxGroupRounds) maxGroupRounds = gSchedule.length;
      }

      plan.groups = groupsObj;

      // Combinar las fechas de cada grupo en Jornadas sincronizadas (1..maxGroupRounds)
      for (let rIdx = 0; rIdx < maxGroupRounds; rIdx++) {
        const jNum = rIdx + 1;
        const roundMatches = [];
        const restingList = [];

        Object.keys(groupsObj).forEach(gName => {
          const gSched = perGroupSchedules[gName] || [];
          // Distribuir proporcionalmente si un grupo tiene menos fechas (ej. grupos de 4 vs grupos de 5)
          let targetRound = null;
          if (gSched.length === maxGroupRounds) {
            targetRound = gSched[rIdx];
          } else {
            // Mapear sin repetir fechas
            const mappedIdx = Math.floor((rIdx * gSched.length) / maxGroupRounds);
            const prevMappedIdx = rIdx > 0 ? Math.floor(((rIdx - 1) * gSched.length) / maxGroupRounds) : -1;
            if (mappedIdx !== prevMappedIdx && gSched[mappedIdx]) {
              targetRound = gSched[mappedIdx];
            }
          }

          if (targetRound) {
            if (targetRound.restingTeamId) {
              restingList.push({ group: gName, teamId: targetRound.restingTeamId });
            }
            targetRound.matches.forEach(([t1, t2]) => {
              roundMatches.push({
                id: `${comp}_j${jNum}_m${roundMatches.length + 1}`,
                jornada: jNum,
                group: gName,
                team1Id: t1,
                team2Id: t2,
                score1: null,
                score2: null,
                played: false,
                events: []
              });
            });
          }
        });

        if (roundMatches.length > 0) {
          plan.totalLeagueMatches += roundMatches.length;
          plan.fixtures.push({
            jornada: plan.fixtures.length + 1,
            name: `Jornada ${plan.fixtures.length + 1}`,
            type: 'ida',
            restingTeams: restingList,
            restingTeamId: restingList[0]?.teamId || null,
            matches: roundMatches
          });
        }
      }

      // Generar las llaves de Eliminatorias posteriores a Fase de Grupos hasta la Final
      let koTarget = 8;
      if (koStageOpt !== 'auto') {
        koTarget = parseInt(koStageOpt, 10) || 8;
      } else {
        if (N >= 16) koTarget = 16;
        else if (N >= 8) koTarget = 8;
        else koTarget = 4;
      }

      const groupNames = Object.keys(groupsObj);
      const directQualifiers = groupNames.length * 2;
      const availableThirds = groupNames.filter(gn => (groupsObj[gn].teams || []).length >= 3).length;
      const totalEligible = directQualifiers + availableThirds;
      const validKoSizes = [2, 4, 8, 16].filter(size => size >= directQualifiers && size <= totalEligible);
      const requestedKoSize = koStageOpt !== 'auto' ? parseInt(koStageOpt, 10) : null;
      koTarget = validKoSizes.includes(requestedKoSize)
        ? requestedKoSize
        : (validKoSizes[0] || Math.pow(2, Math.floor(Math.log2(Math.max(2, totalEligible)))));
      koTarget = Math.max(2, Math.min(16, koTarget));
      const qualifiersPlaceholders = [];
      const firstsList = groupNames.map(gn => `1° ${gn}`);
      const secondsList = groupNames.map(gn => `2° ${gn}`);

      let bestThirdsNeeded = Math.max(0, koTarget - (firstsList.length + secondsList.length));
      const thirdsList = [];
      for (let t = 1; t <= bestThirdsNeeded; t++) {
        thirdsList.push(`Mejor 3° #${t}`);
      }

      const qualifiedSlots = [...firstsList, ...secondsList, ...thirdsList].slice(0, koTarget);
      const totalPairs = Math.floor(koTarget / 2);

      for (let p = 0; p < totalPairs; p++) {
        const slotA = qualifiedSlots[p] || `Clasificado ${p * 2 + 1}`;
        const slotB = qualifiedSlots[qualifiedSlots.length - 1 - p] || `Clasificado ${p * 2 + 2}`;
        qualifiersPlaceholders.push(slotA, slotB);
      }

      plan.koMatches = this.generateDynamicKnockoutBracket(qualifiersPlaceholders, koLegsMode, String(koTarget));
      plan.totalKoMatches = plan.koMatches.length;
      plan.qualificationConfig = {
        groupCount: groupNames.length,
        directQualifiers,
        bestThirdsCount: bestThirdsNeeded,
        targetKoSize: koTarget
      };
      if (comp === 'champions' && typeof LMIChampions12 !== 'undefined' && LMIChampions12.activo(this.data) && groupNames.length === 6) {
        plan.koMatches = LMIChampions12.provisional(groupNames);
        plan.totalKoMatches = plan.koMatches.length;
        plan.qualificationConfig = {...this.data.championsQualificationConfig, groupCount:6, directQualifiers:12, bestThirdsCount:0, targetKoSize:8};
      }
    } else if (format === 'knockout_only') {
      const teamNames = selectedTeams.map(t => t.name);
      plan.koMatches = this.generateDynamicKnockoutBracket(teamNames, koLegsMode, koStageOpt);
      plan.totalKoMatches = plan.koMatches.length;
    }

    return plan;
  },

  updateTgenSummary() {
    const summaryEl = document.getElementById('tgen-formula-summary');
    if (!summaryEl) return;

    const N = this.tgenSelectedTeamIds.size;
    if (N < 2) {
      summaryEl.innerHTML = `<span style="color: #f87171; font-weight: 800;"><i class="fa-solid fa-triangle-exclamation"></i> Selecciona al menos 2 clubes para calcular las jornadas y fases del torneo.</span>`;
      return;
    }

    const plan = this.buildDynamicTournamentPlan();
    const compNames = {
      'oro': 'Liga División Oro',
      'plata': 'Liga División Plata',
      'champions': 'UEFA Champions League',
      'estelar': 'Copa Estelar'
    };

    const parts = [];
    parts.push(`<div><strong style="color:#fff;">Torneo:</strong> <span style="color:#38bdf8; font-weight:800;">${compNames[plan.comp] || plan.comp}</span> con <strong style="color:#4ade80;">${N} clubes</strong> participantes.</div>`);

    if (plan.groups) {
      const gKeys = Object.keys(plan.groups);
      const sizesDesc = gKeys.map(k => `${k} (${plan.groups[k].size} eq.)`).join(', ');
      parts.push(`<div><strong style="color:#fff;">Fase de Grupos:</strong> ${gKeys.length} grupos [${sizesDesc}] • <strong style="color:#facc15;">${plan.fixtures.length} Jornadas</strong> (${plan.totalLeagueMatches} partidos de grupos).</div>`);
    } else if (plan.fixtures.length > 0) {
      const restNote = (N % 2 !== 0) ? ` (1 equipo descansa por fecha)` : ` (${N / 2} partidos por fecha)`;
      parts.push(`<div><strong style="color:#fff;">Fase de Liga:</strong> <strong style="color:#facc15;">${plan.fixtures.length} Jornadas</strong> generadas • <strong style="color:#4ade80;">${plan.totalLeagueMatches} partidos</strong> en total${restNote}.</div>`);
    }

    if (plan.koMatches.length > 0) {
      const hasPrevia = plan.koMatches.some(m => m.fase.toLowerCase().includes('previa'));
      const hasOctavos = plan.koMatches.some(m => m.fase.toLowerCase().includes('octavos'));
      const hasCuartos = plan.koMatches.some(m => m.fase.toLowerCase().includes('cuartos'));
      const hasSemis = plan.koMatches.some(m => m.fase.toLowerCase().includes('semifinal'));
      const phasesChain = [
        hasPrevia ? 'Ronda Previa' : null,
        hasOctavos ? 'Octavos de Final' : null,
        hasCuartos ? 'Cuartos de Final' : null,
        hasSemis ? 'Semifinales' : null,
        'Gran Final'
      ].filter(Boolean).join(' ➔ ');
      parts.push(`<div><strong style="color:#fff;">Fases Eliminatorias hasta la Final:</strong> <span style="color:#c084fc; font-weight:800;">${phasesChain}</span> (${plan.totalKoMatches} partidos de llaves).</div>`);
    }

    summaryEl.innerHTML = parts.join('');
  },

  previewTournamentGeneration() {
    if (this.tgenSelectedTeamIds.size < 2) {
      this.showToast('Selecciona al menos 2 clubes para previsualizar el torneo.', 'warning');
      return;
    }

    const plan = this.buildDynamicTournamentPlan();
    this.tgenLastPlan = plan;

    const card = document.getElementById('tgen-preview-card');
    const titleEl = document.getElementById('tgen-preview-title');
    const subEl = document.getElementById('tgen-preview-subtitle');
    const box = document.getElementById('tgen-preview-box');
    if (!card || !box) return;

    const compNames = {
      'oro': 'Liga División Oro',
      'plata': 'Liga División Plata',
      'champions': 'UEFA Champions League',
      'estelar': 'Copa Estelar'
    };

    if (titleEl) titleEl.textContent = `Vista Previa: ${compNames[plan.comp] || plan.comp} (${plan.teams.length} Clubes)`;
    if (subEl) subEl.textContent = `${plan.fixtures.length} Jornadas (${plan.totalLeagueMatches} partidos) • ${plan.totalKoMatches} Partidos Eliminatorios`;

    let html = '';

    // 1. Mostrar Grupos si existen
    if (plan.groups) {
      html += `
        <div style="margin-bottom: 1.5rem;">
          <h4 style="margin: 0 0 0.75rem 0; color: #38bdf8; font-size: 0.95rem;"><i class="fa-solid fa-layer-group"></i> Distribución de Grupos (${Object.keys(plan.groups).length} Grupos)</h4>
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 0.85rem;">
            ${Object.values(plan.groups).map(g => `
              <div style="background: rgba(15, 23, 42, 0.85); border: 1px solid rgba(56, 189, 248, 0.3); border-radius: 10px; padding: 0.85rem;">
                <div style="font-weight: 800; color: #38bdf8; font-size: 0.88rem; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 0.4rem; margin-bottom: 0.5rem; display: flex; justify-content: space-between;">
                  <span>${this.escape(g.name)}</span>
                  <span style="font-size: 0.72rem; color: #94a3b8;">${g.teams.length} clubes</span>
                </div>
                <div style="display: flex; flex-direction: column; gap: 0.35rem;">
                  ${g.teams.map((tid, idx) => {
                    const tObj = this.getTeamById(tid);
                    return `
                      <div style="display: flex; align-items: center; gap: 0.5rem; font-size: 0.82rem; color: #f8fafc;">
                        <span style="color: #64748b; font-weight: 800; width: 16px;">${idx + 1}.</span>
                        <img src="${this.escape(tObj?.logo || 'Logos Equipos/default.png')}" style="width: 18px; height: 18px; object-fit: contain;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
                        <span style="font-weight: 700;">${this.escape(tObj ? tObj.name : tid)}</span>
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    // 2. Mostrar Jornadas generadas
    if (plan.fixtures.length > 0) {
      html += `
        <div style="margin-bottom: 1.5rem;">
          <h4 style="margin: 0 0 0.75rem 0; color: #facc15; font-size: 0.95rem;"><i class="fa-solid fa-calendar-days"></i> Calendario de Fechas Generadas (${plan.fixtures.length} Jornadas • ${plan.totalLeagueMatches} Partidos)</h4>
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(270px, 1fr)); gap: 0.85rem;">
            ${plan.fixtures.map(round => {
              let restBadge = '';
              if (round.restingTeams && round.restingTeams.length > 0) {
                const restNames = round.restingTeams.map(rt => {
                  const t = this.getTeamById(rt.teamId);
                  return `${t ? t.name : rt.teamId} (${rt.group})`;
                }).join(', ');
                restBadge = `<div style="font-size: 0.72rem; color: #fbbf24; margin-bottom: 0.45rem;"><i class="fa-solid fa-bed"></i> Descansa: ${this.escape(restNames)}</div>`;
              } else if (round.restingTeamId) {
                const rt = this.getTeamById(round.restingTeamId);
                restBadge = `<div style="font-size: 0.72rem; color: #fbbf24; margin-bottom: 0.45rem;"><i class="fa-solid fa-bed"></i> Descansa: ${this.escape(rt ? rt.name : round.restingTeamId)}</div>`;
              }

              return `
                <div style="background: rgba(15, 23, 42, 0.85); border: 1px solid rgba(255,255,255,0.08); border-radius: 10px; padding: 0.8rem;">
                  <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 0.35rem; margin-bottom: 0.45rem;">
                    <span style="font-weight: 800; color: #facc15; font-size: 0.85rem;">${this.escape(round.name)}</span>
                    <span style="font-size: 0.7rem; color: #94a3b8; text-transform: uppercase;">${round.type === 'vuelta' ? 'Vuelta' : 'Ida'} • ${round.matches.length} part.</span>
                  </div>
                  ${restBadge}
                  <div style="display: flex; flex-direction: column; gap: 0.3rem;">
                    ${round.matches.map(m => {
                      const t1 = this.getTeamById(m.team1Id);
                      const t2 = this.getTeamById(m.team2Id);
                      const gTag = m.group ? `<span style="font-size:0.65rem; color:#38bdf8; font-weight:800; margin-right:0.25rem;">[${this.escape(m.group.replace('Grupo ', ''))}]</span>` : '';
                      return `
                        <div style="display: flex; align-items: center; justify-content: space-between; font-size: 0.78rem; background: rgba(255,255,255,0.03); padding: 0.28rem 0.5rem; border-radius: 6px;">
                          <span style="font-weight: 700; color: #e2e8f0; flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${gTag}${this.escape(t1 ? t1.name : m.team1Id)}</span>
                          <span style="color: #64748b; font-weight: 900; padding: 0 0.4rem; font-size: 0.7rem;">VS</span>
                          <span style="font-weight: 700; color: #e2e8f0; flex: 1; text-align: right; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${this.escape(t2 ? t2.name : m.team2Id)}</span>
                        </div>
                      `;
                    }).join('')}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    // 3. Mostrar Cuadro de Eliminatorias hasta la Final
    if (plan.koMatches.length > 0) {
      html += `
        <div>
          <h4 style="margin: 0 0 0.75rem 0; color: #c084fc; font-size: 0.95rem;"><i class="fa-solid fa-trophy"></i> Fases Eliminatorias Generadas hasta la Gran Final (${plan.koMatches.length} Partidos)</h4>
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 0.75rem;">
            ${plan.koMatches.map(km => `
              <div style="background: rgba(30, 41, 59, 0.75); border: 1px solid rgba(192, 132, 252, 0.3); border-radius: 8px; padding: 0.65rem 0.8rem;">
                <div style="font-size: 0.72rem; font-weight: 800; color: #c084fc; text-transform: uppercase; margin-bottom: 0.35rem;">${this.escape(km.fase)}</div>
                <div style="display: flex; align-items: center; justify-content: space-between; font-size: 0.82rem; color: #fff; font-weight: 700; gap: 0.4rem;">
                  <span style="flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${this.escape(km.team1)}</span>
                  <span style="color: #94a3b8; font-size: 0.7rem; font-weight: 900;">VS</span>
                  <span style="flex: 1; text-align: right; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${this.escape(km.team2)}</span>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    box.innerHTML = html;
    card.style.display = 'block';
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  },

  async executeTournamentGeneration(useExistingPreview = false) {
    if (this.tgenSelectedTeamIds.size < 2) {
      this.showToast('Selecciona al menos 2 clubes para generar el torneo.', 'error');
      return;
    }

    const plan = (useExistingPreview && this.tgenLastPlan) ? this.tgenLastPlan : this.buildDynamicTournamentPlan();
    const compNames = {
      'oro': 'Liga División Oro',
      'plata': 'Liga División Plata',
      'champions': 'UEFA Champions League',
      'estelar': 'Copa Estelar'
    };

    const confirmMsg = `¿Confirmas aplicar y guardar la nueva estructura para ${compNames[plan.comp] || plan.comp}?\n\n` +
      `• Clubes participantes: ${plan.teams.length}\n` +
      `• Jornadas de Liga/Grupos: ${plan.fixtures.length} (${plan.totalLeagueMatches} partidos)\n` +
      `• Llaves Eliminatorias hasta la Final: ${plan.totalKoMatches} partidos\n\n` +
      `Los nuevos calendarios y llaves quedarán listos inmediatamente en el Centro de Partidos.`;

    if (!confirm(confirmMsg)) return;

    if (!this.data.fixtures) this.data.fixtures = {};

    if (plan.comp === 'oro' || plan.comp === 'plata') {
      if (plan.fixtures.length > 0) {
        this.data.fixtures[plan.comp] = plan.fixtures;
      }
      if (plan.koMatches.length > 0 && plan.fixtures.length === 0) {
        // Si eligió eliminatoria directa para Liga, guardamos también como jornadas por ronda para que pueda registrarse en Liga
        this.data.copaEstelarMatches = plan.koMatches;
      }
    } else if (plan.comp === 'champions') {
      if (plan.groups) {
        this.data.championsGroups = plan.groups;
      }
      if (plan.fixtures.length > 0) {
        this.data.fixtures.champions = plan.fixtures;
      }
      if (plan.koMatches.length > 0) {
        this.data.championsLeagueMatches = plan.koMatches;
      }
      if (plan.qualificationConfig) {
        this.data.championsQualificationConfig = plan.qualificationConfig;
      }
    } else if (plan.comp === 'estelar') {
      if (plan.koMatches.length > 0) {
        this.data.copaEstelarMatches = plan.koMatches;
      }
      if (plan.fixtures.length > 0) {
        this.data.fixtures.estelar = plan.fixtures;
      }
    }

    this.markDirty();
    await this.saveData(true);

    this.onCompetitionChange();
    this.renderAdminStandings();
    this.renderPendingMatchesNotice();
    this.renderCopaEstelarAdminBracket();
    this.renderChampionsAdminBracket();
    this.renderClubPerformanceView();

    const previewCard = document.getElementById('tgen-preview-card');
    if (previewCard) previewCard.style.display = 'none';

    this.showToast(`¡Torneo ${compNames[plan.comp]} generado con éxito (${plan.teams.length} clubes, ${plan.fixtures.length} fechas y ${plan.totalKoMatches} llaves)!`, 'success');
  },

  separateChampionsFinalists(qualifiedNames) {
    const names = [...qualifiedNames];
    const ids = this.data?.championsQualificationConfig?.finalOnlyPair || [];
    if (ids.length !== 2 || names.length < 2 || (names.length & (names.length - 1)) !== 0) return names;
    const protectedNames = ids.map(id => this.data.teams.find(t => t.id === id)?.name);
    if (protectedNames.some(name => !name)) return names;
    const [a, b] = protectedNames.map(name => names.indexOf(name));
    if (a < 0 || b < 0) return names;
    const half = names.length / 2;
    if (Math.floor(a / half) === Math.floor(b / half)) {
      const opposite = (b + half) % names.length;
      [names[b], names[opposite]] = [names[opposite], names[b]];
    }
    return names;
  },

  async syncDynamicGroupQualifiersToKnockout(skipConfirm = false) {
    if (!this.data || !this.data.championsGroups || !this.data.fixtures || !this.data.fixtures.champions) {
      this.showToast('No hay grupos activos de Champions League configurados.', 'error');
      return;
    }

    const groupNames = Object.keys(this.data.championsGroups);
    if (groupNames.length === 0) {
      this.showToast('No se encontraron grupos en Champions League.', 'error');
      return;
    }

    const groupMatches = (this.data.fixtures.champions || []).flatMap(r => r.matches || []);
    const pendingGroupMatches = groupMatches.filter(m => !m.played || m.score1 === null || m.score2 === null);
    if (groupMatches.length === 0 || pendingGroupMatches.length > 0) {
      const pendingLabel = groupMatches.length === 0 ? 'todos los' : pendingGroupMatches.length;
      this.showToast(`La fase de grupos aÃºn no concluye: faltan ${pendingLabel} partidos por registrar.`, 'error');
      return;
    }

    if (!skipConfirm && !confirm(`¿Deseas calcular las posiciones actuales de los ${groupNames.length} grupos de Champions League y clasificar automáticamente a los mejores clubes a las llaves eliminatorias hasta la Final?`)) {
      return;
    }

    const groupStandings = {};
    const teamToGroup = {};

    groupNames.forEach(gName => {
      groupStandings[gName] = [];
      const gObj = this.data.championsGroups[gName];
      (gObj.teams || []).forEach(tid => {
        teamToGroup[tid] = gName;
        const t = this.getTeamById(tid);
        if (t) {
          groupStandings[gName].push({
            team: t,
            pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, dg: 0, pts: 0
          });
        }
      });
    });

    (this.data.fixtures.champions || []).forEach(r => {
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
              item1.pj++; item2.pj++;
              item1.gf += s1; item1.gc += s2;
              item2.gf += s2; item2.gc += s1;
              if (s1 > s2) { item1.g++; item1.pts += 3; item2.p++; }
              else if (s1 === s2) { item1.e++; item1.pts += 1; item2.e++; item2.pts += 1; }
              else { item2.g++; item2.pts += 3; item1.p++; }
            }
          }
        }
      });
    });

    groupNames.forEach(gName => {
      groupStandings[gName].forEach(item => { item.dg = item.gf - item.gc; });
      groupStandings[gName].sort((a, b) => {
        if (b.pts !== a.pts) return b.pts - a.pts;
        if (b.dg !== a.dg) return b.dg - a.dg;
        if (b.gf !== a.gf) return b.gf - a.gf;
        return (a.team.name || '').localeCompare(b.team.name || '');
      });
    });

    // Si son exactamente los 6 grupos clásicos y hay al menos 16 equipos, usar cruce oficial de 16 clubes
    const firsts = [];
    const seconds = [];
    const thirds = [];

    groupNames.forEach(gn => {
      const list = groupStandings[gn] || [];
      if (list[0]) firsts.push({ ...list[0], originGroup: gn });
      if (list[1]) seconds.push({ ...list[1], originGroup: gn });
      if (list[2]) thirds.push({ ...list[2], originGroup: gn });
    });

    thirds.sort((a, b) => {
      if (b.pts !== a.pts) return b.pts - a.pts;
      if (b.dg !== a.dg) return b.dg - a.dg;
      if (b.gf !== a.gf) return b.gf - a.gf;
      return (a.team.name || '').localeCompare(b.team.name || '');
    });

    if (typeof LMIChampions12 !== 'undefined' && LMIChampions12.activo(this.data)) {
      if ((this.data.championsLeagueMatches || []).some(m => m.played || m.estado === 'Finalizado')) {
        this.showToast('Las eliminatorias ya tienen resultados. No se puede volver a sortear el cuadro.', 'error');
        return;
      }
      const leaders = [...firsts].sort(LMIChampions12.rendimiento);
      const runners = [...seconds].sort(LMIChampions12.rendimiento);
      const originGroups = Object.fromEntries([...leaders, ...runners].map(x=>[x.team.name,x.originGroup]));
      let bracket;
      try {
        bracket = LMIChampions12.cuadro(leaders.map(x=>x.team.name), runners.map(x=>x.team.name), LMIChampions12.protegidos(this.data), originGroups);
      } catch (error) { this.showToast(error.message, 'error'); return; }
      const previous = this.data.championsLeagueMatches;
      this.data.championsLeagueMatches = bracket;
      this.markDirty();
      if (await this.saveData(true) === false) { this.data.championsLeagueMatches = previous; return; }
      this.onCompetitionChange();this.renderChampionsAdminBracket();
      this.showToast('12 clasificados confirmados: 4 líderes a cuartos y 8 clubes a la ronda previa.', 'success');
      return;
    }

    const savedQualification = this.data.championsQualificationConfig || {};
    const koStageSel = document.getElementById('tgen-ko-stage')?.value || 'auto';
    const koLegsSel = document.getElementById('tgen-ko-legs')?.value || 'two_legs_final_single';
    const totalAvailable = firsts.length + seconds.length + thirds.length;
    let targetKoSize = savedQualification.targetKoSize || (koStageSel !== 'auto'
      ? parseInt(koStageSel, 10)
      : (totalAvailable >= 16 ? 16 : (totalAvailable >= 8 ? 8 : 4)));
    if (targetKoSize > totalAvailable) {
      targetKoSize = totalAvailable >= 8 ? 8 : (totalAvailable >= 4 ? 4 : 2);
    }

    const bestThirdsNeeded = Math.max(0, targetKoSize - firsts.length - seconds.length);
    const qualifiedPool = [
      ...firsts.map(x => x.team.name),
      ...seconds.map(x => x.team.name),
      ...thirds.slice(0, bestThirdsNeeded).map(x => x.team.name)
    ].slice(0, targetKoSize);

    // Emparejar 1° contra últimos clasificados (sembrado cruzado)
    const pairedNames = [];
    const half = Math.floor(qualifiedPool.length / 2);
    for (let i = 0; i < half; i++) {
      pairedNames.push(qualifiedPool[i]);
      pairedNames.push(qualifiedPool[qualifiedPool.length - 1 - i]);
    }

    this.data.championsLeagueMatches = this.generateDynamicKnockoutBracket(this.separateChampionsFinalists(pairedNames), koLegsSel, String(targetKoSize));
    this.markDirty();
    await this.saveData(true);
    this.onCompetitionChange();
    this.renderChampionsAdminBracket();
    this.showToast(`¡Clasificados de los ${groupNames.length} grupos sincronizados con éxito en el cuadro de Eliminatorias (${targetKoSize} clubes)!`, 'success');
  },

  // =========================================================================
  // MÓDULO: RENDIMIENTO Y ACTIVIDAD DE CLUBES (INCLUYE PARTIDOS ANULADOS)
  // =========================================================================
  calculateClubPerformanceData(compFilter = 'all') {
    if (!this.data || !Array.isArray(this.data.teams)) {
      return { clubs: [], annulledMatches: [], totals: { valid: 0, annulled: 0, pending: 0 } };
    }

    const activeTeams = this.getActiveSelectableTeams();
    const statsById = {};
    const nameToTeamId = {};

    activeTeams.forEach(t => {
      statsById[t.id] = {
        team: t,
        scheduled: 0,
        validPlayed: 0,
        annulled: 0,
        pending: 0,
        g: 0,
        e: 0,
        p: 0,
        gf: 0,
        gc: 0,
        dg: 0,
        pts: 0,
        activityPct: 0,
        resolvedPct: 0
      };
      if (t.name) {
        nameToTeamId[t.name.trim().toLowerCase()] = t.id;
      }
    });

    const annulledMatches = [];
    const seenAnnulledKeys = new Set();
    let totalValidMatches = 0;
    let totalAnnulledMatches = 0;
    let totalPendingMatches = 0;

    const processFixtureRoundList = (rounds, compKey, compLabel) => {
      (rounds || []).forEach(r => {
        const jNum = r.jornada || 1;
        (r.matches || []).forEach(m => {
          const t1 = statsById[m.team1Id];
          const t2 = statsById[m.team2Id];
          if (!t1 && !t2) return;

          if (t1) t1.scheduled++;
          if (t2) t2.scheduled++;

          const isPlayed = Boolean(m.played && m.score1 !== null && m.score2 !== null);
          if (!isPlayed) {
            if (t1) t1.pending++;
            if (t2) t2.pending++;
            totalPendingMatches++;
            return;
          }

          if (m.annulled) {
            if (t1) t1.annulled++;
            if (t2) t2.annulled++;
            totalAnnulledMatches++;

            const key = `${compKey}_${m.id || (jNum + '_' + m.team1Id + '_' + m.team2Id)}`;
            if (!seenAnnulledKeys.has(key)) {
              seenAnnulledKeys.add(key);
              const team1Obj = this.getTeamById(m.team1Id);
              const team2Obj = this.getTeamById(m.team2Id);
              annulledMatches.push({
                key,
                comp: compKey,
                compLabel,
                jornada: jNum,
                phase: m.group ? `Jornada ${jNum} (${m.group})` : `Jornada ${jNum}`,
                matchId: m.id || '',
                team1Id: m.team1Id,
                team1Name: team1Obj ? team1Obj.name : m.team1Id,
                team1Logo: team1Obj ? team1Obj.logo : 'Logos Equipos/default.png',
                team2Id: m.team2Id,
                team2Name: team2Obj ? team2Obj.name : m.team2Id,
                team2Logo: team2Obj ? team2Obj.logo : 'Logos Equipos/default.png',
                registeredBy: m.registeredBy || 'Administrador',
                registeredAt: m.registeredAt || ''
              });
            }
            return;
          }

          const s1 = parseInt(m.score1, 10);
          const s2 = parseInt(m.score2, 10);
          if (isNaN(s1) || isNaN(s2)) return;

          totalValidMatches++;
          if (t1) {
            t1.validPlayed++;
            t1.gf += s1;
            t1.gc += s2;
            if (s1 > s2) { t1.g++; t1.pts += 3; }
            else if (s1 === s2) { t1.e++; t1.pts += 1; }
            else { t1.p++; }
          }
          if (t2) {
            t2.validPlayed++;
            t2.gf += s2;
            t2.gc += s1;
            if (s2 > s1) { t2.g++; t2.pts += 3; }
            else if (s1 === s2) { t2.e++; t2.pts += 1; }
            else { t2.p++; }
          }
        });
      });
    };

    const processBracketList = (matches, compKey, compLabel) => {
      (matches || []).forEach(m => {
        const t1Id = m.team1 ? nameToTeamId[m.team1.trim().toLowerCase()] : null;
        const t2Id = m.team2 ? nameToTeamId[m.team2.trim().toLowerCase()] : null;
        const t1 = t1Id ? statsById[t1Id] : null;
        const t2 = t2Id ? statsById[t2Id] : null;
        if (!t1 && !t2) return;

        if (t1) t1.scheduled++;
        if (t2) t2.scheduled++;

        const isFinished = Boolean(m.estado && m.estado.toLowerCase() === 'finalizado');
        if (!isFinished) {
          if (t1) t1.pending++;
          if (t2) t2.pending++;
          totalPendingMatches++;
          return;
        }

        if (m.annulled) {
          if (t1) t1.annulled++;
          if (t2) t2.annulled++;
          totalAnnulledMatches++;

          const key = `${compKey}_${m.fase}_${t1Id || m.team1}_${t2Id || m.team2}`;
          if (!seenAnnulledKeys.has(key)) {
            seenAnnulledKeys.add(key);
            annulledMatches.push({
              key,
              comp: compKey,
              compLabel,
              jornada: null,
              phase: m.fase || 'Eliminatoria',
              matchId: '',
              team1Id: t1Id || '',
              team1Name: m.team1 || 'Club 1',
              team1Logo: t1?.team?.logo || 'Logos Equipos/default.png',
              team2Id: t2Id || '',
              team2Name: m.team2 || 'Club 2',
              team2Logo: t2?.team?.logo || 'Logos Equipos/default.png',
              registeredBy: 'Administrador',
              registeredAt: ''
            });
          }
          return;
        }

        const s1 = parseInt(m.score1, 10);
        const s2 = parseInt(m.score2, 10);
        if (isNaN(s1) || isNaN(s2)) return;

        totalValidMatches++;
        if (t1) {
          t1.validPlayed++;
          t1.gf += s1;
          t1.gc += s2;
          if (s1 > s2) { t1.g++; t1.pts += 3; }
          else if (s1 === s2) { t1.e++; t1.pts += 1; }
          else { t1.p++; }
        }
        if (t2) {
          t2.validPlayed++;
          t2.gf += s2;
          t2.gc += s1;
          if (s2 > s1) { t2.g++; t2.pts += 3; }
          else if (s1 === s2) { t2.e++; t2.pts += 1; }
          else { t2.p++; }
        }
      });
    };

    if (compFilter === 'all' || compFilter === 'oro') {
      processFixtureRoundList(this.data.fixtures?.oro, 'oro', 'División Oro');
    }
    if (compFilter === 'all' || compFilter === 'plata') {
      processFixtureRoundList(this.data.fixtures?.plata, 'plata', 'División Plata');
    }
    if (compFilter === 'all' || compFilter === 'champions') {
      processFixtureRoundList(this.data.fixtures?.champions, 'champions', 'Champions (Grupos)');
      processBracketList(this.data.championsLeagueMatches, 'champions_ko', 'Champions (Eliminatorias)');
    }
    if (compFilter === 'all' || compFilter === 'estelar') {
      processFixtureRoundList(this.data.fixtures?.estelar, 'estelar', 'Copa Estelar (Grupos)');
      processBracketList(this.data.copaEstelarMatches, 'estelar', 'Copa Estelar');
    }

    const clubs = Object.values(statsById).map(item => {
      item.dg = item.gf - item.gc;
      item.activityPct = item.scheduled > 0 ? Math.round((item.validPlayed / item.scheduled) * 100) : 0;
      item.resolvedPct = item.scheduled > 0 ? Math.round(((item.validPlayed + item.annulled) / item.scheduled) * 100) : 0;
      return item;
    });

    return {
      clubs,
      annulledMatches,
      totals: {
        valid: totalValidMatches,
        annulled: totalAnnulledMatches,
        pending: totalPendingMatches
      }
    };
  },

  renderClubPerformanceView() {
    const tbody = document.getElementById('perf-clubs-tbody');
    const annulledTbody = document.getElementById('perf-annulled-tbody');
    if (!tbody || !this.data) return;

    const compFilter = document.getElementById('perf-comp-filter')?.value || 'all';
    const divFilter = document.getElementById('perf-div-filter')?.value || 'all';
    const sortBy = document.getElementById('perf-sort-select')?.value || 'most_active';
    const searchQ = (document.getElementById('perf-search-input')?.value || '').trim().toLowerCase();

    const perfData = this.calculateClubPerformanceData(compFilter);

    // Actualizar KPIs superiores
    const kpiValid = document.getElementById('perf-kpi-valid-matches');
    const kpiAnnulled = document.getElementById('perf-kpi-annulled-matches');
    const kpiPending = document.getElementById('perf-kpi-pending-matches');
    const kpiMostActive = document.getElementById('perf-kpi-most-active');

    if (kpiValid) kpiValid.textContent = perfData.totals.valid;
    if (kpiAnnulled) kpiAnnulled.textContent = perfData.totals.annulled;
    if (kpiPending) kpiPending.textContent = perfData.totals.pending;

    const topActiveClub = [...perfData.clubs].sort((a, b) => {
      if (b.validPlayed !== a.validPlayed) return b.validPlayed - a.validPlayed;
      if (b.activityPct !== a.activityPct) return b.activityPct - a.activityPct;
      return b.pts - a.pts;
    })[0];

    if (kpiMostActive) {
      kpiMostActive.textContent = (topActiveClub && topActiveClub.validPlayed > 0)
        ? `${topActiveClub.team.name} (${topActiveClub.validPlayed} PJ)`
        : 'Sin registros aún';
    }

    // Filtrar clubes por división y búsqueda
    let filteredClubs = perfData.clubs.filter(item => {
      const teamDiv = item.team.division || 'oro';
      if (divFilter !== 'all' && teamDiv !== divFilter) return false;
      if (searchQ && !(item.team.name || '').toLowerCase().includes(searchQ)) return false;
      return true;
    });

    // Ordenar según criterio seleccionado
    filteredClubs.sort((a, b) => {
      if (sortBy === 'most_active') {
        if (b.validPlayed !== a.validPlayed) return b.validPlayed - a.validPlayed;
        if (b.activityPct !== a.activityPct) return b.activityPct - a.activityPct;
        if (a.annulled !== b.annulled) return a.annulled - b.annulled;
        if (b.pts !== a.pts) return b.pts - a.pts;
      } else if (sortBy === 'least_active') {
        if (a.validPlayed !== b.validPlayed) return a.validPlayed - b.validPlayed;
        if (b.annulled !== a.annulled) return b.annulled - a.annulled;
        if (b.pending !== a.pending) return b.pending - a.pending;
        if (a.activityPct !== b.activityPct) return a.activityPct - b.activityPct;
      } else if (sortBy === 'most_annulled') {
        if (b.annulled !== a.annulled) return b.annulled - a.annulled;
        if (a.validPlayed !== b.validPlayed) return a.validPlayed - b.validPlayed;
      } else if (sortBy === 'most_pending') {
        if (b.pending !== a.pending) return b.pending - a.pending;
        if (a.validPlayed !== b.validPlayed) return a.validPlayed - b.validPlayed;
      } else if (sortBy === 'best_points') {
        if (b.pts !== a.pts) return b.pts - a.pts;
        if (b.dg !== a.dg) return b.dg - a.dg;
        if (b.gf !== a.gf) return b.gf - a.gf;
      }
      return (a.team.name || '').localeCompare(b.team.name || '');
    });

    const clubsBadge = document.getElementById('perf-clubs-count-badge');
    if (clubsBadge) clubsBadge.textContent = `${filteredClubs.length} clubes`;

    if (filteredClubs.length === 0) {
      tbody.innerHTML = `<tr><td colspan="12" style="text-align: center; padding: 2rem; color: #94a3b8;">No se encontraron clubes con los filtros seleccionados.</td></tr>`;
    } else {
      tbody.innerHTML = filteredClubs.map((item, idx) => {
        const pos = idx + 1;
        const isOro = (item.team.division || 'oro') === 'oro';
        const divBadge = isOro
          ? `<span style="font-size: 0.7rem; font-weight: 800; padding: 0.15rem 0.5rem; border-radius: 99px; background: rgba(245, 158, 11, 0.18); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.35);">ORO</span>`
          : `<span style="font-size: 0.7rem; font-weight: 800; padding: 0.15rem 0.5rem; border-radius: 99px; background: rgba(148, 163, 184, 0.18); color: #cbd5e1; border: 1px solid rgba(148, 163, 184, 0.35);">PLATA</span>`;

        const validPct = item.scheduled > 0 ? Math.min(100, Math.round((item.validPlayed / item.scheduled) * 100)) : 0;
        const annulledPct = item.scheduled > 0 ? Math.min(100 - validPct, Math.round((item.annulled / item.scheduled) * 100)) : 0;

        let statusBadge = '';
        if (item.scheduled === 0) {
          statusBadge = `<span style="font-size: 0.72rem; font-weight: 800; padding: 0.2rem 0.55rem; border-radius: 99px; background: rgba(148, 163, 184, 0.15); color: #94a3b8;">Sin Calendario</span>`;
        } else if (validPct >= 75 && item.annulled === 0) {
          statusBadge = `<span style="font-size: 0.72rem; font-weight: 800; padding: 0.2rem 0.55rem; border-radius: 99px; background: rgba(16, 185, 129, 0.18); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.35);"><i class="fa-solid fa-fire"></i> Muy Activo</span>`;
        } else if (validPct >= 40) {
          statusBadge = `<span style="font-size: 0.72rem; font-weight: 800; padding: 0.2rem 0.55rem; border-radius: 99px; background: rgba(56, 189, 248, 0.18); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.35);">Activo Regular</span>`;
        } else if (item.annulled > 0 && item.validPlayed === 0) {
          statusBadge = `<span style="font-size: 0.72rem; font-weight: 800; padding: 0.2rem 0.55rem; border-radius: 99px; background: rgba(239, 68, 68, 0.2); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.4);"><i class="fa-solid fa-ban"></i> Solo Anulados</span>`;
        } else if (item.validPlayed > 0) {
          statusBadge = `<span style="font-size: 0.72rem; font-weight: 800; padding: 0.2rem 0.55rem; border-radius: 99px; background: rgba(245, 158, 11, 0.18); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.35);">Baja Actividad</span>`;
        } else {
          statusBadge = `<span style="font-size: 0.72rem; font-weight: 800; padding: 0.2rem 0.55rem; border-radius: 99px; background: rgba(239, 68, 68, 0.15); color: #fca5a5; border: 1px solid rgba(239, 68, 68, 0.3);">Sin Jugar (0 PJ)</span>`;
        }

        const dgStr = item.dg > 0 ? `+${item.dg}` : `${item.dg}`;
        const dgColor = item.dg > 0 ? '#4ade80' : (item.dg < 0 ? '#f87171' : '#94a3b8');

        return `
          <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
            <td style="text-align: center; font-weight: 900; color: #94a3b8;">${pos}</td>
            <td>
              <div style="display: flex; align-items: center; gap: 0.65rem;">
                <img src="${this.escape(item.team.logo || 'Logos Equipos/default.png')}" alt="" style="width: 26px; height: 26px; object-fit: contain;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
                <span style="font-weight: 800; color: #ffffff; font-size: 0.9rem;">${this.escape(item.team.name)}</span>
              </div>
            </td>
            <td style="text-align: center;">${divBadge}</td>
            <td style="text-align: center; font-weight: 700; color: #cbd5e1;">${item.scheduled}</td>
            <td style="text-align: center;">
              <span style="font-weight: 900; font-size: 0.95rem; color: #34d399; background: rgba(16, 185, 129, 0.12); padding: 0.2rem 0.55rem; border-radius: 6px; border: 1px solid rgba(16, 185, 129, 0.3);">
                ${item.validPlayed}
              </span>
            </td>
            <td style="text-align: center;">
              ${item.annulled > 0
                ? `<span style="font-weight: 900; font-size: 0.9rem; color: #f87171; background: rgba(239, 68, 68, 0.18); padding: 0.2rem 0.55rem; border-radius: 6px; border: 1px solid rgba(239, 68, 68, 0.4);">${item.annulled}</span>`
                : `<span style="color: #64748b; font-weight: 700;">0</span>`}
            </td>
            <td style="text-align: center;">
              ${item.pending > 0
                ? `<span style="font-weight: 800; color: #fbbf24; background: rgba(245, 158, 11, 0.14); padding: 0.18rem 0.5rem; border-radius: 6px;">${item.pending}</span>`
                : `<span style="color: #64748b; font-weight: 700;">0</span>`}
            </td>
            <td style="text-align: center; font-size: 0.82rem; font-weight: 700; color: #cbd5e1;">
              <span style="color:#4ade80;">${item.g}G</span> / <span>${item.e}E</span> / <span style="color:#f87171;">${item.p}P</span>
            </td>
            <td style="text-align: center; font-size: 0.82rem; font-weight: 700; color: #cbd5e1;">
              ${item.gf}:${item.gc} <span style="color:${dgColor}; font-weight:800;">(${dgStr})</span>
            </td>
            <td style="text-align: center; font-weight: 900; font-size: 1rem; color: #facc15;">${item.pts}</td>
            <td style="min-width: 175px;">
              <div style="display: flex; justify-content: space-between; font-size: 0.74rem; font-weight: 800; margin-bottom: 0.25rem;">
                <span style="color: #34d399;">${validPct}% jugado</span>
                ${annulledPct > 0 ? `<span style="color: #f87171;">${annulledPct}% anul.</span>` : `<span style="color: #64748b;">${item.validPlayed}/${item.scheduled}</span>`}
              </div>
              <div class="perf-bar-track">
                <div class="perf-bar-fill-valid" style="width: ${validPct}%;" title="Partidos Válidos Jugados: ${item.validPlayed}"></div>
                <div class="perf-bar-fill-annulled" style="width: ${annulledPct}%;" title="Partidos Anulados: ${item.annulled}"></div>
              </div>
            </td>
            <td style="text-align: center;">${statusBadge}</td>
          </tr>
        `;
      }).join('');
    }

    // Renderizar tabla de partidos anulados
    const annulledBadge = document.getElementById('perf-annulled-count-badge');
    if (annulledBadge) annulledBadge.textContent = `${perfData.annulledMatches.length} anulados`;

    if (annulledTbody) {
      if (perfData.annulledMatches.length === 0) {
        annulledTbody.innerHTML = `
          <tr>
            <td colspan="6" style="text-align: center; padding: 1.75rem; color: #94a3b8;">
              <i class="fa-solid fa-circle-check" style="color: #10b981; margin-right: 0.4rem;"></i> No hay partidos anulados registrados en las competiciones seleccionadas.
            </td>
          </tr>
        `;
      } else {
        annulledTbody.innerHTML = perfData.annulledMatches.map(am => `
          <tr style="border-bottom: 1px solid rgba(239, 68, 68, 0.15); background: rgba(239, 68, 68, 0.04);">
            <td style="font-weight: 800; color: #fca5a5;">${this.escape(am.compLabel)}</td>
            <td style="font-weight: 700; color: #cbd5e1;">${this.escape(am.phase)}</td>
            <td>
              <div style="display: flex; align-items: center; gap: 0.6rem; font-weight: 800; color: #fff;">
                <img src="${this.escape(am.team1Logo)}" style="width: 22px; height: 22px; object-fit: contain;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
                <span>${this.escape(am.team1Name)}</span>
                <span style="color: #f87171; font-size: 0.75rem; padding: 0.1rem 0.4rem; background: rgba(239,68,68,0.15); border-radius: 4px;">0 - 0 (ANULADO)</span>
                <span>${this.escape(am.team2Name)}</span>
                <img src="${this.escape(am.team2Logo)}" style="width: 22px; height: 22px; object-fit: contain;" onerror="this.onerror=null;this.src='Logos Equipos/default.png'">
              </div>
            </td>
            <td style="text-align: center;">
              <span style="font-size: 0.72rem; font-weight: 800; padding: 0.2rem 0.55rem; border-radius: 99px; background: rgba(239, 68, 68, 0.2); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.4);">
                <i class="fa-solid fa-ban"></i> ANULADO (0 PTS)
              </span>
            </td>
            <td style="font-size: 0.8rem; color: #94a3b8;">${this.escape(am.registeredBy || 'Administrador')}</td>
            <td style="text-align: center;">
              <button type="button" class="btn btn-secondary btn-sm" style="font-size: 0.75rem; padding: 0.25rem 0.65rem; border-color: rgba(56, 189, 248, 0.4); color: #38bdf8;" onclick="AdminApp.loadAnnulledMatchToStudio('${this.escape(am.comp)}', '${am.jornada || ''}', '${this.escape(am.matchId || '')}', '${this.escape(am.phase || '')}')">
                <i class="fa-solid fa-pen-to-square"></i> Cargar en Registro
              </button>
            </td>
          </tr>
        `).join('');
      }
    }
  },

  loadAnnulledMatchToStudio(comp, jornada, matchId, phase) {
    this.switchView('view-matches');
    const compSel = document.getElementById('match-competition');
    if (compSel) {
      compSel.value = comp;
      this.onCompetitionChange();
    }

    if (comp === 'oro' || comp === 'plata' || comp === 'champions') {
      const jSel = document.getElementById('match-jornada-select');
      if (jSel && jornada) {
        jSel.value = String(jornada);
        this.onJornadaChange();
      }
      if (matchId) {
        this.loadFixtureMatchToForm(matchId);
      }
    } else if (comp === 'estelar' || comp === 'champions_ko') {
      const pSel = document.getElementById('match-phase');
      if (pSel && phase) {
        pSel.value = phase;
        this.onPhaseChange();
      }
    }
    this.showToast('Partido anulado cargado en el estudio por si deseas editarlo o registrar nuevo marcador.', 'info');
  },

};

// Auto-arranque al cargar el DOM
document.addEventListener('DOMContentLoaded', () => {
  AdminApp.init();
});

document.addEventListener("DOMContentLoaded", () => LMISeason.install(() => AdminApp.data));
