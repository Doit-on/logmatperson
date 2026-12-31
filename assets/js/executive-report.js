/**
 * ============================================================================
 * LMI Leave System — Executive Summary & HR Behavioral Analysis (v1.3.0)
 * 100% Free Local Rule-Based Analytics ([ZERO-BILLING-AI])
 * 5 Criteria: Quota Burn | Bradford/Freq | Adjacent-Holiday | Short-Notice | Health
 * ============================================================================
 */
(function (global) {
  'use strict';

  var LMI = global.LMI || {};
  var THAI_MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  var execChartInstance = null;

  function parseIsoDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    if (!m) return null;
    return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  }

  function shiftIso(iso, deltaDays) {
    var d = parseIsoDate(iso);
    if (!d) return '';
    d.setUTCDate(d.getUTCDate() + deltaDays);
    return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2);
  }

  function isOffDay(iso, satWorking, holidaySet) {
    var d = parseIsoDate(iso);
    if (!d) return false;
    var dow = d.getUTCDay();
    if (dow === 0) return true;
    if (!satWorking && dow === 6) return true;
    return Boolean(holidaySet[iso]);
  }

  /**
   * Runs 5-Signal Behavioral Risk Analysis + Monthly Trend across scoped dataset.
   */
  function analyzeExecutiveData(opts) {
    var data = opts.data;
    var periodMode = opts.periodMode || 'MONTH'; // MONTH | QUARTER | YEAR
    var year = Number(opts.year || new Date().getFullYear());
    var settings = opts.settings || {};
    var satWorking = String(settings.saturday_is_working || 'TRUE').toUpperCase() === 'TRUE';

    var holidaySet = {};
    (opts.holidays || []).forEach(function (h) {
      if (String(h.is_active).toUpperCase() === 'FALSE') return;
      holidaySet[String(h.holiday_date).replace(/^'/, '')] = h.holiday_name || '';
    });

    var quotaMap = {};
    var typeNameMap = {};
    (data.leaveTypes || []).forEach(function (lt) {
      quotaMap[lt.type_code] = Number(lt.default_quota_days || 0);
      typeNameMap[lt.type_code] = lt.type_name_th || lt.type_code;
    });

    // Full-year approved requests for accurate Quota Burn calculation
    var allYearApproved = (opts.allRequests || []).filter(function (r) {
      return String(r.status).toUpperCase() === 'APPROVED' &&
        Number(r.leave_year || String(r.start_date || '').slice(0, 4)) === year;
    });

    var freqThreshold = periodMode === 'MONTH' ? 3 : (periodMode === 'QUARTER' ? 5 : 10);

    var employeeAnalytics = (data.employees || []).map(function (emp) {
      var empReqs = (data.requests || []).filter(function (r) { return String(r.emp_id) === String(emp.emp_id); });
      var spells = empReqs.length;
      var totalDays = empReqs.reduce(function (s, r) { return s + Number(r.total_days || 0); }, 0);
      totalDays = Math.round(totalDays * 100) / 100;
      var bradford = Math.round(spells * spells * totalDays);

      var adjacentCount = 0;
      var shortNoticeCount = 0;
      var maxSingleSick = 0;
      var totalSickDays = 0;

      empReqs.forEach(function (r) {
        var prevDay = shiftIso(r.start_date, -1);
        var nextDay = shiftIso(r.end_date || r.start_date, 1);
        if (isOffDay(prevDay, satWorking, holidaySet) || isOffDay(nextDay, satWorking, holidaySet)) {
          adjacentCount++;
        }
        var createdDate = String(r.created_at || '').slice(0, 10);
        var isSick = String(r.leave_type_code || '').toUpperCase() === 'SICK';
        if (createdDate && r.start_date && createdDate >= r.start_date) {
          if (!(isSick && Number(r.total_days || 0) <= 1)) shortNoticeCount++;
        }
        if (isSick) {
          var d = Number(r.total_days || 0);
          totalSickDays = Math.round((totalSickDays + d) * 100) / 100;
          if (d > maxSingleSick) maxSingleSick = d;
        }
      });

      // Check full-year Quota Burn >= 80% on core leave types
      var yearUsageByType = {};
      allYearApproved.forEach(function (r) {
        if (String(r.emp_id) !== String(emp.emp_id)) return;
        var c = String(r.leave_type_code || '').toUpperCase();
        yearUsageByType[c] = (yearUsageByType[c] || 0) + Number(r.total_days || 0);
      });
      var burnedTypes = [];
      ['PERSONAL', 'ANNUAL', 'SICK', 'ADVANCE', 'OTHER'].forEach(function (c) {
        var q = quotaMap[c] || 0;
        var u = yearUsageByType[c] || 0;
        if (q > 0 && (u / q) >= 0.8) {
          burnedTypes.push((typeNameMap[c] || c) + ' ' + Math.round((u / q) * 100) + '%');
        }
      });

      var score = 0;
      var flags = [];
      if (burnedTypes.length > 0) {
        score += 2;
        flags.push('ใช้โควตาสูง (' + burnedTypes.join(', ') + ')');
      }
      if (spells >= freqThreshold || bradford >= 100) {
        score += 2;
        flags.push('ลาถี่ ' + spells + ' ครั้ง (Bradford ' + bradford + ')');
      }
      if (adjacentCount >= 2 && spells > 0 && (adjacentCount / spells) >= 0.5) {
        score += 2;
        flags.push('ลาติดวันหยุด ' + adjacentCount + '/' + spells + ' ครั้ง');
      }
      if (shortNoticeCount >= 2) {
        score += 1;
        flags.push('ลากะทันหัน/ย้อนหลัง ' + shortNoticeCount + ' ครั้ง');
      }
      if (maxSingleSick >= 3 || totalSickDays >= 6) {
        score += 1;
        flags.push('เฝ้าระวังสุขภาพ (ลาป่วย ' + LMI.fmtNum(totalSickDays) + ' วัน)');
      }

      var riskLevel = score >= 3 ? 'HIGH' : (score >= 1 ? 'WATCH' : 'NORMAL');
      var advice = 'การลาอยู่ในเกณฑ์ปกติ';
      if (riskLevel === 'HIGH') {
        advice = 'แนะนำเรียกพูดคุยแบบ 1-on-1 เพื่อสอบถามสาเหตุ ภาระงาน หรือปัญหาสุขภาพ และร่วมวางแผนการทำงาน';
      } else if (riskLevel === 'WATCH') {
        advice = 'ควรติดตามแนวโน้มในรอบถัดไป และหัวหน้างานควรสอบถามความเป็นอยู่เบื้องต้น';
      } else if (spells === 0) {
        advice = 'ปฏิบัติงานสม่ำเสมอ ไม่มีการลาหยุดในช่วงเวลานี้ (Perfect Attendance)';
      }

      return {
        emp_id: emp.emp_id,
        full_name: emp.full_name,
        department: emp.department || 'ไม่ระบุแผนก',
        spells: spells,
        totalDays: totalDays,
        bradford: bradford,
        adjacentCount: adjacentCount,
        shortNoticeCount: shortNoticeCount,
        riskScore: score,
        riskLevel: riskLevel,
        flags: flags,
        advice: advice
      };
    }).sort(function (a, b) {
      return b.riskScore - a.riskScore || b.totalDays - a.totalDays;
    });

    // Monthly Trend (12 months of selected year for executive context)
    var monthlyTrend = [];
    for (var m = 0; m < 12; m++) {
      var mm = ('0' + (m + 1)).slice(-2);
      var mReqs = allYearApproved.filter(function (r) { return String(r.start_date || '').slice(5, 7) === mm; });
      var mDays = Math.round(mReqs.reduce(function (s, r) { return s + Number(r.total_days || 0); }, 0) * 100) / 100;
      monthlyTrend.push({ monthIdx: m, mm: mm, label: THAI_MONTHS_SHORT[m], count: mReqs.length, days: mDays });
    }

    var peakMonth = monthlyTrend.slice().sort(function (a, b) { return b.days - a.days; })[0] || { label: '-', days: 0 };
    var topDept = (data.deptRows || [])[0] || { department: '-', totalDays: 0 };
    var typeTotals = {};
    (data.requests || []).forEach(function (r) {
      var n = r.leave_type_name || r.leave_type_code;
      typeTotals[n] = Math.round(((typeTotals[n] || 0) + Number(r.total_days || 0)) * 100) / 100;
    });
    var topTypeKey = Object.keys(typeTotals).sort(function (a, b) { return typeTotals[b] - typeTotals[a]; })[0] || '-';

    var highList = employeeAnalytics.filter(function (e) { return e.riskLevel === 'HIGH'; });
    var watchList = employeeAnalytics.filter(function (e) { return e.riskLevel === 'WATCH'; });
    var perfectList = employeeAnalytics.filter(function (e) { return e.spells === 0; });

    var analysisObj = {
      employeeAnalytics: employeeAnalytics,
      highList: highList,
      watchList: watchList,
      perfectList: perfectList,
      monthlyTrend: monthlyTrend,
      peakMonth: peakMonth,
      topDept: topDept,
      topLeaveType: { name: topTypeKey, days: typeTotals[topTypeKey] || 0 },
      totalEmp: employeeAnalytics.length,
      totalRequests: (data.requests || []).length,
      grandDays: data.grandDays || 0,
      avgPerEmp: employeeAnalytics.length > 0 ? Math.round((data.grandDays / employeeAnalytics.length) * 100) / 100 : 0
    };
    if (LMI.ExecutiveSwot) {
      analysisObj.swot = LMI.ExecutiveSwot.build({
        analysis: analysisObj,
        data: data,
        allRequests: opts.allRequests || [],
        periodMode: periodMode,
        year: year,
        month: opts.month,
        quarter: opts.quarter,
        department: opts.department || 'ALL',
        statusFilter: opts.statusFilter || 'APPROVED'
      });
    }
    return analysisObj;
  }

  function riskBadgeHtml(level, isPrint) {
    if (level === 'HIGH') return isPrint ? '<strong>[ควรเรียกพูดคุย]</strong>' : '<span class="px-2.5 py-1 rounded-full text-xs font-bold pill-error">🔴 ควรเรียกพูดคุย</span>';
    if (level === 'WATCH') return isPrint ? '<strong>[ควรติดตาม]</strong>' : '<span class="px-2.5 py-1 rounded-full text-xs font-bold pill-butter">🟠 ควรติดตาม</span>';
    return isPrint ? 'ปกติ' : '<span class="px-2.5 py-1 rounded-full text-xs font-semibold pill-sage">🟢 ปกติ</span>';
  }

  function renderBehaviorTableHtml(list, isPrint) {
    var tblCls = isPrint ? 'a4-table' : 'w-full text-left border-collapse text-sm';
    var thCls = isPrint ? '' : 'py-2 px-2 border-b border-[var(--outline)] text-xs text-[var(--muted)]';
    var tdCls = isPrint ? '' : 'py-2.5 px-2 border-b border-[var(--outline-soft)] align-top';
    var numCls = isPrint ? 'a4-num' : 'py-2.5 px-2 border-b border-[var(--outline-soft)] text-right font-mono-num align-top';

    var rows = list.map(function (e) {
      var flagStr = e.flags.length ? e.flags.join(' • ') : 'ไม่พบพฤติกรรมเสี่ยง';
      return (
        '<tr>' +
          '<td class="' + tdCls + ' font-semibold">' + LMI.escHtml(e.full_name) + '<div class="text-[11px] text-[var(--muted)]">' + LMI.escHtml(e.department) + '</div></td>' +
          '<td class="' + numCls + '">' + LMI.fmtNum(e.spells, 0) + '</td>' +
          '<td class="' + numCls + ' font-bold">' + LMI.fmtNum(e.totalDays) + '</td>' +
          '<td class="' + numCls + '">' + LMI.fmtNum(e.bradford, 0) + '</td>' +
          '<td class="' + tdCls + ' whitespace-nowrap">' + riskBadgeHtml(e.riskLevel, isPrint) + '</td>' +
          '<td class="' + tdCls + ' text-xs"><div>' + LMI.escHtml(flagStr) + '</div><div class="text-[11px] text-[var(--muted)] mt-0.5">💡 ' + LMI.escHtml(e.advice) + '</div></td>' +
        '</tr>'
      );
    }).join('');

    return (
      '<table class="' + tblCls + '">' +
        '<thead><tr>' +
          '<th class="' + thCls + '">พนักงาน / แผนก</th>' +
          '<th class="' + (isPrint ? 'a4-num' : thCls + ' text-right') + '">ครั้ง</th>' +
          '<th class="' + (isPrint ? 'a4-num' : thCls + ' text-right') + '">รวมวัน</th>' +
          '<th class="' + (isPrint ? 'a4-num' : thCls + ' text-right') + '">Bradford</th>' +
          '<th class="' + thCls + '">ระดับความเสี่ยง</th>' +
          '<th class="' + thCls + '">สัญญาณพฤติกรรม &amp; ข้อแนะนำผู้บริหาร</th>' +
        '</tr></thead>' +
        '<tbody>' + (rows || '<tr><td colspan="6" class="p-6 text-center text-[var(--muted)]">ไม่มีข้อมูลพนักงาน</td></tr>') + '</tbody>' +
      '</table>'
    );
  }

  var activeRiskFilter = 'ALL'; // ALL | HIGH | WATCH | PERFECT

  function getFilteredBehaviorList(analysis) {
    var list = (analysis && analysis.employeeAnalytics) || [];
    if (activeRiskFilter === 'HIGH') return list.filter(function (e) { return e.riskLevel === 'HIGH'; });
    if (activeRiskFilter === 'WATCH') return list.filter(function (e) { return e.riskLevel === 'WATCH'; });
    if (activeRiskFilter === 'PERFECT') return list.filter(function (e) { return e.spells === 0; });
    return list;
  }

  function renderExecutiveHtml(analysis, periodLabel) {
    var perfectNames = analysis.perfectList.slice(0, 6).map(function (e) { return e.full_name; }).join(', ');
    var perfectExtra = analysis.perfectList.length > 6 ? ' และอีก ' + (analysis.perfectList.length - 6) + ' คน' : '';
    var swotHtml = (analysis.swot && LMI.ExecutiveSwot) ? LMI.ExecutiveSwot.renderHtml(analysis.swot, false) : '';
    var deltaHtml = (analysis.swot && LMI.ExecutiveSwot) ? LMI.ExecutiveSwot.renderDeltaBadge(analysis.swot.delta) : '';
    var filteredList = getFilteredBehaviorList(analysis);
    var filterTagMap = { HIGH: 'กลุ่มควรเรียกพูดคุยด่วน', WATCH: 'กลุ่มควรติดตามใกล้ชิด', PERFECT: 'กลุ่มไม่ขาดลาเลย (Perfect)' };

    return (
      '<div class="space-y-4">' +
        '<div class="grid grid-cols-2 lg:grid-cols-4 gap-3">' +
          execKpi('ควรเรียกพูดคุยด่วน', LMI.fmtNum(analysis.highList.length, 0) + ' คน', 'pill-error', 'record_voice_over', 'HIGH') +
          execKpi('ควรติดตามใกล้ชิด', LMI.fmtNum(analysis.watchList.length, 0) + ' คน', 'pill-butter', 'visibility', 'WATCH') +
          execKpi('ไม่ขาดลาเลย (Perfect)', LMI.fmtNum(analysis.perfectList.length, 0) + ' คน', 'pill-sage', 'workspace_premium', 'PERFECT') +
          execKpi('เฉลี่ยวันลา / พนักงาน', LMI.fmtNum(analysis.avgPerEmp) + ' วัน', 'bg-[var(--sidebar)]', 'analytics', 'ALL') +
        '</div>' +

        '<div class="lmi-card p-5 space-y-2 border-l-4" style="border-left-color:var(--primary)">' +
          '<div class="flex flex-wrap items-center justify-between gap-2">' +
            '<h3 class="text-base font-bold m-0">📌 บทสรุปสำหรับกรรมการผู้จัดการ — ' + LMI.escHtml(periodLabel) + '</h3>' +
            deltaHtml +
          '</div>' +
          '<ul class="list-disc pl-5 text-sm space-y-1 m-0">' +
            '<li>ภาพรวมมีการลาทั้งหมด <strong>' + LMI.fmtNum(analysis.totalRequests, 0) + ' ครั้ง</strong> รวม <strong>' + LMI.fmtNum(analysis.grandDays) + ' วันทำการ</strong> (เฉลี่ย <strong>' + LMI.fmtNum(analysis.avgPerEmp) + ' วัน/คน</strong> จากพนักงาน ' + analysis.totalEmp + ' คน)</li>' +
            '<li>แผนกที่มียอดลาสูงสุด: <strong>' + LMI.escHtml(analysis.topDept.department) + '</strong> (' + LMI.fmtNum(analysis.topDept.totalDays) + ' วัน) • ประเภทการลาหลัก: <strong>' + LMI.escHtml(analysis.topLeaveType.name) + '</strong> (' + LMI.fmtNum(analysis.topLeaveType.days) + ' วัน) • เดือนพีคของปี: <strong>' + LMI.escHtml(analysis.peakMonth.label) + '</strong> (' + LMI.fmtNum(analysis.peakMonth.days) + ' วัน)</li>' +
            '<li>กลุ่มที่ควรให้ความสำคัญ: <strong>🔴 ควรเรียกพูดคุย ' + analysis.highList.length + ' คน</strong> และ <strong>🟠 ควรติดตาม ' + analysis.watchList.length + ' คน</strong></li>' +
            (analysis.perfectList.length > 0 ? '<li>🌟 พนักงานที่ไม่มีวันลาเลยในช่วงนี้ (' + analysis.perfectList.length + ' คน): <span class="text-[var(--muted)]">' + LMI.escHtml(perfectNames + perfectExtra) + '</span></li>' : '') +
          '</ul>' +
        '</div>' +

        swotHtml +

        '<div class="lmi-card p-5">' +
          '<h3 class="text-base font-bold m-0 mb-3">📈 แนวโน้มวันลาสะสมรายเดือนตลอดปี (เปรียบเทียบ 12 เดือน)</h3>' +
          '<div class="h-60"><canvas id="execMonthlyTrendChart"></canvas></div>' +
        '</div>' +

        '<div class="lmi-card p-5 overflow-x-auto space-y-2">' +
          '<div class="flex flex-wrap items-center justify-between gap-2">' +
            '<div class="flex flex-wrap items-center gap-2">' +
              '<h3 class="text-base font-bold m-0">🔍 ตารางวิเคราะห์พฤติกรรมการลารายบุคคล (เรียงตามระดับความน่ากังวล)</h3>' +
              (activeRiskFilter !== 'ALL'
                ? '<span class="px-2.5 py-0.5 rounded-full text-xs font-bold pill-butter">กรอง: ' + filterTagMap[activeRiskFilter] + '</span>' +
                  '<button type="button" data-exec-risk-filter="ALL" class="lmi-btn-secondary !py-1 !px-2.5 !text-xs">แสดงทั้งหมด</button>'
                : '') +
            '</div>' +
            '<span class="text-[11px] text-[var(--muted)]">คลิกการ์ด KPI ด้านบนเพื่อกรองตารางได้ทันที • เกณฑ์ 5 ข้อ</span>' +
          '</div>' +
          '<div id="execBehaviorTableWrap">' + renderBehaviorTableHtml(filteredList, false) + '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function execKpi(label, val, cls, icon, filterKey) {
    var isActive = activeRiskFilter === filterKey && filterKey !== 'ALL';
    return (
      '<button type="button" data-exec-risk-filter="' + filterKey + '" class="lmi-card exec-kpi-filter p-4 flex items-center justify-between gap-2 ' + (isActive ? 'active' : '') + '">' +
        '<div><div class="text-xs text-[var(--muted)] font-semibold">' + label + '</div><div class="text-xl font-bold font-mono-num mt-1">' + val + '</div></div>' +
        '<div class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ' + cls + '"><span class="material-symbols-outlined">' + icon + '</span></div>' +
      '</button>'
    );
  }

  function bindExecutiveInteractions(analysis, onReRender) {
    document.querySelectorAll('[data-exec-risk-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = btn.getAttribute('data-exec-risk-filter') || 'ALL';
        activeRiskFilter = (activeRiskFilter === next && next !== 'ALL') ? 'ALL' : next;
        if (typeof onReRender === 'function') onReRender();
      });
    });
  }

  function drawExecutiveTrendChart(analysis) {
    var canvas = document.getElementById('execMonthlyTrendChart');
    if (!canvas || typeof Chart === 'undefined') return;
    if (execChartInstance) { execChartInstance.destroy(); execChartInstance = null; }
    var isDark = document.documentElement.classList.contains('dark');
    var tickColor = isDark ? '#F5EFEA' : '#193629';

    execChartInstance = new Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels: analysis.monthlyTrend.map(function (m) { return m.label; }),
        datasets: [
          {
            label: 'วันลาสะสม (วัน)',
            data: analysis.monthlyTrend.map(function (m) { return m.days; }),
            backgroundColor: '#264336',
            borderRadius: 6
          },
          {
            label: 'จำนวนครั้งที่ลา',
            data: analysis.monthlyTrend.map(function (m) { return m.count; }),
            backgroundColor: '#9CC20C',
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: tickColor, font: { family: 'Sarabun' } } } },
        scales: {
          x: { ticks: { color: tickColor, font: { family: 'Sarabun' } }, grid: { display: false } },
          y: { beginAtZero: true, ticks: { color: tickColor, font: { family: 'Source Code Pro' } } }
        }
      }
    });
  }

  function buildExecutiveA4Body(analysis) {
    var trendCells = analysis.monthlyTrend.map(function (m) {
      return '<td class="a4-num">' + LMI.fmtNum(m.days) + '</td>';
    }).join('');
    var trendHeads = analysis.monthlyTrend.map(function (m) {
      return '<th class="a4-num">' + m.label + '</th>';
    }).join('');

    return (
      '<table class="a4-table">' +
        '<tr><th>จำนวนครั้งที่ลา</th><td class="a4-num">' + LMI.fmtNum(analysis.totalRequests, 0) + ' ครั้ง</td>' +
            '<th>รวมวันลาทั้งหมด</th><td class="a4-num">' + LMI.fmtNum(analysis.grandDays) + ' วัน</td>' +
            '<th>ควรเรียกพูดคุย / ติดตาม</th><td class="a4-num"><strong>' + analysis.highList.length + ' / ' + analysis.watchList.length + ' คน</strong></td></tr>' +
        '<tr><th>แผนกที่ลาสูงสุด</th><td>' + LMI.escHtml(analysis.topDept.department) + ' (' + LMI.fmtNum(analysis.topDept.totalDays) + ' วัน)</td>' +
            '<th>ประเภทการลาหลัก</th><td>' + LMI.escHtml(analysis.topLeaveType.name) + ' (' + LMI.fmtNum(analysis.topLeaveType.days) + ' วัน)</td>' +
            '<th>ไม่ขาดลาเลย</th><td class="a4-num">' + analysis.perfectList.length + ' คน</td></tr>' +
      '</table>' +
      '<div style="font-weight:700;margin:6pt 0 3pt 0;">แนวโน้มวันลาสะสมรายเดือนตลอดปี (หน่วย: วัน)</div>' +
      '<table class="a4-table"><thead><tr>' + trendHeads + '</tr></thead><tbody><tr>' + trendCells + '</tr></tbody></table>' +
      '<div style="font-weight:700;margin:8pt 0 3pt 0;">ตารางวิเคราะห์พฤติกรรมการลาและคัดกรองพนักงานที่ควรเรียกพูดคุย</div>' +
      renderBehaviorTableHtml(analysis.employeeAnalytics, true) +
      ((analysis.swot && LMI.ExecutiveSwot) ? LMI.ExecutiveSwot.renderHtml(analysis.swot, true) : '')
    );
  }

  function buildExecutiveExcelRows(analysis) {
    return analysis.employeeAnalytics.map(function (e) {
      return {
        'รหัสพนักงาน': String(e.emp_id),
        'ชื่อ-นามสกุล': e.full_name,
        'แผนก': e.department,
        'จำนวนครั้ง': Number(e.spells),
        'รวมวันลา': Number(e.totalDays),
        'Bradford Factor': Number(e.bradford),
        'ลาติดวันหยุด (ครั้ง)': Number(e.adjacentCount),
        'ลากะทันหัน (ครั้ง)': Number(e.shortNoticeCount),
        'ระดับความเสี่ยง': e.riskLevel === 'HIGH' ? 'ควรเรียกพูดคุย' : (e.riskLevel === 'WATCH' ? 'ควรติดตาม' : 'ปกติ'),
        'สัญญาณที่พบ': e.flags.join(' | '),
        'ข้อแนะนำผู้บริหาร': e.advice
      };
    });
  }

  LMI.ExecutiveReport = {
    analyze: analyzeExecutiveData,
    renderHtml: renderExecutiveHtml,
    bindInteractions: bindExecutiveInteractions,
    drawTrendChart: drawExecutiveTrendChart,
    buildA4Body: buildExecutiveA4Body,
    buildExcelRows: buildExecutiveExcelRows
  };

  global.LMI = LMI;
})(window);
