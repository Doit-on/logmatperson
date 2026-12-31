/**
 * ============================================================================
 * LMI Leave System — Auth Gate, PDPA Modal, Profile Signature & Dark Mode
 * Implements [PASSCODE-SERVER-ONLY] & [PDPA-UI-MINIMIZE]
 * ============================================================================
 */
(function (global) {
  'use strict';

  var LMI = global.LMI || {};
  var loginMode = 'STAFF'; // STAFF | ADMIN

  function setLoginMode(mode) {
    loginMode = mode === 'ADMIN' ? 'ADMIN' : 'STAFF';
    var isAdmin = loginMode === 'ADMIN';
    var tabStaff = document.getElementById('tabLoginStaff');
    var tabAdmin = document.getElementById('tabLoginAdmin');
    var userGrp = document.getElementById('loginUsernameGroup');
    var userInp = document.getElementById('loginUsername');
    var pwLbl = document.getElementById('loginPasswordLabel');
    var pwInp = document.getElementById('loginPassword');

    if (tabStaff && tabAdmin) {
      tabStaff.className = 'rounded-lg text-xs font-bold ' + (!isAdmin ? 'bg-[var(--primary)] text-white' : 'text-[var(--text)]');
      tabAdmin.className = 'rounded-lg text-xs font-bold ' + (isAdmin ? 'bg-[var(--primary)] text-white' : 'text-[var(--text)]');
      tabStaff.setAttribute('aria-selected', String(!isAdmin));
      tabAdmin.setAttribute('aria-selected', String(isAdmin));
    }
    if (userGrp) userGrp.classList.toggle('hidden', isAdmin);
    if (userInp) userInp.required = !isAdmin;
    if (pwLbl) pwLbl.textContent = isAdmin ? 'รหัสผ่านผู้ดูแลระบบ (Admin Passcode)' : 'รหัสพนักงาน (Password)';
    if (pwInp) {
      pwInp.placeholder = isAdmin ? 'กรอกรหัสผ่านผู้ดูแลระบบ' : 'กรอกรหัสพนักงาน 5 หลัก';
      pwInp.value = '';
      if (LMI.resetPasswordVisibility) LMI.resetPasswordVisibility(pwInp);
    }
    showLoginError('');
  }

  function getStoredUser() {
    try {
      var raw = sessionStorage.getItem(LMI.CONFIG.STORAGE_KEYS.SESSION_USER);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function setStoredUser(user) {
    if (user) sessionStorage.setItem(LMI.CONFIG.STORAGE_KEYS.SESSION_USER, JSON.stringify(user));
    else sessionStorage.removeItem(LMI.CONFIG.STORAGE_KEYS.SESSION_USER);
  }

  /**
   * Standard 4-Point Thai PDPA Modal ([PDPA-UI-MINIMIZE]).
   */
  function openPdpaModal() {
    var companyTh = ((LMI.App && LMI.App.state && LMI.App.state.settings && LMI.App.state.settings.company_name_th) || LMI.CONFIG.COMPANY_NAME_TH);
    var html =
      '<div class="space-y-3 text-sm leading-relaxed">' +
        '<div class="p-3 rounded-xl pill-sage font-semibold">' + LMI.escHtml(companyTh) + ' ให้ความสำคัญกับการคุ้มครองข้อมูลส่วนบุคคลและข้อมูลสุขภาพของพนักงานตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562</div>' +
        '<ol class="list-decimal pl-5 space-y-2">' +
          '<li><strong>ข้อมูลที่จัดเก็บ:</strong> จัดเก็บเฉพาะข้อมูลเท่าที่จำเป็นต่อการยื่นและอนุมัติใบลา ได้แก่ ชื่อ-นามสกุล รหัสพนักงาน แผนก ประวัติวันลา ใบรับรองแพทย์ (กรณีลาป่วยตามเกณฑ์) และลายเซ็นดิจิทัล</li>' +
          '<li><strong>วัตถุประสงค์:</strong> ใช้เพื่อการบริหารจัดการวันลา การคำนวณโควตา และการออกเอกสารทางการภายในบริษัทเท่านั้น ไม่จำหน่ายหรือเผยแพร่ต่อบุคคลภายนอก</li>' +
          '<li><strong>ความปลอดภัยในการจัดเก็บ:</strong> จัดเก็บใน Google Workspace แบบจำกัดสิทธิ์ (Restricted) เข้าถึงได้เฉพาะผู้มีหน้าที่รับผิดชอบ ไม่บันทึกข้อมูลอ่อนไหวลง Log หรือพื้นที่สาธารณะ และยืนยันตัวตนผ่าน Token เข้ารหัสฝั่งเซิร์ฟเวอร์</li>' +
          '<li><strong>สิทธิของเจ้าของข้อมูล:</strong> พนักงานสามารถติดต่อฝ่ายบุคคลหรือผู้ดูแลระบบ (Admin/DPO) เพื่อขอตรวจสอบ แก้ไข หรือดำเนินการตามสิทธิเจ้าของข้อมูลได้ตลอดเวลา</li>' +
        '</ol>' +
        '<div class="p-3 rounded-xl pill-butter text-xs">🛡️ ระบบนี้ไม่มีนโยบายขอเลขประจำตัวประชาชน รหัสผ่านบัญชีส่วนตัว หรือเลขที่บัญชีธนาคาร โปรดหลีกเลี่ยงการกรอกข้อมูลดังกล่าว</div>' +
      '</div>';
    LMI.openModal('🔒 มาตรฐานคุ้มครองข้อมูลส่วนบุคคล (PDPA)', html, 'max-w-lg');
  }

  /**
   * Dark Mode & Multi-Style UI Switcher (pastel | bento | neumorphism) persisted in localStorage.
   */
  function initTheme() {
    var saved = localStorage.getItem(LMI.CONFIG.STORAGE_KEYS.THEME);
    if (saved === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
    updateThemeIcons();

    var savedStyle = localStorage.getItem(LMI.CONFIG.STORAGE_KEYS.UI_STYLE) || 'pastel';
    setUiStyle(savedStyle, true);
  }

  function setUiStyle(styleName, silent) {
    var valid = ['pastel', 'bento', 'neumorphism'];
    var next = valid.indexOf(styleName) !== -1 ? styleName : 'pastel';
    document.documentElement.setAttribute('data-ui-style', next);
    localStorage.setItem(LMI.CONFIG.STORAGE_KEYS.UI_STYLE, next);
    var selects = document.querySelectorAll('[data-ui-style-select]');
    for (var i = 0; i < selects.length; i++) {
      selects[i].value = next;
    }
    if (!silent) {
      var names = { pastel: 'Pastel Minimal (LMI)', bento: 'Bento Grid UI', neumorphism: 'Neumorphism (Soft UI)' };
      LMI.toast('เปลี่ยนสไตล์หน้าตาเป็น ' + (names[next] || next), 'success');
      if (LMI.App && LMI.App.state && LMI.App.state.user && LMI.App.state.activeRoute === 'DASHBOARD') {
        LMI.App.setRoute('DASHBOARD');
      }
    }
  }

  function toggleTheme() {
    var isDark = document.documentElement.classList.toggle('dark');
    localStorage.setItem(LMI.CONFIG.STORAGE_KEYS.THEME, isDark ? 'dark' : 'light');
    updateThemeIcons();
  }

  function updateThemeIcons() {
    var isDark = document.documentElement.classList.contains('dark');
    var els = document.querySelectorAll('[data-theme-icon]');
    for (var i = 0; i < els.length; i++) {
      els[i].textContent = isDark ? 'light_mode' : 'dark_mode';
    }
  }

  /**
   * Updates Health Self-Check Pill on the Landing Gate.
   */
  async function runStartupHealthCheck() {
    var pill = document.getElementById('landingHealthPill');
    var connBox = document.getElementById('apiConfigDetails');
    if (!pill) return;

    pill.className = 'inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold pill-butter';
    pill.textContent = '⏳ กำลังตรวจสอบการเชื่อมต่อเซิร์ฟเวอร์...';

    var res = await LMI.Api.pingHealth();
    if (res.ok && res.data && res.data.status === 'healthy') {
      pill.className = 'inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold pill-sage';
      pill.textContent = '🟢 พร้อมทำงาน (' + (res.meta ? res.meta.appVersion : LMI.CONFIG.APP_VERSION) + ')';
    } else if (res.code === 'ERR_NO_API_URL') {
      pill.className = 'inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold pill-peach';
      pill.textContent = '⚙️ กรุณาตั้งค่า GAS Web App URL ด้านล่างก่อนเข้าสู่ระบบ';
      if (connBox) { connBox.classList.remove('hidden'); connBox.open = true; }
    } else {
      pill.className = 'inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold pill-error';
      pill.textContent = '🔴 ' + (res.code || 'ERR_OFFLINE') + ' — ' + (res.message || 'เชื่อมต่อไม่ได้');
    }
  }

  function showLoginError(msg) {
    var box = document.getElementById('loginErrorBox');
    if (!box) return;
    if (!msg) {
      box.classList.add('hidden');
      box.textContent = '';
      return;
    }
    box.textContent = msg;
    box.classList.remove('hidden');
  }

  async function handleLoginSubmit(ev) {
    ev.preventDefault();
    showLoginError('');

    var userInput = document.getElementById('loginUsername');
    var passInput = document.getElementById('loginPassword');
    var btn = document.getElementById('loginSubmitBtn');
    var username = (userInput ? userInput.value : '').trim();
    var password = (passInput ? passInput.value : '').trim();

    if (loginMode === 'ADMIN') {
      if (!password) {
        showLoginError('กรุณากรอกรหัสผ่านผู้ดูแลระบบ');
        return;
      }
    } else if (!username || !password) {
      showLoginError('กรุณากรอกชื่อพนักงาน (ไม่ต้องมีคำนำหน้า) และรหัสพนักงานให้ครบถ้วน');
      return;
    }
    if (!LMI.Api.getApiUrl()) {
      showLoginError('กรุณาตั้งค่า Google Apps Script Web App URL ในเมนูตั้งค่าการเชื่อมต่อด้านล่างก่อนครับ');
      var connBox = document.getElementById('apiConfigDetails');
      if (connBox) { connBox.classList.remove('hidden'); connBox.open = true; }
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span class="material-symbols-outlined animate-spin text-lg">progress_activity</span><span>กำลังตรวจสอบสิทธิ์...</span>';
    }
    try {
      var res = await LMI.Api.callGas('login', {
        loginMode: loginMode,
        username: loginMode === 'ADMIN' ? 'admin' : username,
        password: password
      }, { skipAuth: true });
      LMI.Api.setToken(res.data.token);
      setStoredUser(res.data.user);
      if (passInput) {
        passInput.value = '';
        if (LMI.resetPasswordVisibility) LMI.resetPasswordVisibility(passInput);
      }
      await LMI.App.enterAppShell(res.data.user);
      LMI.toast('ยินดีต้อนรับ ' + res.data.user.full_name, 'success');
    } catch (err) {
      showLoginError((err.code ? '[' + err.code + '] ' : '') + (err.message || 'เข้าสู่ระบบไม่สำเร็จ'));
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<span class="material-symbols-outlined text-lg">login</span><span>เข้าสู่ระบบ</span>';
      }
    }
  }

  function requestLogout() {
    if (LMI.Api.hasPendingOrDirty()) {
      LMI.Api.openSyncReminderPopup('logout', executeLogout);
      return;
    }
    executeLogout();
  }

  async function executeLogout() {
    try {
      if (LMI.Api.getToken() && LMI.Api.getApiUrl()) {
        await LMI.Api.callGas('logout', {}, { timeoutMs: 8000 });
      }
    } catch (e) {
      LMI.toast('ออกจากระบบฝั่งเครื่องเรียบร้อย', 'warn');
    }
    LMI.Api.setToken('');
    setStoredUser(null);
    sessionStorage.removeItem('lmi_leave_boot_cache');
    LMI.Api.setFormDirty(false);
    if (LMI.FileViewer) LMI.FileViewer.clearCache();
    LMI.App.showLandingGate();
  }

  function forceIdleLogout() {
    executeLogout().then(function () {
      showLoginError('ออกจากระบบอัตโนมัติเนื่องจากไม่มีการใช้งานเกิน 30 นาที กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
    });
  }

  function handleSessionExpired() {
    LMI.Api.setToken('');
    setStoredUser(null);
    sessionStorage.removeItem('lmi_leave_boot_cache');
    LMI.App.showLandingGate();
    showLoginError('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
  }

  /**
   * Opens Profile Digital Signature Modal (Save personal signature PNG to Drive).
   */
  async function openProfileSignatureModal() {
    var user = LMI.App.state.user || getStoredUser();
    var existingHtml = (user && user.signature_url)
      ? '<div class="mb-3 p-3 rounded-xl bg-[var(--sidebar)] text-center" id="savedProfileSigBox">' +
          '<div class="text-xs text-[var(--muted)] mb-1">ลายเซ็นประจำตัวที่บันทึกไว้ปัจจุบัน</div>' +
          '<div class="text-xs text-[var(--muted)]" id="savedProfileSigStatus">⏳ กำลังโหลดลายเซ็นอย่างปลอดภัย...</div>' +
          '<img id="savedProfileSigImg" alt="ลายเซ็นประจำตัว" class="hidden max-h-16 mx-auto bg-white rounded p-1 border" />' +
        '</div>'
      : '';

    LMI.openModal(
      '✍️ ตั้งค่าลายเซ็นดิจิทัลประจำตัว',
      existingHtml +
      '<p class="text-xs text-[var(--muted)] mb-2">ใช้นิ้วหรือเมาส์เซ็นชื่อในกรอบด้านล่าง (บันทึกเป็น PNG โปร่งใสเก็บใน Google Drive สำหรับแสดงบนใบลา A4)</p>' +
      '<canvas id="profileSigCanvas" class="sig-canvas"></canvas>' +
      '<div class="flex flex-wrap justify-between items-center gap-2 mt-3">' +
        '<button type="button" id="clearProfileSigBtn" class="lmi-btn-secondary">ล้างลายเซ็น</button>' +
        '<button type="button" id="saveProfileSigBtn" class="lmi-btn-primary">บันทึกลายเซ็นประจำตัว</button>' +
      '</div>',
      'max-w-lg'
    );

    // Initialize Signature Pad immediately so user can sign without waiting for network preview
    var pad = LMI.Calc.createSignaturePad(document.getElementById('profileSigCanvas'));
    document.getElementById('clearProfileSigBtn').addEventListener('click', function () { pad.clear(); });
    document.getElementById('saveProfileSigBtn').addEventListener('click', function () {
      if (pad.isEmpty()) {
        LMI.toast('กรุณาเซ็นชื่อในกรอบก่อนบันทึก', 'warn');
        return;
      }
      LMI.withButtonLoading(document.getElementById('saveProfileSigBtn'), 'กำลังบันทึกลายเซ็น...', async function () {
        try {
          var res = await LMI.Api.callGas('saveUserSignature', { signatureDataUrl: pad.toPngDataUrl() });
          if (LMI.App.state.user) LMI.App.state.user.signature_url = res.data.signature_url;
          setStoredUser(LMI.App.state.user);
          LMI.closeModal();
          LMI.toast('บันทึกลายเซ็นประจำตัวเรียบร้อยแล้ว', 'success');
        } catch (err) {
          LMI.toast(err.message || 'บันทึกลายเซ็นไม่สำเร็จ', 'error');
        }
      });
    });

    if (user && user.signature_url && LMI.FileViewer) {
      var dataUrl = await LMI.FileViewer.resolveDataUrl(user.signature_url);
      var imgEl = document.getElementById('savedProfileSigImg');
      var stEl = document.getElementById('savedProfileSigStatus');
      if (dataUrl && imgEl && stEl) {
        imgEl.src = dataUrl;
        imgEl.classList.remove('hidden');
        stEl.classList.add('hidden');
        if (pad && pad.resize) pad.resize();
      } else if (stEl) {
        stEl.textContent = 'ยังไม่มีรูปลายเซ็นที่แสดงได้ กรุณาเซ็นใหม่ด้านล่าง';
      }
    }
  }

  /**
   * Opens Change Password Modal.
   */
  function openChangePasswordModal() {
    LMI.openModal(
      '🔑 เปลี่ยนรหัสผ่านส่วนตัว',
      '<form id="changePwForm" class="space-y-3">' +
        '<div><label class="block text-sm font-semibold mb-1">รหัสผ่านเดิม</label>' +
        '<input type="password" id="cpOldPw" class="lmi-input" required /></div>' +
        '<div><label class="block text-sm font-semibold mb-1">รหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร)</label>' +
        '<input type="password" id="cpNewPw" class="lmi-input" minlength="6" required /></div>' +
        '<div><label class="block text-sm font-semibold mb-1">ยืนยันรหัสผ่านใหม่</label>' +
        '<input type="password" id="cpConfirmPw" class="lmi-input" minlength="6" required /></div>' +
        '<div class="flex justify-end gap-2 pt-2">' +
          '<button type="button" onclick="LMI.closeModal()" class="lmi-btn-secondary">ยกเลิก</button>' +
          '<button type="submit" id="cpSubmitBtn" class="lmi-btn-primary">บันทึกรหัสผ่านใหม่</button>' +
        '</div>' +
      '</form>',
      'max-w-md'
    );

    document.getElementById('changePwForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var oldPw = document.getElementById('cpOldPw').value.trim();
      var newPw = document.getElementById('cpNewPw').value.trim();
      var confPw = document.getElementById('cpConfirmPw').value.trim();
      if (newPw !== confPw) {
        LMI.toast('รหัสผ่านใหม่และการยืนยันไม่ตรงกัน', 'error');
        return;
      }
      LMI.withButtonLoading(document.getElementById('cpSubmitBtn'), 'กำลังเปลี่ยนรหัสผ่าน...', async function () {
        try {
          await LMI.Api.callGas('changePassword', { currentPassword: oldPw, newPassword: newPw });
          LMI.closeModal();
          LMI.toast('เปลี่ยนรหัสผ่านเรียบร้อยแล้ว', 'success');
        } catch (err) {
          LMI.toast(err.message || 'เปลี่ยนรหัสผ่านไม่สำเร็จ', 'error');
        }
      });
    });
  }

  LMI.Auth = {
    setLoginMode: setLoginMode,
    getStoredUser: getStoredUser,
    setStoredUser: setStoredUser,
    openPdpaModal: openPdpaModal,
    initTheme: initTheme,
    setUiStyle: setUiStyle,
    toggleTheme: toggleTheme,
    runStartupHealthCheck: runStartupHealthCheck,
    handleLoginSubmit: handleLoginSubmit,
    requestLogout: requestLogout,
    forceIdleLogout: forceIdleLogout,
    handleSessionExpired: handleSessionExpired,
    openProfileSignatureModal: openProfileSignatureModal,
    openChangePasswordModal: openChangePasswordModal
  };

  global.LMI = LMI;
})(window);
