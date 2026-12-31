/**
 * ============================================================================
 * LMI Leave System — Zero-Trust Authorized Drive File Proxy (FileProxyService.gs)
 * Serves medical certificates & digital signatures via verified Session Token
 * without ever making Google Drive folders public ([SEC-API-SHIELD])
 * ============================================================================
 */

function extractDriveFileId(rawInput) {
  var str = String(rawInput || '').trim();
  if (!str) return '';
  if (/^[a-zA-Z0-9_-]{20,}$/.test(str)) return str;
  var m1 = /\/d\/([a-zA-Z0-9_-]{20,})/.exec(str);
  if (m1) return m1[1];
  var m2 = /[?&]id=([a-zA-Z0-9_-]{20,})/.exec(str);
  if (m2) return m2[1];
  return '';
}

/**
 * Checks whether actor is authorized to read a specific Drive File ID (Anti-IDOR).
 */
function checkFileReadAuthorization(actor, fileId) {
  var isCompanyWide = isCompanyWideActor(actor);
  var employees = getAllRecords('Employees');
  var empMap = buildEmployeeMap(employees);

  // 1. Check Employees profile signatures
  for (var i = 0; i < employees.length; i++) {
    var emp = employees[i];
    var sigId = String(emp.signature_file_id || '').trim() || extractDriveFileId(emp.signature_url);
    if (sigId && sigId === fileId) {
      var allowedSig = isCompanyWide
        || normalizeEmpId(emp.emp_id) === actor.empId
        || isManagerTeamMember(actor, emp.emp_id, emp.department, emp.approver_emp_id, empMap);
      if (allowedSig) {
        return { allowed: true, kind: 'SIGNATURE' };
      }
      return { allowed: false, reason: 'Signature belongs to another department/employee' };
    }
  }

  // 2. Check Leave_Requests attachments & embedded signatures
  var requests = getAllRecords('Leave_Requests');
  for (var r = 0; r < requests.length; r++) {
    var req = requests[r];
    if (String(req.is_deleted).toUpperCase() === 'TRUE') continue;
    var isOwner = normalizeEmpId(req.emp_id) === actor.empId;
    var inMgrScope = isManagerTeamMember(actor, req.emp_id, req.department, req.approver_emp_id, empMap);

    var attId = String(req.attachment_file_id || '').trim() || extractDriveFileId(req.attachment_url);
    if (attId && attId === fileId) {
      if (isCompanyWide || isOwner || inMgrScope) return { allowed: true, kind: 'ATTACHMENT' };
      return { allowed: false, reason: 'Medical attachment is private (PDPA)' };
    }

    var reqSigId = extractDriveFileId(req.requester_sig_url);
    var apvSigId = extractDriveFileId(req.approver_sig_url);
    if ((reqSigId && reqSigId === fileId) || (apvSigId && apvSigId === fileId)) {
      if (isCompanyWide || isOwner || inMgrScope) return { allowed: true, kind: 'SIGNATURE' };
      return { allowed: false, reason: 'Leave signature is private' };
    }
  }

  return { allowed: false, reason: 'File ID not registered in LMI Leave System' };
}

/**
 * Verifies the Drive file physically resides inside the app's configured WORKSPACE_FOLDER_ID tree ([SEC-API-SHIELD]).
 */
function isFileInsideWorkspaceTree(file, rootFolderId) {
  if (!file || !rootFolderId) return false;
  var queue = [];
  var visited = {};
  var parents = file.getParents();
  while (parents.hasNext()) { queue.push({ folder: parents.next(), depth: 1 }); }

  while (queue.length > 0) {
    var cur = queue.shift();
    var fid = cur.folder.getId();
    if (fid === rootFolderId) return true;
    if (visited[fid] || cur.depth >= 6) continue;
    visited[fid] = true;
    var up = cur.folder.getParents();
    while (up.hasNext()) { queue.push({ folder: up.next(), depth: cur.depth + 1 }); }
  }
  return false;
}

/**
 * Returns base64 Data URL for an authorized Drive file (keeps Drive 100% Restricted).
 */
function handleGetAuthorizedFile(actor, payload) {
  var fileId = extractDriveFileId((payload && (payload.fileId || payload.url)) || '');
  if (!fileId) {
    return buildJsonOutput(false, 'ERR_VALIDATION', 'ไม่พบรหัสไฟล์เอกสาร', null);
  }

  var authz = checkFileReadAuthorization(actor, fileId);
  if (!authz.allowed) {
    appendSecurityLog('UNAUTHORIZED_ACCESS', maskActor(actor.empId), 'getAuthorizedFile', 'DENIED',
      'FileId=' + fileId.slice(0, 8) + '... (' + authz.reason + ')');
    return buildJsonOutput(false, 'ERR_FORBIDDEN', 'คุณไม่มีสิทธิ์เข้าถึงไฟล์เอกสารนี้', null);
  }

  // Fast CacheService hit for small signature PNGs (< 70 KB)
  var cache = CacheService.getScriptCache();
  var cacheKey = 'FPROXY_' + fileId;
  if (authz.kind === 'SIGNATURE') {
    var cached = cache.get(cacheKey);
    if (cached) {
      return buildJsonOutput(true, 'OK', 'โหลดลายเซ็นจากแคชสำเร็จ', JSON.parse(cached));
    }
  }

  var file = DriveApp.getFileById(fileId);
  var rootFolderId = getWorkspaceFolder().getId();
  if (!isFileInsideWorkspaceTree(file, rootFolderId)) {
    appendSecurityLog('UNAUTHORIZED_ACCESS', maskActor(actor.empId), 'getAuthorizedFile', 'DENIED',
      'FileId=' + fileId.slice(0, 8) + '... outside WORKSPACE_FOLDER_ID tree');
    return buildJsonOutput(false, 'ERR_FORBIDDEN', 'ไฟล์ไม่อยู่ในพื้นที่จัดเก็บที่ได้รับอนุญาตของระบบ', null);
  }
  var size = file.getSize();
  if (size > LMI_CONFIG.MAX_UPLOAD_BYTES) {
    return buildJsonOutput(false, 'ERR_FILE_TOO_LARGE', 'ไฟล์มีขนาดใหญ่เกิน 5 MB', null);
  }

  var blob = file.getBlob();
  var mime = blob.getContentType() || 'application/octet-stream';
  if (LMI_CONFIG.ALLOWED_MIMES.indexOf(mime.toLowerCase()) === -1) {
    return buildJsonOutput(false, 'ERR_FILE_TYPE', 'ชนิดไฟล์ไม่อยู่ในรายการที่อนุญาตให้แสดงผล', null);
  }

  var b64 = Utilities.base64Encode(blob.getBytes());
  var result = {
    fileId: fileId,
    fileName: file.getName(),
    mimeType: mime,
    sizeBytes: size,
    dataUrl: 'data:' + mime + ';base64,' + b64
  };

  if (authz.kind === 'SIGNATURE' && result.dataUrl.length < 75000) {
    try {
      cache.put(cacheKey, JSON.stringify(result), 1800);
    } catch (e) {
      Logger.log('Signature cache skip: ' + e.message);
    }
  }

  return buildJsonOutput(true, 'OK', 'โหลดไฟล์สำเร็จ', result);
}
