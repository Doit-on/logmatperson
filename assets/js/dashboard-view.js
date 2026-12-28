/**
 * ============================================================================
 * LMI Leave System — Dashboard View (KPIs, Chart.js Bar Chart, Today/Upcoming)
 * ============================================================================
 */
(function (global) {
  'use strict';

  var LMI = global.LMI || {};
  var chartInstance = null;
  var chartMode = 'DEPT'; // DEPT | TYPE

  function renderDashboardView(container) {
    var st = LMI.App.state;
    var reqs = (st.requests || []).filter(function (r) {
      return String(r.status).toUpperCase() !== 'CANCELLED';
    });
    var today = LMI.todayIso();

    var onLeaveToday = reqs.filter(function (r) {
      return String(r.status).toUpperCase() === 'APPROVED' && today >= r.start_date && today <= r.end_date;
    });
    var pendingList = reqs.filter(function (r) {
      return ['PENDING', 'CANCEL_REQUESTED'].indexOf(String(r.status).toUpperCase()) !== -1;
    });
    var approvedList = reqs.filter(function (r) {
      return String(r.status).toUpperCase() === 'APPROVED';
    });
    var totalApprovedDays = approvedList.reduce(function (acc, r) {
      return acc + Number(r.total_days || 0);
    }, 0);

    var upcomingCutoff = new Date();
    upcomingCutoff.setDate(upcomingCutoff.getDate() + 14);
    var cutoffIso = upcomingCutoff.toISOString().slice(0, 10);
    var upcomingList = reqs.filter(function (r) {
      return ['APPROVED', 'PENDING'].indexOf(String(r.status).toUpperCase()) !== -1 &&
        r.start_date > today && r.start_date <= cutoffIso;
    }).sort(function (a, b) {
      return String(a.start_date).localeCompare(String(b.start_date));
    });

    container.innerHTML =
      '<div class="space-y-5">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div><h2 class="text-xl font-bold m-0">Dashboard ตรวจสอบและติดตามการลา</h2>' +
          '<p class="text-xs text-[var(--muted)] m-0">ภาพรวมสถิติการลาประจำปี ' + (Number(st.year || 2026) + 543) + '</p></div>' +
          '<div class="inline-flex rounded-xl border border-[var(--outline)] overflow-hidden">' +
            '<button type="button" id="dashChartDeptBtn" class="px-3 text-xs font-semibold ' + (chartMode === 'DEPT' ? 'bg-[var(--primary)] text-white' : '') + '">แยกตามแผนก</button>' +
            '<button type="button" id="dashChartTypeBtn" class="px-3 text-xs font-semibold ' + (chartMode === 'TYPE' ? 'bg-[var(--primary)] text-white' : '') + '">แยกตามประเภทการลา</button>' +
          '</div>' +
        '</div>' +

        '<div class="grid grid-cols-2 lg:grid-cols-4 gap-3">' +
          kpiCard('พนักงานที่ลาวันนี้', LMI.fmtNum(onLeaveToday.length, 0), 'คน', 'pill-peach', 'today', true) +
          kpiCard('รายการรออนุมัติ', LMI.fmtNum(pendingList.length, 0), 'รายการ', 'pill-butter', 'pending_actions', false) +
          kpiCard('รายการที่อนุมัติแล้ว', LMI.fmtNum(approvedList.length, 0), 'รายการ', 'pill-sage', 'verified', false) +
          kpiCard('วันลาสะสมรวม (อนุมัติ)', LMI.fmtNum(totalApprovedDays), 'วัน', 'bg-[var(--sidebar)]', 'summarize', false) +
        '</div>' +

        '<div class="lmi-card p-5">' +
          '<h3 class="text-base font-bold m-0 mb-3">📊 กราฟแท่งสถิติจำนวนวันลา (' + (chartMode === 'DEPT' ? 'แยกตามแผนก' : 'แยกตามประเภทการลา') + ')</h3>' +
          (approvedList.length === 0
            ? '<div class="p-8 text-center rounded-xl bg-[var(--sidebar)] text-sm text-[var(--muted)]">ยังไม่มีข้อมูลวันลาที่อนุมัติสำหรับแสดงกราฟ</div>'
            : '<div class="h-72"><canvas id="leaveSummaryChart"></canvas></div>') +
        '</div>' +

        '<div class="grid grid-cols-1 lg:grid-cols-2 gap-5">' +
          '<div class="lmi-card p-5">' +
            '<h3 class="text-base font-bold m-0 mb-3">🗓️ พนักงานที่ลาวันนี้ (' + LMI.fmtThaiDate(today) + ')</h3>' +
            renderBriefList(onLeaveToday, 'วันนี้ไม่มีพนักงานลาหยุด (ปฏิบัติงานครบทีม)') +
          '</div>' +
          '<div class="lmi-card p-5">' +
            '<h3 class="text-base font-bold m-0 mb-3">🔜 รายการที่กำลังจะถึงกำหนดลา (14 วันข้างหน้า)</h3>' +
            renderBriefList(upcomingList, 'ยังไม่มีรายการลาที่กำลังจะถึงใน 14 วันข้างหน้า') +
          '</div>' +
        '</div>' +
      '</div>';

    document.getElementById('dashChartDeptBtn').addEventListener('click', function () {
      chartMode = 'DEPT'; renderDashboardView(container);
    });
    document.getElementById('dashChartTypeBtn').addEventListener('click', function () {
      chartMode = 'TYPE'; renderDashboardView(container);
    });

    if (approvedList.length > 0 && typeof Chart !== 'undefined') {
      drawBarChart(approvedList);
    }
  }

  function kpiCard(title, value, unit, badgeClass, icon, isHero) {
    return (
      '<div class="lmi-card ' + (isHero ? 'bento-hero-card ' : '') + 'p-4 flex items-center justify-between gap-3">' +
        '<div>' +
          '<div class="text-xs text-[var(--muted)] font-semibold">' + LMI.escHtml(title) + '</div>' +
          '<div class="text-2xl font-bold font-mono-num mt-1">' + LMI.escHtml(value) + ' <span class="text-xs font-normal text-[var(--muted)]">' + LMI.escHtml(unit) + '</span></div>' +
        '</div>' +
        '<div class="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ' + badgeClass + '">' +
          '<span class="material-symbols-outlined">' + icon + '</span>' +
        '</div>' +
      '</div>'
    );
  }

  function renderBriefList(items, emptyText) {
    if (!items.length) {
      return '<div class="p-5 rounded-xl bg-[var(--sidebar)] text-center text-sm text-[var(--muted)]">' + LMI.escHtml(emptyText) + '</div>';
    }
    return '<div class="space-y-2.5">' + items.map(function (r) {
      var meta = LMI.CONFIG.STATUS_META[r.status] || { label: r.status, pill: 'pill-butter' };
      return (
        '<div class="p-3 rounded-xl border border-[var(--outline-soft)] flex items-center justify-between gap-3">' +
          '<div class="min-w-0">' +
            '<div class="font-bold text-sm truncate">' + LMI.escHtml(r.emp_name) + ' <span class="text-xs font-normal text-[var(--muted)]">(' + LMI.escHtml(r.department) + ')</span></div>' +
            '<div class="text-xs text-[var(--muted)]">' + LMI.escHtml(r.leave_type_name) + ' • ' + LMI.fmtThaiDate(r.start_date) + (r.end_date !== r.start_date ? ' – ' + LMI.fmtThaiDate(r.end_date) : '') + ' (' + LMI.fmtNum(r.total_days) + ' วัน)</div>' +
          '</div>' +
          '<span class="px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 ' + meta.pill + '">' + LMI.escHtml(meta.label) + '</span>' +
        '</div>'
      );
    }).join('') + '</div>';
  }

  function drawBarChart(approvedList) {
    var canvas = document.getElementById('leaveSummaryChart');
    if (!canvas) return;
    if (chartInstance) { chartInstance.destroy(); chartInstance = null; }

    var bucket = {};
    approvedList.forEach(function (r) {
      var key = chartMode === 'DEPT' ? (r.department || 'ไม่ระบุแผนก') : (r.leave_type_name || r.leave_type_code);
      bucket[key] = Math.round(((bucket[key] || 0) + Number(r.total_days || 0)) * 100) / 100;
    });

    var labels = Object.keys(bucket);
    var values = labels.map(function (k) { return bucket[k]; });
    var isDark = document.documentElement.classList.contains('dark');
    var uiStyle = document.documentElement.getAttribute('data-ui-style') || 'pastel';
    var tickColor = isDark ? '#F5EFEA' : '#193629';
    var barBg = uiStyle === 'bento' ? '#22C55E' : (uiStyle === 'neumorphism' ? '#F25939' : '#9CC20C');
    var barBorder = uiStyle === 'bento' ? '#0A0A0A' : (uiStyle === 'neumorphism' ? '#DC4829' : '#264336');

    chartInstance = new Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: 'จำนวนวันลาสะสม (วัน)',
          data: values,
          backgroundColor: barBg,
          borderColor: barBorder,
          borderWidth: uiStyle === 'bento' ? 0 : 1.5,
          borderRadius: uiStyle === 'bento' ? 12 : 8
        }]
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

  LMI.DashboardView = { render: renderDashboardView };
  global.LMI = LMI;
})(window);
