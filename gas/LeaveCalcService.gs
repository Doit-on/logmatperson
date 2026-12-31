/**
 * ============================================================================
 * LMI Employee Leave Request System — Leave Calculator, Quotas & Bootstrap Read
 * Respects Admin-controlled saturday_is_working + Hourly Leave + Holidays
 * ============================================================================
 */

function parseIsoDateUtc(isoStr) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoStr || '').trim());
  if (!m) return null;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

function formatUtcIsoDate(d) {
  var y = d.getUTCFullYear();
  var mo = ('0' + (d.getUTCMonth() + 1)).slice(-2);
  var da = ('0' + d.getUTCDate()).slice(-2);
  return y + '-' + mo + '-' + da;
}

function getHolidayDateSet() {
  var rows = getAllRecords('Company_Holidays');
  var set = {};
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].is_active).toUpperCase() === 'FALSE') continue;
    var dStr = String(rows[i].holiday_date || '').replace(/^'/, '').trim();
    if (dStr) set[dStr] = String(rows[i].holiday_name || '');
  }
  return set;
}

function getLeaveTypeByCode(typeCode) {
  var types = getAllRecords('Leave_Types');
  for (var i = 0; i < types.length; i++) {
    if (String(types[i].type_code).toUpperCase() === String(typeCode || '').toUpperCase()) {
      return types[i];
    }
  }
  return null;
}

/**
 * Authoritative Server-Side Net Leave Days Calculator ([INPUT-VALIDATE-BOTH]).
 */
function calculateNetLeaveDaysServer(params, settings, holidaySet, leaveType) {
  var startD = parseIsoDateUtc(params.start_date);
  var endD = parseIsoDateUtc(params.end_date || params.start_date);
  if (!startD || !endD) throw new Error('ERR_VALIDATION: รูปแบบวันที่ไม่ถูกต้อง (ต้องเป็น YYYY-MM-DD)');
  if (endD.getTime() < startD.getTime()) throw new Error('ERR_VALIDATION: วันที่สิ้นสุดต้องไม่น้อยกว่าวันที่เริ่มต้น');

  var mode = String(params.duration_mode || 'FULL').toUpperCase();
  var workHoursPerDay = Number(settings.work_hours_per_day || 8) || 8;
  var satWorking = String(settings.saturday_is_working || 'TRUE').toUpperCase() === 'TRUE';
  var countWeekends = String(leaveType.count_weekends || 'FALSE').toUpperCase() === 'TRUE';

  if (mode === 'HALF_AM' || mode === 'HALF_PM' || mode === 'HOURS') {
    if (formatUtcIsoDate(startD) !== formatUtcIsoDate(endD)) {
      throw new Error('ERR_VALIDATION: การลาครึ่งวันหรือรายชั่วโมงต้องระบุเป็นวันเดียวกัน');
    }
    var dowSingle = startD.getUTCDay();
    var isoSingle = formatUtcIsoDate(startD);
    if (!countWeekends) {
      if (dowSingle === 0 || (!satWorking && dowSingle === 6) || holidaySet[isoSingle]) {
        throw new Error('ERR_VALIDATION: วันที่เลือกตรงกับวันหยุดบริษัทหรือไม่ใช่วันทำงาน');
      }
    }
    if (mode === 'HALF_AM' || mode === 'HALF_PM') {
      return { totalDays: 0.5, hoursCount: workHoursPerDay / 2 };
    }
    var hrs = Number(params.hours_count || 0);
    if (isNaN(hrs) || hrs <= 0 || hrs > workHoursPerDay) {
      throw new Error('ERR_VALIDATION: จำนวนชั่วโมงลาต้องอยู่ระหว่าง 0.5 ถึง ' + workHoursPerDay + ' ชั่วโมง');
    }
    var daysFromHours = Math.round((hrs / workHoursPerDay) * 100) / 100;
    return { totalDays: daysFromHours, hoursCount: Math.round(hrs * 100) / 100 };
  }

  var count = 0;
  var cursor = new Date(startD.getTime());
  var safety = 0;
  while (cursor.getTime() <= endD.getTime() && safety < 400) {
    safety++;
    var dow = cursor.getUTCDay();
    var iso = formatUtcIsoDate(cursor);
    if (countWeekends) {
      count++;
    } else {
      var isSunday = dow === 0;
      var isOffSaturday = (!satWorking && dow === 6);
      var isHoliday = Boolean(holidaySet[iso]);
      if (!isSunday && !isOffSaturday && !isHoliday) count++;
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  if (count <= 0) {
    throw new Error('ERR_VALIDATION: ช่วงวันที่เลือกไม่มีวันทำงาน (ตรงกับวันหยุดทั้งหมด)');
  }
  return { totalDays: count, hoursCount: count * workHoursPerDay };
}

function computeEmployeeQuotas(empId, leaveYear, leaveTypes, overrides, requests) {
  var cleanId = normalizeEmpId(empId);
  var overrideMap = {};
  for (var i = 0; i < overrides.length; i++) {
    var ov = overrides[i];
    if (normalizeEmpId(ov.emp_id) === cleanId && Number(ov.leave_year) === Number(leaveYear)) {
      overrideMap[String(ov.type_code).toUpperCase()] = ov;
    }
  }

  var usedMap = {};
  var pendingMap = {};
  for (var r = 0; r < requests.length; r++) {
    var req = requests[r];
    if (String(req.is_deleted).toUpperCase() === 'TRUE') continue;
    if (normalizeEmpId(req.emp_id) !== cleanId) continue;
    if (Number(req.leave_year) !== Number(leaveYear)) continue;
    var st = String(req.status || '').toUpperCase();
    var code = String(req.leave_type_code || '').toUpperCase();
    var days = Number(req.total_days || 0);
    if (st === 'APPROVED' || st === 'CANCEL_REQUESTED') {
      usedMap[code] = Math.round(((usedMap[code] || 0) + days) * 100) / 100;
    } else if (st === 'PENDING') {
      pendingMap[code] = Math.round(((pendingMap[code] || 0) + days) * 100) / 100;
    }
  }

  return leaveTypes
    .filter(function (lt) { return String(lt.is_active).toUpperCase() !== 'FALSE'; })
    .sort(function (a, b) { return Number(a.sort_order || 99) - Number(b.sort_order || 99); })
    .map(function (lt) {
      var code = String(lt.type_code).toUpperCase();
      var ov = overrideMap[code];
      var baseQuota = ov && ov.custom_quota_days !== '' ? Number(ov.custom_quota_days) : Number(lt.default_quota_days || 0);
      var carried = ov && ov.carried_over_days !== '' ? Number(ov.carried_over_days) : 0;
      var totalQuota = Math.round((baseQuota + carried) * 100) / 100;
      var used = usedMap[code] || 0;
      var pending = pendingMap[code] || 0;
      return {
        type_code: code,
        type_name_th: String(lt.type_name_th || code),
        quota_days: totalQuota,
        used_days: used,
        pending_days: pending,
        remaining_days: Math.round((totalQuota - used) * 100) / 100,
        require_doc_after_days: Number(lt.require_doc_after_days || 0),
        count_weekends: String(lt.count_weekends).toUpperCase() === 'TRUE',
        color_hex: String(lt.color_hex || '#264336')
      };
    });
}

function hasDateOverlap(empId, startIso, endIso, excludeRequestId, existingRequests) {
  var cleanId = normalizeEmpId(empId);
  for (var i = 0; i < existingRequests.length; i++) {
    var r = existingRequests[i];
    if (String(r.is_deleted).toUpperCase() === 'TRUE') continue;
    if (normalizeEmpId(r.emp_id) !== cleanId) continue;
    if (excludeRequestId && String(r.request_id) === String(excludeRequestId)) continue;
    var st = String(r.status || '').toUpperCase();
    if (st === 'REJECTED' || st === 'CANCELLED') continue;
    var rStart = String(r.start_date || '').replace(/^'/, '');
    var rEnd = String(r.end_date || '').replace(/^'/, '');
    if (startIso <= rEnd && endIso >= rStart) return r.request_id;
  }
  return null;
}

/**
 * Checks if an employee/request falls under a Manager's department or direct approver scope.
 */
function buildEmployeeMap(employees) {
  var map = {};
  for (var i = 0; i < employees.length; i++) {
    map[normalizeEmpId(employees[i].emp_id)] = employees[i];
  }
  return map;
}

function isCompanyWideActor(actor) {
  return Boolean(actor && (actor.role === 'MD' || actor.role === 'ADMIN' || actor.isAdmin));
}

function isManagerTeamMember(actor, targetEmpId, targetDept, reqApproverId, empMap) {
  if (!actor || actor.role !== 'MANAGER') return false;
  var actorId = normalizeEmpId(actor.empId);
  var cleanTarget = normalizeEmpId(targetEmpId);
  if (cleanTarget === actorId) return true;
  if (reqApproverId && normalizeEmpId(reqApproverId) === actorId) return true;
  var empRec = empMap ? empMap[cleanTarget] : null;
  if (empRec && normalizeEmpId(empRec.approver_emp_id) === actorId) return true;
  var empDept = String(targetDept || (empRec && empRec.department) || '').trim();
  if (empDept && actor.department && empDept === String(actor.department).trim()) return true;
  return false;
}

/**
 * Returns full initial state scoped safely to actor's role & department (PDPA-masked).
 */
function handleGetBootstrap(actor, payload) {
  var targetYear = Number((payload && payload.year) || todayBangkokIso().slice(0, 4));
  var settings = getAppSettingsMap();
  var leaveTypes = getAllRecords('Leave_Types');
  var overrides = getAllRecords('Leave_Quota_Overrides');
  var holidays = getAllRecords('Company_Holidays').filter(function (h) {
    return String(h.is_active).toUpperCase() !== 'FALSE';
  });
  var allEmployees = getAllRecords('Employees').filter(function (e) {
    return String(e.is_deleted).toUpperCase() !== 'TRUE';
  });
  var allRequests = getAllRecords('Leave_Requests').filter(function (r) {
    return String(r.is_deleted).toUpperCase() !== 'TRUE';
  });

  var empMap = buildEmployeeMap(allEmployees);
  var isCompanyWide = isCompanyWideActor(actor);
  var isManager = actor.role === 'MANAGER' && !isCompanyWide;
  var isPrivileged = isCompanyWide || isManager;

  var visibleRequests = allRequests.filter(function (req) {
    if (isCompanyWide) return true;
    if (isManager) {
      return isManagerTeamMember(actor, req.emp_id, req.department, req.approver_emp_id, empMap);
    }
    return normalizeEmpId(req.emp_id) === actor.empId || String(req.department || '') === actor.department;
  }).map(function (req) {
    var isOwner = normalizeEmpId(req.emp_id) === actor.empId;
    var copy = {};
    Object.keys(req).forEach(function (k) {
      if (k !== '_rowIndex') copy[k] = req[k];
    });
    copy.emp_id = normalizeEmpId(copy.emp_id);
    copy.approver_emp_id = normalizeEmpId(copy.approver_emp_id);
    if (!isPrivileged && !isOwner) {
      copy.attachment_url = '';
      copy.attachment_file_id = '';
      copy.reason = '(ลาหยุด)';
    }
    return copy;
  });

  var scopedEmployees = isManager
    ? allEmployees.filter(function (e) {
        return isManagerTeamMember(actor, e.emp_id, e.department, e.approver_emp_id, empMap);
      })
    : allEmployees;

  var directory = scopedEmployees.map(function (e) {
    return {
      emp_id: normalizeEmpId(e.emp_id),
      username: String(e.username || ''),
      full_name: String(e.full_name || ''),
      department: String(e.department || ''),
      position: String(e.position || ''),
      role: String(e.role || 'EMPLOYEE').toUpperCase(),
      is_admin: String(e.is_admin).toUpperCase() === 'TRUE',
      approver_emp_id: normalizeEmpId(e.approver_emp_id),
      email: isPrivileged ? String(e.email || '') : '',
      signature_url: String(e.signature_url || ''),
      status: String(e.status || 'ACTIVE').toUpperCase()
    };
  });

  var myQuotas = computeEmployeeQuotas(actor.empId, targetYear, leaveTypes, overrides, allRequests);
  var adminOverrides = (actor.role === 'ADMIN' || actor.isAdmin)
    ? overrides.map(function (ov) {
        return {
          emp_id: normalizeEmpId(ov.emp_id),
          leave_year: Number(ov.leave_year),
          type_code: String(ov.type_code || '').toUpperCase(),
          custom_quota_days: ov.custom_quota_days,
          carried_over_days: Number(ov.carried_over_days || 0),
          note: String(ov.note || ''),
          updated_at: String(ov.updated_at || '')
        };
      })
    : [];
  registerPresence(actor.empId);
  var annPack = (typeof buildAnnouncementsPayloadForActor === 'function')
    ? buildAnnouncementsPayloadForActor(actor)
    : { announcements: [], adminAnnouncements: [] };

  return buildJsonOutput(true, 'OK', 'โหลดข้อมูลสำเร็จ', {
    user: {
      emp_id: actor.empId,
      username: actor.username,
      full_name: actor.fullName,
      department: actor.department,
      role: actor.role,
      is_admin: actor.isAdmin,
      approver_emp_id: actor.approverEmpId,
      signature_url: actor.signatureUrl
    },
    year: targetYear,
    settings: settings,
    leaveTypes: leaveTypes,
    holidays: holidays,
    quotas: myQuotas,
    quotaOverrides: adminOverrides,
    requests: visibleRequests,
    employees: directory,
    announcements: annPack.announcements,
    adminAnnouncements: annPack.adminAnnouncements,
    onlineCount: countActivePresence()
  });
}
