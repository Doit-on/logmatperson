/**
 * ============================================================================
 * LMI Leave System — Interactive Multi-Style Calendar Widget (calendar-widget.js)
 * Adapts to Pastel Minimal, Bento Grid UI & Neumorphism Soft UI + Dark Mode
 * Features: Click-to-Inspect Day Panel, Quick-Pick Leave Date, Company Scope (MD/Admin)
 * ============================================================================
 */
(function (global) {
  'use strict';

  var LMI = global.LMI || {};
  var THAI_MONTHS = [
    'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
  ];
  var THAI_DAYS_LONG = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];

  var now = new Date();
  var calState = {
    year: now.getFullYear(),
    month: now.getMonth(),
    scope: 'MY', // MY | DEPT | ALL
    selectedIso: LMI.todayIso ? LMI.todayIso() : ''
  };

  function buildHolidayMap(holidays) {
    var map = {};
    (holidays || []).forEach(function (h) {
      if (String(h.is_active).toUpperCase() === 'FALSE') return;
      map[String(h.holiday_date || '').replace(/^'/, '').trim()] = String(h.holiday_name || '');
    });
    return map;
  }

  function pad2(n) { return n < 10 ? '0' + n : String(n); }

  function render(mountEl, opts) {
    if (!mountEl) return;
    var options = opts || {};
    var st = LMI.App.state;
    var user = st.user || {};
    var canCompanyScope = user.role === 'MD' || user.role === 'ADMIN' || user.is_admin === true;
    if (calState.scope === 'ALL' && !canCompanyScope) calState.scope = 'MY';

    var today = LMI.todayIso();
    if (!calState.selectedIso) calState.selectedIso = today;

    var satWorking = String((st.settings || {}).saturday_is_working || 'TRUE').toUpperCase() === 'TRUE';
    var holidayMap = buildHolidayMap(st.holidays);

    var scopedReqs = (st.requests || []).filter(function (r) {
      var sCode = String(r.status || '').toUpperCase();
      if (sCode === 'REJECTED' || sCode === 'CANCELLED') return false;
      if (calState.scope === 'ALL') return true;
      if (calState.scope === 'MY') return String(r.emp_id) === String(user.emp_id);
      return String(r.department || '') === String(user.department || '');
    });

    var firstDay = new Date(calState.year, calState.month, 1).getDay();
    var daysInMonth = new Date(calState.year, calState.month + 1, 0).getDate();
    var monthPrefix = calState.year + '-' + pad2(calState.month + 1) + '-';
    var monthHolCount = 0;
    var monthReqIds = {};

    var headers = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'].map(function (d, idx) {
      return '<div class="cal-dow ' + (idx === 0 ? 'text-red-500' : 'text-[var(--muted)]') + '">' + d + '</div>';
    }).join('');

    var cells = '';
    for (var b = 0; b < firstDay; b++) {
      cells += '<div class="cal-cell cal-empty" aria-hidden="true"></div>';
    }

    for (var day = 1; day <= daysInMonth; day++) {
      var iso = monthPrefix + pad2(day);
      var dow = new Date(calState.year, calState.month, day).getDay();
      var holName = holidayMap[iso] || '';
      if (holName) monthHolCount++;
      var isOff = dow === 0 || (!satWorking && dow === 6) || Boolean(holName);
      var dayReqs = scopedReqs.filter(function (r) { return iso >= r.start_date && iso <= r.end_date; });
      dayReqs.forEach(function (r) { monthReqIds[r.request_id] = true; });

      var hasApproved = dayReqs.some(function (r) { return r.status === 'APPROVED'; });
      var hasPending = dayReqs.some(function (r) { return r.status === 'PENDING' || r.status === 'CANCEL_REQUESTED'; });

      var dots = '';
      if (holName) dots += '<span class="cal-dot cal-dot-hol" title="วันหยุดบริษัท"></span>';
      if (hasApproved) dots += '<span class="cal-dot cal-dot-ok" title="อนุมัติแล้ว"></span>';
      if (hasPending) dots += '<span class="cal-dot cal-dot-wait" title="รออนุมัติ"></span>';

      var desktopTags = '';
      if (holName) {
        desktopTags += '<div class="cal-tag cal-tag-hol hidden sm:block truncate" title="' + LMI.escHtml(holName) + '">' + LMI.escHtml(holName) + '</div>';
      }
      dayReqs.slice(0, holName ? 1 : 2).forEach(function (r) {
        var shortLabel = calState.scope === 'MY'
          ? r.leave_type_name
          : (String(r.emp_name || '').split(' ').pop() + ' • ' + r.leave_type_name);
        desktopTags += '<div class="cal-tag hidden sm:block truncate ' + (r.status === 'APPROVED' ? 'pill-sage' : 'pill-butter') + '">' + LMI.escHtml(shortLabel) + '</div>';
      });
      if (dayReqs.length > (holName ? 1 : 2)) {
        desktopTags += '<div class="hidden sm:block text-[10px] text-[var(--muted)] font-semibold">+' + (dayReqs.length - (holName ? 1 : 2)) + '</div>';
      }

      var cellClasses = ['cal-cell', 'cal-day-btn'];
      if (isOff) cellClasses.push('cal-off');
      if (iso === today) cellClasses.push('cal-today');
      if (iso === calState.selectedIso) cellClasses.push('cal-selected');

      cells +=
        '<button type="button" data-cal-iso="' + iso + '" class="' + cellClasses.join(' ') + '" aria-label="วันที่ ' + day + ' ' + THAI_MONTHS[calState.month] + '">' +
          '<div class="cal-day-top">' +
            '<span class="cal-day-num font-mono-num ' + (dow === 0 ? 'cal-sun' : '') + '">' + day + '</span>' +
            (dots ? '<span class="cal-dots">' + dots + '</span>' : '') +
          '</div>' +
          desktopTags +
        '</button>';
    }

    var scopeBtn = function (id, label) {
      var active = calState.scope === id;
      return '<button type="button" data-cal-scope="' + id + '" class="cal-scope-btn ' + (active ? 'active' : '') + '">' + label + '</button>';
    };

    var monthReqCount = Object.keys(monthReqIds).length;
    var detailHtml = buildDayDetailHtml(calState.selectedIso, holidayMap, scopedReqs, satWorking, Boolean(options.onPickDate));

    mountEl.innerHTML =
      '<div class="space-y-3">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div>' +
            '<h3 class="text-base font-bold m-0">ปฏิทินการลา • ' + THAI_MONTHS[calState.month] + ' ' + (calState.year + 543) + '</h3>' +
            '<p class="text-[11px] text-[var(--muted)] m-0">วันหยุดบริษัท ' + monthHolCount + ' วัน • ใบลาเดือนนี้ ' + monthReqCount + ' รายการ (คลิกวันที่เพื่อดูรายละเอียดหรือเลือกวันลา)</p>' +
          '</div>' +
          '<div class="flex flex-wrap items-center gap-1.5">' +
            '<div class="cal-scope-group">' +
              scopeBtn('MY', 'ของตัวเอง') +
              scopeBtn('DEPT', 'แผนก') +
              (canCompanyScope ? scopeBtn('ALL', 'ทั้งบริษัท') : '') +
            '</div>' +
            '<button type="button" id="calTodayBtn" class="lmi-btn-secondary !px-2.5 !text-xs">วันนี้</button>' +
            '<button type="button" id="calPrevBtn" class="lmi-btn-secondary !px-2 !min-w-[44px]" aria-label="เดือนก่อนหน้า"><span class="material-symbols-outlined text-base">chevron_left</span></button>' +
            '<button type="button" id="calNextBtn" class="lmi-btn-secondary !px-2 !min-w-[44px]" aria-label="เดือนถัดไป"><span class="material-symbols-outlined text-base">chevron_right</span></button>' +
          '</div>' +
        '</div>' +

        '<div class="flex flex-wrap items-center gap-3 text-[11px] text-[var(--muted)]">' +
          '<span class="inline-flex items-center gap-1.5"><span class="cal-dot cal-dot-ok"></span>อนุมัติแล้ว</span>' +
          '<span class="inline-flex items-center gap-1.5"><span class="cal-dot cal-dot-wait"></span>รออนุมัติ</span>' +
          '<span class="inline-flex items-center gap-1.5"><span class="cal-dot cal-dot-hol"></span>วันหยุดบริษัท</span>' +
        '</div>' +

        '<div class="cal-grid">' + headers + cells + '</div>' +
        '<div id="calDayDetailBox">' + detailHtml + '</div>' +
      '</div>';

    mountEl.querySelectorAll('[data-cal-scope]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        calState.scope = btn.getAttribute('data-cal-scope');
        render(mountEl, options);
      });
    });

    var prevBtn = mountEl.querySelector('#calPrevBtn');
    var nextBtn = mountEl.querySelector('#calNextBtn');
    var todayBtn = mountEl.querySelector('#calTodayBtn');
    if (prevBtn) prevBtn.addEventListener('click', function () {
      calState.month--;
      if (calState.month < 0) { calState.month = 11; calState.year--; }
      render(mountEl, options);
    });
    if (nextBtn) nextBtn.addEventListener('click', function () {
      calState.month++;
      if (calState.month > 11) { calState.month = 0; calState.year++; }
      render(mountEl, options);
    });
    if (todayBtn) todayBtn.addEventListener('click', function () {
      var d = new Date();
      calState.year = d.getFullYear();
      calState.month = d.getMonth();
      calState.selectedIso = LMI.todayIso();
      render(mountEl, options);
    });

    mountEl.querySelectorAll('[data-cal-iso]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        calState.selectedIso = btn.getAttribute('data-cal-iso');
        render(mountEl, options);
      });
    });

    var pickBtn = mountEl.querySelector('#calPickLeaveDateBtn');
    if (pickBtn && typeof options.onPickDate === 'function') {
      pickBtn.addEventListener('click', function () {
        options.onPickDate(calState.selectedIso);
      });
    }
  }

  function buildDayDetailHtml(iso, holidayMap, scopedReqs, satWorking, allowPick) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
    var dObj = new Date(iso + 'T00:00:00');
    var dow = dObj.getDay();
    var dayTitle = 'วัน' + THAI_DAYS_LONG[dow] + 'ที่ ' + LMI.fmtThaiDate(iso);
    var holName = holidayMap[iso] || '';
    var isSun = dow === 0;
    var isOffSat = !satWorking && dow === 6;
    var isNonWorking = isSun || isOffSat || Boolean(holName);
    var dayReqs = scopedReqs.filter(function (r) { return iso >= r.start_date && iso <= r.end_date; });

    var offReason = holName
      ? ('วันหยุดบริษัท: ' + holName)
      : (isSun ? 'วันหยุดประจำสัปดาห์ (วันอาทิตย์)' : (isOffSat ? 'วันหยุดวันเสาร์ (ตามนโยบายบริษัท)' : ''));

    var listHtml = dayReqs.length
      ? '<div class="space-y-1.5 mt-2">' + dayReqs.map(function (r) {
          var meta = LMI.CONFIG.STATUS_META[r.status] || { label: r.status, pill: 'pill-butter' };
          return '<div class="flex flex-wrap items-center justify-between gap-2 text-xs p-2 rounded-xl bg-[var(--card)] border border-[var(--outline-soft)]">' +
            '<div><strong>' + LMI.escHtml(r.emp_name) + '</strong> <span class="text-[var(--muted)]">(' + LMI.escHtml(r.department) + ')</span> • ' +
            LMI.escHtml(r.leave_type_name) + ' <span class="font-mono-num">(' + LMI.fmtNum(r.total_days) + ' วัน)</span></div>' +
            '<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold ' + meta.pill + '">' + LMI.escHtml(meta.label) + '</span>' +
          '</div>';
        }).join('') + '</div>'
      : '<div class="text-xs text-[var(--muted)] mt-1.5">ไม่มีรายการลาในวันนี้</div>';

    return (
      '<div class="cal-detail-panel">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div>' +
            '<div class="text-sm font-bold">' + LMI.escHtml(dayTitle) + '</div>' +
            (offReason
              ? '<div class="text-xs font-semibold text-red-600 mt-0.5">⛔ ' + LMI.escHtml(offReason) + ' (ไม่นับเป็นวันทำงาน)</div>'
              : '<div class="text-xs text-[var(--muted)]">วันทำงานปกติ</div>') +
          '</div>' +
          (allowPick && !isNonWorking
            ? '<button type="button" id="calPickLeaveDateBtn" class="lmi-btn-primary !py-1.5 !px-3.5 !text-xs">+ เลือกวันลาวันนี้</button>'
            : '') +
        '</div>' +
        listHtml +
      '</div>'
    );
  }

  LMI.CalendarWidget = { render: render };
  global.LMI = LMI;
})(window);
