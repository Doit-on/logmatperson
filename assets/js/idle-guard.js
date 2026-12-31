/**
 * ============================================================================
 * LMI Leave System — Idle Session Auto-Logout Guard (idle-guard.js)
 * Implements [SEC-API-SHIELD] Idle/Logout Hygiene for shared workstations
 * Default: 30 min idle timeout with 60-second visible countdown warning
 * ============================================================================
 */
(function (global) {
  'use strict';

  var LMI = global.LMI || {};
  var IDLE_LIMIT_MS = 30 * 60 * 1000; // 30 minutes
  var WARN_BEFORE_MS = 60 * 1000;     // 60-second warning modal
  var active = false;
  var warningOpen = false;
  var lastActivityMs = Date.now();
  var lastTouchThrottleMs = 0;
  var tickTimer = null;
  var EVENTS = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];

  function markActivity() {
    if (!active || warningOpen) return;
    var now = Date.now();
    if (now - lastTouchThrottleMs < 3000) return;
    lastTouchThrottleMs = now;
    lastActivityMs = now;
  }

  function showCountdownModal(secLeft) {
    warningOpen = true;
    LMI.openModal(
      '⏱️ แจ้งเตือนความปลอดภัยเซสชัน (Idle Auto-Logout)',
      '<div class="space-y-4 text-sm">' +
        '<div class="p-3.5 rounded-xl pill-butter font-semibold">' +
          'ไม่มีการใช้งานต่อเนื่องเกือบ 30 นาที เพื่อความปลอดภัยบนเครื่องคอมพิวเตอร์ส่วนกลาง ระบบจะออกจากระบบอัตโนมัติใน ' +
          '<span id="idleCountdownSec" class="font-mono-num text-base font-bold">' + secLeft + '</span> วินาที' +
        '</div>' +
        '<p class="text-xs text-[var(--muted)] m-0">หากคุณยังมีใบลาร่างค้างในคิวออฟไลน์ ระบบจะเก็บรักษาไว้อย่างปลอดภัยในเครื่อง</p>' +
        '<div class="flex flex-wrap justify-end gap-2 pt-1">' +
          '<button type="button" id="idleLogoutNowBtn" class="lmi-btn-danger">ออกจากระบบทันที</button>' +
          '<button type="button" id="idleStaySignedInBtn" class="lmi-btn-primary">ใช้งานต่อ</button>' +
        '</div>' +
      '</div>',
      'max-w-md'
    );

    var stayBtn = document.getElementById('idleStaySignedInBtn');
    var outBtn = document.getElementById('idleLogoutNowBtn');
    if (stayBtn) {
      stayBtn.addEventListener('click', function () {
        warningOpen = false;
        lastActivityMs = Date.now();
        LMI.closeModal();
        LMI.toast('ต่ออายุการใช้งานต่ออีก 30 นาทีเรียบร้อยแล้ว', 'success');
      });
    }
    if (outBtn) {
      outBtn.addEventListener('click', function () {
        warningOpen = false;
        LMI.closeModal();
        triggerAutoLogout();
      });
    }
  }

  function triggerAutoLogout() {
    stop();
    if (LMI.Auth && typeof LMI.Auth.forceIdleLogout === 'function') {
      LMI.Auth.forceIdleLogout();
    } else if (LMI.Auth && typeof LMI.Auth.handleSessionExpired === 'function') {
      LMI.Auth.handleSessionExpired();
    }
  }

  function onTick() {
    if (!active) return;
    if (!LMI.Api || !LMI.Api.getToken()) { stop(); return; }
    var elapsed = Date.now() - lastActivityMs;
    var remainMs = IDLE_LIMIT_MS - elapsed;

    if (remainMs <= 0) {
      warningOpen = false;
      LMI.closeModal();
      triggerAutoLogout();
      return;
    }

    if (remainMs <= WARN_BEFORE_MS) {
      var secLeft = Math.max(1, Math.ceil(remainMs / 1000));
      var secEl = document.getElementById('idleCountdownSec');
      if (!warningOpen || !secEl) showCountdownModal(secLeft);
      else secEl.textContent = String(secLeft);
    }
  }

  function start() {
    stop();
    active = true;
    warningOpen = false;
    lastActivityMs = Date.now();
    lastTouchThrottleMs = lastActivityMs;
    EVENTS.forEach(function (ev) { window.addEventListener(ev, markActivity, { passive: true }); });
    tickTimer = setInterval(onTick, 1000);
  }

  function stop() {
    active = false;
    warningOpen = false;
    if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
    EVENTS.forEach(function (ev) { window.removeEventListener(ev, markActivity); });
  }

  LMI.IdleGuard = { start: start, stop: stop };
  global.LMI = LMI;
})(window);
