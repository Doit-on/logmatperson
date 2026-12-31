/**
 * ============================================================================
 * LMI Leave System — Announcement Popup & Personal Bell Inbox (announcements.js)
 * Features:
 *   - Auto-popup on login for unread/unacknowledged Admin announcements
 *   - Bell button badge showing unread count; click to re-read anytime
 *   - Per-user delete ("ลบออกจากกล่องของฉัน") without ever affecting Admin's copy
 * ============================================================================
 */
(function (global) {
  'use strict';

  var LMI = global.LMI || {};
  var popupCheckedForSession = false;

  var PRIORITY_META = {
    URGENT: { label: 'ด่วนมาก', pill: 'pill-error', icon: 'campaign' },
    IMPORTANT: { label: 'สำคัญ', pill: 'pill-butter', icon: 'priority_high' },
    INFO: { label: 'ประกาศทั่วไป', pill: 'pill-sage', icon: 'info' }
  };

  function getInboxList() {
    return (LMI.App && LMI.App.state && LMI.App.state.announcements) || [];
  }

  function getUnreadList() {
    return getInboxList().filter(function (a) { return !a.acked; });
  }

  function formatBodyHtml(text) {
    return LMI.escHtml(String(text || '')).replace(/\n/g, '<br/>');
  }

  function updateBellBadge() {
    var badge = document.getElementById('announcementBellBadge');
    var btn = document.getElementById('announcementBellBtn');
    if (!badge || !btn) return;
    var unread = getUnreadList().length;
    if (unread > 0) {
      badge.textContent = unread > 99 ? '99+' : String(unread);
      badge.classList.remove('hidden');
      btn.setAttribute('aria-label', 'กล่องประกาศแจ้งข่าว (ยังไม่ได้รับทราบ ' + unread + ' รายการ)');
    } else {
      badge.textContent = '0';
      badge.classList.add('hidden');
      btn.setAttribute('aria-label', 'กล่องประกาศแจ้งข่าว');
    }
  }

  function resetSessionFlag() {
    popupCheckedForSession = false;
  }

  function checkAndShowPopup(force) {
    updateBellBadge();
    if (!force && popupCheckedForSession) return;
    var unread = getUnreadList();
    if (!unread.length) return;
    // Do not interrupt another open modal
    var root = document.getElementById('modalRoot');
    if (!force && root && root.innerHTML.trim() !== '') return;
    popupCheckedForSession = true;
    showUnreadPopupAt(0);
  }

  function showUnreadPopupAt(idx) {
    var unread = getUnreadList();
    if (!unread.length) {
      LMI.closeModal();
      updateBellBadge();
      return;
    }
    var item = unread[idx] || unread[0];
    var pMeta = PRIORITY_META[item.priority] || PRIORITY_META.INFO;
    var countTag = unread.length > 1 ? (' (' + (idx + 1) + '/' + unread.length + ')') : '';

    LMI.openModal(
      '<span class="inline-flex items-center gap-2">' +
        '<span class="material-symbols-outlined text-xl" style="color:var(--primary)">' + pMeta.icon + '</span>' +
        '<span>ประกาศแจ้งข่าวจากผู้ดูแลระบบ' + countTag + '</span>' +
      '</span>',
      '<div class="space-y-4">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<span class="px-2.5 py-1 rounded-full text-xs font-bold ' + pMeta.pill + '">' + LMI.escHtml(pMeta.label) + '</span>' +
          '<span class="text-xs text-[var(--muted)]">ประกาศเมื่อ ' + LMI.fmtThaiDate(item.publish_date) + ' • โดย ' + LMI.escHtml(item.created_by) + '</span>' +
        '</div>' +
        '<div class="p-4 rounded-2xl bg-[var(--sidebar)] border border-[var(--outline-soft)] space-y-2">' +
          '<h4 class="text-base font-bold m-0">' + LMI.escHtml(item.title) + '</h4>' +
          '<div class="text-sm leading-relaxed">' + formatBodyHtml(item.body) + '</div>' +
          (item.expire_date ? '<div class="text-[11px] text-[var(--muted)] pt-1">แสดงผลถึงวันที่ ' + LMI.fmtThaiDate(item.expire_date) + '</div>' : '') +
        '</div>' +
        '<p class="text-[11px] text-[var(--muted)] m-0">💡 หลังกดรับทราบ คุณสามารถกลับมาอ่านประกาศนี้ซ้ำได้ทุกเมื่อที่ปุ่ม <strong>กระดิ่งแจ้งเตือน</strong> ด้านบน</p>' +
        '<div class="flex flex-wrap items-center justify-end gap-2 pt-1">' +
          (unread.length > 1 ? '<button type="button" id="annPopupSkipBtn" class="lmi-btn-secondary !text-xs">ปิดไว้ก่อน</button>' : '') +
          '<button type="button" id="annPopupAckBtn" class="lmi-btn-primary">' +
            '<span class="material-symbols-outlined text-lg">check_circle</span><span>รับทราบแล้ว</span>' +
          '</button>' +
        '</div>' +
      '</div>',
      'max-w-lg'
    );

    var skipBtn = document.getElementById('annPopupSkipBtn');
    if (skipBtn) skipBtn.addEventListener('click', LMI.closeModal);

    var ackBtn = document.getElementById('annPopupAckBtn');
    if (ackBtn) {
      ackBtn.addEventListener('click', function () {
        LMI.withButtonLoading(ackBtn, 'กำลังบันทึกรับทราบ...', async function () {
          try {
            await LMI.Api.callGas('announcementUserAction', { ann_id: item.ann_id, mode: 'ACK' });
            item.acked = true;
            item.acked_at = new Date().toISOString();
            updateBellBadge();
            var remaining = getUnreadList();
            if (remaining.length > 0) {
              showUnreadPopupAt(0);
            } else {
              LMI.closeModal();
              LMI.toast('บันทึกรับทราบประกาศเรียบร้อยแล้ว', 'success');
            }
          } catch (err) {
            LMI.toast(err.message || 'ไม่สามารถบันทึกรับทราบได้', 'error');
          }
        });
      });
    }
  }

  function openBellModal() {
    var list = getInboxList();
    var readCount = list.filter(function (a) { return a.acked; }).length;

    var cardsHtml = list.length
      ? list.map(function (a) {
          var pMeta = PRIORITY_META[a.priority] || PRIORITY_META.INFO;
          var unreadRing = !a.acked ? 'border-l-4 border-l-[var(--primary)]' : 'opacity-90';
          return (
            '<div class="p-4 rounded-2xl bg-[var(--sidebar)] border border-[var(--outline-soft)] space-y-2 ' + unreadRing + '">' +
              '<div class="flex flex-wrap items-center justify-between gap-2">' +
                '<div class="flex flex-wrap items-center gap-1.5">' +
                  '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold ' + pMeta.pill + '">' + LMI.escHtml(pMeta.label) + '</span>' +
                  (!a.acked
                    ? '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[var(--primary)] text-white">ใหม่ • ยังไม่ได้รับทราบ</span>'
                    : '<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold pill-sage">✓ รับทราบแล้ว</span>') +
                '</div>' +
                '<span class="text-[11px] text-[var(--muted)]">' + LMI.fmtThaiDate(a.publish_date) + '</span>' +
              '</div>' +
              '<div class="font-bold text-sm">' + LMI.escHtml(a.title) + '</div>' +
              '<div class="text-xs leading-relaxed">' + formatBodyHtml(a.body) + '</div>' +
              '<div class="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--outline-soft)]">' +
                '<span class="text-[11px] text-[var(--muted)]">โดย: ' + LMI.escHtml(a.created_by) +
                  (a.target_dept && a.target_dept !== 'ALL' ? ' • เฉพาะแผนก ' + LMI.escHtml(a.target_dept) : ' • ทุกแผนก') + '</span>' +
                '<div class="flex items-center gap-1.5">' +
                  (!a.acked
                    ? '<button type="button" data-bell-ack="' + LMI.escHtml(a.ann_id) + '" class="lmi-btn-primary !py-1 !px-3 !text-xs">รับทราบแล้ว</button>'
                    : '') +
                  '<button type="button" data-bell-del="' + LMI.escHtml(a.ann_id) + '" class="lmi-btn-danger !py-1 !px-2.5 !text-xs">ลบออกจากกล่องของฉัน</button>' +
                '</div>' +
              '</div>' +
            '</div>'
          );
        }).join('')
      : '<div class="p-8 text-center rounded-2xl bg-[var(--sidebar)] text-sm text-[var(--muted)]">ยังไม่มีประกาศแจ้งข่าวในกล่องของคุณ</div>';

    LMI.openModal(
      '<span class="inline-flex items-center gap-2"><span class="material-symbols-outlined">notifications</span><span>กล่องประกาศแจ้งข่าวของฉัน (' + list.length + ')</span></span>',
      '<div class="space-y-3">' +
        '<div class="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">' +
          '<span>การลบจะลบเฉพาะในกล่องของคุณเท่านั้น ไม่มีผลต่อต้นฉบับของผู้ดูแลระบบ</span>' +
          (readCount > 0
            ? '<button type="button" id="bellDismissReadBtn" class="lmi-btn-secondary !py-1 !px-3 !text-xs">ล้างที่รับทราบแล้วทั้งหมด (' + readCount + ')</button>'
            : '') +
        '</div>' +
        '<div class="space-y-2.5 max-h-[60vh] overflow-y-auto pr-1">' + cardsHtml + '</div>' +
      '</div>',
      'max-w-2xl'
    );

    document.querySelectorAll('[data-bell-ack]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-bell-ack');
        LMI.withButtonLoading(btn, 'กำลังบันทึก...', async function () {
          try {
            await LMI.Api.callGas('announcementUserAction', { ann_id: id, mode: 'ACK' });
            var found = getInboxList().find(function (x) { return x.ann_id === id; });
            if (found) { found.acked = true; found.acked_at = new Date().toISOString(); }
            updateBellBadge();
            openBellModal();
            LMI.toast('บันทึกรับทราบประกาศแล้ว', 'success');
          } catch (err) { LMI.toast(err.message || 'ดำเนินการไม่สำเร็จ', 'error'); }
        });
      });
    });

    document.querySelectorAll('[data-bell-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-bell-del');
        var listNow = getInboxList();
        var target = listNow.find(function (x) { return x.ann_id === id; });
        if (!target) return;
        var prevList = listNow.slice();
        LMI.App.state.announcements = listNow.filter(function (x) { return x.ann_id !== id; });
        updateBellBadge();
        openBellModal();

        LMI.toast('ลบประกาศออกจากกล่องของคุณแล้ว', 'info', {
          type: 'undo-bar',
          message: 'ต้นฉบับของผู้ดูแลระบบยังคงอยู่ปกติ (กดเลิกทำได้ภายใน 5 วินาที)',
          duration: 5000,
          onUndo: function () {
            LMI.App.state.announcements = prevList;
            updateBellBadge();
            if (document.getElementById('modalRoot').innerHTML.trim() !== '') openBellModal();
            LMI.toast('กู้คืนประกาศกลับเข้ากล่องของคุณแล้ว', 'success');
          },
          onExpire: async function () {
            try {
              await LMI.Api.callGas('announcementUserAction', { ann_id: id, mode: 'DISMISS' });
            } catch (err) {
              LMI.App.state.announcements = prevList;
              updateBellBadge();
              LMI.toast(err.message || 'ลบประกาศไม่สำเร็จ ระบบคืนรายการให้แล้ว', 'error');
            }
          }
        });
      });
    });

    var clrBtn = document.getElementById('bellDismissReadBtn');
    if (clrBtn) {
      clrBtn.addEventListener('click', function () {
        var prevList = getInboxList().slice();
        var removedCount = prevList.filter(function (x) { return x.acked; }).length;
        if (!removedCount) return;
        LMI.App.state.announcements = prevList.filter(function (x) { return !x.acked; });
        updateBellBadge();
        openBellModal();

        LMI.toast('ล้างประกาศที่รับทราบแล้ว ' + removedCount + ' รายการ', 'info', {
          type: 'undo-bar',
          message: 'กด "เลิกทำ" ภายใน 5 วินาทีหากต้องการนำกลับมา',
          duration: 5000,
          onUndo: function () {
            LMI.App.state.announcements = prevList;
            updateBellBadge();
            if (document.getElementById('modalRoot').innerHTML.trim() !== '') openBellModal();
            LMI.toast('กู้คืนประกาศที่รับทราบแล้วเรียบร้อย', 'success');
          },
          onExpire: async function () {
            try {
              await LMI.Api.callGas('announcementUserAction', { mode: 'DISMISS_READ' });
            } catch (err) {
              LMI.App.state.announcements = prevList;
              updateBellBadge();
              LMI.toast(err.message || 'ล้างประกาศไม่สำเร็จ ระบบคืนรายการให้แล้ว', 'error');
            }
          }
        });
      });
    }
  }

  LMI.Announcements = {
    updateBellBadge: updateBellBadge,
    resetSessionFlag: resetSessionFlag,
    checkAndShowPopup: checkAndShowPopup,
    openBellModal: openBellModal
  };

  global.LMI = LMI;
})(window);
