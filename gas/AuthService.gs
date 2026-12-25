/**
 * ============================================================================
 * LMI Employee Leave Request System — Auth, Lockout & Presence Service
 * Implements [PASSCODE-SERVER-ONLY] & [GAS-PRESENCE-CACHE]
 * ============================================================================
 */

function normalizeEmpId(val) {
  var raw = String(val === null || val === undefined ? '' : val).trim();
  return raw.replace(/^'/, '');
}

function normalizeUsername(val) {
  return String(val || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function toPublicUser(emp) {
  return {
    emp_id: normalizeEmpId(emp.emp_id),
    username: String(emp.username || '').trim(),
    full_name: String(emp.full_name || '').trim(),
    department: String(emp.department || '').trim(),
    position: String(emp.position || '').trim(),
    role: String(emp.role || 'EMPLOYEE').toUpperCase(),
    is_admin: String(emp.is_admin).toUpperCase() === 'TRUE' || emp.is_admin === true,
    approver_emp_id: normalizeEmpId(emp.approver_emp_id),
    email: String(emp.email || '').trim(),
    signature_url: String(emp.signature_url || '').trim(),
    status: String(emp.status || 'ACTIVE').toUpperCase()
  };
}

/**
 * Authenticates username (Thai first name) + employee code/password server-side.
 * Enforces brute-force lockout via CacheService.
 */
function handleLogin(payload) {
  var loginMode = String((payload && payload.loginMode) || 'STAFF').toUpperCase();
  var usernameInput = String((payload && payload.username) || '').trim();
  var passwordInput = String((payload && payload.password) || '').trim();

  // System Admin Passcode Login strictly verified via GAS ScriptProperties ([PASSCODE-SERVER-ONLY])
  if (loginMode === 'ADMIN' || normalizeUsername(usernameInput) === 'admin') {
    return handleAdminPasscodeLogin(passwordInput);
  }

  if (!usernameInput || !passwordInput) {
    return buildJsonOutput(false, 'ERR_AUTH_REQUIRED', 'กรุณากรอกชื่อพนักงานและรหัสพนักงานให้ครบถ้วน', null);
  }

  var normUser = normalizeUsername(usernameInput);
  var cache = CacheService.getScriptCache();
  var lockKey = 'LOCK_' + sha256Hex(normUser).slice(0, 20);
  var failKey = 'FAIL_' + sha256Hex(normUser).slice(0, 20);

  if (cache.get(lockKey)) {
    appendSecurityLog('LOGIN_FAIL', maskActor(usernameInput), 'login', 'LOCKED', 'Attempt during lockout window');
    return buildJsonOutput(false, 'ERR_AUTH_LOCKED', 'บัญชีนี้ถูกล็อกชั่วคราว 15 นาที เนื่องจากกรอกรหัสผิดเกินกำหนด กรุณาติดต่อผู้ดูแลระบบเพื่อปลดล็อก', null);
  }

  var employees = getAllRecords('Employees');
  var matched = null;
  for (var i = 0; i < employees.length; i++) {
    var row = employees[i];
    if (String(row.is_deleted).toUpperCase() === 'TRUE') continue;
    if (normalizeUsername(row.username) === normUser) {
      matched = row;
      break;
    }
  }

  if (!matched || String(matched.status || 'ACTIVE').toUpperCase() !== 'ACTIVE') {
    recordLoginFailure(cache, failKey, lockKey, usernameInput, 'User not found or inactive');
    return buildJsonOutput(false, 'ERR_AUTH_INVALID', 'ชื่อพนักงานหรือรหัสพนักงานไม่ถูกต้อง กรุณาตรวจสอบและลองใหม่อีกครั้ง', null);
  }

  var storedHash = String(matched.password_hash || '').trim();
  var empCode = normalizeEmpId(matched.emp_id);
  var verified = false;
  var shouldUpgradeHash = false;

  if (storedHash.indexOf('SHA256:') === 0) {
    verified = verifyPasswordHash(passwordInput, storedHash);
  } else if (storedHash === '' && passwordInput === empCode) {
    // First-time bootstrap if admin added a row in Sheets without hash
    verified = true;
    shouldUpgradeHash = true;
  }

  if (!verified) {
    var remaining = recordLoginFailure(cache, failKey, lockKey, usernameInput, 'Invalid credentials');
    var msg = remaining > 0
      ? 'ชื่อพนักงานหรือรหัสพนักงานไม่ถูกต้อง (เหลือโอกาสลองอีก ' + remaining + ' ครั้ง)'
      : 'กรอกรหัสผิดครบ 5 ครั้ง บัญชีถูกล็อกชั่วคราว 15 นาที กรุณาติดต่อ Admin';
    return buildJsonOutput(false, remaining > 0 ? 'ERR_AUTH_INVALID' : 'ERR_AUTH_LOCKED', msg, { remainingAttempts: remaining });
  }

  cache.remove(failKey);
  cache.remove(lockKey);

  if (shouldUpgradeHash) {
    withFastLock(function () {
      updateRecordByKey('Employees', 'emp_id', matched.emp_id, {
        password_hash: hashPassword(passwordInput),
        updated_at: nowBangkokIso()
      });
    });
  }

  var publicUser = toPublicUser(matched);
  var token = signSessionToken(publicUser);
  registerPresence(publicUser.emp_id);
  appendSecurityLog('LOGIN_OK', maskActor(publicUser.emp_id), 'login', 'SUCCESS', 'Role=' + publicUser.role);

  return buildJsonOutput(true, 'OK', 'เข้าสู่ระบบสำเร็จ', {
    token: token,
    user: publicUser,
    onlineCount: countActivePresence()
  });
}

function handleAdminPasscodeLogin(passwordInput) {
  if (!passwordInput) {
    return buildJsonOutput(false, 'ERR_AUTH_REQUIRED', 'กรุณากรอกรหัสผ่านผู้ดูแลระบบ', null);
  }
  var cache = CacheService.getScriptCache();
  var lockKey = 'LOCK_' + sha256Hex('admin').slice(0, 20);
  var failKey = 'FAIL_' + sha256Hex('admin').slice(0, 20);
  if (cache.get(lockKey)) {
    appendSecurityLog('LOGIN_FAIL', 'ADMIN', 'adminLogin', 'LOCKED', 'Admin attempt during lockout window');
    return buildJsonOutput(false, 'ERR_AUTH_LOCKED', 'บัญชีผู้ดูแลระบบถูกล็อกชั่วคราว 15 นาที กรุณารัน resetAuthLockout("admin") ใน Apps Script', null);
  }

  var props = PropertiesService.getScriptProperties();
  var storedHash = props.getProperty('ADMIN_PASSCODE_HASH') || '';
  var plainProp = props.getProperty('ADMIN_PASSCODE') || '';

  if (!storedHash && !plainProp) {
    return buildJsonOutput(false, 'ERR_ADMIN_NOT_CONFIGURED',
      'ยังไม่ได้ตั้งค่า ADMIN_PASSCODE ใน Script Properties ของ Google Apps Script กรุณาเพิ่มค่า ADMIN_PASSCODE ก่อนเข้าสู่ระบบ', null);
  }

  var verified = false;
  if (storedHash.indexOf('SHA256:') === 0) {
    verified = verifyPasswordHash(passwordInput, storedHash);
  } else if (plainProp && constantTimeEquals(passwordInput, String(plainProp).trim())) {
    verified = true;
    // Auto-upgrade plain ScriptProperty to salted SHA-256 hash
    props.setProperty('ADMIN_PASSCODE_HASH', hashPassword(passwordInput));
    props.deleteProperty('ADMIN_PASSCODE');
  }

  if (!verified) {
    var remaining = recordLoginFailure(cache, failKey, lockKey, 'admin', 'Invalid admin passcode');
    var msg = remaining > 0
      ? 'รหัสผ่านผู้ดูแลระบบไม่ถูกต้อง (เหลือโอกาสลองอีก ' + remaining + ' ครั้ง)'
      : 'กรอกรหัสผู้ดูแลระบบผิดครบ 5 ครั้ง ระบบล็อกชั่วคราว 15 นาที';
    return buildJsonOutput(false, remaining > 0 ? 'ERR_AUTH_INVALID' : 'ERR_AUTH_LOCKED', msg, { remainingAttempts: remaining });
  }

  cache.remove(failKey);
  cache.remove(lockKey);

  var adminUser = {
    emp_id: 'ADMIN',
    username: 'admin',
    full_name: 'ผู้ดูแลระบบ (System Admin)',
    department: 'บริหารและจัดการ',
    position: 'System Administrator',
    role: 'ADMIN',
    is_admin: true,
    approver_emp_id: '',
    email: getScriptProp('ADMIN_EMAIL', ''),
    signature_url: '',
    status: 'ACTIVE'
  };
  var token = signSessionToken(adminUser);
  registerPresence('ADMIN');
  appendSecurityLog('LOGIN_OK', 'ADMIN', 'adminLogin', 'SUCCESS', 'System Admin authenticated');

  return buildJsonOutput(true, 'OK', 'เข้าสู่ระบบผู้ดูแลระบบสำเร็จ', {
    token: token,
    user: adminUser,
    onlineCount: countActivePresence()
  });
}

function recordLoginFailure(cache, failKey, lockKey, usernameInput, reason) {
  var fails = Number(cache.get(failKey) || '0') + 1;
  cache.put(failKey, String(fails), LMI_CONFIG.LOCKOUT_TTL_SEC);
  if (fails >= LMI_CONFIG.MAX_LOGIN_FAILS) {
    cache.put(lockKey, '1', LMI_CONFIG.LOCKOUT_TTL_SEC);
    appendSecurityLog('LOCKOUT_TRIGGERED', maskActor(usernameInput), 'login', 'LOCKED', reason + ' (5 fails)');
    sendAdminSecurityAlert('Brute-Force Lockout Triggered', 'User: ' + maskActor(usernameInput) + ' locked for 15 min.');
    return 0;
  }
  appendSecurityLog('LOGIN_FAIL', maskActor(usernameInput), 'login', 'DENIED', reason + ' (' + fails + '/5)');
  return LMI_CONFIG.MAX_LOGIN_FAILS - fails;
}

/**
 * Admin helper callable from GAS Editor OR Admin UI ([PASSCODE-SERVER-ONLY]).
 */
function resetAuthLockout(username) {
  if (!username) {
    throw new Error('กรุณาระบุ username ที่ต้องการปลดล็อก');
  }
  var normUser = normalizeUsername(username);
  var cache = CacheService.getScriptCache();
  cache.remove('LOCK_' + sha256Hex(normUser).slice(0, 20));
  cache.remove('FAIL_' + sha256Hex(normUser).slice(0, 20));
  appendSecurityLog('LOCKOUT_RESET', maskActor(username), 'resetAuthLockout', 'OK', 'Unlocked by Admin');
  return { unlocked: true, username: username };
}

function handleLogout(actor, token) {
  revokeSessionToken(token);
  if (actor && actor.empId) {
    clearPresence(actor.empId);
  }
  return buildJsonOutput(true, 'OK', 'ออกจากระบบเรียบร้อยแล้ว', { loggedOut: true });
}

function handleChangePassword(actor, payload) {
  var currentPw = String((payload && payload.currentPassword) || '').trim();
  var newPw = String((payload && payload.newPassword) || '').trim();
  if (!currentPw || newPw.length < 4) {
    return buildJsonOutput(false, 'ERR_VALIDATION', 'รหัสผ่านใหม่ต้องมีอย่างน้อย 4 ตัวอักษร', null);
  }
  var employees = getAllRecords('Employees');
  var target = null;
  for (var i = 0; i < employees.length; i++) {
    if (normalizeEmpId(employees[i].emp_id) === normalizeEmpId(actor.empId)) {
      target = employees[i];
      break;
    }
  }
  if (!target || !verifyPasswordHash(currentPw, String(target.password_hash || ''))) {
    return buildJsonOutput(false, 'ERR_AUTH_INVALID', 'รหัสผ่านเดิมไม่ถูกต้อง', null);
  }
  withFastLock(function () {
    updateRecordByKey('Employees', 'emp_id', target.emp_id, {
      password_hash: hashPassword(newPw),
      updated_at: nowBangkokIso()
    });
  });
  appendSecurityLog('PASSWORD_CHANGE', maskActor(actor.empId), 'changePassword', 'OK', 'Self password updated');
  return buildJsonOutput(true, 'OK', 'เปลี่ยนรหัสผ่านเรียบร้อยแล้ว', null);
}

/**
 * Active Presence Counter strictly in CacheService (TTL 3 min, zero Sheet polling).
 */
function registerPresence(empId) {
  var cache = CacheService.getScriptCache();
  var listStr = cache.get('PRESENCE_INDEX') || '';
  var ids = listStr ? listStr.split(',').filter(Boolean) : [];
  var cleanId = normalizeEmpId(empId);
  cache.put('PRES_U_' + cleanId, '1', 180);
  if (ids.indexOf(cleanId) === -1) {
    ids.push(cleanId);
    cache.put('PRESENCE_INDEX', ids.join(','), 3600);
  }
}

function clearPresence(empId) {
  CacheService.getScriptCache().remove('PRES_U_' + normalizeEmpId(empId));
}

function countActivePresence() {
  var cache = CacheService.getScriptCache();
  var listStr = cache.get('PRESENCE_INDEX') || '';
  if (!listStr) return 1;
  var ids = listStr.split(',').filter(Boolean);
  var active = [];
  for (var i = 0; i < ids.length; i++) {
    if (cache.get('PRES_U_' + ids[i])) active.push(ids[i]);
  }
  cache.put('PRESENCE_INDEX', active.join(','), 3600);
  return Math.max(active.length, 1);
}

function handleHeartbeat(actor) {
  registerPresence(actor.empId);
  return buildJsonOutput(true, 'OK', 'alive', {
    onlineCount: countActivePresence(),
    serverTime: nowBangkokIso()
  });
}

/**
 * Re-loads authoritative employee record from Sheet so role/admin changes take effect immediately.
 */
function resolveFreshActor(tokenPayload) {
  if (tokenPayload && tokenPayload.empId === 'ADMIN' && tokenPayload.role === 'ADMIN' && tokenPayload.isAdmin === true) {
    return {
      empId: 'ADMIN',
      username: 'admin',
      fullName: 'ผู้ดูแลระบบ (System Admin)',
      department: 'บริหารและจัดการ',
      role: 'ADMIN',
      isAdmin: true,
      approverEmpId: '',
      email: getScriptProp('ADMIN_EMAIL', ''),
      signatureUrl: ''
    };
  }
  var employees = getAllRecords('Employees');
  for (var i = 0; i < employees.length; i++) {
    var row = employees[i];
    if (String(row.is_deleted).toUpperCase() === 'TRUE') continue;
    if (normalizeEmpId(row.emp_id) === normalizeEmpId(tokenPayload.empId)) {
      if (String(row.status || 'ACTIVE').toUpperCase() !== 'ACTIVE') return null;
      return {
        empId: normalizeEmpId(row.emp_id),
        username: String(row.username || '').trim(),
        fullName: String(row.full_name || '').trim(),
        department: String(row.department || '').trim(),
        role: String(row.role || 'EMPLOYEE').toUpperCase(),
        isAdmin: String(row.is_admin).toUpperCase() === 'TRUE' || row.is_admin === true,
        approverEmpId: normalizeEmpId(row.approver_emp_id),
        email: String(row.email || '').trim(),
        signatureUrl: String(row.signature_url || '').trim()
      };
    }
  }
  return null;
}
