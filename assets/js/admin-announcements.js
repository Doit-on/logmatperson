/**
 * ============================================================================
 * LMI Leave System — Admin Announcements Manager Tab (admin-announcements.js)
 * Allows Admin/MD to publish, edit, toggle, soft-delete announcements & view read receipts
 * ============================================================================
 */
(function (global) {
  'use strict';

  var LMI = global.LMI || {};
  var editingId = '';

  var PRIO_BADGE = {
    URGENT: { label: 'ด่วนมาก', pill: 'pill-error' },
    IMPORTANT: { label: 'สำคัญ', pill: 'pill-butter' },
    INFO: { label: 'ทั่วไป', pill: 'pill-sage' }
  };

  function getDepartments(settings) {
    try {
      var arr = JSON.parse((settings && settings.departments_json) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function render(st) {
    var list = (st && st.adminAnnouncements) || [];
    var depts = getDepartments(st && st.settings);
    var editItem = editingId ? list.find(function (a) { return a.ann_id === editingId; }) : null;
    if (!editItem) editingId = '';

    var deptOpts = '<option value="ALL">ทุกแผนก (พนักงานทั้งบริษัท)</option>' + depts.map(function (dp) {
      var sel = editItem && editItem.target_dept === dp ? 'selected' : '';
      return '<option value="' + LMI.escHtml(dp) + '" ' + sel + '>' + LMI.escHtml(dp) + '</option>';
    }).join('');

    var rowsHtml = list.map(function (a) {
      var pm = PRIO_BADGE[a.priority] || PRIO_BADGE.INFO;
      return (
        '<tr class="border-b border-[var(--outline-soft)] text-sm">' +
          '<td class="py-3 pr-2">' +
            '<div class="flex flex-wrap items-center gap-1.5 mb-0.5">' +
              '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold ' + pm.pill + '">' + LMI.escHtml(pm.label) + '</span>' +
              '<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold ' + (a.is_active ? 'pill-sage' : 'bg-slate-200 text-slate-700') + '">' + (a.is_active ? 'กำลังแสดง' : 'ปิดไว้') + '</span>' +
            '</div>' +
            '<div class="font-bold">' + LMI.escHtml(a.title) + '</div>' +
            '<div class="text-xs text-[var(--muted)] line-clamp-2">' + LMI.escHtml(a.body) + '</div>' +
          '</td>' +
          '<td class="py-3 px-2 text-xs whitespace-nowrap">' +
            '<div>' + LMI.escHtml(a.target_dept === 'ALL' ? 'ทั้งบริษัท' : a.target_dept) + '</div>' +
            '<div class="text-[11px] text-[var(--muted)]">' + LMI.fmtThaiDate(a.publish_date) + (a.expire_date ? ' – ' + LMI.fmtThaiDate(a.expire_date) : '') + '</div>' +
          '</td>' +
          '<td class="py-3 px-2 text-center whitespace-nowrap">' +
            '<button type="button" data-ann-acks="' + LMI.escHtml(a.ann_id) + '" class="lmi-btn-secondary !py-1 !px-2.5 !text-xs font-mono-num">✓ ' + LMI.fmtNum(a.ack_count || 0, 0) + ' คน</button>' +
          '</td>' +
          '<td class="py-3 pl-2 text-right whitespace-nowrap">' +
            '<div class="inline-flex flex-wrap justify-end gap-1">' +
              '<button type="button" data-ann-edit="' + LMI.escHtml(a.ann_id) + '" class="lmi-btn-secondary !px-2.5 !text-xs">แก้ไข</button>' +
              '<button type="button" data-ann-toggle="' + LMI.escHtml(a.ann_id) + '" class="lmi-btn-secondary !px-2.5 !text-xs">' + (a.is_active ? 'ปิด' : 'เปิด') + '</button>' +
              '<button type="button" data-ann-del="' + LMI.escHtml(a.ann_id) + '" class="lmi-btn-danger !px-2.5 !text-xs">ลบ</button>' +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    return (
      '<div class="grid grid-cols-1 lg:grid-cols-12 gap-4">' +
        '<form id="adminAnnForm" class="lg:col-span-5 lmi-card p-5 space-y-3 h-fit">' +
          '<div class="flex items-center justify-between gap-2">' +
            '<h3 class="text-base font-bold m-0">' + (editItem ? '✏️ แก้ไขประกาศ ' + LMI.escHtml(editItem.ann_id) : '📢 สร้างประกาศแจ้งข่าวใหม่') + '</h3>' +
            (editItem ? '<button type="button" id="annCancelEditBtn" class="lmi-btn-secondary !px-2.5 !text-xs">ยกเลิกแก้ไข</button>' : '') +
          '</div>' +
          '<p class="text-xs text-[var(--muted)] m-0">ประกาศที่เปิดใช้งานจะเด้ง Popup ทันทีเมื่อพนักงานเข้าสู่ระบบ และเก็บไว้ในกระดิ่ง 🔔 ให้อ่านย้อนหลังได้</p>' +
          '<div><label class="block text-xs font-semibold mb-1" for="annTitleInp">หัวข้อประกาศ *</label>' +
          '<input type="text" id="annTitleInp" class="lmi-input" maxlength="140" placeholder="เช่น แจ้งวันหยุดพิเศษ / นโยบายการลาปี 2570" value="' + LMI.escHtml(editItem ? editItem.title : '') + '" required /></div>' +
          '<div><label class="block text-xs font-semibold mb-1" for="annBodyInp">รายละเอียดประกาศ *</label>' +
          '<textarea id="annBodyInp" rows="4" class="lmi-input" maxlength="1500" placeholder="พิมพ์ข้อความสั้นๆ ที่ต้องการแจ้งพนักงาน..." required>' + LMI.escHtml(editItem ? editItem.body : '') + '</textarea></div>' +
          '<div class="grid grid-cols-2 gap-3">' +
            '<div><label class="block text-xs font-semibold mb-1" for="annPrioSel">ระดับความสำคัญ</label>' +
              '<select id="annPrioSel" class="lmi-input">' +
                '<option value="INFO" ' + (editItem && editItem.priority === 'INFO' ? 'selected' : '') + '>🟢 ประกาศทั่วไป</option>' +
                '<option value="IMPORTANT" ' + (editItem && editItem.priority === 'IMPORTANT' ? 'selected' : '') + '>🟠 สำคัญ</option>' +
                '<option value="URGENT" ' + (editItem && editItem.priority === 'URGENT' ? 'selected' : '') + '>🔴 ด่วนมาก</option>' +
              '</select></div>' +
            '<div><label class="block text-xs font-semibold mb-1" for="annExpireInp">แสดงถึงวันที่ (ไม่บังคับ)</label>' +
              '<input type="date" id="annExpireInp" class="lmi-input" value="' + LMI.escHtml(editItem ? editItem.expire_date : '') + '" /></div>' +
          '</div>' +
          '<div><label class="block text-xs font-semibold mb-1" for="annTargetDeptSel">กลุ่มเป้าหมาย</label>' +
            '<select id="annTargetDeptSel" class="lmi-input">' + deptOpts + '</select></div>' +
          '<button type="submit" class="lmi-btn-primary w-full">' + (editItem ? 'บันทึกการแก้ไขประกาศ' : 'เผยแพร่ประกาศแจ้งข่าว') + '</button>' +
        '</form>' +

        '<div class="lg:col-span-7 lmi-card p-5 space-y-3 overflow-x-auto">' +
          '<h3 class="text-base font-bold m-0">ต้นฉบับประกาศทั้งหมดของ Admin (' + list.length + ' รายการ)</h3>' +
          '<p class="text-xs text-[var(--muted)] m-0">พนักงานลบประกาศได้เฉพาะกล่องของตัวเองเท่านั้น ต้นฉบับในตารางนี้จะยังคงอยู่จนกว่าผู้ดูแลระบบจะปิดหรือลบ</p>' +
          (list.length === 0
            ? '<div class="p-8 text-center rounded-xl bg-[var(--sidebar)] text-sm text-[var(--muted)]">ยังไม่มีประกาศแจ้งข่าว — สร้างประกาศแรกจากแบบฟอร์มด้านซ้ายได้เลย</div>'
            : '<table class="w-full text-left border-collapse">' +
                '<thead><tr class="border-b border-[var(--outline)] text-xs text-[var(--muted)]">' +
                  '<th class="py-2 pr-2">หัวข้อ / สถานะ</th><th class="py-2 px-2">กลุ่ม / วันที่</th><th class="py-2 px-2 text-center">รับทราบแล้ว</th><th class="py-2 pl-2 text-right">จัดการ</th>' +
                '</tr></thead><tbody>' + rowsHtml + '</tbody></table>') +
        '</div>' +
      '</div>'
    );
  }

  function openAckListModal(item) {
    var acks = item.ack_list || [];
    var rows = acks.length
      ? acks.map(function (a) {
          return '<tr class="border-b border-[var(--outline-soft)] text-xs">' +
            '<td class="py-2 pr-2 font-mono-num">' + LMI.escHtml(a.emp_id) + '</td>' +
            '<td class="py-2 px-2 font-semibold">' + LMI.escHtml(a.emp_name) + '</td>' +
            '<td class="py-2 pl-2 text-right font-mono-num text-[var(--muted)]">' + LMI.escHtml(String(a.acked_at || '').replace('T', ' ').slice(0, 16)) + '</td>' +
          '</tr>';
        }).join('')
      : '<tr><td colspan="3" class="p-6 text-center text-xs text-[var(--muted)]">ยังไม่มีพนักงานกดรับทราบประกาศนี้</td></tr>';

    LMI.openModal(
      '✓ รายชื่อผู้กดรับทราบประกาศ (' + acks.length + ' คน)',
      '<div class="space-y-3">' +
        '<div class="p-3 rounded-xl bg-[var(--sidebar)] text-sm font-bold">' + LMI.escHtml(item.title) + '</div>' +
        '<div class="overflow-x-auto"><table class="w-full text-left border-collapse">' +
          '<thead><tr class="border-b border-[var(--outline)] text-xs text-[var(--muted)]"><th class="py-1.5">รหัส</th><th>ชื่อ-นามสกุล</th><th class="text-right">เวลากดรับทราบ</th></tr></thead>' +
          '<tbody>' + rows + '</tbody></table></div>' +
      '</div>',
      'max-w-lg'
    );
  }

  function bind(rerenderFn) {
    var list = (LMI.App.state && LMI.App.state.adminAnnouncements) || [];

    var cancelBtn = document.getElementById('annCancelEditBtn');
    if (cancelBtn) cancelBtn.addEventListener('click', function () { editingId = ''; if (rerenderFn) rerenderFn(); });

    var form = document.getElementById('adminAnnForm');
    if (form) {
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        LMI.withButtonLoading(form, 'กำลังบันทึกประกาศ...', async function () {
          try {
            await LMI.Api.callGas('saveAnnouncement', {
              ann_id: editingId || undefined,
              title: document.getElementById('annTitleInp').value.trim(),
              body: document.getElementById('annBodyInp').value.trim(),
              priority: document.getElementById('annPrioSel').value,
              target_dept: document.getElementById('annTargetDeptSel').value,
              expire_date: document.getElementById('annExpireInp').value,
              is_active: true
            });
            editingId = '';
            LMI.toast('เผยแพร่ประกาศแจ้งข่าวเรียบร้อยแล้ว', 'success');
            await LMI.App.refreshData(true);
          } catch (err) { LMI.toast(err.message || 'บันทึกประกาศไม่สำเร็จ', 'error'); }
        });
      });
    }

    document.querySelectorAll('[data-ann-acks]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var found = list.find(function (a) { return a.ann_id === btn.getAttribute('data-ann-acks'); });
        if (found) openAckListModal(found);
      });
    });

    document.querySelectorAll('[data-ann-edit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        editingId = btn.getAttribute('data-ann-edit');
        if (rerenderFn) rerenderFn();
      });
    });

    document.querySelectorAll('[data-ann-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var found = list.find(function (a) { return a.ann_id === btn.getAttribute('data-ann-toggle'); });
        if (!found) return;
        LMI.withButtonLoading(btn, 'กำลังปรับ...', async function () {
          try {
            await LMI.Api.callGas('saveAnnouncement', {
              ann_id: found.ann_id,
              title: found.title,
              body: found.body,
              priority: found.priority,
              target_dept: found.target_dept,
              expire_date: found.expire_date,
              is_active: !found.is_active
            });
            LMI.toast(found.is_active ? 'ปิดการแสดงประกาศแล้ว' : 'เปิดการแสดงประกาศแล้ว', 'success');
            await LMI.App.refreshData(true);
          } catch (err) { LMI.toast(err.message || 'ดำเนินการไม่สำเร็จ', 'error'); }
        });
      });
    });

    document.querySelectorAll('[data-ann-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-ann-del');
        if (!confirm('ยืนยันลบประกาศต้นฉบับ ' + id + ' (Soft-Delete)?\nประกาศนี้จะหยุดแสดงกับพนักงานทุกคนทันที')) return;
        LMI.withButtonLoading(btn, 'กำลังลบ...', async function () {
          try {
            await LMI.Api.callGas('saveAnnouncement', { ann_id: id, is_deleted: true });
            LMI.toast('ลบประกาศเรียบร้อยแล้ว', 'success');
            await LMI.App.refreshData(true);
          } catch (err) { LMI.toast(err.message || 'ลบไม่สำเร็จ', 'error'); }
        });
      });
    });
  }

  LMI.AdminAnnouncements = { render: render, bind: bind };
  global.LMI = LMI;
})(window);
