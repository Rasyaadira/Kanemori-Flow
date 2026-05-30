// ============================================
// Statistics & Export Module
// ============================================
// Renders stats page: streak, success %, perfect days, weekly chart.
// Also handles CSV export functionality.

import { fetchHabits, groupBySession } from './habits.js';
import { fetchLogsForMonth, buildLogMap, getDayStats } from './logs.js';

// Indonesian month names
const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const SESSION_LABELS = {
  pagi: 'Pagi',
  siang: 'Siang/Sore',
  malam: 'Malam',
};

// ============================================
// Initialize Statistics Page
// ============================================
export async function initStats(user) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  const habits = await fetchHabits(user.id);
  const logs = await fetchLogsForMonth(user.id, year, month);
  const logMap = buildLogMap(logs);
  const daysInMonth = new Date(year, month, 0).getDate();
  const today = now.getDate();

  // Only count up to today for current month
  const maxDay = (year === now.getFullYear() && month === now.getMonth() + 1) ? today : daysInMonth;

  renderStreakCard(habits, logMap, year, month, now);
  renderSuccessCard(habits, logMap, maxDay);
  renderPerfectDaysCard(habits, logMap, maxDay);
  renderWeeklyChart(habits, logMap, daysInMonth, maxDay);

  // Export button
  document.getElementById('export-csv')?.addEventListener('click', () => {
    exportCSV(habits, logs, year, month);
  });
}

// ============================================
// 1. Streak Counter
// ============================================
/**
 * Current streak = consecutive days (ending today/yesterday)
 * where at least 1 habit was completed.
 */
function renderStreakCard(habits, logMap, year, month, now) {
  const container = document.getElementById('stat-streak');
  if (!container) return;

  let streak = 0;
  const checkDate = new Date(now);

  // Go backward from today checking each day
  for (let i = 0; i < 365; i++) {
    const y = checkDate.getFullYear();
    const m = checkDate.getMonth() + 1;
    const d = checkDate.getDate();

    // Check if any habit was completed on this day
    let anyCompleted = false;
    for (const habit of habits) {
      const count = logMap[habit.id]?.[d] || 0;
      // Only count if the logMap is for the same month
      if (y === year && m === month && count >= habit.target) {
        anyCompleted = true;
        break;
      }
    }

    // For simplicity, we only check current month for streak
    if (y !== year || m !== month) break;

    if (anyCompleted) {
      streak++;
    } else if (i > 0) {
      // Allow skipping today if it's not complete yet
      break;
    }

    checkDate.setDate(checkDate.getDate() - 1);
  }

  container.innerHTML = `
    <div class="stat-card">
      <div class="stat-icon">🔥</div>
      <div class="stat-value">${streak}</div>
      <div class="stat-label">Day Streak</div>
      <div class="stat-desc">Consecutive days with at least 1 habit completed</div>
    </div>
  `;
}

// ============================================
// 2. Success Rate Per Habit
// ============================================
function renderSuccessCard(habits, logMap, maxDay) {
  const container = document.getElementById('stat-success');
  if (!container) return;

  const grouped = groupBySession(habits);
  let html = '<div class="stat-card stat-card-wide"><div class="stat-icon">📊</div><h3 class="stat-title">Success Rate per Habit</h3>';
  html += '<div class="success-list">';

  for (const session of ['pagi', 'siang', 'malam']) {
    const sessionHabits = grouped[session];
    if (!sessionHabits || sessionHabits.length === 0) continue;

    html += `<div class="success-session-label">${SESSION_LABELS[session]}</div>`;

    for (const habit of sessionHabits) {
      let completedDays = 0;
      for (let d = 1; d <= maxDay; d++) {
        const count = logMap[habit.id]?.[d] || 0;
        if (count >= habit.target) completedDays++;
      }
      const pct = maxDay > 0 ? Math.round((completedDays / maxDay) * 100) : 0;

      html += `
        <div class="success-row">
          <span class="success-habit-name">${escapeHtml(habit.name)}</span>
          <div class="success-bar-track">
            <div class="success-bar-fill" style="width: ${pct}%"></div>
          </div>
          <span class="success-pct">${pct}%</span>
        </div>
      `;
    }
  }

  html += '</div></div>';
  container.innerHTML = html;
}

// ============================================
// 3. Perfect Days Counter
// ============================================
function renderPerfectDaysCard(habits, logMap, maxDay) {
  const container = document.getElementById('stat-perfect');
  if (!container) return;

  let perfectDays = 0;
  if (habits.length > 0) {
    for (let d = 1; d <= maxDay; d++) {
      const stats = getDayStats(habits, logMap, d);
      if (stats.completed === stats.total && stats.total > 0) {
        perfectDays++;
      }
    }
  }

  container.innerHTML = `
    <div class="stat-card">
      <div class="stat-icon">⭐</div>
      <div class="stat-value">${perfectDays}</div>
      <div class="stat-label">Perfect Days</div>
      <div class="stat-desc">Days with ALL habits completed this month</div>
    </div>
  `;
}

// ============================================
// 4. Weekly Progress Bar Chart (Pure CSS)
// ============================================
function renderWeeklyChart(habits, logMap, daysInMonth, maxDay) {
  const container = document.getElementById('stat-weekly');
  if (!container) return;

  // Split month into weeks (7-day chunks)
  const weeks = [];
  let weekStart = 1;
  while (weekStart <= daysInMonth) {
    const weekEnd = Math.min(weekStart + 6, daysInMonth);
    let total = 0;
    let max = 0;

    for (let d = weekStart; d <= weekEnd; d++) {
      if (d > maxDay) break;
      for (const habit of habits) {
        const count = logMap[habit.id]?.[d] || 0;
        if (count >= habit.target) total++;
      }
      max += habits.length;
    }

    weeks.push({
      label: `W${weeks.length + 1}`,
      range: `${weekStart}–${weekEnd}`,
      total,
      max,
    });

    weekStart = weekEnd + 1;
  }

  // Find max for scale
  const maxTotal = Math.max(...weeks.map((w) => w.total), 1);

  let html = `
    <div class="stat-card stat-card-wide">
      <div class="stat-icon">📈</div>
      <h3 class="stat-title">Weekly Progress</h3>
      <div class="weekly-chart">
  `;

  for (const week of weeks) {
    const heightPct = maxTotal > 0 ? Math.round((week.total / maxTotal) * 100) : 0;
    html += `
      <div class="weekly-bar-wrapper">
        <div class="weekly-bar-value">${week.total}</div>
        <div class="weekly-bar-track">
          <div class="weekly-bar-fill" style="height: ${heightPct}%"></div>
        </div>
        <div class="weekly-bar-label">${week.label}</div>
        <div class="weekly-bar-range">${week.range}</div>
      </div>
    `;
  }

  html += '</div></div>';
  container.innerHTML = html;
}

// ============================================
// Export CSV
// ============================================
function exportCSV(habits, logs, year, month) {
  // Build a lookup: { habitId_date: count }
  const lookup = {};
  for (const log of logs) {
    lookup[`${log.habit_id}_${log.log_date}`] = log.count;
  }

  const daysInMonth = new Date(year, month, 0).getDate();
  const rows = [['Date', 'Habit Name', 'Session', 'Status', 'Target', 'Actual Count']];

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

    for (const habit of habits) {
      const count = lookup[`${habit.id}_${dateStr}`] || 0;
      const status = count >= habit.target ? 'done' : 'not done';

      rows.push([
        dateStr,
        `"${habit.name}"`,
        SESSION_LABELS[habit.session] || habit.session,
        status,
        habit.target,
        count,
      ]);
    }
  }

  // Convert to CSV string
  const csv = rows.map((r) => r.join(',')).join('\n');

  // Download
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `habitflow-export-${MONTH_NAMES[month - 1].toLowerCase()}-${year}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ============================================
// Utility: Escape HTML
// ============================================
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
