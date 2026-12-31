/**
 * ============================================================================
 * LMI Leave System — Frontend SSOT Config, Brand SVG & Shared Helpers
 * Zero hardcoded secrets/IDs/passwords ([PASSCODE-SERVER-ONLY])
 * ============================================================================
 */
(function (global) {
  'use strict';

  var LMI = global.LMI || {};

  LMI.CONFIG = {
    APP_NAME_TH: 'ระบบแจ้งลาหยุดพนักงาน',
    COMPANY_NAME_TH: 'บริษัท ล๊อกแมท อินทิเกรชั่น จำกัด',
    COMPANY_NAME_EN: 'Logmat Integration Co., Ltd.',
    ENTITY_ID: 'ENT-LMI',
    LOGO_URL: 'assets/img/lmi-logo.png?v=1.7.0',
    DEFAULT_API_URL: 'https://script.google.com/macros/s/AKfycbyeFtFQEg39wfJdJ2G1n0bgZlRsVzjKFCZDqhCdfKvP4xoVPUUgi2OtwnfzyazgS3QE4w/exec',
    APP_VERSION: 'v1.7.0',
    APP_UPDATED: '2026-12-31',
    TIMEZONE: 'Asia/Bangkok',
    STORAGE_KEYS: {
      API_URL: 'lmi_leave_gas_url',
      SESSION_TOKEN: 'lmi_leave_session_token',
      SESSION_USER: 'lmi_leave_session_user',
      OFFLINE_QUEUE: 'lmi_leave_offline_queue',
      THEME: 'lmi_leave_theme',
      UI_STYLE: 'lmi_leave_ui_style',
      LAST_SYNC: 'lmi_leave_last_sync'
    },
    REQUEST_TIMEOUT_MS: 30000,
    HEARTBEAT_MS: 45000,
    OVERDUE_SYNC_MIN: 5,
    ROLES: {
      EMPLOYEE: 'พนักงาน',
      MANAGER: 'ผู้จัดการ',
      MD: 'กรรมการผู้จัดการ',
      ADMIN: 'ผู้ดูแลระบบ'
    },
    STATUS_META: {
      PENDING: { label: 'รออนุมัติ', pill: 'pill-butter', icon: 'schedule' },
      APPROVED: { label: 'อนุมัติแล้ว', pill: 'pill-sage', icon: 'check_circle' },
      REJECTED: { label: 'ไม่อนุมัติ', pill: 'pill-error', icon: 'cancel' },
      CANCEL_REQUESTED: { label: 'รออนุมัติยกเลิก', pill: 'pill-peach', icon: 'pending_actions' },
      CANCELLED: { label: 'ยกเลิกแล้ว', pill: 'bg-slate-200 text-slate-700', icon: 'block' }
    },
    DURATION_LABELS: {
      FULL: 'เต็มวัน',
      HALF_AM: 'ครึ่งวันเช้า',
      HALF_PM: 'ครึ่งวันบ่าย',
      HOURS: 'รายชั่วโมง'
    }
  };

  /**
   * Centralized Brand Logo SSOT — renders official LMI logo PNG + brand title.
   * Uses print-safe inline-table layout (zero flex/grid) for UI + A4 Print compatibility.
   */
  LMI.getLogoSvg = function (sizePx) {
    var h = sizePx || 40;
    var titlePx = Math.max(15, Math.round(h * 0.46));
    var subPx = Math.max(8, Math.round(h * 0.21));
    return (
      '<table role="presentation" style="display:inline-table;border-collapse:collapse;vertical-align:middle;">' +
        '<tr>' +
          '<td style="border:none;padding:0 10px 0 0;vertical-align:middle;">' +
            '<img src="' + LMI.CONFIG.LOGO_URL + '" alt="LMI Logo" style="height:' + h + 'px;width:auto;display:block;object-fit:contain;" />' +
          '</td>' +
          '<td style="border:none;padding:0;vertical-align:middle;line-height:1.15;text-align:left;">' +
            '<div style="font-weight:800;font-size:' + titlePx + 'px;color:#7D7F7D;letter-spacing:1px;">LMI</div>' +
            '<div style="font-weight:700;font-size:' + subPx + 'px;color:#9CC20C;letter-spacing:0.5px;white-space:nowrap;">LOGMAT INTEGRATION</div>' +
          '</td>' +
        '</tr>' +
      '</table>'
    );
  };

  /**
   * Neutralizes Excel/CSV formula injection (=, +, -, @, tab) before file export ([SEC-API-SHIELD]).
   */
  LMI.sanitizeExportCell = function (val) {
    if (typeof val !== 'string') return val;
    var cleaned = val.replace(/\r/g, '');
    return /^[=+\-@\t]/.test(cleaned) ? "'" + cleaned : cleaned;
  };

  /**
   * Escapes HTML to neutralize XSS ([OWASP]).
   */
  LMI.escHtml = function (val) {
    return String(val === null || val === undefined ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  /**
   * Numeric SemVer comparison ([SEMVER-COMPARE]): returns true ONLY if remote > local.
   */
  LMI.isRemoteNewer = function (remoteVer, localVer) {
    var parse = function (v) {
      return String(v || '0.0.0').replace(/^v/i, '').split('.').map(function (n) {
        return parseInt(n, 10) || 0;
      });
    };
    var r = parse(remoteVer);
    var l = parse(localVer);
    for (var i = 0; i < 3; i++) {
      if ((r[i] || 0) > (l[i] || 0)) return true;
      if ((r[i] || 0) < (l[i] || 0)) return false;
    }
    return false;
  };

  /**
   * Formats numbers with commas (e.g., 1,234.50 or integer if whole).
   */
  LMI.fmtNum = function (val, maxDec) {
    var n = Number(val || 0);
    if (isNaN(n)) return '0';
    var dec = maxDec === undefined ? 2 : maxDec;
    return n.toLocaleString('en-US', {
      minimumFractionDigits: Number.isInteger(n) ? 0 : Math.min(dec, 2),
      maximumFractionDigits: dec
    });
  };

  /**
   * Formats ISO YYYY-MM-DD into Thai Buddhist Era short date (e.g., 25 ธ.ค. 2569).
   */
  LMI.fmtThaiDate = function (isoStr) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(isoStr || '').trim());
    if (!m) return isoStr || '-';
    var months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    var beYear = parseInt(m[1], 10) + 543;
    var monthLabel = months[parseInt(m[2], 10) - 1] || m[2];
    return parseInt(m[3], 10) + ' ' + monthLabel + ' ' + beYear;
  };

  /**
   * Formats current local time HH:mm (Asia/Bangkok).
   */
  LMI.nowTimeHHmm = function () {
    return new Date().toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
  };

  LMI.todayIso = function () {
    var d = new Date();
    var y = d.getFullYear();
    var m = ('0' + (d.getMonth() + 1)).slice(-2);
    var day = ('0' + d.getDate()).slice(-2);
    return y + '-' + m + '-' + day;
  };

  /**
   * Accessible Toast helper.
   */
  LMI.toast = function (message, type) {
    var stack = document.getElementById('toastStack');
    if (!stack) return;
    var cls = type === 'error' ? 'pill-error' : (type === 'warn' ? 'pill-butter' : 'pill-sage');
    var el = document.createElement('div');
    el.className = 'px-4 py-3 rounded-xl shadow-lg text-sm font-semibold flex items-center gap-2 ' + cls;
    el.setAttribute('role', 'status');
    el.innerHTML = '<span>' + LMI.escHtml(message) + '</span>';
    stack.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 4200);
  };

  /**
   * Modal renderer with Esc-to-close accessibility ([A11Y-MOBILE-READ]).
   */
  LMI.openModal = function (titleHtml, bodyHtml, maxWidthClass) {
    var root = document.getElementById('modalRoot');
    if (!root) return;
    root.innerHTML =
      '<div class="lmi-modal-backdrop" id="activeModalBackdrop" role="dialog" aria-modal="true">' +
        '<div class="lmi-modal-box ' + (maxWidthClass || 'max-w-xl') + ' p-5">' +
          '<div class="flex items-center justify-between gap-3 pb-3 mb-4 border-b border-[var(--outline-soft)]">' +
            '<h3 class="text-lg font-bold m-0">' + titleHtml + '</h3>' +
            '<button type="button" id="closeActiveModalBtn" class="lmi-btn-secondary !px-3 !min-w-[44px]" aria-label="ปิดหน้าต่าง">' +
              '<span class="material-symbols-outlined text-lg">close</span>' +
            '</button>' +
          '</div>' +
          '<div>' + bodyHtml + '</div>' +
        '</div>' +
      '</div>';
    var closeBtn = document.getElementById('closeActiveModalBtn');
    var backdrop = document.getElementById('activeModalBackdrop');
    if (closeBtn) closeBtn.addEventListener('click', LMI.closeModal);
    if (backdrop) {
      backdrop.addEventListener('click', function (ev) {
        if (ev.target === backdrop) LMI.closeModal();
      });
    }
    if (LMI.enhancePasswordInputs) LMI.enhancePasswordInputs(root);
  };

  /**
   * Auto-attaches an accessible eye toggle (show/hide) to every password input inside root.
   */
  LMI.enhancePasswordInputs = function (root) {
    var scope = root || document;
    var inputs = scope.querySelectorAll('input[type="password"]');
    for (var i = 0; i < inputs.length; i++) {
      var inp = inputs[i];
      if (inp.dataset.pwEnhanced) continue;
      inp.dataset.pwEnhanced = '1';
      var wrap = document.createElement('div');
      wrap.className = 'pw-field-wrap';
      inp.parentNode.insertBefore(wrap, inp);
      wrap.appendChild(inp);

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pw-toggle-btn';
      btn.setAttribute('aria-label', 'แสดงรหัสผ่าน');
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute('title', 'แสดง / ซ่อนรหัสผ่าน');
      btn.innerHTML = '<span class="material-symbols-outlined text-lg">visibility</span>';
      (function (targetInput, toggleBtn) {
        toggleBtn.addEventListener('click', function () {
          var showing = targetInput.type === 'text';
          targetInput.type = showing ? 'password' : 'text';
          toggleBtn.setAttribute('aria-pressed', String(!showing));
          toggleBtn.setAttribute('aria-label', showing ? 'แสดงรหัสผ่าน' : 'ซ่อนรหัสผ่าน');
          var ico = toggleBtn.querySelector('.material-symbols-outlined');
          if (ico) ico.textContent = showing ? 'visibility' : 'visibility_off';
        });
      })(inp, btn);
      wrap.appendChild(btn);
    }
  };

  LMI.resetPasswordVisibility = function (inp) {
    if (!inp) return;
    inp.type = 'password';
    var wrap = inp.parentNode;
    var btn = wrap && wrap.querySelector ? wrap.querySelector('.pw-toggle-btn') : null;
    if (btn) {
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute('aria-label', 'แสดงรหัสผ่าน');
      var ico = btn.querySelector('.material-symbols-outlined');
      if (ico) ico.textContent = 'visibility';
    }
  };

  LMI.closeModal = function () {
    var root = document.getElementById('modalRoot');
    if (root) root.innerHTML = '';
  };

  /**
   * Wraps any async button/form action with instant disabled + spinner state
   * so users always see live feedback and cannot double-click ([GAS-IDEMPOTENT]).
   */
  LMI.withButtonLoading = async function (btnOrForm, loadingText, asyncFn) {
    var btn = btnOrForm;
    if (btn && btn.tagName === 'FORM') {
      btn = btn.querySelector('button[type="submit"]');
    }
    if (btn && btn.disabled) return;
    var origHtml = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.setAttribute('aria-busy', 'true');
      btn.innerHTML =
        '<span class="material-symbols-outlined animate-spin text-base">progress_activity</span>' +
        '<span>' + LMI.escHtml(loadingText || 'กำลังบันทึก...') + '</span>';
    }
    try {
      return await asyncFn();
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.removeAttribute('aria-busy');
        btn.innerHTML = origHtml;
      }
    }
  };

  /**
   * Resolves the clear approver display name for an employee (supports cross-dept approver_emp_id).
   */
  LMI.resolveApproverName = function (emp, employees) {
    if (!emp) return '-';
    var role = String(emp.role || 'EMPLOYEE').toUpperCase();
    if (role === 'MD') return 'อนุมัติอัตโนมัติ (แจ้งเพื่อทราบ)';
    var list = employees || [];
    var apvId = String(emp.approver_emp_id || '').trim();
    if (apvId) {
      var direct = list.find(function (e) { return String(e.emp_id) === apvId; });
      if (direct) return direct.full_name + ' (' + (LMI.CONFIG.ROLES[direct.role] || direct.role) + ')';
      return 'รหัสผู้อนุมัติ ' + apvId;
    }
    if (role === 'MANAGER') {
      var md = list.find(function (e) { return String(e.role).toUpperCase() === 'MD' && String(e.status).toUpperCase() === 'ACTIVE'; });
      return md ? (md.full_name + ' (MD)') : 'กรรมการผู้จัดการ (MD)';
    }
    var deptMgr = list.find(function (e) {
      return String(e.role).toUpperCase() === 'MANAGER' &&
        String(e.department || '').trim() === String(emp.department || '').trim() &&
        String(e.emp_id) !== String(emp.emp_id);
    });
    return deptMgr ? (deptMgr.full_name + ' (ผจก.แผนก)') : 'ผู้จัดการแผนก / MD';
  };

  global.LMI = LMI;
})(window);
