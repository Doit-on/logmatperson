/**
 * ============================================================================
 * LMI Leave System — Main Application Shell Controller & Router
 * Implements 3 UI States (Loading/Empty/Error), Presence Heartbeat & Mobile Nav
 * ============================================================================
 */
(function (global) {
  'use strict';

  var LMI = global.LMI || {};

  var state = {
    user: null,
    year: new Date().getFullYear(),
    settings: {},
    leaveTypes: [],
    holidays: [],
    quotas: [],
    quotaOverrides: [],
    requests: [],
    employees: [],
    announcements: [],
    adminAnnouncements: [],
    onlineCount: 1,
    activeRoute: 'EMPLOYEE', // EMPLOYEE | DASHBOARD | HR | ADMIN
    heartbeatTimer: null
  };

  function showLandingGate() {
    stopHeartbeat();
    if (LMI.IdleGuard) LMI.IdleGuard.stop();
    if (LMI.Announcements) LMI.Announcements.resetSessionFlag();
    document.getElementById('appShellScreen').classList.add('screen-hidden');
    document.getElementById('landingGateScreen').classList.remove('screen-hidden');
    var urlInput = document.getElementById('gasApiUrlInput');
    if (urlInput) urlInput.value = LMI.Api.getApiUrl();
    LMI.Auth.runStartupHealthCheck();
  }

  function applyBootstrapSnapshot(d) {
    state.user = d.user || state.user;
    state.year = d.year || state.year;
    state.settings = d.settings || {};
    state.leaveTypes = d.leaveTypes || [];
    state.holidays = d.holidays || [];
    state.quotas = d.quotas || [];
    state.quotaOverrides = d.quotaOverrides || [];
    state.requests = d.requests || [];
    state.employees = d.employees || [];
    state.announcements = d.announcements || [];
    state.adminAnnouncements = d.adminAnnouncements || [];
    state.onlineCount = d.onlineCount || 1;
    if (state.settings && state.settings.company_name_th) {
      document.title = LMI.CONFIG.APP_NAME_TH + ' — ' + state.settings.company_name_th;
    }
  }

  function loadSessionCache(empId) {
    try {
      var raw = sessionStorage.getItem('lmi_leave_boot_cache');
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (parsed && parsed.user && String(parsed.user.emp_id) === String(empId)) return parsed;
    } catch (e) { /* ignore corrupt cache */ }
    return null;
  }

  function saveSessionCache(d) {
    try { sessionStorage.setItem('lmi_leave_boot_cache', JSON.stringify(d)); } catch (e) { /* quota ignore */ }
  }

  async function enterAppShell(user) {
    state.user = user;
    document.getElementById('landingGateScreen').classList.add('screen-hidden');
    document.getElementById('appShellScreen').classList.remove('screen-hidden');
    if (user && user.role === 'ADMIN') {
      state.activeRoute = 'ADMIN';
    } else if (state.activeRoute === 'ADMIN' && !(user && (user.role === 'ADMIN' || user.is_admin))) {
      state.activeRoute = 'EMPLOYEE';
    }
    renderSidebarProfile();
    renderNavVisibility();
    document.querySelectorAll('[data-route]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-route') === state.activeRoute);
    });
    LMI.Api.renderSyncPill();

    // Instant paint from session cache (< 50ms), then silently sync live data in background
    var cached = user ? loadSessionCache(user.emp_id) : null;
    if (cached) {
      applyBootstrapSnapshot(cached);
      updatePresenceUi();
      updatePendingApprovalBadge();
      renderCurrentRoute();
      refreshData(true);
    } else {
      await refreshData(false);
    }
    startHeartbeat();
    if (LMI.IdleGuard) LMI.IdleGuard.start();
    if (LMI.Api.getOfflineQueue().length > 0) {
      LMI.Api.openSyncReminderPopup('startup');
    }
  }

  function renderSidebarProfile() {
    var u = state.user || {};
    var nameEl = document.getElementById('sidebarUserName');
    var roleEl = document.getElementById('sidebarUserRole');
    if (nameEl) nameEl.textContent = u.full_name || u.username || '-';
    if (roleEl) {
      var roleTh = LMI.CONFIG.ROLES[u.role] || u.role || 'พนักงาน';
      roleEl.textContent = roleTh + (u.department ? ' • ' + u.department : '') + (u.is_admin ? ' (Admin)' : '');
    }
  }

  function renderNavVisibility() {
    var u = state.user || {};
    var isSystemAdmin = u.role === 'ADMIN';
    var canApprove = u.role === 'MANAGER' || u.role === 'MD' || isSystemAdmin || u.is_admin;
    var canAdmin = isSystemAdmin || u.is_admin === true;
    var empNav = document.getElementById('navBtnEmployee');
    var hrNav = document.getElementById('navBtnHr');
    var adminNav = document.getElementById('navBtnAdmin');
    var pwBtn = document.getElementById('openChangePwBtn');
    if (empNav) empNav.classList.toggle('hidden', isSystemAdmin);
    if (hrNav) hrNav.classList.toggle('hidden', !canApprove);
    if (adminNav) adminNav.classList.toggle('hidden', !canAdmin);
    if (pwBtn) pwBtn.classList.toggle('hidden', isSystemAdmin);
  }

  function setRoute(route) {
    state.activeRoute = route;
    document.querySelectorAll('[data-route]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-route') === route);
    });
    closeMobileSidebar();
    renderCurrentRoute();
  }

  function renderCurrentRoute() {
    var container = document.getElementById('mainViewContainer');
    if (!container) return;
    if (state.activeRoute === 'EMPLOYEE') LMI.EmployeeView.render(container);
    else if (state.activeRoute === 'DASHBOARD') LMI.DashboardView.render(container);
    else if (state.activeRoute === 'HR') LMI.HrView.render(container);
    else if (state.activeRoute === 'REPORTS') LMI.ReportsView.render(container);
    else if (state.activeRoute === 'ADMIN') LMI.AdminView.render(container);
  }

  function updatePendingApprovalBadge() {
    var badge = document.getElementById('navHrBadge');
    if (!badge || !LMI.HrView || !LMI.HrView.countActionablePending) return;
    var count = LMI.HrView.countActionablePending();
    if (count > 0) {
      badge.textContent = count > 99 ? '99+' : String(count);
      badge.classList.remove('hidden');
    } else {
      badge.textContent = '0';
      badge.classList.add('hidden');
    }
  }

  function renderLoadingState() {
    var container = document.getElementById('mainViewContainer');
    if (!container) return;
    var kpiSkel = '<div class="lmi-card p-4 space-y-2.5"><div class="lmi-skeleton h-3 w-24"></div><div class="lmi-skeleton h-7 w-16"></div><div class="lmi-skeleton h-2.5 w-32"></div></div>';
    container.innerHTML =
      '<div class="space-y-4" role="status" aria-label="กำลังโหลดข้อมูลล่าสุด">' +
        '<div class="flex items-center justify-between gap-2">' +
          '<div class="space-y-2"><div class="lmi-skeleton h-6 w-56"></div><div class="lmi-skeleton h-3.5 w-72"></div></div>' +
          '<div class="lmi-skeleton h-10 w-32 rounded-xl"></div>' +
        '</div>' +
        '<div class="grid grid-cols-2 lg:grid-cols-4 gap-3">' + kpiSkel + kpiSkel + kpiSkel + kpiSkel + '</div>' +
        '<div class="lmi-card p-5 space-y-3">' +
          '<div class="lmi-skeleton h-5 w-48"></div>' +
          '<div class="lmi-skeleton h-11 w-full"></div>' +
          '<div class="lmi-skeleton h-11 w-full"></div>' +
          '<div class="lmi-skeleton h-11 w-5/6"></div>' +
        '</div>' +
      '</div>';
  }

  function renderErrorState(err) {
    var container = document.getElementById('mainViewContainer');
    if (!container) return;
    container.innerHTML =
      '<div class="lmi-card p-8 text-center space-y-3">' +
        '<div class="inline-flex w-12 h-12 rounded-full pill-error items-center justify-center">' +
          '<span class="material-symbols-outlined">cloud_off</span>' +
        '</div>' +
        '<div class="font-bold text-base">ไม่สามารถโหลดข้อมูลได้ (' + LMI.escHtml(err.code || 'ERR_LOAD') + ')</div>' +
        '<p class="text-sm text-[var(--muted)] m-0">' + LMI.escHtml(err.message || 'กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ต') + '</p>' +
        '<button type="button" id="retryBootstrapBtn" class="lmi-btn-primary">ลองโหลดข้อมูลใหม่</button>' +
      '</div>';
    document.getElementById('retryBootstrapBtn').addEventListener('click', function () { refreshData(false); });
  }

  async function refreshData(silent) {
    if (!silent) renderLoadingState();
    try {
      var res = await LMI.Api.callGas('bootstrap', { year: state.year });
      var d = res.data || {};
      applyBootstrapSnapshot(d);
      saveSessionCache(d);
      LMI.Auth.setStoredUser(state.user);
      renderSidebarProfile();
      renderNavVisibility();
      updatePresenceUi();
      updatePendingApprovalBadge();
      renderCurrentRoute();
      if (LMI.Announcements) LMI.Announcements.checkAndShowPopup(false);
    } catch (err) {
      if (!silent) renderErrorState(err);
      else LMI.toast(err.message || 'ดึงข้อมูลล่าสุดไม่สำเร็จ', 'error');
    }
  }

  function updatePresenceUi() {
    var el = document.getElementById('presenceCountPill');
    if (el) el.textContent = '👥 ออนไลน์ ' + LMI.fmtNum(state.onlineCount, 0) + ' คน';
  }

  function startHeartbeat() {
    stopHeartbeat();
    state.heartbeatTimer = setInterval(async function () {
      if (document.hidden || !LMI.Api.getToken()) return;
      try {
        var res = await LMI.Api.callGas('heartbeat', {}, { timeoutMs: 10000 });
        if (res.data && res.data.onlineCount) {
          state.onlineCount = res.data.onlineCount;
          updatePresenceUi();
        }
      } catch (e) {
        /* non-blocking heartbeat; sync pill already updates on failure */
      }
    }, LMI.CONFIG.HEARTBEAT_MS);
  }

  function stopHeartbeat() {
    if (state.heartbeatTimer) {
      clearInterval(state.heartbeatTimer);
      state.heartbeatTimer = null;
    }
  }

  function updateSidebarToggleVisual() {
    var shell = document.getElementById('appShellScreen');
    var icon = document.getElementById('sidebarToggleIcon');
    var btn = document.getElementById('mobileMenuBtn');
    if (!shell || !btn) return;
    var isDesktop = window.innerWidth >= 1024;
    if (isDesktop) {
      var collapsed = shell.classList.contains('sidebar-collapsed');
      if (icon) icon.textContent = collapsed ? 'menu' : 'menu_open';
      btn.setAttribute('aria-expanded', String(!collapsed));
    } else {
      var sb = document.getElementById('appSidebar');
      var isOpen = sb && !sb.classList.contains('-translate-x-full');
      if (icon) icon.textContent = isOpen ? 'menu_open' : 'menu';
      btn.setAttribute('aria-expanded', String(Boolean(isOpen)));
    }
  }

  function initDesktopSidebarPref() {
    var shell = document.getElementById('appShellScreen');
    if (!shell) return;
    if (localStorage.getItem('lmi_leave_sidebar_collapsed') === '1') {
      shell.classList.add('sidebar-collapsed');
    }
    updateSidebarToggleVisual();
  }

  function toggleMobileSidebar() {
    var shell = document.getElementById('appShellScreen');
    if (window.innerWidth >= 1024 && shell) {
      var collapsed = shell.classList.toggle('sidebar-collapsed');
      localStorage.setItem('lmi_leave_sidebar_collapsed', collapsed ? '1' : '0');
      updateSidebarToggleVisual();
      return;
    }
    var sb = document.getElementById('appSidebar');
    var bd = document.getElementById('mobileSidebarBackdrop');
    if (!sb || !bd) return;
    var open = sb.classList.contains('-translate-x-full');
    sb.classList.toggle('-translate-x-full', !open);
    bd.classList.toggle('hidden', !open);
    updateSidebarToggleVisual();
  }

  function closeMobileSidebar() {
    var sb = document.getElementById('appSidebar');
    var bd = document.getElementById('mobileSidebarBackdrop');
    if (sb) sb.classList.add('-translate-x-full');
    if (bd) bd.classList.add('hidden');
    updateSidebarToggleVisual();
  }

  function bindGlobalEvents() {
    // Inject LMI brand logos
    document.querySelectorAll('[data-lmi-logo]').forEach(function (slot) {
      slot.innerHTML = LMI.getLogoSvg(Number(slot.getAttribute('data-lmi-logo')) || 40);
    });

    // Version badges
    var verText = LMI.CONFIG.APP_VERSION + ' (' + LMI.CONFIG.APP_UPDATED + ')';
    document.querySelectorAll('[data-app-version]').forEach(function (el) { el.textContent = verText; });

    // Login Form, Mode Switcher & API Config
    document.getElementById('tabLoginStaff').addEventListener('click', function () { LMI.Auth.setLoginMode('STAFF'); });
    document.getElementById('tabLoginAdmin').addEventListener('click', function () { LMI.Auth.setLoginMode('ADMIN'); });
    document.getElementById('loginForm').addEventListener('submit', LMI.Auth.handleLoginSubmit);
    // Hidden bootstrap-only setup (?setup=admin when unconfigured; regular endpoint edits live in Admin Settings [GAS-CONFIG-ADMIN-ONLY])
    if (/(?:[?&])setup=admin(?:&|$)/.test(window.location.search || '')) {
      var box = document.getElementById('apiConfigDetails');
      if (box) { box.classList.remove('hidden'); box.open = true; }
    }

    document.getElementById('saveApiUrlBtn').addEventListener('click', function () {
      var btn = document.getElementById('saveApiUrlBtn');
      LMI.withButtonLoading(btn, 'กำลังทดสอบการเชื่อมต่อ...', async function () {
        try {
          var val = document.getElementById('gasApiUrlInput').value.trim();
          LMI.Api.setApiUrl(val);
          await LMI.Auth.runStartupHealthCheck();
          LMI.toast('บันทึกและทดสอบ GAS Web App URL เรียบร้อยแล้ว', 'success');
        } catch (err) {
          LMI.toast(err.message || 'รูปแบบ URL ไม่ถูกต้อง', 'error');
        }
      });
    });

    // Navigation & Shell controls
    document.querySelectorAll('[data-route]').forEach(function (btn) {
      btn.addEventListener('click', function () { setRoute(btn.getAttribute('data-route')); });
    });
    document.getElementById('mobileMenuBtn').addEventListener('click', toggleMobileSidebar);
    var closeMobBtn = document.getElementById('sidebarCloseMobileBtn');
    if (closeMobBtn) closeMobBtn.addEventListener('click', closeMobileSidebar);
    document.getElementById('mobileSidebarBackdrop').addEventListener('click', closeMobileSidebar);
    window.addEventListener('resize', updateSidebarToggleVisual);
    initDesktopSidebarPref();

    var bellBtn = document.getElementById('announcementBellBtn');
    if (bellBtn) {
      bellBtn.addEventListener('click', function () {
        if (LMI.Announcements) LMI.Announcements.openBellModal();
      });
    }
    document.getElementById('manualPullBtn').addEventListener('click', function () {
      var btn = document.getElementById('manualPullBtn');
      if (LMI.Api.hasPendingOrDirty()) {
        LMI.Api.openSyncReminderPopup('pull', function () { refreshData(false); });
        return;
      }
      LMI.withButtonLoading(btn, 'กำลังดึงข้อมูล...', function () { return refreshData(false); });
    });
    document.getElementById('syncStatusPill').addEventListener('click', function () {
      if (LMI.Api.getOfflineQueue().length > 0) LMI.Api.flushOfflineQueue();
      else refreshData(true);
    });

    document.querySelectorAll('[data-toggle-theme]').forEach(function (btn) {
      btn.addEventListener('click', LMI.Auth.toggleTheme);
    });
    document.querySelectorAll('[data-ui-style-select]').forEach(function (sel) {
      sel.addEventListener('change', function (ev) { LMI.Auth.setUiStyle(ev.target.value, false); });
    });
    document.querySelectorAll('[data-open-pdpa]').forEach(function (btn) {
      btn.addEventListener('click', LMI.Auth.openPdpaModal);
    });
    document.querySelectorAll('[data-open-manual]').forEach(function (btn) {
      btn.addEventListener('click', LMI.Manual.open);
    });

    document.getElementById('openProfileSigBtn').addEventListener('click', LMI.Auth.openProfileSignatureModal);
    document.getElementById('openChangePwBtn').addEventListener('click', LMI.Auth.openChangePasswordModal);
    document.getElementById('logoutBtn').addEventListener('click', LMI.Auth.requestLogout);
    document.getElementById('versionRefreshBtn').addEventListener('click', function () { window.location.reload(); });

    // Esc key closes active modal ([A11Y-MOBILE-READ])
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') LMI.closeModal();
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    LMI.Auth.initTheme();
    if (LMI.enhancePasswordInputs) LMI.enhancePasswordInputs(document);
    bindGlobalEvents();

    var token = LMI.Api.getToken();
    var user = LMI.Auth.getStoredUser();
    if (token && user && LMI.Api.getApiUrl()) {
      enterAppShell(user);
    } else {
      showLandingGate();
    }
  });

  LMI.App = {
    state: state,
    showLandingGate: showLandingGate,
    enterAppShell: enterAppShell,
    refreshData: refreshData,
    setRoute: setRoute,
    updatePendingApprovalBadge: updatePendingApprovalBadge
  };

  global.LMI = LMI;
})(window);
