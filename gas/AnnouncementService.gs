/**
 * ============================================================================
 * LMI Leave System — Admin Announcements, Popup Ack & Per-User Bell Inbox
 * Separation of Concerns:
 *   - Announcements: Admin/MD master records (only Admin/MD can create/edit/delete)
 *   - Announcement_User_State: Per-user ACK & DISMISS state (users only modify own inbox)
 * ============================================================================
 */

var ANN_SHEET_SCHEMAS = {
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
 * Ensures both Announcement tabs exist without requiring manual Sheet setup.
 */
function ensureAnnouncementSheets() {
  var ss = getMasterSpreadsheet();
  Object.keys(ANN_SHEET_SCHEMAS).forEach(function (tabName) {
    var sh = ss.getSheetByName(tabName);
    if (!sh) {
      sh = ss.insertSheet(tabName);
      var headers = ANN_SHEET_SCHEMAS[tabName];
      sh.getRange(1, 1, 1, headers.length).setValues([headers]);
      sh.setFrozenRows(1);
    }
  });
  return ss;
}

/**
 * Builds user's visible bell/popup inbox (excluding user-dismissed items)
 * AND admin master list with read-receipt counts (for Admin/MD only).
 */
function buildAnnouncementsPayloadForActor(actor) {
  ensureAnnouncementSheets();
  var today = todayBangkokIso();
  var allAnns = getAllRecords('Announcements').filter(function (a) {
    return String(a.is_deleted).toUpperCase() !== 'TRUE';
  });
  var allStates = getAllRecords('Announcement_User_State');

  var myStateMap = {};
  var ackByAnn = {};
  for (var s = 0; s < allStates.length; s++) {
    var st = allStates[s];
    var aid = String(st.ann_id || '').trim();
    var eid = normalizeEmpId(st.emp_id);
    if (!aid || !eid) continue;
    if (eid === actor.empId) myStateMap[aid] = st;
    if (String(st.acked_at || '').trim()) {
      if (!ackByAnn[aid]) ackByAnn[aid] = [];
      ackByAnn[aid].push({
        emp_id: eid,
        emp_name: String(st.emp_name || eid),
        acked_at: String(st.acked_at || '')
      });
    }
  }

  var prioRank = { URGENT: 1, IMPORTANT: 2, INFO: 3 };
  var actorDept = String(actor.department || '').trim();
  var isAdminActor = actor.role === 'ADMIN' || actor.role === 'MD' || actor.isAdmin === true;

  var inbox = [];
  for (var i = 0; i < allAnns.length; i++) {
    var a = allAnns[i];
    if (String(a.is_active).toUpperCase() === 'FALSE') continue;
    var exp = String(a.expire_date || '').replace(/^'/, '').trim();
    if (exp && exp < today) continue;
    var tDept = String(a.target_dept || 'ALL').trim();
    if (tDept !== 'ALL' && tDept !== actorDept && !isAdminActor) continue;

    var mySt = myStateMap[a.ann_id] || null;
    if (mySt && String(mySt.dismissed_at || '').trim()) continue; // Deleted from this user's own inbox

    inbox.push({
      ann_id: String(a.ann_id),
      title: String(a.title || ''),
      body: String(a.body || ''),
      priority: String(a.priority || 'INFO').toUpperCase(),
      target_dept: tDept,
      publish_date: String(a.publish_date || '').replace(/^'/, ''),
      expire_date: exp,
      created_by: String(a.created_by || 'ผู้ดูแลระบบ'),
      created_at: String(a.created_at || ''),
      acked: Boolean(mySt && String(mySt.acked_at || '').trim()),
      acked_at: mySt ? String(mySt.acked_at || '') : ''
    });
  }

  inbox.sort(function (x, y) {
    if (x.acked !== y.acked) return x.acked ? 1 : -1;
    var px = prioRank[x.priority] || 3;
    var py = prioRank[y.priority] || 3;
    if (px !== py) return px - py;
    return String(y.created_at || '').localeCompare(String(x.created_at || ''));
  });

  var adminList = [];
  if (isAdminActor) {
    adminList = allAnns.map(function (a) {
      var acks = ackByAnn[a.ann_id] || [];
      return {
        ann_id: String(a.ann_id),
        title: String(a.title || ''),
        body: String(a.body || ''),
        priority: String(a.priority || 'INFO').toUpperCase(),
        target_dept: String(a.target_dept || 'ALL'),
        publish_date: String(a.publish_date || '').replace(/^'/, ''),
        expire_date: String(a.expire_date || '').replace(/^'/, ''),
        created_by: String(a.created_by || ''),
        is_active: String(a.is_active).toUpperCase() !== 'FALSE',
        created_at: String(a.created_at || ''),
        ack_count: acks.length,
        ack_list: acks
      };
    }).sort(function (x, y) {
      return String(y.created_at || '').localeCompare(String(x.created_at || ''));
    });
  }

  return { announcements: inbox, adminAnnouncements: adminList };
}

/**
 * Admin/MD creates, updates, toggles, or soft-deletes a master announcement.
 */
function handleSaveAnnouncement(actor, payload) {
  requireAdminPrivilege(actor, 'saveAnnouncement');
  ensureAnnouncementSheets();

  var annId = String((payload && payload.ann_id) || '').trim();
  var isDeleted = payload && (payload.is_deleted === true || String(payload.is_deleted).toUpperCase() === 'TRUE');
  var nowIso = nowBangkokIso();

  if (isDeleted && annId) {
    withFastLock(function () {
      updateRecordByKey('Announcements', 'ann_id', annId, {
        is_active: 'FALSE',
        is_deleted: 'TRUE',
        updated_at: nowIso
      });
      appendAuditLog(actor, 'DELETE_ANNOUNCEMENT', 'Announcements', annId, 'Soft-deleted announcement');
    });
    return buildJsonOutput(true, 'OK', 'ลบประกาศเรียบร้อยแล้ว', { ann_id: annId });
  }

  var title = String((payload && payload.title) || '').trim().slice(0, 140);
  var body = String((payload && payload.body) || '').trim().slice(0, 1500);
  var priority = String((payload && payload.priority) || 'INFO').toUpperCase();
  if (['INFO', 'IMPORTANT', 'URGENT'].indexOf(priority) === -1) priority = 'INFO';
  var targetDept = String((payload && payload.target_dept) || 'ALL').trim() || 'ALL';
  var expireDate = String((payload && payload.expire_date) || '').trim();
  if (expireDate && !/^\d{4}-\d{2}-\d{2}$/.test(expireDate)) {
    return buildJsonOutput(false, 'ERR_VALIDATION', 'รูปแบบวันหมดอายุต้องเป็น YYYY-MM-DD', null);
  }
  if (!title || !body) {
    return buildJsonOutput(false, 'ERR_VALIDATION', 'กรุณาระบุหัวข้อและข้อความประกาศให้ครบถ้วน', null);
  }

  var isActive = (payload.is_active === false || String(payload.is_active).toUpperCase() === 'FALSE') ? 'FALSE' : 'TRUE';
  var id = annId || ('ANN-' + todayBangkokIso().slice(0, 4) + '-' + String(Date.now()).slice(-6));

  withFastLock(function () {
    var patch = {
      title: title,
      body: body,
      priority: priority,
      target_dept: targetDept,
      expire_date: expireDate,
      is_active: isActive,
      is_deleted: 'FALSE',
      updated_at: nowIso
    };
    var updated = updateRecordByKey('Announcements', 'ann_id', id, patch);
    if (!updated) {
      patch.ann_id = id;
      patch.publish_date = todayBangkokIso();
      patch.created_by = actor.fullName || 'ผู้ดูแลระบบ';
      patch.created_at = nowIso;
      appendRecord('Announcements', patch);
    }
    appendAuditLog(actor, 'SAVE_ANNOUNCEMENT', 'Announcements', id, priority + ' | ' + title.slice(0, 60));
  });

  return buildJsonOutput(true, 'OK', 'บันทึกประกาศแจ้งข่าวเรียบร้อยแล้ว', { ann_id: id });
}

/**
 * Employee/User acknowledges (ACK) or deletes from OWN bell inbox only (DISMISS / DISMISS_READ).
 * Strictly bound to verified actor.empId — NEVER alters Admin's master Announcements record.
 */
function handleAnnouncementUserAction(actor, payload) {
  ensureAnnouncementSheets();
  var mode = String((payload && payload.mode) || 'ACK').toUpperCase();
  if (['ACK', 'DISMISS', 'DISMISS_READ'].indexOf(mode) === -1) {
    return buildJsonOutput(false, 'ERR_VALIDATION', 'คำสั่งไม่ถูกต้อง', null);
  }

  var nowIso = nowBangkokIso();
  var targetIds = [];

  if (mode === 'DISMISS_READ') {
    var allStates = getAllRecords('Announcement_User_State');
    for (var i = 0; i < allStates.length; i++) {
      var r = allStates[i];
      if (normalizeEmpId(r.emp_id) === actor.empId && String(r.acked_at || '').trim() && !String(r.dismissed_at || '').trim()) {
        targetIds.push(String(r.ann_id));
      }
    }
    if (targetIds.length === 0) {
      return buildJsonOutput(true, 'OK', 'ไม่มีประกาศที่อ่านแล้วค้างในกล่องของคุณ', { updated: 0 });
    }
  } else {
    var aid = String((payload && payload.ann_id) || '').trim();
    if (!aid) return buildJsonOutput(false, 'ERR_VALIDATION', 'ไม่พบรหัสประกาศ', null);
    targetIds.push(aid);
  }

  var updatedCount = 0;
  withFastLock(function () {
    var existing = getAllRecords('Announcement_User_State');
    var mapByKey = {};
    for (var j = 0; j < existing.length; j++) {
      mapByKey[String(existing[j].state_key || '')] = existing[j];
    }

    for (var k = 0; k < targetIds.length; k++) {
      var annId = targetIds[k];
      var sKey = annId + ':' + actor.empId;
      var cur = mapByKey[sKey];
      var patch = {
        acked_at: (cur && cur.acked_at) ? cur.acked_at : nowIso,
        dismissed_at: (mode === 'DISMISS' || mode === 'DISMISS_READ') ? nowIso : (cur ? String(cur.dismissed_at || '') : ''),
        updated_at: nowIso
      };
      if (cur) {
        updateRecordByKey('Announcement_User_State', 'state_key', sKey, patch);
      } else {
        patch.state_key = sKey;
        patch.ann_id = annId;
        patch.emp_id = actor.empId;
        patch.emp_name = actor.fullName || actor.username || actor.empId;
        appendRecord('Announcement_User_State', patch);
      }
      updatedCount++;
    }
  });

  var okMsg = mode === 'ACK'
    ? 'บันทึกรับทราบประกาศแล้ว'
    : 'ลบประกาศออกจากกล่องของคุณเรียบร้อยแล้ว (ต้นฉบับของผู้ดูแลระบบยังคงอยู่)';
  return buildJsonOutput(true, 'OK', okMsg, { mode: mode, updated: updatedCount });
}
