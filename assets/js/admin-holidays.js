/**
 * ============================================================================
 * LMI Leave System — Admin Yearly Holidays Tab Module (admin-holidays.js)
 * Groups company holidays by Buddhist Era year with search, stats & quick preset
 * ============================================================================
 */
(function (global) {
  'use strict';

  var LMI = global.LMI || {};
  var selectedYear = String(new Date().getFullYear());
  var searchText = '';

  function extractYear(h) {
    return String(h.holiday_year || String(h.holiday_date || '').slice(0, 4)).trim();
  }

  function render(holidays) {
    var list = holidays || [];
    var curY = new Date().getFullYear();
    var countByYear = {};
    var yearSet = {};
    yearSet[String(curY)] = true;
    yearSet[String(curY + 1)] = true;

    list.forEach(function (h) {
      var yr = extractYear(h);
      if (!/^\d{4}$/.test(yr)) return;
      yearSet[yr] = true;
      countByYear[yr] = (countByYear[yr] || 0) + 1;
    });

    var years = Object.keys(yearSet).sort();
    if (selectedYear !== 'ALL' && !yearSet[selectedYear]) selectedYear = String(curY);

    var q = searchText.trim().toLowerCase();
    var filtered = list.filter(function (h) {
      var yr = extractYear(h);
      if (selectedYear !== 'ALL' && yr !== selectedYear) return false;
      if (q && (String(h.holiday_name || '') + ' ' + String(h.holiday_date || '')).toLowerCase().indexOf(q) === -1) return false;
      return true;
    }).sort(function (a, b) {
      return String(a.holiday_date).localeCompare(String(b.holiday_date));
    });

    var satCount = 0;
    var rows = filtered.map(function (h) {
      var isSat = new Date(h.holiday_date + 'T00:00:00').getDay() === 6;
      if (isSat) satCount++;
      return (
        '<tr class="border-b border-[var(--outline-soft)] text-sm">' +
          '<td class="py-2.5 pr-2 font-mono-num whitespace-nowrap">' + LMI.escHtml(h.holiday_date) + ' (' + LMI.fmtThaiDate(h.holiday_date) + ')</td>' +
          '<td class="py-2.5 px-2 font-semibold">' + LMI.escHtml(h.holiday_name) +
            (isSat ? ' <span class="px-2 py-0.5 rounded-full text-[10px] pill-peach">เสาร์หยุดพิเศษ</span>' : '') + '</td>' +
          '<td class="py-2.5 pl-2 text-right">' +
            '<button type="button" data-del-hol="' + LMI.escHtml(h.holiday_id) + '" data-hol-date="' + LMI.escHtml(h.holiday_date) + '" data-hol-name="' + LMI.escHtml(h.holiday_name) + '" class="lmi-btn-danger !px-2.5 !text-xs">ปิดใช้งาน</button>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    var yearPills = years.map(function (yr) {
      var be = Number(yr) + 543;
      var active = selectedYear === yr;
      return '<button type="button" data-hol-year="' + yr + '" class="px-3 py-1.5 rounded-xl text-xs font-bold ' +
        (active ? 'bg-[var(--primary)] text-white' : 'lmi-btn-secondary') + '">พ.ศ. ' + be + ' (' + (countByYear[yr] || 0) + ')</button>';
    }).join('') +
      '<button type="button" data-hol-year="ALL" class="px-3 py-1.5 rounded-xl text-xs font-bold ' +
      (selectedYear === 'ALL' ? 'bg-[var(--primary)] text-white' : 'lmi-btn-secondary') + '">ทุกปี (' + list.length + ')</button>';

    var activeYearNum = selectedYear === 'ALL' ? curY : Number(selectedYear);
    var titleYear = selectedYear === 'ALL' ? 'ทุกปีรวมกัน' : ('ปี พ.ศ. ' + (activeYearNum + 543));
    var emptyHtml =
      '<tr><td class="p-6 text-center text-sm text-[var(--muted)] space-y-2">' +
        '<div>ยังไม่มีวันหยุดใน' + titleYear + '</div>' +
        (selectedYear !== 'ALL' ? '<button type="button" id="emptyLoadPresetBtn" class="lmi-btn-primary !text-xs">📅 โหลดวันหยุดราชการ ' + titleYear + ' ทันที</button>' : '') +
      '</td></tr>';

    return (
      '<div class="space-y-4">' +
        '<div class="lmi-card p-4 flex flex-wrap items-center justify-between gap-2 bg-[var(--sidebar)]">' +
          '<div><div class="font-bold text-sm">⚡ เครื่องมือนำเข้าวันหยุดประจำปี (' + titleYear + ')</div>' +
          '<div class="text-xs text-[var(--muted)]">ดึงวันหยุดราชการไทยประจำปีเป็นค่าตั้งต้น หรืออัปโหลดไฟล์ Excel / Word (.docx) / ภาพถ่ายประกาศวันหยุด</div></div>' +
          '<div class="flex flex-wrap gap-2">' +
            '<button type="button" id="openPresetHolidaysBtn" class="lmi-btn-primary !text-xs">📅 โหลดวันหยุดราชการ ' + (selectedYear === 'ALL' ? 'ประจำปี' : ('พ.ศ. ' + (activeYearNum + 543))) + '</button>' +
            '<button type="button" id="openImportHolidaysBtn" class="lmi-btn-secondary !text-xs">📥 นำเข้าจาก Excel / Word / ภาพถ่าย</button>' +
          '</div>' +
        '</div>' +
        '<div class="grid grid-cols-1 lg:grid-cols-12 gap-4">' +
          '<form id="addHolidayForm" class="lg:col-span-4 lmi-card p-5 space-y-3 h-fit">' +
            '<h3 class="text-base font-bold m-0">➕ เพิ่มวันหยุด / เสาร์หยุดพิเศษ</h3>' +
            '<div><label class="block text-xs font-semibold mb-1">วันที่หยุด *</label><input type="date" id="holDateInput" class="lmi-input" value="' + (selectedYear === 'ALL' ? LMI.todayIso() : (activeYearNum + '-01-01')) + '" required /></div>' +
            '<div><label class="block text-xs font-semibold mb-1">ชื่อวันหยุด *</label><input type="text" id="holNameInput" class="lmi-input" placeholder="เช่น วันเสาร์หยุดประจำเดือน / วันสงกรานต์" required /></div>' +
            '<button type="submit" class="lmi-btn-primary w-full">บันทึกวันหยุด</button>' +
          '</form>' +
          '<div class="lg:col-span-8 lmi-card p-5 space-y-3 overflow-x-auto">' +
            '<div class="flex flex-wrap items-center justify-between gap-2">' +
              '<div><h3 class="text-base font-bold m-0">ปฏิทินวันหยุด ' + titleYear + ' (' + filtered.length + ' วัน)</h3>' +
              '<p class="text-[11px] text-[var(--muted)] m-0">นักขัตฤกษ์/บริษัท ' + (filtered.length - satCount) + ' วัน • เสาร์หยุดพิเศษ ' + satCount + ' วัน</p></div>' +
              '<input type="text" id="holSearchInput" class="lmi-input !w-auto sm:min-w-[200px] !py-1.5 text-xs" placeholder="ค้นหาชื่อวันหยุด..." value="' + LMI.escHtml(searchText) + '" />' +
            '</div>' +
            '<div class="flex flex-wrap gap-1.5">' + yearPills + '</div>' +
            '<table class="w-full text-left border-collapse"><tbody>' + (rows || emptyHtml) + '</tbody></table>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function bind(rerenderFn) {
    var targetYear = selectedYear === 'ALL' ? LMI.App.state.year : Number(selectedYear);

    document.querySelectorAll('[data-hol-year]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        selectedYear = btn.getAttribute('data-hol-year');
        if (typeof rerenderFn === 'function') rerenderFn();
      });
    });

    var searchEl = document.getElementById('holSearchInput');
    if (searchEl) {
      searchEl.addEventListener('input', function (ev) {
        searchText = ev.target.value;
        if (typeof rerenderFn === 'function') rerenderFn();
        var el = document.getElementById('holSearchInput');
        if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
      });
    }

    var openPreset = function () { if (LMI.HolidayImporter) LMI.HolidayImporter.openModal('PRESET', targetYear); };
    var presetBtn = document.getElementById('openPresetHolidaysBtn');
    if (presetBtn) presetBtn.addEventListener('click', openPreset);
    var emptyPresetBtn = document.getElementById('emptyLoadPresetBtn');
    if (emptyPresetBtn) emptyPresetBtn.addEventListener('click', openPreset);

    var importBtn = document.getElementById('openImportHolidaysBtn');
    if (importBtn) importBtn.addEventListener('click', function () {
      if (LMI.HolidayImporter) LMI.HolidayImporter.openModal('IMPORT', targetYear);
    });

    var holForm = document.getElementById('addHolidayForm');
    if (holForm) {
      holForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        LMI.withButtonLoading(holForm, 'กำลังบันทึกวันหยุด...', async function () {
          try {
            var dVal = document.getElementById('holDateInput').value;
            await LMI.Api.callGas('saveHoliday', {
              holiday_date: dVal,
              holiday_name: document.getElementById('holNameInput').value.trim(),
              is_active: true
            });
            if (dVal && /^\d{4}/.test(dVal)) selectedYear = dVal.slice(0, 4);
            LMI.toast('เพิ่มวันหยุดเรียบร้อยแล้ว', 'success');
            await LMI.App.refreshData(true);
          } catch (err) { LMI.toast(err.message || 'บันทึกวันหยุดไม่สำเร็จ', 'error'); }
        });
      });
    }

    document.querySelectorAll('[data-del-hol]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!confirm('ปิดใช้งานวันหยุด ' + btn.getAttribute('data-hol-name') + ' ใช่หรือไม่?')) return;
        LMI.withButtonLoading(btn, 'กำลังปิด...', async function () {
          try {
            await LMI.Api.callGas('saveHoliday', {
              holiday_id: btn.getAttribute('data-del-hol'),
              holiday_date: btn.getAttribute('data-hol-date'),
              holiday_name: btn.getAttribute('data-hol-name'),
              is_active: false
            });
            LMI.toast('อัปเดตวันหยุดเรียบร้อยแล้ว', 'success');
            await LMI.App.refreshData(true);
          } catch (err) { LMI.toast(err.message || 'ดำเนินการไม่สำเร็จ', 'error'); }
        });
      });
    });
  }

  LMI.AdminHolidays = { render: render, bind: bind };
  global.LMI = LMI;
})(window);
