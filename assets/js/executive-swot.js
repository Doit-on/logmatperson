/**
 * ============================================================================
 * LMI Leave System — Data-Backed SWOT, Period Delta & Action Plan Engine
 * Master Standard v2.2.11 (data-analytics-reporting) — 100% Free Rule-Based
 * Single Filtered Dataset (SSOT) | Zero-NaN Safe Math | Zero Fabricated Trends
 * ============================================================================
 */
(function (global) {
  'use strict';

  var LMI = global.LMI || {};
  var QUARTER_MONTHS = { Q1: ['01', '02', '03'], Q2: ['04', '05', '06'], Q3: ['07', '08', '09'], Q4: ['10', '11', '12'] };
  var SLA_HOURS = 48; // Target approval turnaround: 2 business days (48 hrs)

  function safePct(num, denom) {
    if (!denom || denom <= 0) return null;
    return Math.round((num / denom) * 1000) / 10;
  }

  function parseDateMs(val) {
    if (!val) return NaN;
    var ms = Date.parse(String(val));
    return isNaN(ms) ? NaN : ms;
  }

  /**
   * Computes Period-over-Period comparison (MoM / QoQ / YoY) strictly from real data.
   */
  function computePriorPeriodDelta(opts) {
    var periodMode = opts.periodMode || 'MONTH';
    var year = Number(opts.year || new Date().getFullYear());
    var month = String(opts.month || '01');
    var quarter = String(opts.quarter || 'Q1');
    var department = opts.department || 'ALL';
    var statusFilter = opts.statusFilter || 'APPROVED';
    var allRequests = opts.allRequests || [];
    var currentDays = Number(opts.currentDays || 0);

    var prevYear = year;
    var prevMonth = month;
    var prevQuarter = quarter;
    var label = 'เทียบงวดก่อนหน้า';

    if (periodMode === 'MONTH') {
      var m = parseInt(month, 10) || 1;
      if (m === 1) { prevYear = year - 1; prevMonth = '12'; }
      else { prevMonth = ('0' + (m - 1)).slice(-2); }
      label = 'เทียบเดือนก่อน (MoM)';
    } else if (periodMode === 'QUARTER') {
      var qNum = parseInt(quarter.replace('Q', ''), 10) || 1;
      if (qNum === 1) { prevYear = year - 1; prevQuarter = 'Q4'; }
      else { prevQuarter = 'Q' + (qNum - 1); }
      label = 'เทียบไตรมาสก่อน (QoQ)';
    } else {
      prevYear = year - 1;
      label = 'เทียบปีก่อน (YoY)';
    }

    var prevReqs = allRequests.filter(function (r) {
      var stCode = String(r.status || '').toUpperCase();
      if (department !== 'ALL' && r.department !== department) return false;
      if (Number(r.leave_year || String(r.start_date || '').slice(0, 4)) !== prevYear) return false;
      var reqMm = String(r.start_date || '').slice(5, 7);
      if (periodMode === 'MONTH' && reqMm !== prevMonth) return false;
      if (periodMode === 'QUARTER' && (QUARTER_MONTHS[prevQuarter] || []).indexOf(reqMm) === -1) return false;
      if (statusFilter === 'APPROVED') return stCode === 'APPROVED';
      if (statusFilter === 'ACTIVE') return stCode === 'APPROVED' || stCode === 'PENDING' || stCode === 'CANCEL_REQUESTED';
      return stCode !== 'CANCELLED';
    });

    if (prevReqs.length === 0) {
      return { label: label, hasPrior: false, prevDays: 0, diffDays: 0, pct: null };
    }
    var prevDays = Math.round(prevReqs.reduce(function (s, r) { return s + Number(r.total_days || 0); }, 0) * 100) / 100;
    var diffDays = Math.round((currentDays - prevDays) * 100) / 100;
    var pct = prevDays > 0 ? Math.round(((currentDays - prevDays) / prevDays) * 1000) / 10 : null;
    return { label: label, hasPrior: true, prevDays: prevDays, diffDays: diffDays, pct: pct };
  }

  /**
   * Builds 100% Data-Backed SWOT + Improvement Action Plan from live dataset.
   */
  function buildSwot(opts) {
    var analysis = opts.analysis || {};
    var data = opts.data || {};
    var allRequests = opts.allRequests || [];
    var requests = data.requests || [];
    var deptRows = data.deptRows || [];
    var emps = analysis.employeeAnalytics || [];

    // Approval Turnaround SLA (from created_at -> approved_at)
    var turnaroundHrs = [];
    requests.forEach(function (r) {
      if (String(r.status).toUpperCase() !== 'APPROVED') return;
      var t0 = parseDateMs(r.created_at);
      var t1 = parseDateMs(r.approved_at);
      if (!isNaN(t0) && !isNaN(t1) && t1 >= t0) {
        turnaroundHrs.push((t1 - t0) / 3600000);
      }
    });
    var avgTurnHrs = turnaroundHrs.length
      ? Math.round((turnaroundHrs.reduce(function (a, b) { return a + b; }, 0) / turnaroundHrs.length) * 10) / 10
      : null;
    var slaOnTimePct = turnaroundHrs.length
      ? safePct(turnaroundHrs.filter(function (h) { return h <= SLA_HOURS; }).length, turnaroundHrs.length)
      : null;

    // Pending Aging across scoped department/company
    var nowMs = Date.now();
    var pendingScoped = allRequests.filter(function (r) {
      var st = String(r.status || '').toUpperCase();
      if (st !== 'PENDING' && st !== 'CANCEL_REQUESTED') return false;
      if (opts.department && opts.department !== 'ALL' && r.department !== opts.department) return false;
      return true;
    });
    var maxPendingDays = pendingScoped.reduce(function (mx, r) {
      var t0 = parseDateMs(r.created_at);
      if (isNaN(t0)) return mx;
      var d = Math.max(0, Math.floor((nowMs - t0) / 86400000));
      return Math.max(mx, d);
    }, 0);

    var totalEmp = analysis.totalEmp || 0;
    var perfectCount = (analysis.perfectList || []).length;
    var perfectPct = safePct(perfectCount, totalEmp);
    var highCount = (analysis.highList || []).length;
    var watchCount = (analysis.watchList || []).length;
    var shortNoticeTotal = emps.reduce(function (s, e) { return s + (e.shortNoticeCount || 0); }, 0);
    var adjacentTotal = emps.reduce(function (s, e) { return s + (e.adjacentCount || 0); }, 0);
    var delta = computePriorPeriodDelta({
      periodMode: opts.periodMode,
      year: opts.year,
      month: opts.month,
      quarter: opts.quarter,
      department: opts.department,
      statusFilter: opts.statusFilter,
      allRequests: allRequests,
      currentDays: analysis.grandDays || 0
    });

    var S = [];
    var W = [];
    var O = [];
    var T = [];
    var actions = [];

    // --- STRENGTHS ---
    if (perfectPct !== null && perfectPct >= 40) {
      S.push('พนักงานไม่ขาดลาเลย ' + perfectCount + '/' + totalEmp + ' คน (' + LMI.fmtNum(perfectPct, 1) + '%) สะท้อนความสม่ำเสมอของทีม');
    } else if (perfectCount > 0) {
      S.push('มีพนักงาน Perfect Attendance จำนวน ' + perfectCount + ' คน (' + LMI.fmtNum(perfectPct || 0, 1) + '%)');
    }
    if (avgTurnHrs !== null && avgTurnHrs <= SLA_HOURS) {
      S.push('อนุมัติใบลาเฉลี่ย ' + LMI.fmtNum(avgTurnHrs, 1) + ' ชม. (ตรงตามเกณฑ์ SLA 48 ชม. ถึง ' + LMI.fmtNum(slaOnTimePct, 1) + '%)');
    }
    if (delta.hasPrior && delta.diffDays < 0) {
      S.push('วันลาสะสมลดลง ' + LMI.fmtNum(Math.abs(delta.diffDays)) + ' วัน (' + LMI.fmtNum(delta.pct, 1) + '%) ' + delta.label);
    }
    if (!S.length) S.push('ข้อมูลการลาช่วงนี้บันทึกครบถ้วนในระบบกลาง ' + LMI.fmtNum(requests.length, 0) + ' รายการ ตรวจสอบย้อนหลังได้ 100%');

    // --- WEAKNESSES ---
    if (pendingScoped.length > 0) {
      W.push('มีใบลาค้างรอพิจารณา ' + pendingScoped.length + ' รายการ (ค้างนานสุด ' + maxPendingDays + ' วัน)');
      actions.push({
        issue: 'ใบลาค้างอนุมัติ ' + pendingScoped.length + ' ใบ (นานสุด ' + maxPendingDays + ' วัน)',
        impact: 'พนักงานไม่ทราบผลอนุมัติทันเวลาและวางแผนงานสะดุด',
        recommendation: 'ผู้จัดการ/MD กดปุ่มกรอง "รอฉันอนุมัติ" เพื่อเคลียร์รายการค้างภายใน 48 ชม.',
        priority: maxPendingDays >= 3 ? 'สูง' : 'กลาง'
      });
    }
    if (avgTurnHrs !== null && avgTurnHrs > SLA_HOURS) {
      W.push('ระยะเวลาอนุมัติเฉลี่ย ' + LMI.fmtNum(avgTurnHrs, 1) + ' ชม. สูงกว่าเป้า SLA 48 ชม.');
      actions.push({
        issue: 'เวลาอนุมัติเฉลี่ย ' + LMI.fmtNum(avgTurnHrs, 1) + ' ชม. เกินเป้า 48 ชม.',
        impact: 'เกิดคอขวดสายอนุมัติและล่าช้าในการจัดคนทำงานแทน',
        recommendation: 'ตรวจเปิดแจ้งเตือนอีเมลและตั้งผู้อนุมัติสำรองในหน้าจัดการพนักงาน',
        priority: 'กลาง'
      });
    }
    if (shortNoticeTotal >= 2) {
      W.push('พบการลากะทันหัน/ย้อนหลังรวม ' + shortNoticeTotal + ' ครั้ง กระทบการวางแผนกำลังคนรายวัน');
      actions.push({
        issue: 'การลากะทันหัน/ย้อนหลัง ' + shortNoticeTotal + ' ครั้ง',
        impact: 'หัวหน้างานจัดสรรคนทดแทนกะทันหันและงานหน้างานติดขัด',
        recommendation: 'ย้ำแนวทางแจ้งลาล่วงหน้าผ่านประกาศแจ้งข่าว (Popup) ของระบบ',
        priority: 'กลาง'
      });
    }
    if (!W.length) W.push('ยังไม่พบคอขวดการอนุมัติหรือรายการค้างสะสมในช่วงเวลานี้');

    // --- OPPORTUNITIES ---
    var calmMonths = (analysis.monthlyTrend || []).filter(function (m) { return m.days === 0; });
    if (calmMonths.length > 0 && calmMonths.length < 12) {
      O.push('มีช่วงเดือนที่ยอดลาต่ำ (' + calmMonths.slice(0, 4).map(function (m) { return m.label; }).join(', ') + ') เหมาะสำหรับวางแผนสลับพักร้อนและอบรมทีม');
    }
    var lowDept = deptRows.length > 1 ? deptRows[deptRows.length - 1] : null;
    if (lowDept && lowDept.empCount > 0) {
      O.push('แผนก ' + lowDept.department + ' มียอดลาเฉลี่ยต่ำสุด (' + LMI.fmtNum(lowDept.avgDays) + ' วัน/คน) สามารถใช้เป็นต้นแบบการจัดตารางงาน');
    }
    if (!O.length) O.push('ใช้ข้อมูลแนวโน้ม 12 เดือนช่วยวางแผนกำลังคนล่วงหน้าก่อนช่วงเดือนพีค (' + (analysis.peakMonth ? analysis.peakMonth.label : '-') + ')');

    // --- THREATS / RISKS ---
    if (highCount > 0) {
      T.push('พบกลุ่มเสี่ยงระดับสูง (ควรเรียกพูดคุยด่วน) ' + highCount + ' คน และกลุ่มติดตาม ' + watchCount + ' คน');
      actions.push({
        issue: 'พนักงานกลุ่มเสี่ยงระดับสูง ' + highCount + ' คน (ติดตาม ' + watchCount + ' คน)',
        impact: 'เสี่ยงเกิดภาวะงานสะดุด ซ้ำซ้อน หรือปัญหาสุขภาพสะสมของพนักงาน',
        recommendation: 'นัดพูดคุยแบบ 1-on-1 รายบุคคลเพื่อรับฟังสาเหตุและวางแผนดูแลร่วมกัน',
        priority: 'สูง'
      });
    }
    var topDept = deptRows[0];
    if (topDept && topDept.sharePct >= 50 && deptRows.length > 1 && topDept.totalDays > 0) {
      T.push('ความเสี่ยงการกระจุกตัว (Pareto): แผนก ' + topDept.department + ' มีสัดส่วนวันลาถึง ' + LMI.fmtNum(topDept.sharePct, 1) + '% ของทั้งหมด');
      actions.push({
        issue: 'แผนก ' + topDept.department + ' คิดเป็น ' + LMI.fmtNum(topDept.sharePct, 1) + '% ของวันลาทั้งหมด',
        impact: 'กำลังคนในแผนกหลักอาจไม่เพียงพอในช่วงงานเร่งด่วน',
        recommendation: 'จัดทำแผน Cross-Training และตรวจสมดุลภาระงานในแผนกดังกล่าว',
        priority: 'สูง'
      });
    }
    if (adjacentTotal >= 2) {
      T.push('พบการลาติดวันหยุดต่อเนื่องรวม ' + adjacentTotal + ' ครั้ง ควรเฝ้าระวังช่วงวันหยุดยาว');
      actions.push({
        issue: 'การลาติดวันหยุดต่อเนื่อง ' + adjacentTotal + ' ครั้ง',
        impact: 'เกิดช่วงสุญญากาศการทำงานก่อน–หลังวันหยุดนักขัตฤกษ์',
        recommendation: 'กำหนดโควตาสลับกันลาในช่วงวันหยุดยาวล่วงหน้าอย่างน้อย 7 วัน',
        priority: 'กลาง'
      });
    }
    if (delta.hasPrior && delta.pct !== null && delta.pct >= 25) {
      T.push('วันลาเพิ่มขึ้น +' + LMI.fmtNum(delta.pct, 1) + '% ' + delta.label + ' (จาก ' + LMI.fmtNum(delta.prevDays) + ' เป็น ' + LMI.fmtNum(analysis.grandDays) + ' วัน)');
    }
    if (!T.length) T.push('ไม่พบสัญญาณความเสี่ยงรุนแรงหรือการกระจุกตัวผิดปกติในช่วงเวลานี้');

    if (!actions.length) {
      actions.push({
        issue: 'ภาพรวมการลาอยู่ในเกณฑ์ปกติ (เฉลี่ย ' + LMI.fmtNum(analysis.avgPerEmp) + ' วัน/คน)',
        impact: 'การดำเนินงานต่อเนื่องตามแผน',
        recommendation: 'รักษามาตรฐานการอนุมัติภายใน 48 ชม. และทบทวนรายเดือนอย่างต่อเนื่อง',
        priority: 'ต่ำ'
      });
    }

    return { S: S, W: W, O: O, T: T, actions: actions, delta: delta, avgTurnHrs: avgTurnHrs, pendingCount: pendingScoped.length };
  }

  function priorityPill(p, isPrint) {
    if (isPrint) return '<strong>' + LMI.escHtml(p) + '</strong>';
    var cls = p === 'สูง' ? 'pill-error' : (p === 'กลาง' ? 'pill-butter' : 'pill-sage');
    return '<span class="px-2 py-0.5 rounded-full text-xs font-bold ' + cls + '">' + LMI.escHtml(p) + '</span>';
  }

  function renderDeltaBadgeHtml(delta) {
    if (!delta) return '';
    if (!delta.hasPrior) {
      return '<span class="text-[11px] text-[var(--muted)]">' + LMI.escHtml(delta.label) + ': — (ไม่มีข้อมูลงวดก่อนหน้า)</span>';
    }
    // Context-aware color: fewer leave days = positive (sage), more leave days = warning/error
    var isUp = delta.diffDays > 0;
    var isDown = delta.diffDays < 0;
    var cls = isDown ? 'pill-sage' : (isUp ? 'pill-error' : 'bg-[var(--sidebar)] text-[var(--muted)]');
    var arrow = isUp ? '▲ +' : (isDown ? '▼ ' : '• ');
    var pctStr = delta.pct !== null ? ' (' + (delta.pct > 0 ? '+' : '') + LMI.fmtNum(delta.pct, 1) + '%)' : '';
    return '<span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono-num ' + cls + '">' +
      LMI.escHtml(delta.label) + ': ' + arrow + LMI.fmtNum(delta.diffDays) + ' วัน' + pctStr + '</span>';
  }

  function renderSwotSectionHtml(swot, isPrint) {
    if (!swot) return '';
    if (isPrint) {
      var listStr = function (arr) { return arr.map(function (t) { return '• ' + LMI.escHtml(t); }).join('<br/>'); };
      var actRows = swot.actions.map(function (a) {
        return '<tr><td>' + LMI.escHtml(a.issue) + '</td><td>' + LMI.escHtml(a.impact) + '</td><td>' + LMI.escHtml(a.recommendation) + '</td><td style="text-align:center;">' + priorityPill(a.priority, true) + '</td></tr>';
      }).join('');
      return (
        '<div style="font-weight:700;margin:8pt 0 3pt 0;">การวิเคราะห์ SWOT อ้างอิงตัวเลขจริง (Data-Backed SWOT)</div>' +
        '<table class="a4-table">' +
          '<tr><th style="width:50%;">S — จุดแข็ง (Strengths)</th><th style="width:50%;">W — จุดอ่อน / คอขวด (Weaknesses)</th></tr>' +
          '<tr><td style="vertical-align:top;">' + listStr(swot.S) + '</td><td style="vertical-align:top;">' + listStr(swot.W) + '</td></tr>' +
          '<tr><th>O — โอกาสต่อยอด (Opportunities)</th><th>T — จุดเสี่ยงที่ต้องป้องกัน (Threats / Risks)</th></tr>' +
          '<tr><td style="vertical-align:top;">' + listStr(swot.O) + '</td><td style="vertical-align:top;">' + listStr(swot.T) + '</td></tr>' +
        '</table>' +
        '<div style="font-weight:700;margin:8pt 0 3pt 0;">ตารางข้อเสนอแนะและแผนปรับปรุง (Improvement Action Plan)</div>' +
        '<table class="a4-table"><thead><tr><th>ประเด็นและหลักฐานตัวเลข</th><th>ผลกระทบ</th><th>ข้อเสนอแนะปรับปรุงการทำงาน</th><th style="text-align:center;">ความเร่งด่วน</th></tr></thead><tbody>' + actRows + '</tbody></table>'
      );
    }

    var box = function (code, title, items, toneCls) {
      return (
        '<div class="p-3.5 rounded-2xl border border-[var(--outline-soft)] bg-[var(--sidebar)] space-y-1.5">' +
          '<div class="flex items-center gap-2">' +
            '<span class="px-2 py-0.5 rounded-lg text-xs font-bold font-mono-num ' + toneCls + '">' + code + '</span>' +
            '<span class="font-bold text-sm">' + title + '</span>' +
          '</div>' +
          '<ul class="list-disc pl-5 text-xs space-y-1 m-0">' +
            items.map(function (t) { return '<li>' + LMI.escHtml(t) + '</li>'; }).join('') +
          '</ul>' +
        '</div>'
      );
    };

    var actionRowsHtml = swot.actions.map(function (a) {
      return (
        '<tr class="border-b border-[var(--outline-soft)] text-xs">' +
          '<td class="py-2.5 pr-2 font-semibold">' + LMI.escHtml(a.issue) + '</td>' +
          '<td class="py-2.5 px-2 text-[var(--muted)]">' + LMI.escHtml(a.impact) + '</td>' +
          '<td class="py-2.5 px-2">' + LMI.escHtml(a.recommendation) + '</td>' +
          '<td class="py-2.5 pl-2 text-center whitespace-nowrap">' + priorityPill(a.priority, false) + '</td>' +
        '</tr>'
      );
    }).join('');

    return (
      '<div class="lmi-card p-5 space-y-4">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<h3 class="text-base font-bold m-0">บทวิเคราะห์ SWOT อ้างอิงตัวเลขจริง &amp; แผนปรับปรุง</h3>' +
          renderDeltaBadgeHtml(swot.delta) +
        '</div>' +
        '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' +
          box('S', 'จุดแข็ง (Strengths)', swot.S, 'pill-sage') +
          box('W', 'จุดอ่อน / คอขวดภายใน (Weaknesses)', swot.W, 'pill-butter') +
          box('O', 'โอกาสต่อยอด (Opportunities)', swot.O, 'pill-peach') +
          box('T', 'จุดเสี่ยงที่ต้องป้องกัน (Threats / Risks)', swot.T, 'pill-error') +
        '</div>' +
        '<div class="overflow-x-auto">' +
          '<table class="w-full text-left border-collapse">' +
            '<thead><tr class="border-b border-[var(--outline)] text-xs text-[var(--muted)]">' +
              '<th class="py-2 pr-2">ประเด็นและหลักฐานตัวเลข</th>' +
              '<th class="py-2 px-2">ผลกระทบ</th>' +
              '<th class="py-2 px-2">ข้อเสนอแนะปรับปรุงระบบ/การทำงาน</th>' +
              '<th class="py-2 pl-2 text-center">ความเร่งด่วน</th>' +
            '</tr></thead>' +
            '<tbody>' + actionRowsHtml + '</tbody>' +
          '</table>' +
        '</div>' +
      '</div>'
    );
  }

  function buildSwotExcelRows(swot) {
    if (!swot) return [];
    return (swot.actions || []).map(function (a) {
      return {
        'ประเด็นและหลักฐานตัวเลข': a.issue,
        'ผลกระทบ': a.impact,
        'ข้อเสนอแนะปรับปรุง': a.recommendation,
        'ความเร่งด่วน': a.priority
      };
    });
  }

  LMI.ExecutiveSwot = {
    build: buildSwot,
    renderHtml: renderSwotSectionHtml,
    renderDeltaBadge: renderDeltaBadgeHtml,
    buildExcelRows: buildSwotExcelRows
  };

  global.LMI = LMI;
})(window);
