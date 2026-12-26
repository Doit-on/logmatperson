/**
 * ============================================================================
 * LMI Leave System — Automated Email & Optional Webhook Notification Service
 * 100% Free via GAS MailApp | Runs strictly OUTSIDE LockService ([GAS-LOCK-FAST])
 * ============================================================================
 */

function isEmailNotifyEnabled(settings) {
  var val = String((settings && settings.notify_email_enabled) || 'TRUE').toUpperCase();
  return val === 'TRUE';
}

function getDurationLabelTh(record) {
  var mode = String(record.duration_mode || 'FULL').toUpperCase();
  if (mode === 'HALF_AM') return 'ครึ่งวันเช้า';
  if (mode === 'HALF_PM') return 'ครึ่งวันบ่าย';
  if (mode === 'HOURS') return 'รายชั่วโมง (' + record.hours_count + ' ชม.)';
  return 'เต็มวัน';
}

function buildEmailHtmlWrapper(companyName, title, rowsHtml, publicUrl) {
  var btnHtml = publicUrl
    ? '<p style="margin-top:16px;"><a href="' + publicUrl + '" style="display:inline-block;padding:10px 18px;background:#264336;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:bold;">เปิดระบบแจ้งลาหยุดพนักงาน</a></p>'
    : '';
  return (
    '<div style="font-family:Sarabun,Tahoma,sans-serif;max-width:560px;margin:0 auto;padding:20px;background:#FFF8F5;border:1px solid #E5E7E2;border-radius:12px;color:#193629;">' +
      '<div style="font-size:13px;color:#52635B;margin-bottom:4px;">' + companyName + '</div>' +
      '<h2 style="margin:0 0 12px 0;font-size:18px;color:#264336;">' + title + '</h2>' +
      '<table style="width:100%;border-collapse:collapse;background:#FFFFFF;border:1px solid #E5E7E2;font-size:14px;">' +
        rowsHtml +
      '</table>' +
      btnHtml +
      '<p style="font-size:11px;color:#7D7F7D;margin-top:16px;">อีเมลอัตโนมัติจากระบบแจ้งลาหยุดพนักงาน (' + LMI_CONFIG.APP_VERSION + ') • กรุณาอย่าตอบกลับอีเมลนี้</p>' +
    '</div>'
  );
}

function makeInfoRow(label, value) {
  return '<tr><td style="padding:8px 10px;border-bottom:1px solid #E5E7E2;font-weight:bold;width:36%;background:#FCF2EB;">' +
    label + '</td><td style="padding:8px 10px;border-bottom:1px solid #E5E7E2;">' + value + '</td></tr>';
}

function safeSendEmail(toList, subject, htmlBody) {
  try {
    var clean = (toList || []).map(function (e) { return String(e || '').trim(); })
      .filter(function (e, idx, arr) { return e && e.indexOf('@') > 0 && arr.indexOf(e) === idx; });
    if (clean.length === 0) return false;
    if (MailApp.getRemainingDailyQuota() <= 1) return false;
    MailApp.sendEmail({
      to: clean.join(','),
      subject: subject,
      htmlBody: htmlBody
    });
    return true;
  } catch (err) {
    Logger.log('safeSendEmail error: ' + err.message);
    return false;
  }
}

function postOptionalWebhook(eventType, summaryText, record) {
  try {
    var webhookUrl = getScriptProp('NOTIFY_WEBHOOK_URL', '');
    if (!webhookUrl) return;
    UrlFetchApp.fetch(webhookUrl, {
      method: 'post',
      contentType: 'application/json',
      muteHttpExceptions: true,
      payload: JSON.stringify({
        event: eventType,
        entityId: LMI_CONFIG.ENTITY_ID,
        text: summaryText,
        request_id: record.request_id,
        emp_name: record.emp_name,
        leave_type: record.leave_type_name,
        total_days: record.total_days,
        status: record.status
      })
    });
  } catch (err) {
    Logger.log('postOptionalWebhook error: ' + err.message);
  }
}

function resolveApproverEmails(record) {
  var employees = getAllRecords('Employees').filter(function (e) {
    return String(e.is_deleted).toUpperCase() !== 'TRUE' && String(e.status).toUpperCase() === 'ACTIVE';
  });
  var emails = [];
  var targetRole = String(record.target_approver_role || 'MANAGER').toUpperCase();
  var reqDept = String(record.department || '').trim();

  // Priority 1: Designated approver (approver_emp_id)
  if (record.approver_emp_id) {
    for (var i = 0; i < employees.length; i++) {
      if (normalizeEmpId(employees[i].emp_id) === normalizeEmpId(record.approver_emp_id) && employees[i].email) {
        emails.push(employees[i].email);
      }
    }
  }
  // Priority 2: Same-department Manager ONLY (never spam unrelated department managers)
  if (emails.length === 0 && targetRole === 'MANAGER' && reqDept) {
    for (var j = 0; j < employees.length; j++) {
      if (String(employees[j].role).toUpperCase() === 'MANAGER' &&
          String(employees[j].department || '').trim() === reqDept &&
          employees[j].email) {
        emails.push(employees[j].email);
      }
    }
  }
  // Priority 3: Fallback to MD (for MANAGER requests or departments without an assigned manager)
  if (emails.length === 0) {
    for (var k = 0; k < employees.length; k++) {
      if (String(employees[k].role).toUpperCase() === 'MD' && employees[k].email) {
        emails.push(employees[k].email);
      }
    }
  }
  return emails;
}

/**
 * Trigger 1: Notify Approver when a new leave request is submitted.
 */
function notifyOnLeaveSubmitted(record) {
  var settings = getAppSettingsMap();
  if (!isEmailNotifyEnabled(settings)) return;
  var recipients = resolveApproverEmails(record);
  var company = settings.company_name_th || 'Logmat Integration Co., Ltd.';
  var subject = '[แจ้งเตือนใบลาใหม่] ' + record.emp_name + ' — ' + record.leave_type_name + ' (' + record.total_days + ' วัน)';
  var rows =
    makeInfoRow('เลขที่ใบลา', record.request_id) +
    makeInfoRow('ผู้ขอลา', record.emp_name + ' (' + record.department + ')') +
    makeInfoRow('ประเภทการลา', record.leave_type_name + ' — ' + getDurationLabelTh(record)) +
    makeInfoRow('ช่วงวันที่', record.start_date + ' ถึง ' + record.end_date + ' (' + record.total_days + ' วัน)') +
    makeInfoRow('เหตุผล', record.reason || '-');

  safeSendEmail(recipients, subject, buildEmailHtmlWrapper(company, '📩 มีคำขอลาหยุดใหม่รอการอนุมัติ', rows, settings.webapp_public_url));
  postOptionalWebhook('LEAVE_SUBMITTED', subject, record);
}

/**
 * Trigger 2: Notify Employee when Manager/MD approves or rejects leave.
 */
function notifyOnLeaveDecision(record, nextStatus, approverName, note) {
  var settings = getAppSettingsMap();
  if (!isEmailNotifyEnabled(settings)) return;
  var employees = getAllRecords('Employees');
  var empEmail = '';
  for (var i = 0; i < employees.length; i++) {
    if (normalizeEmpId(employees[i].emp_id) === normalizeEmpId(record.emp_id)) {
      empEmail = String(employees[i].email || '').trim();
      break;
    }
  }
  var statusTh = nextStatus === 'APPROVED' ? '✅ อนุมัติแล้ว'
    : (nextStatus === 'REJECTED' ? '❌ ไม่อนุมัติ' : '🔄 อนุมัติยกเลิกใบลาแล้ว');
  var company = settings.company_name_th || 'Logmat Integration Co., Ltd.';
  var subject = '[ผลการพิจารณาใบลา] ' + record.request_id + ' — ' + statusTh;
  var rows =
    makeInfoRow('เลขที่ใบลา', record.request_id) +
    makeInfoRow('ผลการพิจารณา', '<strong>' + statusTh + '</strong>') +
    makeInfoRow('ประเภทและวันที่', record.leave_type_name + ' (' + record.start_date + ' – ' + record.end_date + ' / ' + record.total_days + ' วัน)') +
    makeInfoRow('ผู้พิจารณา', approverName || '-') +
    makeInfoRow('ความเห็นผู้อนุมัติ', note || '-');

  safeSendEmail([empEmail], subject, buildEmailHtmlWrapper(company, '📢 แจ้งผลการพิจารณาใบลาหยุด', rows, settings.webapp_public_url));
  postOptionalWebhook('LEAVE_DECIDED', subject, record);
}

/**
 * Trigger 3: Notify Approver when an employee requests cancellation of approved leave.
 */
function notifyOnCancelRequested(record) {
  var settings = getAppSettingsMap();
  if (!isEmailNotifyEnabled(settings)) return;
  var recipients = resolveApproverEmails(record);
  var company = settings.company_name_th || 'Logmat Integration Co., Ltd.';
  var subject = '[ขอยกเลิกใบลา] ' + record.emp_name + ' (' + record.request_id + ')';
  var rows =
    makeInfoRow('เลขที่ใบลา', record.request_id) +
    makeInfoRow('ผู้ขอยกเลิก', record.emp_name + ' (' + record.department + ')') +
    makeInfoRow('รายการเดิม', record.leave_type_name + ' ' + record.start_date + ' – ' + record.end_date + ' (' + record.total_days + ' วัน)');

  safeSendEmail(recipients, subject, buildEmailHtmlWrapper(company, '🔄 คำขอยกเลิกใบลาที่อนุมัติแล้ว', rows, settings.webapp_public_url));
  postOptionalWebhook('LEAVE_CANCEL_REQUESTED', subject, record);
}

/**
 * Trigger 4: Notify Managers & Admin/HR when MD submits an auto-approved leave notice.
 */
function notifyOnMdLeaveNotice(record) {
  var settings = getAppSettingsMap();
  if (!isEmailNotifyEnabled(settings)) return;
  var employees = getAllRecords('Employees').filter(function (e) {
    return String(e.is_deleted).toUpperCase() !== 'TRUE' && String(e.status).toUpperCase() === 'ACTIVE';
  });
  var recipients = [];
  for (var i = 0; i < employees.length; i++) {
    var role = String(employees[i].role || '').toUpperCase();
    if ((role === 'MANAGER' || String(employees[i].is_admin).toUpperCase() === 'TRUE') && employees[i].email) {
      recipients.push(employees[i].email);
    }
  }
  var adminEmail = getScriptProp('ADMIN_EMAIL', '');
  if (adminEmail) recipients.push(adminEmail);

  var company = settings.company_name_th || 'Logmat Integration Co., Ltd.';
  var subject = '[แจ้งเพื่อทราบ — วันหยุดกรรมการผู้จัดการ] ' + record.emp_name + ' (' + record.start_date + ')';
  var rows =
    makeInfoRow('เลขที่เอกสาร', record.request_id) +
    makeInfoRow('ผู้แจ้งหยุด', record.emp_name + ' (กรรมการผู้จัดการ)') +
    makeInfoRow('ประเภทและช่วงเวลา', record.leave_type_name + ' — ' + getDurationLabelTh(record)) +
    makeInfoRow('ช่วงวันที่', record.start_date + ' ถึง ' + record.end_date + ' (' + record.total_days + ' วัน)') +
    makeInfoRow('สถานะ', '<strong>✅ อนุมัติอัตโนมัติ (แจ้งเพื่อทราบ)</strong>') +
    makeInfoRow('หมายเหตุ/เหตุผล', record.reason || '-');

  safeSendEmail(recipients, subject, buildEmailHtmlWrapper(company, '📢 แจ้งเพื่อทราบ: กำหนดการหยุดงานกรรมการผู้จัดการ', rows, settings.webapp_public_url));
  postOptionalWebhook('MD_LEAVE_NOTICE', subject, record);
}
