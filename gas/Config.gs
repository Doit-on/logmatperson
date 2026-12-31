/**
 * ============================================================================
 * LMI Employee Leave Request System — Config & Schema SSOT
 * Entity: ENT-LMI (Logmat Integration Co., Ltd.)
 * Standard: Antigravity Master Standard v2.2.6 (Profile A: Zero-Build + GAS)
 * ============================================================================
 */

var LMI_CONFIG = {
  APP_VERSION: 'v1.8.0',
  RELEASE_DATE: '2026-12-31',
  ENTITY_ID: 'ENT-LMI',
  TIMEZONE: 'Asia/Bangkok',
  SESSION_TTL_SEC: 36000, // 10 hours
  MAX_LOGIN_FAILS: 5,
  LOCKOUT_TTL_SEC: 900,   // 15 minutes
  RATE_LIMIT_WRITE_PER_MIN: 30,
  MAX_UPLOAD_BYTES: 5 * 1024 * 1024, // 5 MB
  ALLOWED_EXTENSIONS: ['jpg', 'jpeg', 'png', 'webp', 'pdf'],
  ALLOWED_MIMES: [
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf'
  ],
  BLOCKED_EXTENSIONS: ['html', 'htm', 'svg', 'js', 'mjs', 'exe', 'bat', 'ps1', 'sh', 'cmd']
};

var DRIVE_FOLDERS = {
  ATTACHMENTS: '01_Medical_Attachments',
  SIGNATURES: '02_Signatures',
  A4_ARCHIVES: '03_A4_Leave_Archives',
  BACKUPS: '99_System_Backups'
};

var SHEET_SCHEMAS = {
  Employees: [
    'emp_id', 'username', 'password_hash', 'full_name', 'department',
    'position', 'role', 'is_admin', 'approver_emp_id', 'email',
    'signature_file_id', 'signature_url', 'status', 'is_deleted',
    'created_at', 'updated_at'
  ],
  Leave_Requests: [
    'request_id', 'emp_id', 'emp_name', 'emp_role', 'department',
    'leave_type_code', 'leave_type_name', 'start_date', 'end_date',
    'duration_mode', 'start_time', 'end_time', 'hours_count', 'total_days',
    'reason', 'attachment_file_id', 'attachment_url',
    'requester_sig_url', 'approver_sig_url', 'status', 'target_approver_role',
    'approver_emp_id', 'approver_name', 'approved_at', 'approver_note',
    'leave_year', 'is_deleted', 'deleted_at', 'deleted_by',
    'created_at', 'updated_at'
  ],
  Leave_Types: [
    'type_code', 'type_name_th', 'default_quota_days', 'require_doc_after_days',
    'count_weekends', 'is_active', 'color_hex', 'sort_order', 'updated_at'
  ],
  Leave_Quota_Overrides: [
    'emp_id', 'leave_year', 'type_code', 'custom_quota_days',
    'carried_over_days', 'note', 'updated_at'
  ],
  Company_Holidays: [
    'holiday_id', 'holiday_date', 'holiday_name', 'holiday_year',
    'is_active', 'created_at', 'updated_at'
  ],
  App_Settings: [
    'setting_key', 'setting_value', 'description', 'updated_at'
  ],
  Audit_Logs: [
    'timestamp', 'actor_emp_id', 'actor_name', 'action',
    'target_type', 'target_id', 'detail', 'entity_id'
  ],
  Security_Audit_Log: [
    'timestamp', 'event_type', 'actor_masked', 'entity_id',
    'action', 'status', 'detail'
  ],
  Announcements: [
    'ann_id', 'title', 'body', 'priority', 'target_dept',
    'publish_date', 'expire_date', 'created_by', 'is_active',
    'is_deleted', 'created_at', 'updated_at'
  ],
  Announcement_User_State: [
    'state_key', 'ann_id', 'emp_id', 'emp_name',
    'acked_at', 'dismissed_at', 'updated_at'
  ]
};

/**
 * Reads a required/optional property from GAS Script Properties.
 */
function getScriptProp(key, fallback) {
  var val = PropertiesService.getScriptProperties().getProperty(key);
  return (val !== null && val !== undefined && String(val).trim() !== '') ? String(val).trim() : (fallback || '');
}

/**
 * One-time setup helper to store infrastructure IDs & secrets in Script Properties.
 * Run once from Apps Script Editor after attaching to "Logmat Personel".
 */
function configureScriptProperties(sheetId, folderId, adminEmail, adminPasscode) {
  var props = PropertiesService.getScriptProperties();
  var resolvedSheetId = sheetId || (SpreadsheetApp.getActiveSpreadsheet() ? SpreadsheetApp.getActiveSpreadsheet().getId() : '');
  if (resolvedSheetId) props.setProperty('MASTER_SHEET_ID', String(resolvedSheetId).trim());
  if (folderId) props.setProperty('WORKSPACE_FOLDER_ID', String(folderId).trim());
  if (adminEmail) props.setProperty('ADMIN_EMAIL', String(adminEmail).trim());
  if (adminPasscode) {
    props.setProperty('ADMIN_PASSCODE_HASH', hashPassword(String(adminPasscode).trim()));
    props.deleteProperty('ADMIN_PASSCODE');
  }
  if (!props.getProperty('SESSION_SECRET')) {
    props.setProperty('SESSION_SECRET', Utilities.getUuid() + '-' + Utilities.getUuid());
  }
  if (!props.getProperty('SYSTEM_LOCKDOWN')) {
    props.setProperty('SYSTEM_LOCKDOWN', 'false');
  }
  return {
    masterSheetConfigured: Boolean(props.getProperty('MASTER_SHEET_ID')),
    workspaceFolderConfigured: Boolean(props.getProperty('WORKSPACE_FOLDER_ID')),
    sessionSecretConfigured: Boolean(props.getProperty('SESSION_SECRET')),
    adminPasscodeConfigured: Boolean(props.getProperty('ADMIN_PASSCODE_HASH') || props.getProperty('ADMIN_PASSCODE'))
  };
}

/**
 * Opens the target LMI Spreadsheet strictly via ScriptProperties (or active bound sheet).
 */
function getMasterSpreadsheet() {
  var sheetId = getScriptProp('MASTER_SHEET_ID', '');
  if (sheetId) {
    return SpreadsheetApp.openById(sheetId);
  }
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) {
    throw new Error('ERR_CONFIG_MISSING: กรุณาตั้งค่า MASTER_SHEET_ID ใน Script Properties');
  }
  return active;
}

/**
 * Returns the Workspace Drive Folder via ScriptProperties (or parent folder of the Sheet).
 */
function getWorkspaceFolder() {
  var folderId = getScriptProp('WORKSPACE_FOLDER_ID', '');
  if (folderId) {
    return DriveApp.getFolderById(folderId);
  }
  var ss = getMasterSpreadsheet();
  var parents = DriveApp.getFileById(ss.getId()).getParents();
  if (parents.hasNext()) {
    return parents.next();
  }
  throw new Error('ERR_CONFIG_MISSING: กรุณาตั้งค่า WORKSPACE_FOLDER_ID ใน Script Properties');
}

/**
 * Returns ISO-8601 timestamp locked to Asia/Bangkok (+07:00).
 */
function nowBangkokIso() {
  return Utilities.formatDate(new Date(), LMI_CONFIG.TIMEZONE, "yyyy-MM-dd'T'HH:mm:ss'+07:00'");
}

/**
 * Returns YYYY-MM-DD date string locked to Asia/Bangkok.
 */
function todayBangkokIso() {
  return Utilities.formatDate(new Date(), LMI_CONFIG.TIMEZONE, 'yyyy-MM-dd');
}

/**
 * Uniform JSON Envelope for all GAS responses ([API-ERROR-ENV]).
 */
function buildJsonOutput(ok, code, message, data) {
  var envelope = {
    ok: Boolean(ok),
    code: code || (ok ? 'OK' : 'ERR_UNKNOWN'),
    message: message || '',
    data: data === undefined ? null : data,
    meta: {
      appVersion: LMI_CONFIG.APP_VERSION,
      releaseDate: LMI_CONFIG.RELEASE_DATE,
      entityId: LMI_CONFIG.ENTITY_ID,
      timestamp: nowBangkokIso()
    }
  };
  return ContentService
    .createTextOutput(JSON.stringify(envelope))
    .setMimeType(ContentService.MimeType.JSON);
}
