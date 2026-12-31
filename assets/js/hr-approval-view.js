/**
 * ============================================================================
 * LMI Leave System — Approval, HR Management, A4 PDF, Excel (.xlsx) & CSV BOM
 * 1-Step Hierarchy: EMPLOYEE -> MANAGER (or MD) | MANAGER -> MD ONLY
 * ============================================================================
 */
(function (global) {
  'use strict';

  var LMI = global.LMI || {};
  var filterState = { search: '', department: 'ALL', status: 'ALL' };

  function isInManagerScope(req, actor) {
    if (!actor || actor.role !== 'MANAGER') return false;
    var actorId = String(actor.emp_id || '').trim();
    if (String(req.approver_emp_id || '').trim() === actorId) return true;
    var empRec = (LMI.App.state.employees || []).find(function (e) { return String(e.emp_id) === String(req.emp_id); });
    if (empRec && String(empRec.approver_emp_id || '').trim() === actorId) return true;
    return Boolean(req.department && actor.department && String(req.department).trim() === String(actor.department).trim());
  }

  function canCurrentUserDecide(req, actor) {
    if (!actor || !req) return false;
    var st = String(req.status || '').toUpperCase();
    if (st !== 'PENDING' && st !== 'CANCEL_REQUESTED') return false;
    var isSelf = String(req.emp_id) === String(actor.emp_id);
    var empRole = String(req.emp_role || 'EMPLOYEE').toUpperCase();
    if (empRole === 'EMPLOYEE') {
      if (actor.role === 'MD' || actor.is_admin) return !isSelf;
      if (actor.role === 'MANAGER') return !isSelf && isInManagerScope(req, actor);
      return false;
    }
    if (empRole === 'MANAGER') return !isSelf && actor.role === 'MD';
    if (empRole === 'MD') return actor.role === 'MD' || actor.is_admin;
    return false;
  }

  function countActionablePending() {
    var st = (LMI.App && LMI.App.state) || {};
    var actor = st.user || null;
    if (!actor) return 0;
    return (st.requests || []).filter(function (r) { return canCurrentUserDecide(r, actor); }).length;
  }

  function getFilteredRequests() {
    var actor = (LMI.App && LMI.App.state && LMI.App.state.user) || {};
    var list = (LMI.App.state.requests || []).slice();
    return list.filter(function (r) {
      if (filterState.department !== 'ALL' && r.department !== filterState.department) return false;
      var stCode = String(r.status || '').toUpperCase();
      if (filterState.status === 'ACTIONABLE') { if (!canCurrentUserDecide(r, actor)) return false; }
      else if (filterState.status === 'WAIT_ALL') { if (stCode !== 'PENDING' && stCode !== 'CANCEL_REQUESTED') return false; }
      else if (filterState.status !== 'ALL' && stCode !== filterState.status) return false;
      if (filterState.search) {
        var q = filterState.search.toLowerCase();
        var hay = (r.request_id + ' ' + r.emp_id + ' ' + r.emp_name + ' ' + r.department + ' ' + r.leave_type_name + ' ' + r.reason).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    }).sort(function (a, b) {
      return String(b.created_at || '').localeCompare(String(a.created_at || ''));
    });
  }

  function renderHrView(container) {
    var st = LMI.App.state;
    var actor = st.user || {};
    var filtered = getFilteredRequests();
    var depts = [];
    (st.employees || []).forEach(function (e) {
      if (e.department && depts.indexOf(e.department) === -1) depts.push(e.department);
    });

    var deptOpts = '<option value="ALL">ทุกแผนก</option>' + depts.map(function (d) {
      return '<option value="' + LMI.escHtml(d) + '" ' + (filterState.department === d ? 'selected' : '') + '>' + LMI.escHtml(d) + '</option>';
    }).join('');

    var rowsHtml = filtered.map(function (r) {
      var meta = LMI.CONFIG.STATUS_META[r.status] || { label: r.status, pill: 'pill-butter' };
      var allowDecide = canCurrentUserDecide(r, actor);
      var targetRoleTh = r.emp_role === 'MD'
        ? 'แจ้งเพื่อทราบ (MD)'
        : (r.emp_role === 'MANAGER' ? 'กรรมการผู้จัดการ (MD)' : 'ผู้จัดการ');
      var isWaiting = r.status === 'PENDING' || r.status === 'CANCEL_REQUESTED';
      var isSelfReq = String(r.emp_id) === String(actor.emp_id);
      var lockBadgeHtml = '';
      if (!allowDecide && isWaiting) {
        if (isSelfReq) {
          lockBadgeHtml = '<span class="px-2 py-1 rounded-lg text-[11px] font-semibold bg-[var(--sidebar)] text-[var(--muted)] border border-[var(--outline-soft)]">🔒 อนุมัติตนเองไม่ได้</span>';
        } else if (r.emp_role === 'MANAGER') {
          lockBadgeHtml = '<span class="px-2 py-1 rounded-lg text-[11px] font-semibold pill-butter" title="ใบลาของผู้จัดการต้องใช้บัญชีกรรมการผู้จัดการ (MD) อนุมัติ">🔒 เฉพาะ MD อนุมัติ</span>';
        } else {
          lockBadgeHtml = '<span class="px-2 py-1 rounded-lg text-[11px] font-semibold bg-[var(--sidebar)] text-[var(--muted)] border border-[var(--outline-soft)]">🔒 ไม่มีสิทธิ์อนุมัติ</span>';
        }
      }
      var durLabel = LMI.CONFIG.DURATION_LABELS[r.duration_mode] || 'เต็มวัน';
      if (r.duration_mode === 'HOURS') durLabel += ' (' + LMI.fmtNum(r.hours_count) + ' ชม.)';

      return (
        '<tr class="border-b border-[var(--outline-soft)] text-sm">' +
          '<td class="py-3 pr-2">' +
            '<div class="font-mono-num text-xs font-bold">' + LMI.escHtml(r.request_id) + '</div>' +
            '<div class="text-[11px] text-[var(--muted)]">' + (r.emp_role === 'MD' ? 'รูปแบบ: ' : 'ผู้อนุมัติ: ') + LMI.escHtml(targetRoleTh) + '</div>' +
          '</td>' +
          '<td class="py-3 px-2">' +
            '<div class="font-semibold">' + LMI.escHtml(r.emp_name) + '</div>' +
            '<div class="text-xs text-[var(--muted)]">' + LMI.escHtml(r.department) + ' • ' + LMI.escHtml(LMI.CONFIG.ROLES[r.emp_role] || r.emp_role) + '</div>' +
          '</td>' +
          '<td class="py-3 px-2">' +
            '<div class="font-semibold">' + LMI.escHtml(r.leave_type_name) + '</div>' +
            '<div class="text-xs text-[var(--muted)]">' + LMI.escHtml(durLabel) + '</div>' +
          '</td>' +
          '<td class="py-3 px-2 whitespace-nowrap text-xs">' +
            LMI.fmtThaiDate(r.start_date) + (r.end_date !== r.start_date ? '<br/>ถึง ' + LMI.fmtThaiDate(r.end_date) : '') +
          '</td>' +
          '<td class="py-3 px-2 text-right font-mono-num font-bold">' + LMI.fmtNum(r.total_days) + '</td>' +
          '<td class="py-3 px-2 max-w-[200px]">' +
            '<div class="text-xs line-clamp-2">' + LMI.escHtml(r.reason || '-') + '</div>' +
            (r.attachment_url || r.attachment_file_id
              ? '<button type="button" data-view-att="' + LMI.escHtml(r.attachment_file_id || r.attachment_url) + '" data-att-title="เอกสารแนบ — ' + LMI.escHtml(r.request_id) + '" class="text-xs underline text-emerald-700 font-semibold !min-h-[32px] px-1">📎 ดูเอกสารแนบ</button>'
              : '') +
          '</td>' +
          '<td class="py-3 px-2">' +
            '<span class="px-2.5 py-1 rounded-full text-xs font-semibold ' + meta.pill + '">' + LMI.escHtml(meta.label) + '</span>' +
            (r.approver_name ? '<div class="text-[11px] text-[var(--muted)] mt-0.5">โดย: ' + LMI.escHtml(r.approver_name) + '</div>' : '') +
          '</td>' +
          '<td class="py-3 pl-2 text-right whitespace-nowrap">' +
            '<div class="inline-flex flex-wrap items-center justify-end gap-1">' +
              (allowDecide
                ? '<button type="button" data-decide-req="' + LMI.escHtml(r.request_id) + '" class="lmi-btn-primary !px-2.5 !text-xs">พิจารณาอนุมัติ</button>'
                : lockBadgeHtml) +
              '<button type="button" data-a4-req="' + LMI.escHtml(r.request_id) + '" class="lmi-btn-secondary !px-2.5 !text-xs">พิมพ์ A4</button>' +
              ((actor.is_admin || actor.role === 'MD' || actor.role === 'MANAGER')
                ? '<button type="button" data-softdel-req="' + LMI.escHtml(r.request_id) + '" class="lmi-btn-danger !px-2.5 !text-xs" aria-label="ลบรายการ">ลบ</button>'
                : '') +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    var scopeLabel = (actor.role === 'MD' || actor.role === 'ADMIN' || actor.is_admin)
      ? 'สายอนุมัติ 1 ขั้นตอน: พนักงาน → ผู้จัดการแผนก | ผู้จัดการ → กรรมการผู้จัดการ (มุมมองภาพรวมทุกแผนก)'
      : 'มุมมองผู้จัดการ: แสดงและอนุมัติเฉพาะพนักงานในแผนก "' + LMI.escHtml(actor.department || '-') + '" และสายงานที่คุณดูแล';

    var allReqs = st.requests || [];
    var cntActionable = allReqs.filter(function (r) { return canCurrentUserDecide(r, actor); }).length;
    var cntWaitAll = allReqs.filter(function (r) { var c = String(r.status).toUpperCase(); return c === 'PENDING' || c === 'CANCEL_REQUESTED'; }).length;
    var cntApproved = allReqs.filter(function (r) { return String(r.status).toUpperCase() === 'APPROVED'; }).length;
    var cntRejected = allReqs.filter(function (r) { return String(r.status).toUpperCase() === 'REJECTED'; }).length;
    var pillBtn = function (val, label, count) {
      return '<button type="button" data-hr-pill="' + val + '" class="hr-pill-btn ' + (filterState.status === val ? 'active' : '') + '">' +
        '<span>' + label + '</span><span class="font-mono-num text-xs opacity-85">(' + LMI.fmtNum(count, 0) + ')</span></button>';
    };

    container.innerHTML =
      '<div class="space-y-4">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div><h2 class="text-xl font-bold m-0">ส่วนงานอนุมัติและฝ่ายบุคคล (HR)</h2>' +
          '<p class="text-xs text-[var(--muted)] m-0">' + scopeLabel + '</p></div>' +
          '<div class="flex flex-wrap gap-2">' +
            '<button type="button" id="exportXlsxBtn" class="lmi-btn-secondary !text-xs"><span class="material-symbols-outlined text-base">table_view</span><span>ส่งออก Excel (.xlsx)</span></button>' +
            '<button type="button" id="exportCsvBtn" class="lmi-btn-secondary !text-xs"><span class="material-symbols-outlined text-base">csv</span><span>ส่งออก CSV (Thai BOM)</span></button>' +
          '</div>' +
        '</div>' +
        '<div class="flex flex-wrap items-center gap-2" role="group" aria-label="ตัวกรองด่วนตามสถานะ">' +
          pillBtn('ACTIONABLE', 'รอฉันอนุมัติ', cntActionable) +
          pillBtn('WAIT_ALL', 'รออนุมัติทั้งหมด', cntWaitAll) +
          pillBtn('APPROVED', 'อนุมัติแล้ว', cntApproved) +
          pillBtn('REJECTED', 'ไม่อนุมัติ', cntRejected) +
          pillBtn('ALL', 'ทั้งหมด', allReqs.length) +
        '</div>' +
        '<div class="lmi-card p-4 grid grid-cols-1 md:grid-cols-3 gap-3">' +
          '<input type="text" id="hrSearchInput" class="lmi-input" placeholder="ค้นหาชื่อพนักงาน, รหัส, เลขที่ใบลา, เหตุผล..." value="' + LMI.escHtml(filterState.search) + '" />' +
          '<select id="hrDeptSelect" class="lmi-input">' + deptOpts + '</select>' +
          '<select id="hrStatusSelect" class="lmi-input">' +
            '<option value="ALL" ' + (filterState.status === 'ALL' ? 'selected' : '') + '>ทุกสถานะ</option>' +
            '<option value="ACTIONABLE" ' + (filterState.status === 'ACTIONABLE' ? 'selected' : '') + '>รอฉันอนุมัติ</option>' +
            '<option value="WAIT_ALL" ' + (filterState.status === 'WAIT_ALL' ? 'selected' : '') + '>รออนุมัติทั้งหมด</option>' +
            '<option value="PENDING" ' + (filterState.status === 'PENDING' ? 'selected' : '') + '>รออนุมัติ</option>' +
            '<option value="CANCEL_REQUESTED" ' + (filterState.status === 'CANCEL_REQUESTED' ? 'selected' : '') + '>รออนุมัติยกเลิก</option>' +
            '<option value="APPROVED" ' + (filterState.status === 'APPROVED' ? 'selected' : '') + '>อนุมัติแล้ว</option>' +
            '<option value="REJECTED" ' + (filterState.status === 'REJECTED' ? 'selected' : '') + '>ไม่อนุมัติ</option>' +
          '</select>' +
        '</div>' +

        '<div class="lmi-card p-4 overflow-x-auto">' +
          (filtered.length === 0
            ? '<div class="p-8 text-center text-sm text-[var(--muted)]">ไม่พบรายการใบลาตามเงื่อนไขที่กรอง</div>'
            : '<table class="w-full text-left border-collapse">' +
                '<thead><tr class="border-b border-[var(--outline)] text-xs text-[var(--muted)]">' +
                  '<th class="py-2 pr-2">เลขที่ใบลา</th><th class="py-2 px-2">พนักงาน</th><th class="py-2 px-2">ประเภท</th>' +
                  '<th class="py-2 px-2">วันที่ลา</th><th class="py-2 px-2 text-right">วันสุทธิ</th>' +
                  '<th class="py-2 px-2">เหตุผล/แนบ</th><th class="py-2 px-2">สถานะ</th><th class="py-2 pl-2 text-right">จัดการ</th>' +
                '</tr></thead>' +
                '<tbody>' + rowsHtml + '</tbody>' +
              '</table>') +
        '</div>' +
      '</div>';

    document.getElementById('hrSearchInput').addEventListener('input', function (ev) {
      filterState.search = ev.target.value; renderHrView(container);
    });
    document.getElementById('hrDeptSelect').addEventListener('change', function (ev) {
      filterState.department = ev.target.value; renderHrView(container);
    });
    document.getElementById('hrStatusSelect').addEventListener('change', function (ev) {
      filterState.status = ev.target.value; renderHrView(container);
    });
    document.querySelectorAll('[data-hr-pill]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        filterState.status = btn.getAttribute('data-hr-pill'); renderHrView(container);
      });
    });
    document.getElementById('exportXlsxBtn').addEventListener('click', function () { exportExcelXlsx(filtered); });
    document.getElementById('exportCsvBtn').addEventListener('click', function () { exportThaiCsvBom(filtered); });

    document.querySelectorAll('[data-decide-req]').forEach(function (btn) {
      btn.addEventListener('click', function () { openDecisionModal(btn.getAttribute('data-decide-req')); });
    });
    document.querySelectorAll('[data-a4-req]').forEach(function (btn) {
      btn.addEventListener('click', function () { openA4Preview(btn.getAttribute('data-a4-req')); });
    });
    document.querySelectorAll('[data-softdel-req]').forEach(function (btn) {
      btn.addEventListener('click', function () { softDeleteRequest(btn.getAttribute('data-softdel-req'), btn); });
    });
    document.querySelectorAll('[data-view-att]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (LMI.FileViewer) {
          LMI.FileViewer.openSecureAttachmentModal(btn.getAttribute('data-view-att'), btn.getAttribute('data-att-title'));
        }
      });
    });
  }

  function openDecisionModal(reqId) {
    var req = (LMI.App.state.requests || []).find(function (r) { return r.request_id === reqId; });
    var actor = LMI.App.state.user || {};
    if (!req) return;
    var isCancelReq = String(req.status).toUpperCase() === 'CANCEL_REQUESTED';

    LMI.openModal(
      (isCancelReq ? '🔄 พิจารณาคำขอยกเลิกใบลา ' : '✅ พิจารณาอนุมัติใบลา ') + LMI.escHtml(req.request_id),
      '<div class="space-y-3 text-sm">' +
        '<div class="p-3 rounded-xl bg-[var(--sidebar)] space-y-1">' +
          '<div><strong>ผู้ขอลา:</strong> ' + LMI.escHtml(req.emp_name) + ' (' + LMI.escHtml(req.department) + ')</div>' +
          '<div><strong>ประเภท:</strong> ' + LMI.escHtml(req.leave_type_name) + ' • <strong>' + LMI.fmtNum(req.total_days) + ' วัน</strong></div>' +
          '<div><strong>ช่วงวันที่:</strong> ' + LMI.fmtThaiDate(req.start_date) + ' ถึง ' + LMI.fmtThaiDate(req.end_date) + '</div>' +
          '<div><strong>เหตุผล:</strong> ' + LMI.escHtml(req.reason || '-') + '</div>' +
        '</div>' +
        '<div><label class="block font-semibold mb-1" for="decNoteInput">ความเห็นผู้อนุมัติ (บังคับระบุหากไม่อนุมัติ)</label>' +
        '<textarea id="decNoteInput" rows="2" class="lmi-input" placeholder="ระบุหมายเหตุ..."></textarea></div>' +
        '<div class="p-3 rounded-xl border border-[var(--outline-soft)] space-y-2">' +
          '<div class="flex items-center justify-between"><span class="font-semibold">✍️ ลายเซ็นดิจิทัลผู้อนุมัติ</span>' +
          '<button type="button" id="clearDecSigBtn" class="text-xs underline text-[var(--muted)] !min-h-[32px]">ล้างลายเซ็น</button></div>' +
          (actor.signature_url ? '<label class="flex items-center gap-2 text-xs"><input type="checkbox" id="useSavedApvSig" checked class="w-4 h-4" /> ใช้ลายเซ็นประจำตัวที่บันทึกไว้</label>' : '') +
          '<canvas id="decSigCanvas" class="sig-canvas"></canvas>' +
        '</div>' +
        '<div class="flex flex-wrap justify-end gap-2 pt-2">' +
          (!isCancelReq
            ? '<button type="button" id="btnRejectLeave" class="lmi-btn-danger">ไม่อนุมัติ</button>' +
              '<button type="button" id="btnApproveLeave" class="lmi-btn-primary">อนุมัติใบลา</button>'
            : '<button type="button" id="btnApproveCancel" class="lmi-btn-primary">อนุมัติยกเลิกและคืนโควตา</button>') +
        '</div>' +
      '</div>',
      'max-w-lg'
    );

    var pad = LMI.Calc.createSignaturePad(document.getElementById('decSigCanvas'));
    document.getElementById('clearDecSigBtn').addEventListener('click', function () { pad.clear(); });

    async function submitDecision(decisionType, triggerBtn) {
      var note = document.getElementById('decNoteInput').value.trim();
      if (decisionType === 'REJECT' && !note) {
        LMI.toast('กรุณาระบุเหตุผลประกอบการไม่อนุมัติ', 'warn');
        return;
      }
      var sigData = !pad.isEmpty() ? pad.toPngDataUrl() : '';
      var busyTxt = decisionType === 'APPROVE' ? 'กำลังอนุมัติ...' : (decisionType === 'REJECT' ? 'กำลังบันทึก...' : 'กำลังอนุมัติยกเลิก...');
      await LMI.withButtonLoading(triggerBtn, busyTxt, async function () {
        try {
          var res = await LMI.Api.callGas('decideLeave', {
            request_id: req.request_id,
            decision: decisionType,
            approver_note: note,
            signatureDataUrl: sigData
          });
          LMI.closeModal();
          LMI.toast(res.message || 'บันทึกผลการอนุมัติแล้ว', 'success');
          await LMI.App.refreshData(true);
        } catch (err) {
          LMI.toast(err.message || 'ไม่สามารถบันทึกผลได้', 'error');
        }
      });
    }

    var apvBtn = document.getElementById('btnApproveLeave');
    var rejBtn = document.getElementById('btnRejectLeave');
    var canBtn = document.getElementById('btnApproveCancel');
    if (apvBtn) apvBtn.addEventListener('click', function () { submitDecision('APPROVE', apvBtn); });
    if (rejBtn) rejBtn.addEventListener('click', function () { submitDecision('REJECT', rejBtn); });
    if (canBtn) canBtn.addEventListener('click', function () { submitDecision('APPROVE_CANCEL', canBtn); });
  }

  async function softDeleteRequest(reqId, triggerBtn) {
    if (!confirm('ยืนยันย้ายใบลาเลขที่ ' + reqId + ' ลงถังขยะ (Soft-Delete)?\n(ข้อมูลยังคงถูกเก็บประวัติเพื่อตรวจสอบย้อนหลังตามมาตรฐาน)')) return;
    await LMI.withButtonLoading(triggerBtn, 'กำลังลบ...', async function () {
      try {
        var res = await LMI.Api.callGas('cancelLeave', { request_id: reqId, mode: 'SOFT_DELETE' });
        LMI.toast(res.message || 'ลบรายการแบบ Soft-Delete แล้ว', 'success');
        await LMI.App.refreshData(true);
      } catch (err) {
        LMI.toast(err.message || 'ไม่สามารถลบรายการได้', 'error');
      }
    });
  }

  /**
   * Builds Semantic HTML <table> A4 Leave Document with 4 Signature Blocks ([A4-DOC-TABLE-SARABUN]).
   * Accepts resolved base64 data URLs for signatures so Restricted Drive renders on ANY device & PDF.
   */
  function buildA4Html(req, resolvedSigs) {
    var sigs = resolvedSigs || {};
    var settings = LMI.App.state.settings || {};
    var companyTh = settings.company_name_th || LMI.CONFIG.COMPANY_NAME_TH;
    var companyEn = settings.company_name_en || LMI.CONFIG.COMPANY_NAME_EN;
    var statusTh = (LMI.CONFIG.STATUS_META[req.status] || { label: req.status }).label;
    var durTh = LMI.CONFIG.DURATION_LABELS[req.duration_mode] || 'เต็มวัน';
    if (req.duration_mode === 'HOURS') durTh += ' (' + req.start_time + '–' + req.end_time + ' / ' + LMI.fmtNum(req.hours_count) + ' ชม.)';

    var sigImg = function (url) {
      return url
        ? '<img src="' + LMI.escHtml(url) + '" alt="ลายเซ็น" class="a4-sig-img" />'
        : '<div class="a4-sig-line"></div>';
    };

    var isMgrApproved = req.status === 'APPROVED' && req.emp_role === 'EMPLOYEE';
    var isMdApproved = req.status === 'APPROVED' && req.emp_role !== 'EMPLOYEE';
    var reqSigSrc = sigs.requester || '';
    var apvSigSrc = sigs.approver || '';

    return (
      '<div class="a4-sheet" id="a4SheetContent">' +
        '<table class="a4-table-plain">' +
          '<tr>' +
            '<td style="width:32%;">' + LMI.getLogoSvg(38) + '</td>' +
            '<td style="width:68%;text-align:right;">' +
              '<div style="font-size:15pt;font-weight:700;">' + LMI.escHtml(companyTh) + '</div>' +
              '<div style="font-size:10.5pt;color:#444;">' + LMI.escHtml(companyEn) + '</div>' +
              '<div style="font-size:13.5pt;font-weight:700;margin-top:4pt;">แบบฟอร์มใบลาหยุดพนักงาน (Employee Leave Request)</div>' +
            '</td>' +
          '</tr>' +
        '</table>' +

        '<table class="a4-table">' +
          '<tr><th style="width:22%;">เลขที่เอกสาร</th><td style="width:28%;">' + LMI.escHtml(req.request_id) + '</td>' +
              '<th style="width:22%;">วันที่ยื่นคำขอ</th><td style="width:28%;">' + LMI.fmtThaiDate(String(req.created_at || '').slice(0, 10)) + '</td></tr>' +
          '<tr><th>ชื่อ-นามสกุล</th><td>' + LMI.escHtml(req.emp_name) + '</td>' +
              '<th>รหัสพนักงาน</th><td>' + LMI.escHtml(req.emp_id) + '</td></tr>' +
          '<tr><th>แผนก / สังกัด</th><td>' + LMI.escHtml(req.department || '-') + '</td>' +
              '<th>ระดับตำแหน่ง</th><td>' + LMI.escHtml(LMI.CONFIG.ROLES[req.emp_role] || req.emp_role) + '</td></tr>' +
        '</table>' +

        '<table class="a4-table">' +
          '<tr><th style="width:25%;">ประเภทการลา</th><th style="width:25%;">รูปแบบช่วงเวลา</th><th style="width:32%;">ตั้งแต่วันที่ – ถึงวันที่</th><th style="width:18%;" class="a4-num">จำนวนวันสุทธิ</th></tr>' +
          '<tr>' +
            '<td>' + LMI.escHtml(req.leave_type_name) + '</td>' +
            '<td>' + LMI.escHtml(durTh) + '</td>' +
            '<td>' + LMI.fmtThaiDate(req.start_date) + ' ถึง ' + LMI.fmtThaiDate(req.end_date) + '</td>' +
            '<td class="a4-num"><strong>' + LMI.fmtNum(req.total_days) + ' วัน</strong></td>' +
          '</tr>' +
          '<tr><th>เหตุผลการลา</th><td colspan="3">' + LMI.escHtml(req.reason || '-') + '</td></tr>' +
          '<tr><th>สถานะการพิจารณา</th><td><strong>' + LMI.escHtml(statusTh) + '</strong></td>' +
              '<th>ความเห็นผู้อนุมัติ</th><td>' + LMI.escHtml(req.approver_note || '-') + '</td></tr>' +
        '</table>' +

        '<table class="a4-sig-table">' +
          '<tr>' +
            '<td>' + sigImg(reqSigSrc) + '<div><strong>ผู้ขอลา</strong></div><div>(' + LMI.escHtml(req.emp_name) + ')</div><div style="font-size:9.5pt;">วันที่ ' + LMI.fmtThaiDate(String(req.created_at || '').slice(0, 10)) + '</div></td>' +
            '<td>' + sigImg(isMgrApproved ? apvSigSrc : '') + '<div><strong>ผู้จัดการ / ผู้อนุมัติ</strong></div><div>(' + LMI.escHtml(isMgrApproved ? req.approver_name : '........................................') + ')</div><div style="font-size:9.5pt;">วันที่ ' + (isMgrApproved ? LMI.fmtThaiDate(String(req.approved_at || '').slice(0, 10)) : '....../....../......') + '</div></td>' +
            '<td><div class="a4-sig-line"></div><div><strong>ฝ่ายบุคคล (HR)</strong></div><div>(........................................)</div><div style="font-size:9.5pt;">วันที่ ....../....../......</div></td>' +
            '<td>' + sigImg(isMdApproved ? apvSigSrc : '') + '<div><strong>กรรมการผู้จัดการ (MD)</strong></div><div>(' + LMI.escHtml(isMdApproved ? req.approver_name : '........................................') + ')</div><div style="font-size:9.5pt;">วันที่ ' + (isMdApproved ? LMI.fmtThaiDate(String(req.approved_at || '').slice(0, 10)) : '....../....../......') + '</div></td>' +
          '</tr>' +
        '</table>' +
        '<div style="margin-top:10pt;font-size:9pt;color:#555;text-align:right;">เอกสารออกจากระบบแจ้งลาหยุดพนักงาน ' + LMI.escHtml(companyEn) + ' ' + LMI.CONFIG.APP_VERSION + ' (' + LMI.CONFIG.APP_UPDATED + ')</div>' +
      '</div>'
    );
  }

  async function openA4Preview(reqId) {
    var req = (LMI.App.state.requests || []).find(function (r) { return r.request_id === reqId; });
    if (!req) return;

    LMI.openModal(
      '🖨️ ตัวอย่างเอกสารใบลาทางการ A4 (' + LMI.escHtml(req.request_id) + ')',
      '<div class="p-8 text-center text-sm font-semibold">⏳ กำลังโหลดลายเซ็นดิจิทัลและจัดเตรียมเอกสาร A4...</div>',
      'max-w-4xl'
    );

    var resolved = { requester: '', approver: '' };
    if (LMI.FileViewer) {
      var results = await Promise.all([
        req.requester_sig_url ? LMI.FileViewer.resolveDataUrl(req.requester_sig_url) : Promise.resolve(''),
        req.approver_sig_url ? LMI.FileViewer.resolveDataUrl(req.approver_sig_url) : Promise.resolve('')
      ]);
      resolved.requester = results[0] || '';
      resolved.approver = results[1] || '';
    }

    var a4Html = buildA4Html(req, resolved);
    document.getElementById('a4PrintRoot').innerHTML = a4Html;

    LMI.openModal(
      '🖨️ ตัวอย่างเอกสารใบลาทางการ A4 (' + LMI.escHtml(req.request_id) + ')',
      '<div class="flex flex-wrap justify-end gap-2 mb-3">' +
        '<button type="button" id="a4PrintNowBtn" class="lmi-btn-primary">พิมพ์เอกสาร A4</button>' +
        '<button type="button" id="a4DownloadPdfBtn" class="lmi-btn-secondary">ดาวน์โหลด PDF</button>' +
      '</div>' +
      '<div class="overflow-x-auto border rounded-xl bg-slate-100 p-3">' + a4Html + '</div>',
      'max-w-4xl'
    );

    document.getElementById('a4PrintNowBtn').addEventListener('click', function () { window.print(); });
    document.getElementById('a4DownloadPdfBtn').addEventListener('click', async function () {
      if (typeof html2pdf === 'undefined') { window.print(); return; }
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      var el = document.querySelector('#modalRoot #a4SheetContent');
      html2pdf().set({
        margin: 8,
        filename: req.request_id + '_LMI_Leave.pdf',
        image: { type: 'jpeg', quality: 0.96 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      }).from(el).save();
    });
  }

  /**
   * True Excel (.xlsx) export using SheetJS with real numeric types ([THAI-CSV-BOM]).
   */
  function exportExcelXlsx(list) {
    if (typeof XLSX === 'undefined') { LMI.toast('ไม่พบไลบรารี SheetJS', 'error'); return; }
    var s = LMI.sanitizeExportCell;
    var rows = list.map(function (r) {
      return {
        'เลขที่ใบลา': s(String(r.request_id || '')),
        'รหัสพนักงาน': s(String(r.emp_id || '')),
        'ชื่อ-นามสกุล': s(String(r.emp_name || '')),
        'แผนก': s(String(r.department || '')),
        'ประเภทการลา': s(String(r.leave_type_name || '')),
        'รูปแบบ': s(LMI.CONFIG.DURATION_LABELS[r.duration_mode] || 'เต็มวัน'),
        'วันที่เริ่ม': s(String(r.start_date || '')),
        'วันที่สิ้นสุด': s(String(r.end_date || '')),
        'จำนวนชั่วโมง': Number(r.hours_count || 0),
        'จำนวนวันสุทธิ': Number(r.total_days || 0),
        'สถานะ': s((LMI.CONFIG.STATUS_META[r.status] || { label: r.status }).label),
        'ผู้อนุมัติ': s(String(r.approver_name || '')),
        'เหตุผลการลา': s(String(r.reason || ''))
      };
    });
    var ws = XLSX.utils.json_to_sheet(rows);
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'LMI_Leaves');
    XLSX.writeFile(wb, 'LMI_Leave_Report_' + LMI.todayIso() + '.xlsx');
    LMI.toast('ส่งออกไฟล์ Excel (.xlsx) เรียบร้อยแล้ว', 'success');
  }

  /**
   * Thai-safe CSV Export with UTF-8 BOM (\uFEFF) ([THAI-CSV-BOM]).
   */
  function exportThaiCsvBom(list) {
    var headers = ['เลขที่ใบลา', 'รหัสพนักงาน', 'ชื่อ-นามสกุล', 'แผนก', 'ประเภทการลา', 'รูปแบบ', 'วันที่เริ่ม', 'วันที่สิ้นสุด', 'ชั่วโมง', 'วันสุทธิ', 'สถานะ', 'ผู้อนุมัติ', 'เหตุผล'];
    var escCsv = function (v) {
      var safe = (typeof v === 'string') ? LMI.sanitizeExportCell(v) : (v === null || v === undefined ? '' : v);
      return '"' + String(safe).replace(/"/g, '""') + '"';
    };
    var lines = [headers.map(escCsv).join(',')];
    list.forEach(function (r) {
      lines.push([
        r.request_id, r.emp_id, r.emp_name, r.department, r.leave_type_name,
        LMI.CONFIG.DURATION_LABELS[r.duration_mode] || 'เต็มวัน',
        r.start_date, r.end_date, Number(r.hours_count || 0), Number(r.total_days || 0),
        (LMI.CONFIG.STATUS_META[r.status] || { label: r.status }).label,
        r.approver_name || '', r.reason || ''
      ].map(escCsv).join(','));
    });
    var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'LMI_Leave_Report_' + LMI.todayIso() + '.csv';
    a.click();
    LMI.toast('ส่งออกไฟล์ CSV (UTF-8 BOM) เรียบร้อยแล้ว', 'success');
  }

  LMI.HrView = { render: renderHrView, openA4Preview: openA4Preview, countActionablePending: countActionablePending };
  global.LMI = LMI;
})(window);
