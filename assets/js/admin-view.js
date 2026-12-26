/**
 * ============================================================================
 * LMI Leave System — Admin Management View
 * Controls: Saturday Working Toggle, Holidays, Leave Types/Quotas, Employees
 * ============================================================================
 */
(function (global) {
  'use strict';

  var LMI = global.LMI || {};
  var activeSubTab = 'SETTINGS'; // SETTINGS | HOLIDAYS | TYPES | OVERRIDES | EMPLOYEES

  function renderAdminView(container) {
    var st = LMI.App.state;
    var user = st.user || {};
    if (!(user.role === 'ADMIN' || user.is_admin === true)) {
      container.innerHTML = '<div class="lmi-card p-8 text-center text-sm text-[var(--muted)]">เมนูนี้สงวนสิทธิ์เฉพาะผู้ดูแลระบบ (Admin) กรุณาเข้าสู่ระบบผ่านแท็บผู้ดูแลระบบ</div>';
      return;
    }

    var tabBtn = function (id, label, icon) {
      return '<button type="button" data-admin-tab="' + id + '" class="px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ' +
        (activeSubTab === id ? 'bg-[var(--primary)] text-white' : 'lmi-btn-secondary') + '">' +
        '<span class="material-symbols-outlined text-base">' + icon + '</span><span>' + label + '</span></button>';
    };

    var contentHtml = '';
    if (activeSubTab === 'SETTINGS') contentHtml = renderSettingsTab(st.settings || {});
    else if (activeSubTab === 'HOLIDAYS') contentHtml = renderHolidaysTab(st.holidays || []);
    else if (activeSubTab === 'TYPES') contentHtml = renderLeaveTypesTab(st.leaveTypes || []);
    else if (activeSubTab === 'OVERRIDES') contentHtml = LMI.AdminOverrides ? LMI.AdminOverrides.render(st) : '';
    else contentHtml = renderEmployeesTab(st.employees || []);

    container.innerHTML =
      '<div class="space-y-4">' +
        '<div><h2 class="text-xl font-bold m-0">ระบบจัดการหลังบ้าน (Admin Management)</h2>' +
        '<p class="text-xs text-[var(--muted)] m-0">ปรับวันทำงานวันเสาร์ ข้อมูลองค์กร อีเมลแจ้งเตือน ปฏิทินวันหยุด โควตารายบุคคล และสิทธิ์พนักงาน</p></div>' +
        '<div class="flex flex-wrap gap-2">' +
          tabBtn('SETTINGS', 'ตั้งค่าองค์กร / วันเสาร์ / แจ้งเตือน', 'tune') +
          tabBtn('HOLIDAYS', 'ปฏิทินวันหยุดบริษัท', 'event_busy') +
          tabBtn('TYPES', 'ประเภทการลา & โควตา', 'category') +
          tabBtn('OVERRIDES', 'โควตารายบุคคล / ยกยอด', 'manage_accounts') +
          tabBtn('EMPLOYEES', 'รายชื่อพนักงาน & สิทธิ์', 'group') +
        '</div>' +
        '<div>' + contentHtml + '</div>' +
      '</div>';

    document.querySelectorAll('[data-admin-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeSubTab = btn.getAttribute('data-admin-tab');
        renderAdminView(container);
      });
    });

    bindAdminTabEvents(container);
  }

  function padTimeHHmm(val, fallback) {
    var m = /^(\d{1,2}):(\d{2})/.exec(String(val || '').trim());
    if (!m) return fallback;
    return ('0' + m[1]).slice(-2) + ':' + m[2];
  }

  function renderSettingsTab(settings) {
    var satWorking = String(settings.saturday_is_working || 'TRUE').toUpperCase() === 'TRUE';
    var emailNotify = String(settings.notify_email_enabled || 'TRUE').toUpperCase() === 'TRUE';
    var depts = [];
    try { depts = JSON.parse(settings.departments_json || '[]'); } catch (e) { depts = []; }
    var startTimeVal = padTimeHHmm(settings.work_start_time, '08:30');
    var endTimeVal = padTimeHHmm(settings.work_end_time, '17:30');

    return (
      '<form id="adminSettingsForm" class="lmi-card p-5 space-y-4 max-w-3xl">' +
        '<div class="p-4 rounded-xl border border-[var(--outline)] bg-[var(--sidebar)] flex flex-wrap items-center justify-between gap-3">' +
          '<div>' +
            '<div class="font-bold text-base">📆 นโยบายการทำงานวันเสาร์</div>' +
            '<div class="text-xs text-[var(--muted)]">ค่าเริ่มต้นทำงานจันทร์–เสาร์ (หยุดวันอาทิตย์) • Admin สามารถสลับเป็นหยุดวันเสาร์ได้ทันที</div>' +
          '</div>' +
          '<select id="setSatWorking" class="lmi-input !w-auto font-semibold">' +
            '<option value="TRUE" ' + (satWorking ? 'selected' : '') + '>🟢 ทำงานวันเสาร์ (จันทร์–เสาร์)</option>' +
            '<option value="FALSE" ' + (!satWorking ? 'selected' : '') + '>🟠 หยุดวันเสาร์ (จันทร์–ศุกร์)</option>' +
          '</select>' +
        '</div>' +

        '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
          '<div><label class="block text-xs font-semibold mb-1">ชื่อองค์กรภาษาไทย (White-Label / หัวเอกสาร A4)</label>' +
          '<input type="text" id="setCompanyTh" class="lmi-input" value="' + LMI.escHtml(settings.company_name_th || LMI.CONFIG.COMPANY_NAME_TH) + '" /></div>' +
          '<div><label class="block text-xs font-semibold mb-1">ชื่อองค์กรภาษาอังกฤษ</label>' +
          '<input type="text" id="setCompanyEn" class="lmi-input" value="' + LMI.escHtml(settings.company_name_en || LMI.CONFIG.COMPANY_NAME_EN) + '" /></div>' +
        '</div>' +

        '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
          '<div><label class="block text-xs font-semibold mb-1">ลิงก์เว็บไซต์สาธารณะ (GitHub Pages / Netlify สำหรับใส่อีเมล)</label>' +
          '<input type="text" id="setPublicUrl" class="lmi-input font-mono-num text-xs" placeholder="https://your-org.github.io/leave-app/" value="' + LMI.escHtml(settings.webapp_public_url || '') + '" /></div>' +
          '<div><label class="block text-xs font-semibold mb-1">การแจ้งเตือนทางอีเมลอัตโนมัติ (ฟรีผ่าน GAS)</label>' +
          '<select id="setNotifyEmail" class="lmi-input">' +
            '<option value="TRUE" ' + (emailNotify ? 'selected' : '') + '>🟢 เปิดแจ้งเตือนอีเมล (ยื่นลา / อนุมัติ / ขอยกเลิก)</option>' +
            '<option value="FALSE" ' + (!emailNotify ? 'selected' : '') + '>⚪ ปิดแจ้งเตือนอีเมลชั่วคราว</option>' +
          '</select></div>' +
        '</div>' +

        '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">' +
          '<div><label class="block text-xs font-semibold mb-1">ชั่วโมงทำงาน/วัน (สำหรับลาชั่วโมง)</label>' +
          '<input type="number" id="setWorkHours" class="lmi-input font-mono-num" min="4" max="12" step="0.5" value="' + LMI.escHtml(settings.work_hours_per_day || '8') + '" /></div>' +
          '<div><label class="block text-xs font-semibold mb-1">เวลาเข้างาน</label>' +
          '<input type="time" id="setWorkStart" class="lmi-input" value="' + LMI.escHtml(startTimeVal) + '" /></div>' +
          '<div><label class="block text-xs font-semibold mb-1">เวลาเลิกงาน</label>' +
          '<input type="time" id="setWorkEnd" class="lmi-input" value="' + LMI.escHtml(endTimeVal) + '" /></div>' +
        '</div>' +

        '<div>' +
          '<label class="block text-xs font-semibold mb-1">รายชื่อแผนกของบริษัท (คั่นด้วยเครื่องหมายจุลภาค ,)</label>' +
          '<input type="text" id="setDeptsCsv" class="lmi-input" value="' + LMI.escHtml(depts.join(', ')) + '" />' +
        '</div>' +

        '<button type="submit" class="lmi-btn-primary">บันทึกการตั้งค่าองค์กรและวันทำงาน</button>' +
      '</form>'
    );
  }

  function renderHolidaysTab(holidays) {
    var rows = holidays.slice().sort(function (a, b) {
      return String(a.holiday_date).localeCompare(String(b.holiday_date));
    }).map(function (h) {
      var dObj = new Date(h.holiday_date + 'T00:00:00');
      var isSat = dObj.getDay() === 6;
      return (
        '<tr class="border-b border-[var(--outline-soft)] text-sm">' +
          '<td class="py-2.5 pr-2 font-mono-num">' + LMI.escHtml(h.holiday_date) + ' (' + LMI.fmtThaiDate(h.holiday_date) + ')</td>' +
          '<td class="py-2.5 px-2 font-semibold">' + LMI.escHtml(h.holiday_name) + (isSat ? ' <span class="px-2 py-0.5 rounded-full text-[10px] pill-peach">เสาร์หยุดพิเศษ</span>' : '') + '</td>' +
          '<td class="py-2.5 pl-2 text-right">' +
            '<button type="button" data-del-hol="' + LMI.escHtml(h.holiday_id) + '" data-hol-date="' + LMI.escHtml(h.holiday_date) + '" data-hol-name="' + LMI.escHtml(h.holiday_name) + '" class="lmi-btn-danger !px-2.5 !text-xs">ปิดใช้งาน</button>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    return (
      '<div class="space-y-4">' +
        '<div class="lmi-card p-4 flex flex-wrap items-center justify-between gap-2 bg-[var(--sidebar)]">' +
          '<div><div class="font-bold text-sm">⚡ เครื่องมือนำเข้าวันหยุดประจำปีแบบครั้งเดียว</div>' +
          '<div class="text-xs text-[var(--muted)]">ดึงวันหยุดราชการไทยประจำปีเป็นค่าตั้งต้น หรืออัปโหลดไฟล์ Excel / Word (.docx) / ภาพถ่ายประกาศวันหยุด</div></div>' +
          '<div class="flex flex-wrap gap-2">' +
            '<button type="button" id="openPresetHolidaysBtn" class="lmi-btn-primary !text-xs">📅 โหลดวันหยุดราชการประจำปี</button>' +
            '<button type="button" id="openImportHolidaysBtn" class="lmi-btn-secondary !text-xs">📥 นำเข้าจาก Excel / Word / ภาพถ่าย</button>' +
          '</div>' +
        '</div>' +
        '<div class="grid grid-cols-1 lg:grid-cols-12 gap-4">' +
          '<form id="addHolidayForm" class="lg:col-span-4 lmi-card p-5 space-y-3 h-fit">' +
            '<h3 class="text-base font-bold m-0">➕ เพิ่มวันหยุดบริษัท / เสาร์หยุดพิเศษ</h3>' +
            '<div><label class="block text-xs font-semibold mb-1">วันที่หยุด *</label><input type="date" id="holDateInput" class="lmi-input" required /></div>' +
            '<div><label class="block text-xs font-semibold mb-1">ชื่อวันหยุด *</label><input type="text" id="holNameInput" class="lmi-input" placeholder="เช่น วันเสาร์หยุดประจำเดือน / วันสงกรานต์" required /></div>' +
            '<button type="submit" class="lmi-btn-primary w-full">บันทึกวันหยุด</button>' +
          '</form>' +
          '<div class="lg:col-span-8 lmi-card p-5 overflow-x-auto">' +
            '<h3 class="text-base font-bold m-0 mb-3">รายการวันหยุดที่เปิดใช้งาน (' + holidays.length + ' วัน)</h3>' +
            '<table class="w-full text-left border-collapse"><tbody>' + (rows || '<tr><td class="p-4 text-center text-sm text-[var(--muted)]">ยังไม่มีวันหยุด</td></tr>') + '</tbody></table>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderLeaveTypesTab(types) {
    var rows = types.slice().sort(function (a, b) { return Number(a.sort_order) - Number(b.sort_order); }).map(function (lt) {
      var active = String(lt.is_active).toUpperCase() !== 'FALSE';
      return (
        '<tr class="border-b border-[var(--outline-soft)] text-sm">' +
          '<td class="py-2.5 pr-2 font-mono-num text-xs font-bold">' + LMI.escHtml(lt.type_code) + '</td>' +
          '<td class="py-2.5 px-2 font-semibold">' + LMI.escHtml(lt.type_name_th) + '</td>' +
          '<td class="py-2.5 px-2 text-right font-mono-num">' + LMI.fmtNum(lt.default_quota_days) + ' วัน</td>' +
          '<td class="py-2.5 px-2 text-xs">' + (Number(lt.require_doc_after_days) > 0 ? '≥ ' + lt.require_doc_after_days + ' วัน' : 'ไม่บังคับ') + '</td>' +
          '<td class="py-2.5 px-2"><span class="px-2 py-0.5 rounded-full text-xs font-semibold ' + (active ? 'pill-sage' : 'pill-error') + '">' + (active ? 'เปิดใช้' : 'ปิดใช้') + '</span></td>' +
          '<td class="py-2.5 pl-2 text-right"><button type="button" data-edit-lt="' + LMI.escHtml(lt.type_code) + '" class="lmi-btn-secondary !px-2.5 !text-xs">แก้ไข</button></td>' +
        '</tr>'
      );
    }).join('');

    return (
      '<div class="lmi-card p-5 space-y-3">' +
        '<div class="flex items-center justify-between"><h3 class="text-base font-bold m-0">ประเภทการลาและโควตาประจำปี</h3>' +
        '<button type="button" id="addLeaveTypeBtn" class="lmi-btn-primary !text-xs">+ เพิ่มประเภทการลา</button></div>' +
        '<div class="overflow-x-auto"><table class="w-full text-left border-collapse">' +
          '<thead><tr class="border-b border-[var(--outline)] text-xs text-[var(--muted)]"><th class="py-2">รหัส</th><th>ชื่อประเภท</th><th class="text-right">โควตา/ปี</th><th>ใบรับรองแพทย์</th><th>สถานะ</th><th class="text-right">จัดการ</th></tr></thead>' +
          '<tbody>' + rows + '</tbody></table></div>' +
      '</div>'
    );
  }

  function renderEmployeesTab(employees) {
    var rows = employees.map(function (e) {
      return (
        '<tr class="border-b border-[var(--outline-soft)] text-sm">' +
          '<td class="py-2.5 pr-2 font-mono-num font-bold">' + LMI.escHtml(e.emp_id) + '</td>' +
          '<td class="py-2.5 px-2"><div class="font-semibold">' + LMI.escHtml(e.full_name) + '</div><div class="text-xs text-[var(--muted)]">Username: ' + LMI.escHtml(e.username) + '</div></td>' +
          '<td class="py-2.5 px-2 text-xs">' + LMI.escHtml(e.department || '-') + '</td>' +
          '<td class="py-2.5 px-2"><span class="px-2 py-0.5 rounded-full text-xs font-semibold ' + (e.role === 'MD' ? 'pill-peach' : (e.role === 'MANAGER' ? 'pill-butter' : 'pill-sage')) + '">' + LMI.escHtml(LMI.CONFIG.ROLES[e.role] || e.role) + '</span>' +
            (e.is_admin ? ' <span class="px-1.5 py-0.5 rounded bg-slate-800 text-white text-[10px]">Admin</span>' : '') + '</td>' +
          '<td class="py-2.5 px-2 text-xs">' +
            (e.approver_emp_id
              ? '<span class="font-semibold">' + LMI.escHtml(LMI.resolveApproverName(e, employees)) + '</span>'
              : '<span class="text-[var(--muted)]">' + LMI.escHtml(LMI.resolveApproverName(e, employees)) + '</span>') +
          '</td>' +
          '<td class="py-2.5 pl-2 text-right whitespace-nowrap"><div class="inline-flex gap-1">' +
            '<button type="button" data-edit-emp="' + LMI.escHtml(e.emp_id) + '" class="lmi-btn-secondary !px-2.5 !text-xs">แก้ไข</button>' +
            '<button type="button" data-unlock-emp="' + LMI.escHtml(e.username) + '" class="lmi-btn-secondary !px-2 !text-xs" title="ปลดล็อกกรณีกรอกรหัสผิดครบ 5 ครั้ง">ปลดล็อก</button>' +
          '</div></td>' +
        '</tr>'
      );
    }).join('');

    return (
      '<div class="lmi-card p-5 space-y-3">' +
        '<div class="flex items-center justify-between"><h3 class="text-base font-bold m-0">รายชื่อพนักงานและบทบาทสิทธิ์ (' + employees.length + ' คน)</h3>' +
        '<button type="button" id="addEmployeeBtn" class="lmi-btn-primary !text-xs">+ เพิ่มพนักงานใหม่</button></div>' +
        '<div class="overflow-x-auto"><table class="w-full text-left border-collapse">' +
          '<thead><tr class="border-b border-[var(--outline)] text-xs text-[var(--muted)]"><th class="py-2">รหัส</th><th>ชื่อ-นามสกุล</th><th>แผนก</th><th>บทบาท / สิทธิ์</th><th>ผู้อนุมัติประจำตัว</th><th class="text-right">จัดการ</th></tr></thead>' +
          '<tbody>' + rows + '</tbody></table></div>' +
      '</div>'
    );
  }

  function bindAdminTabEvents() {
    if (LMI.AdminOverrides) LMI.AdminOverrides.bind();

    var setForm = document.getElementById('adminSettingsForm');
    if (setForm) {
      setForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        LMI.withButtonLoading(setForm, 'กำลังบันทึกการตั้งค่า...', async function () {
          var deptsArr = document.getElementById('setDeptsCsv').value.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
          try {
            await LMI.Api.callGas('saveSettings', {
              company_name_th: document.getElementById('setCompanyTh').value.trim(),
              company_name_en: document.getElementById('setCompanyEn').value.trim(),
              webapp_public_url: document.getElementById('setPublicUrl').value.trim(),
              notify_email_enabled: document.getElementById('setNotifyEmail').value === 'TRUE',
              saturday_is_working: document.getElementById('setSatWorking').value === 'TRUE',
              work_hours_per_day: Number(document.getElementById('setWorkHours').value || 8),
              work_start_time: document.getElementById('setWorkStart').value,
              work_end_time: document.getElementById('setWorkEnd').value,
              departments_json: JSON.stringify(deptsArr)
            });
            LMI.toast('บันทึกการตั้งค่าองค์กรและวันทำงานเรียบร้อยแล้ว', 'success');
            await LMI.App.refreshData(true);
          } catch (err) { LMI.toast(err.message || 'บันทึกไม่สำเร็จ', 'error'); }
        });
      });
    }

    var presetHolBtn = document.getElementById('openPresetHolidaysBtn');
    if (presetHolBtn) presetHolBtn.addEventListener('click', function () {
      if (LMI.HolidayImporter) LMI.HolidayImporter.openModal('PRESET', LMI.App.state.year);
    });
    var importHolBtn = document.getElementById('openImportHolidaysBtn');
    if (importHolBtn) importHolBtn.addEventListener('click', function () {
      if (LMI.HolidayImporter) LMI.HolidayImporter.openModal('IMPORT', LMI.App.state.year);
    });

    var holForm = document.getElementById('addHolidayForm');
    if (holForm) {
      holForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        LMI.withButtonLoading(holForm, 'กำลังบันทึกวันหยุด...', async function () {
          try {
            await LMI.Api.callGas('saveHoliday', {
              holiday_date: document.getElementById('holDateInput').value,
              holiday_name: document.getElementById('holNameInput').value.trim(),
              is_active: true
            });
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

    var addLtBtn = document.getElementById('addLeaveTypeBtn');
    if (addLtBtn) addLtBtn.addEventListener('click', function () { openLeaveTypeModal(null); });
    document.querySelectorAll('[data-edit-lt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var found = (LMI.App.state.leaveTypes || []).find(function (t) { return t.type_code === btn.getAttribute('data-edit-lt'); });
        openLeaveTypeModal(found || null);
      });
    });

    var addEmpBtn = document.getElementById('addEmployeeBtn');
    if (addEmpBtn) addEmpBtn.addEventListener('click', function () { openEmployeeModal(null); });
    document.querySelectorAll('[data-edit-emp]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var found = (LMI.App.state.employees || []).find(function (e) { return e.emp_id === btn.getAttribute('data-edit-emp'); });
        openEmployeeModal(found || null);
      });
    });
    document.querySelectorAll('[data-unlock-emp]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var uname = btn.getAttribute('data-unlock-emp');
        LMI.withButtonLoading(btn, 'กำลังปลดล็อก...', async function () {
          try {
            await LMI.Api.callGas('unlockUser', { username: uname });
            LMI.toast('ปลดล็อกบัญชี ' + uname + ' เรียบร้อยแล้ว', 'success');
          } catch (err) { LMI.toast(err.message || 'ปลดล็อกไม่สำเร็จ', 'error'); }
        });
      });
    });
  }

  function openLeaveTypeModal(lt) {
    var d = lt || { type_code: '', type_name_th: '', default_quota_days: 5, require_doc_after_days: 0, count_weekends: false, is_active: true, color_hex: '#264336', sort_order: 8 };
    var active = String(d.is_active).toUpperCase() !== 'FALSE';
    var cw = String(d.count_weekends).toUpperCase() === 'TRUE' || d.count_weekends === true;

    var allEmps = LMI.App.state.employees || [];
    var approverCandidates = allEmps.filter(function (x) {
      return String(x.emp_id) !== String(d.emp_id) && (x.role === 'MANAGER' || x.role === 'MD') && String(x.status || 'ACTIVE').toUpperCase() === 'ACTIVE';
    });
    var approverOpts = '<option value="">-- อัตโนมัติตามแผนก (หรือ MD หากเป็น ผจก.) --</option>' +
      approverCandidates.map(function (a) {
        var sel = String(d.approver_emp_id || '') === String(a.emp_id) ? 'selected' : '';
        return '<option value="' + LMI.escHtml(a.emp_id) + '" ' + sel + '>' +
          LMI.escHtml(a.full_name) + ' (' + LMI.escHtml(LMI.CONFIG.ROLES[a.role] || a.role) + ' • ' + LMI.escHtml(a.department || '-') + ')</option>';
      }).join('');

    LMI.openModal(
      (lt ? '✏️ แก้ไขประเภทการลา ' + LMI.escHtml(d.type_code) : '➕ เพิ่มประเภทการลาใหม่'),
      '<form id="ltEditForm" class="space-y-3 text-sm">' +
        '<div class="grid grid-cols-2 gap-3">' +
          '<div><label class="block text-xs font-semibold mb-1">รหัส (อังกฤษตัวใหญ่) *</label><input type="text" id="ltCode" class="lmi-input" value="' + LMI.escHtml(d.type_code) + '" ' + (lt ? 'readonly' : 'required') + ' /></div>' +
          '<div><label class="block text-xs font-semibold mb-1">ชื่อประเภท (ภาษาไทย) *</label><input type="text" id="ltName" class="lmi-input" value="' + LMI.escHtml(d.type_name_th) + '" required /></div>' +
        '</div>' +
        '<div class="grid grid-cols-2 gap-3">' +
          '<div><label class="block text-xs font-semibold mb-1">โควตาวัน/ปี *</label><input type="number" id="ltQuota" class="lmi-input font-mono-num" min="0" max="365" value="' + LMI.escHtml(d.default_quota_days) + '" required /></div>' +
          '<div><label class="block text-xs font-semibold mb-1">บังคับใบรับรองแพทย์เมื่อลา ≥ (วัน)</label><input type="number" id="ltReqDoc" class="lmi-input font-mono-num" min="0" value="' + LMI.escHtml(d.require_doc_after_days || 0) + '" /></div>' +
        '</div>' +
        '<div class="flex flex-wrap gap-4">' +
          '<label class="flex items-center gap-2 text-xs"><input type="checkbox" id="ltActive" ' + (active ? 'checked' : '') + ' class="w-4 h-4" /> เปิดใช้งานประเภทการลานี้</label>' +
          '<label class="flex items-center gap-2 text-xs"><input type="checkbox" id="ltCountWk" ' + (cw ? 'checked' : '') + ' class="w-4 h-4" /> นับรวมวันหยุด (เช่น ลาคลอด)</label>' +
        '</div>' +
        '<div class="flex justify-end gap-2 pt-2"><button type="button" onclick="LMI.closeModal()" class="lmi-btn-secondary">ยกเลิก</button><button type="submit" class="lmi-btn-primary">บันทึก</button></div>' +
      '</form>',
      'max-w-md'
    );

    var ltForm = document.getElementById('ltEditForm');
    ltForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      LMI.withButtonLoading(ltForm, 'กำลังบันทึก...', async function () {
        try {
          await LMI.Api.callGas('saveLeaveType', {
            type_code: document.getElementById('ltCode').value.trim(),
            type_name_th: document.getElementById('ltName').value.trim(),
            default_quota_days: Number(document.getElementById('ltQuota').value),
            require_doc_after_days: Number(document.getElementById('ltReqDoc').value || 0),
            is_active: document.getElementById('ltActive').checked,
            count_weekends: document.getElementById('ltCountWk').checked,
            color_hex: d.color_hex || '#264336',
            sort_order: d.sort_order || 8
          });
          LMI.closeModal();
          LMI.toast('บันทึกประเภทการลาแล้ว', 'success');
          await LMI.App.refreshData(true);
        } catch (err) { LMI.toast(err.message || 'บันทึกไม่สำเร็จ', 'error'); }
      });
    });
  }

  function openEmployeeModal(emp) {
    var d = emp || { emp_id: '', username: '', full_name: '', department: '', position: 'พนักงาน', role: 'EMPLOYEE', is_admin: false, approver_emp_id: '', email: '', status: 'ACTIVE' };
    var depts = [];
    try { depts = JSON.parse((LMI.App.state.settings || {}).departments_json || '[]'); } catch (e) { depts = []; }
    var deptOptions = depts.map(function (dp) {
      return '<option value="' + LMI.escHtml(dp) + '" ' + (d.department === dp ? 'selected' : '') + '>' + LMI.escHtml(dp) + '</option>';
    }).join('');

    var allEmps = LMI.App.state.employees || [];
    var approverCandidates = allEmps.filter(function (x) {
      return String(x.emp_id) !== String(d.emp_id) && (x.role === 'MANAGER' || x.role === 'MD') && String(x.status || 'ACTIVE').toUpperCase() === 'ACTIVE';
    });
    var approverOpts = '<option value="">-- อัตโนมัติตามแผนก (หรือ MD หากเป็น ผจก.) --</option>' +
      approverCandidates.map(function (a) {
        var sel = String(d.approver_emp_id || '') === String(a.emp_id) ? 'selected' : '';
        return '<option value="' + LMI.escHtml(a.emp_id) + '" ' + sel + '>' +
          LMI.escHtml(a.full_name) + ' (' + LMI.escHtml(LMI.CONFIG.ROLES[a.role] || a.role) + ' • ' + LMI.escHtml(a.department || '-') + ')</option>';
      }).join('');

    LMI.openModal(
      (emp ? '✏️ แก้ไขพนักงาน ' + LMI.escHtml(d.emp_id) : '➕ เพิ่มพนักงานใหม่'),
      '<form id="empEditForm" class="space-y-3 text-sm">' +
        '<div class="grid grid-cols-2 gap-3">' +
          '<div><label class="block text-xs font-semibold mb-1">รหัสพนักงาน *</label><input type="text" id="emId" class="lmi-input font-mono-num" value="' + LMI.escHtml(d.emp_id) + '" ' + (emp ? 'readonly' : 'required') + ' /></div>' +
          '<div><label class="block text-xs font-semibold mb-1">Username (ชื่อจริง) *</label><input type="text" id="emUser" class="lmi-input" value="' + LMI.escHtml(d.username) + '" required /></div>' +
        '</div>' +
        '<div><label class="block text-xs font-semibold mb-1">ชื่อ-นามสกุลที่แสดงในระบบ *</label><input type="text" id="emFull" class="lmi-input" value="' + LMI.escHtml(d.full_name) + '" required /></div>' +
        '<div class="grid grid-cols-2 gap-3">' +
          '<div><label class="block text-xs font-semibold mb-1">แผนก</label><select id="emDept" class="lmi-input">' + deptOptions + '</select></div>' +
          '<div><label class="block text-xs font-semibold mb-1">บทบาท (สายอนุมัติ) *</label>' +
            '<select id="emRole" class="lmi-input">' +
              '<option value="EMPLOYEE" ' + (d.role === 'EMPLOYEE' ? 'selected' : '') + '>พนักงาน (ผู้จัดการอนุมัติ)</option>' +
              '<option value="MANAGER" ' + (d.role === 'MANAGER' ? 'selected' : '') + '>ผู้จัดการ (กรรมการผู้จัดการอนุมัติ)</option>' +
              '<option value="MD" ' + (d.role === 'MD' ? 'selected' : '') + '>กรรมการผู้จัดการ (MD)</option>' +
            '</select></div>' +
        '</div>' +
        '<div class="grid grid-cols-2 gap-3">' +
          '<div><label class="block text-xs font-semibold mb-1">ตำแหน่ง</label><input type="text" id="emPos" class="lmi-input" value="' + LMI.escHtml(d.position || '') + '" /></div>' +
          '<div><label class="block text-xs font-semibold mb-1">อีเมลแจ้งเตือน</label><input type="email" id="emEmail" class="lmi-input" value="' + LMI.escHtml(d.email || '') + '" /></div>' +
        '</div>' +
        '<div>' +
          '<label class="block text-xs font-semibold mb-1" for="emApprover">ผู้อนุมัติใบลาโดยตรง (ใช้เมื่อ ผจก. ดูแลหลายแผนก / ข้ามสายงาน)</label>' +
          '<select id="emApprover" class="lmi-input">' + approverOpts + '</select>' +
        '</div>' +
        '<div><label class="block text-xs font-semibold mb-1">รีเซ็ตรหัสผ่านใหม่ (เว้นว่างหากไม่เปลี่ยน)</label><input type="password" id="emResetPw" class="lmi-input" minlength="6" placeholder="อย่างน้อย 6 ตัวอักษร (ถ้าต้องการรีเซ็ต)" /></div>' +
        '<label class="flex items-center gap-2 text-xs"><input type="checkbox" id="emIsAdmin" ' + (d.is_admin ? 'checked' : '') + ' class="w-4 h-4" /> มอบสิทธิ์ผู้ดูแลระบบหลังบ้าน (Admin)</label>' +
        '<div class="flex justify-end gap-2 pt-2"><button type="button" onclick="LMI.closeModal()" class="lmi-btn-secondary">ยกเลิก</button><button type="submit" class="lmi-btn-primary">บันทึกข้อมูลพนักงาน</button></div>' +
      '</form>',
      'max-w-lg'
    );

    var empForm = document.getElementById('empEditForm');
    empForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      LMI.withButtonLoading(empForm, 'กำลังบันทึกพนักงาน...', async function () {
        try {
          await LMI.Api.callGas('saveEmployee', {
            emp_id: document.getElementById('emId').value.trim(),
            username: document.getElementById('emUser').value.trim(),
            full_name: document.getElementById('emFull').value.trim(),
            department: document.getElementById('emDept').value,
            position: document.getElementById('emPos').value.trim(),
            role: document.getElementById('emRole').value,
            approver_emp_id: document.getElementById('emApprover').value,
            email: document.getElementById('emEmail').value.trim(),
            is_admin: document.getElementById('emIsAdmin').checked,
            reset_password: document.getElementById('emResetPw').value.trim(),
            status: 'ACTIVE'
          });
          LMI.closeModal();
          LMI.toast('บันทึกข้อมูลพนักงานเรียบร้อยแล้ว', 'success');
          await LMI.App.refreshData(true);
        } catch (err) { LMI.toast(err.message || 'บันทึกไม่สำเร็จ', 'error'); }
      });
    });
  }

  LMI.AdminView = { render: renderAdminView };
  global.LMI = LMI;
})(window);
