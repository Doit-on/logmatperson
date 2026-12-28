/**
 * ============================================================================
 * LMI Leave System — Employee View (Quotas, Leave Form, Hourly, Sig, Calendar)
 * ============================================================================
 */
(function (global) {
  'use strict';

  var LMI = global.LMI || {};
  var calState = { year: new Date().getFullYear(), month: new Date().getMonth(), scope: 'MY' };
  var formState = { editingRequestId: '', attachment: null, sigPad: null };

  function buildHolidayMap() {
    var map = {};
    (LMI.App.state.holidays || []).forEach(function (h) {
      if (String(h.is_active).toUpperCase() === 'FALSE') return;
      map[String(h.holiday_date).replace(/^'/, '')] = String(h.holiday_name || '');
    });
    return map;
  }

  function renderEmployeeView(container) {
    var st = LMI.App.state;
    var user = st.user || {};
    var quotas = st.quotas || [];
    var satWorking = String((st.settings || {}).saturday_is_working || 'TRUE').toUpperCase() === 'TRUE';
    var myReqs = (st.requests || []).filter(function (r) {
      return String(r.emp_id) === String(user.emp_id);
    }).sort(function (a, b) {
      return String(b.created_at || '').localeCompare(String(a.created_at || ''));
    });

    var quotaCards = quotas.map(function (q) {
      var pct = q.quota_days > 0 ? Math.min(100, Math.round((q.used_days / q.quota_days) * 100)) : 0;
      return (
        '<div class="lmi-card p-3.5 flex flex-col justify-between">' +
          '<div class="flex items-center justify-between gap-2 mb-1">' +
            '<span class="text-sm font-bold truncate">' + LMI.escHtml(q.type_name_th) + '</span>' +
            '<span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:' + LMI.escHtml(q.color_hex) + '"></span>' +
          '</div>' +
          '<div class="flex items-baseline gap-1.5 my-1">' +
            '<span class="text-2xl font-bold font-mono-num" style="color:var(--primary)">' + LMI.fmtNum(q.remaining_days) + '</span>' +
            '<span class="text-xs text-[var(--muted)]">/ ' + LMI.fmtNum(q.quota_days) + ' วัน</span>' +
          '</div>' +
          '<div class="lmi-progress-track w-full h-1.5 rounded-full bg-[var(--outline-soft)] overflow-hidden mb-1.5">' +
            '<div class="lmi-progress-fill h-full rounded-full" style="width:' + pct + '%;background:' + LMI.escHtml(q.color_hex) + '"></div>' +
          '</div>' +
          '<div class="text-[11px] text-[var(--muted)] flex justify-between">' +
            '<span>ใช้ไป ' + LMI.fmtNum(q.used_days) + ' วัน</span>' +
            (q.pending_days > 0 ? '<span class="font-semibold text-amber-700">รอ ' + LMI.fmtNum(q.pending_days) + ' วัน</span>' : '<span>พร้อมใช้</span>') +
          '</div>' +
        '</div>'
      );
    }).join('');

    var leaveTypeOpts = (st.leaveTypes || [])
      .filter(function (lt) { return String(lt.is_active).toUpperCase() !== 'FALSE'; })
      .map(function (lt) {
        return '<option value="' + LMI.escHtml(lt.type_code) + '">' + LMI.escHtml(lt.type_name_th) + ' (โควตา ' + LMI.fmtNum(lt.default_quota_days) + ' วัน)</option>';
      }).join('');

    var cfgSet = st.settings || {};
    var padT = function (v, fb) { var m = /^(\d{1,2}):(\d{2})/.exec(String(v || '')); return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : fb; };
    var wStart = padT(cfgSet.work_start_time, '08:30');
    var wEnd = padT(cfgSet.work_end_time, '17:30');
    var lStart = padT(cfgSet.lunch_start_time, '12:00');
    var lEnd = padT(cfgSet.lunch_end_time, '13:00');
    var workModeBadge = satWorking
      ? '<span class="px-2.5 py-1 rounded-full text-xs font-semibold pill-sage">วันทำงานปกติ: จันทร์–เสาร์ (หยุดอาทิตย์)</span>'
      : '<span class="px-2.5 py-1 rounded-full text-xs font-semibold pill-peach">วันทำงานปกติ: จันทร์–ศุกร์ (หยุดเสาร์–อาทิตย์)</span>';

    var routingNote = user.role === 'MD'
      ? 'สิทธิ์กรรมการผู้จัดการ: ยื่นแจ้งวันหยุดจะอนุมัติอัตโนมัติ (แจ้งเพื่อทราบ) พร้อมส่งอีเมลแจ้งผู้จัดการ/HR'
      : ('ผู้อนุมัติใบลาของคุณ: ' + LMI.escHtml(LMI.resolveApproverName(user, st.employees)) + ' (อนุมัติ 1 ขั้นตอน)');

    container.innerHTML =
      '<div class="space-y-5">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div><h2 class="text-xl font-bold m-0">โควตาวันลาและยื่นใบลา</h2>' +
          '<p class="text-xs text-[var(--muted)] m-0">' + routingNote + '</p></div>' +
          workModeBadge +
        '</div>' +

        '<div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">' +
          (quotaCards || '<div class="col-span-full lmi-card p-6 text-center text-sm text-[var(--muted)]">ยังไม่มีข้อมูลโควตาประเภทการลา</div>') +
        '</div>' +

        '<div class="grid grid-cols-1 xl:grid-cols-12 gap-5">' +
          '<section class="xl:col-span-5 lmi-card p-5">' +
            '<div class="flex items-center justify-between mb-3">' +
              '<h3 class="text-base font-bold m-0" id="leaveFormHeading">📝 ยื่นคำขอลาหยุดใหม่</h3>' +
              '<button type="button" id="cancelEditLeaveBtn" class="lmi-btn-secondary !text-xs !px-2.5 hidden">ยกเลิกการแก้ไข</button>' +
            '</div>' +
            '<form id="leaveRequestForm" class="space-y-3">' +
              '<div>' +
                '<label class="block text-sm font-semibold mb-1" for="lvTypeSelect">ประเภทการลา *</label>' +
                '<select id="lvTypeSelect" class="lmi-input" required>' + leaveTypeOpts + '</select>' +
              '</div>' +
              '<div>' +
                '<label class="block text-sm font-semibold mb-1" for="lvDurationMode">รูปแบบช่วงเวลา *</label>' +
                '<select id="lvDurationMode" class="lmi-input">' +
                  '<option value="FULL">เต็มวัน (1.0 วัน/วันทำการ)</option>' +
                  '<option value="HALF_AM">ครึ่งวันเช้า (' + wStart + '–' + lStart + ' / 0.5 วัน)</option>' +
                  '<option value="HALF_PM">ครึ่งวันบ่าย (' + lEnd + '–' + wEnd + ' / 0.5 วัน)</option>' +
                  '<option value="HOURS">ลาแบบรายชั่วโมง (ระบุเวลา/จำนวนชั่วโมง)</option>' +
                '</select>' +
              '</div>' +
              '<div class="grid grid-cols-2 gap-3">' +
                '<div><label class="block text-sm font-semibold mb-1" for="lvStartDate">วันที่เริ่มลา *</label>' +
                '<input type="date" id="lvStartDate" class="lmi-input" value="' + LMI.todayIso() + '" required /></div>' +
                '<div><label class="block text-sm font-semibold mb-1" for="lvEndDate">ถึงวันที่ *</label>' +
                '<input type="date" id="lvEndDate" class="lmi-input" value="' + LMI.todayIso() + '" required /></div>' +
              '</div>' +
              '<div id="hourlyFieldsBox" class="hidden p-3 rounded-xl bg-[var(--sidebar)] space-y-2">' +
                '<div class="grid grid-cols-2 gap-2">' +
                  '<div><label class="block text-xs font-semibold mb-1" for="lvStartTime">เวลาเริ่ม</label>' +
                  '<input type="time" id="lvStartTime" class="lmi-input" value="' + wStart + '" /></div>' +
                  '<div><label class="block text-xs font-semibold mb-1" for="lvEndTime">เวลาสิ้นสุด</label>' +
                  '<input type="time" id="lvEndTime" class="lmi-input" value="' + lStart + '" /></div>' +
                '</div>' +
                '<div><label class="block text-xs font-semibold mb-1" for="lvHoursCount">จำนวนชั่วโมงสุทธิ (หักพักเที่ยง ' + lStart + '–' + lEnd + ' อัตโนมัติ)</label>' +
                '<input type="number" id="lvHoursCount" class="lmi-input font-mono-num" step="0.5" min="0.5" max="8" value="2" /></div>' +
              '</div>' +

              '<div id="lvCalcSummaryBox" class="p-3 rounded-xl pill-sage text-sm font-semibold">กำลังคำนวณวันลาสุทธิ...</div>' +
              '<div id="lvMedCertAlert" class="hidden p-3 rounded-xl pill-error text-xs font-semibold">⚠️ การลาป่วยตั้งแต่ 3 วันทำการขึ้นไป จำเป็นต้องแนบเอกสารใบรับรองแพทย์</div>' +

              '<div>' +
                '<label class="block text-sm font-semibold mb-1" for="lvReason">เหตุผลการลา *</label>' +
                '<textarea id="lvReason" rows="2" class="lmi-input" placeholder="ระบุเหตุผลประกอบการลาหยุด..." required></textarea>' +
              '</div>' +

              '<div>' +
                '<label class="block text-sm font-semibold mb-1" for="lvAttachment">แนบใบรับรองแพทย์ / เอกสารประกอบ (JPG, PNG, PDF ≤ 5MB)</label>' +
                '<input type="file" id="lvAttachment" accept="image/*,.pdf" capture="environment" class="lmi-input !py-2 text-xs" />' +
                '<div id="lvAttachmentInfo" class="text-xs text-[var(--muted)] mt-1"></div>' +
              '</div>' +

              '<div class="p-3 rounded-xl border border-[var(--outline-soft)] space-y-2">' +
                '<div class="flex items-center justify-between">' +
                  '<label class="text-sm font-semibold">✍️ ลายเซ็นดิจิทัลผู้ขอลา</label>' +
                  '<button type="button" id="clearLvSigBtn" class="text-xs underline text-[var(--muted)] !min-h-[32px] px-2">ล้างลายเซ็น</button>' +
                '</div>' +
                (user.signature_url
                  ? '<label class="flex items-center gap-2 text-xs"><input type="checkbox" id="useSavedSigChk" checked class="w-4 h-4" /> ใช้ลายเซ็นประจำตัวที่บันทึกไว้ (หรือเซ็นใหม่ด้านล่าง)</label>'
                  : '') +
                '<canvas id="lvSigCanvas" class="sig-canvas"></canvas>' +
              '</div>' +

              '<div class="text-[11px] text-[var(--muted)]">🛡️ ระบบไม่มีนโยบายขอเลขประจำตัวประชาชนหรือเลขที่บัญชีธนาคาร</div>' +
              '<button type="submit" id="lvSubmitBtn" class="lmi-btn-primary w-full">' +
                '<span class="material-symbols-outlined text-lg">send</span><span>ส่งคำขอลาหยุด</span>' +
              '</button>' +
            '</form>' +
          '</section>' +

          '<section class="xl:col-span-7 space-y-5">' +
            '<div class="lmi-card p-5">' +
              '<div class="flex flex-wrap items-center justify-between gap-2 mb-3">' +
                '<h3 class="text-base font-bold m-0">📅 ปฏิทินการลา</h3>' +
                '<div class="flex flex-wrap items-center gap-2">' +
                  '<div class="inline-flex rounded-xl border border-[var(--outline)] overflow-hidden">' +
                    '<button type="button" id="calScopeMy" class="px-3 text-xs font-semibold ' + (calState.scope === 'MY' ? 'bg-[var(--primary)] text-white' : '') + '">ของตัวเอง</button>' +
                    '<button type="button" id="calScopeDept" class="px-3 text-xs font-semibold ' + (calState.scope === 'DEPT' ? 'bg-[var(--primary)] text-white' : '') + '">แผนกเดียวกัน</button>' +
                  '</div>' +
                  '<button type="button" id="calPrevBtn" class="lmi-btn-secondary !px-2.5" aria-label="เดือนก่อนหน้า"><span class="material-symbols-outlined text-base">chevron_left</span></button>' +
                  '<span id="calMonthTitle" class="text-sm font-bold min-w-[110px] text-center"></span>' +
                  '<button type="button" id="calNextBtn" class="lmi-btn-secondary !px-2.5" aria-label="เดือนถัดไป"><span class="material-symbols-outlined text-base">chevron_right</span></button>' +
                '</div>' +
              '</div>' +
              '<div id="interactiveCalendarBox" class="overflow-x-auto"></div>' +
            '</div>' +

            '<div class="lmi-card p-5">' +
              '<h3 class="text-base font-bold m-0 mb-3">📋 ประวัติคำขอลาของฉัน (' + LMI.fmtNum(myReqs.length, 0) + ' รายการ)</h3>' +
              renderMyRequestsTable(myReqs) +
            '</div>' +
          '</section>' +
        '</div>' +
      '</div>';

    bindEmployeeEvents();
    renderInteractiveCalendar();
    recalcFormPreview();
  }

  function renderMyRequestsTable(list) {
    if (!list.length) {
      return '<div class="p-6 text-center rounded-xl bg-[var(--sidebar)] text-sm text-[var(--muted)]">ยังไม่มีประวัติคำขอลาหยุดในระบบ</div>';
    }
    var rows = list.map(function (r) {
      var meta = LMI.CONFIG.STATUS_META[r.status] || { label: r.status, pill: 'pill-butter' };
      var isPending = String(r.status).toUpperCase() === 'PENDING';
      var isApproved = String(r.status).toUpperCase() === 'APPROVED';
      var durText = LMI.CONFIG.DURATION_LABELS[r.duration_mode] || 'เต็มวัน';
      if (r.duration_mode === 'HOURS') durText += ' (' + LMI.fmtNum(r.hours_count) + ' ชม.)';

      return (
        '<tr class="border-b border-[var(--outline-soft)] text-sm">' +
          '<td class="py-2.5 pr-2 font-mono-num text-xs">' + LMI.escHtml(r.request_id) + '</td>' +
          '<td class="py-2.5 px-2"><div class="font-semibold">' + LMI.escHtml(r.leave_type_name) + '</div><div class="text-xs text-[var(--muted)]">' + LMI.escHtml(durText) + '</div></td>' +
          '<td class="py-2.5 px-2 whitespace-nowrap text-xs">' + LMI.fmtThaiDate(r.start_date) + (r.end_date !== r.start_date ? ' – ' + LMI.fmtThaiDate(r.end_date) : '') + '</td>' +
          '<td class="py-2.5 px-2 text-right font-mono-num font-bold">' + LMI.fmtNum(r.total_days) + '</td>' +
          '<td class="py-2.5 px-2"><span class="px-2.5 py-1 rounded-full text-xs font-semibold ' + meta.pill + '">' + LMI.escHtml(meta.label) + '</span>' +
            (r.approver_note ? '<div class="text-[11px] text-[var(--muted)] mt-0.5">หมายเหตุ: ' + LMI.escHtml(r.approver_note) + '</div>' : '') +
          '</td>' +
          '<td class="py-2.5 pl-2 text-right whitespace-nowrap">' +
            '<div class="inline-flex gap-1">' +
              (isPending ? '<button type="button" data-edit-req="' + LMI.escHtml(r.request_id) + '" class="lmi-btn-secondary !px-2.5 !text-xs">แก้ไข</button>' : '') +
              ((isPending || isApproved) ? '<button type="button" data-cancel-req="' + LMI.escHtml(r.request_id) + '" class="lmi-btn-danger !px-2.5 !text-xs">' + (isApproved ? 'ขอยกเลิก' : 'ยกเลิก') + '</button>' : '') +
              '<button type="button" data-print-req="' + LMI.escHtml(r.request_id) + '" class="lmi-btn-secondary !px-2.5 !text-xs" aria-label="พิมพ์ใบลา A4">A4</button>' +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    return (
      '<div class="overflow-x-auto">' +
        '<table class="w-full text-left border-collapse">' +
          '<thead><tr class="border-b border-[var(--outline)] text-xs text-[var(--muted)]">' +
            '<th class="py-2 pr-2">เลขที่</th><th class="py-2 px-2">ประเภท</th><th class="py-2 px-2">ช่วงวันที่</th>' +
            '<th class="py-2 px-2 text-right">วันสุทธิ</th><th class="py-2 px-2">สถานะ</th><th class="py-2 pl-2 text-right">จัดการ</th>' +
          '</tr></thead>' +
          '<tbody>' + rows + '</tbody>' +
        '</table>' +
      '</div>'
    );
  }

  function recalcFormPreview() {
    var st = LMI.App.state;
    var typeCode = document.getElementById('lvTypeSelect').value;
    var mode = document.getElementById('lvDurationMode').value;
    var startEl = document.getElementById('lvStartDate');
    var endEl = document.getElementById('lvEndDate');
    var hourlyBox = document.getElementById('hourlyFieldsBox');
    var hrsInput = document.getElementById('lvHoursCount');

    if (mode === 'HALF_AM' || mode === 'HALF_PM' || mode === 'HOURS') {
      endEl.value = startEl.value;
      endEl.readOnly = true;
    } else {
      endEl.readOnly = false;
    }
    hourlyBox.classList.toggle('hidden', mode !== 'HOURS');

    var leaveType = (st.leaveTypes || []).find(function (t) { return t.type_code === typeCode; }) || {};
    var calc = LMI.Calc.calculateNetDays({
      startDate: startEl.value,
      endDate: endEl.value,
      durationMode: mode,
      hoursCount: Number(hrsInput.value || 0),
      startTime: document.getElementById('lvStartTime').value,
      endTime: document.getElementById('lvEndTime').value,
      settings: st.settings,
      holidayMap: buildHolidayMap(),
      leaveType: leaveType
    });

    var sumBox = document.getElementById('lvCalcSummaryBox');
    var medBox = document.getElementById('lvMedCertAlert');
    if (calc.valid) {
      sumBox.className = 'p-3 rounded-xl pill-sage text-sm font-semibold';
      sumBox.innerHTML = 'วันลาสุทธิ: <span class="font-mono-num text-base">' + LMI.fmtNum(calc.totalDays) + '</span> วันทำการ (' + LMI.fmtNum(calc.hours) + ' ชม.)' +
        (calc.skippedHolidays && calc.skippedHolidays.length ? '<div class="text-xs font-normal mt-1">เว้นวันหยุดบริษัท: ' + LMI.escHtml(calc.skippedHolidays.join(', ')) + '</div>' : '');
    } else {
      sumBox.className = 'p-3 rounded-xl pill-error text-sm font-semibold';
      sumBox.textContent = calc.message;
    }

    var reqDoc = Number(leaveType.require_doc_after_days || 0);
    if (calc.valid && reqDoc > 0 && calc.totalDays >= reqDoc) {
      medBox.classList.remove('hidden');
      medBox.textContent = '⚠️ การ' + (leaveType.type_name_th || 'ลา') + 'ตั้งแต่ ' + reqDoc + ' วันทำงานขึ้นไป จำเป็นต้องแนบใบรับรองแพทย์/เอกสารประกอบ';
    } else {
      medBox.classList.add('hidden');
    }
    return calc;
  }

  function renderInteractiveCalendar() {
    var box = document.getElementById('interactiveCalendarBox');
    var titleEl = document.getElementById('calMonthTitle');
    if (!box || !titleEl) return;

    var thaiMonths = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
    titleEl.textContent = thaiMonths[calState.month] + ' ' + (calState.year + 543);

    var st = LMI.App.state;
    var user = st.user || {};
    var satWorking = String((st.settings || {}).saturday_is_working || 'TRUE').toUpperCase() === 'TRUE';
    var holidayMap = buildHolidayMap();
    var today = LMI.todayIso();

    var scopedReqs = (st.requests || []).filter(function (r) {
      if (['REJECTED', 'CANCELLED'].indexOf(String(r.status).toUpperCase()) !== -1) return false;
      if (calState.scope === 'MY') return String(r.emp_id) === String(user.emp_id);
      return String(r.department) === String(user.department);
    });

    var firstDay = new Date(calState.year, calState.month, 1).getDay();
    var daysInMonth = new Date(calState.year, calState.month + 1, 0).getDate();
    var headers = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'].map(function (d, idx) {
      return '<div class="text-center text-xs font-bold py-1 ' + (idx === 0 ? 'text-red-600' : 'text-[var(--muted)]') + '">' + d + '</div>';
    }).join('');

    var cells = '';
    for (var b = 0; b < firstDay; b++) cells += '<div class="cal-cell cal-off opacity-40"></div>';

    for (var day = 1; day <= daysInMonth; day++) {
      var iso = calState.year + '-' + ('0' + (calState.month + 1)).slice(-2) + '-' + ('0' + day).slice(-2);
      var dow = new Date(calState.year, calState.month, day).getDay();
      var holName = holidayMap[iso] || '';
      var isOff = dow === 0 || (!satWorking && dow === 6) || Boolean(holName);
      var dayReqs = scopedReqs.filter(function (r) { return iso >= r.start_date && iso <= r.end_date; });

      var badges = '';
      if (holName) badges += '<div class="text-[10px] px-1 rounded bg-red-100 text-red-800 truncate" title="' + LMI.escHtml(holName) + '">หยุด: ' + LMI.escHtml(holName) + '</div>';
      dayReqs.slice(0, 2).forEach(function (r) {
        var shortName = calState.scope === 'MY' ? r.leave_type_name : (String(r.emp_name).split(' ').pop() + ' (' + r.leave_type_name + ')');
        badges += '<div class="text-[10px] px-1 rounded mt-0.5 truncate ' + (r.status === 'APPROVED' ? 'pill-sage' : 'pill-butter') + '" title="' + LMI.escHtml(r.emp_name + ' - ' + r.leave_type_name) + '">' + LMI.escHtml(shortName) + '</div>';
      });
      if (dayReqs.length > 2) badges += '<div class="text-[10px] text-[var(--muted)]">+' + (dayReqs.length - 2) + ' รายการ</div>';

      cells += '<div class="cal-cell ' + (isOff ? 'cal-off' : '') + (iso === today ? ' cal-today' : '') + '">' +
        '<div class="font-mono-num text-xs font-bold mb-0.5 ' + (dow === 0 ? 'text-red-600' : '') + '">' + day + '</div>' +
        badges +
      '</div>';
    }

    box.innerHTML = '<div class="cal-grid">' + headers + cells + '</div>';
  }

  function bindEmployeeEvents() {
    formState.sigPad = LMI.Calc.createSignaturePad(document.getElementById('lvSigCanvas'));
    document.getElementById('clearLvSigBtn').addEventListener('click', function () {
      if (formState.sigPad) formState.sigPad.clear();
    });

    ['lvTypeSelect', 'lvDurationMode', 'lvStartDate', 'lvEndDate', 'lvHoursCount'].forEach(function (id) {
      document.getElementById(id).addEventListener('change', function () {
        LMI.Api.setFormDirty(true);
        recalcFormPreview();
      });
    });

    ['lvStartTime', 'lvEndTime'].forEach(function (id) {
      document.getElementById(id).addEventListener('change', function () {
        var hrs = LMI.Calc.calcHourlyFromTimes(
          document.getElementById('lvStartTime').value,
          document.getElementById('lvEndTime').value,
          LMI.App.state.settings
        );
        if (hrs > 0) document.getElementById('lvHoursCount').value = hrs;
        recalcFormPreview();
      });
    });

    document.getElementById('lvAttachment').addEventListener('change', async function (ev) {
      var file = ev.target.files && ev.target.files[0];
      var info = document.getElementById('lvAttachmentInfo');
      if (!file) { formState.attachment = null; info.textContent = ''; return; }
      info.textContent = '⏳ กำลังบีบอัดและตรวจสอบไฟล์...';
      try {
        formState.attachment = await LMI.Calc.prepareAttachmentFile(file);
        info.textContent = '✅ พร้อมอัปโหลด: ' + formState.attachment.fileName + ' (' + formState.attachment.sizeKb + ' KB)';
      } catch (err) {
        formState.attachment = null;
        ev.target.value = '';
        info.textContent = '❌ ' + err.message;
        LMI.toast(err.message, 'error');
      }
    });

    document.getElementById('cancelEditLeaveBtn').addEventListener('click', function () {
      formState.editingRequestId = '';
      formState.attachment = null;
      LMI.Api.setFormDirty(false);
      renderEmployeeView(document.getElementById('mainViewContainer'));
    });

    document.getElementById('leaveRequestForm').addEventListener('submit', handleLeaveFormSubmit);

    document.getElementById('calScopeMy').addEventListener('click', function () { calState.scope = 'MY'; renderEmployeeView(document.getElementById('mainViewContainer')); });
    document.getElementById('calScopeDept').addEventListener('click', function () { calState.scope = 'DEPT'; renderEmployeeView(document.getElementById('mainViewContainer')); });
    document.getElementById('calPrevBtn').addEventListener('click', function () {
      calState.month--; if (calState.month < 0) { calState.month = 11; calState.year--; }
      renderInteractiveCalendar();
    });
    document.getElementById('calNextBtn').addEventListener('click', function () {
      calState.month++; if (calState.month > 11) { calState.month = 0; calState.year++; }
      renderInteractiveCalendar();
    });

    document.querySelectorAll('[data-edit-req]').forEach(function (btn) {
      btn.addEventListener('click', function () { loadRequestIntoForm(btn.getAttribute('data-edit-req')); });
    });
    document.querySelectorAll('[data-cancel-req]').forEach(function (btn) {
      btn.addEventListener('click', function () { cancelMyRequest(btn.getAttribute('data-cancel-req'), btn); });
    });
    document.querySelectorAll('[data-print-req]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (LMI.HrView && LMI.HrView.openA4Preview) LMI.HrView.openA4Preview(btn.getAttribute('data-print-req'));
      });
    });
  }

  function loadRequestIntoForm(reqId) {
    var req = (LMI.App.state.requests || []).find(function (r) { return r.request_id === reqId; });
    if (!req) return;
    formState.editingRequestId = req.request_id;
    document.getElementById('leaveFormHeading').textContent = '✏️ แก้ไขใบลาเลขที่ ' + req.request_id;
    document.getElementById('cancelEditLeaveBtn').classList.remove('hidden');
    document.getElementById('lvTypeSelect').value = req.leave_type_code;
    document.getElementById('lvDurationMode').value = req.duration_mode || 'FULL';
    document.getElementById('lvStartDate').value = req.start_date;
    document.getElementById('lvEndDate').value = req.end_date;
    if (req.start_time) document.getElementById('lvStartTime').value = req.start_time;
    if (req.end_time) document.getElementById('lvEndTime').value = req.end_time;
    if (req.hours_count) document.getElementById('lvHoursCount').value = req.hours_count;
    document.getElementById('lvReason').value = req.reason || '';
    recalcFormPreview();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleLeaveFormSubmit(ev) {
    ev.preventDefault();
    var calc = recalcFormPreview();
    if (!calc.valid) { LMI.toast(calc.message, 'error'); return; }

    var btn = document.getElementById('lvSubmitBtn');
    var mode = document.getElementById('lvDurationMode').value;
    var useSaved = document.getElementById('useSavedSigChk');
    var sigData = (formState.sigPad && !formState.sigPad.isEmpty()) ? formState.sigPad.toPngDataUrl() : '';
    if (!sigData && !(useSaved && useSaved.checked)) {
      LMI.toast('กรุณาเซ็นลายเซ็นดิจิทัลก่อนส่งคำขอลาหยุด', 'warn');
      return;
    }

    var payload = {
      request_id: formState.editingRequestId || undefined,
      leave_type_code: document.getElementById('lvTypeSelect').value,
      duration_mode: mode,
      start_date: document.getElementById('lvStartDate').value,
      end_date: document.getElementById('lvEndDate').value,
      start_time: mode === 'HOURS' ? document.getElementById('lvStartTime').value : '',
      end_time: mode === 'HOURS' ? document.getElementById('lvEndTime').value : '',
      hours_count: mode === 'HOURS' ? Number(document.getElementById('lvHoursCount').value || 0) : calc.hours,
      reason: document.getElementById('lvReason').value.trim(),
      attachment: formState.attachment,
      signatureDataUrl: sigData
    };

    var action = formState.editingRequestId ? 'updateLeave' : 'submitLeave';
    var reqId = LMI.Api.generateRequestId('LV');
    btn.disabled = true;
    btn.innerHTML = '<span class="material-symbols-outlined animate-spin text-lg">progress_activity</span><span>กำลังส่งข้อมูล...</span>';

    try {
      var res = await LMI.Api.callGas(action, payload, { requestId: reqId });
      formState.editingRequestId = '';
      formState.attachment = null;
      LMI.Api.setFormDirty(false);
      LMI.toast(res.message || 'บันทึกคำขอลาเรียบร้อยแล้ว', 'success');
      await LMI.App.refreshData(true);
    } catch (err) {
      if (err.code === 'ERR_NETWORK' || err.code === 'ERR_TIMEOUT') {
        LMI.Api.enqueueOfflineAction(action, payload, 'ใบลา ' + payload.start_date, reqId);
        LMI.Api.openSyncReminderPopup('fail');
      } else {
        LMI.toast((err.code ? '[' + err.code + '] ' : '') + (err.message || 'ส่งใบลาไม่สำเร็จ'), 'error');
      }
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<span class="material-symbols-outlined text-lg">send</span><span>ส่งคำขอลาหยุด</span>';
    }
  }

  async function cancelMyRequest(reqId, triggerBtn) {
    if (!confirm('ยืนยันการยกเลิกใบลาเลขที่ ' + reqId + ' ใช่หรือไม่?')) return;
    await LMI.withButtonLoading(triggerBtn, 'กำลังยกเลิก...', async function () {
      try {
        var res = await LMI.Api.callGas('cancelLeave', { request_id: reqId, mode: 'CANCEL' });
        LMI.toast(res.message || 'ดำเนินการเรียบร้อยแล้ว', 'success');
        await LMI.App.refreshData(true);
      } catch (err) {
        LMI.toast(err.message || 'ไม่สามารถยกเลิกได้', 'error');
      }
    });
  }

  LMI.EmployeeView = { render: renderEmployeeView };
  global.LMI = LMI;
})(window);
