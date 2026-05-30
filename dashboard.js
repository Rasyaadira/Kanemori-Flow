// ============================================
// Dashboard Module
// ============================================
// Renders the habit tracking grid (rows=habits, cols=days)
// and the GitHub-style heatmap below it.

import { fetchHabits, groupBySession } from './habits.js';
import { fetchLogsForMonth, toggleLog, buildLogMap, getDayStats } from './logs.js';

// ============================================
// Module State
// ============================================
let currentYear;
let currentMonth; // 1-indexed
let currentUser = null;
let habits = [];
let logMap = {};

// Indonesian month names
const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

// Session display labels
const SESSION_LABELS = {
  pagi: '🌅 Pagi',
  siang: '☀️ Siang/Sore',
  malam: '🌙 Malam',
};

// Heatmap color scale (GitHub-style, blue variant)
const HEATMAP_COLORS = [
  { min: 0, max: 0, color: '#161b22' },
  { min: 1, max: 2, color: '#0e4a6e' },
  { min: 3, max: 4, color: '#0969a2' },
  { min: 5, max: 6, color: '#1d9fd8' },
  { min: 7, max: Infinity, color: '#58c8f5' },
];

// ============================================
// Initialize Dashboard
// ============================================
export async function initDashboard(user) {
  currentUser = user;

  // Default to current month/year
  const now = new Date();
  currentYear = now.getFullYear();
  currentMonth = now.getMonth() + 1; // JS months are 0-indexed

  // Set up month navigation event listeners
  document.getElementById('prev-month')?.addEventListener('click', () => navigateMonth(-1));
  document.getElementById('next-month')?.addEventListener('click', () => navigateMonth(1));

  await loadDashboard();
}

// ============================================
// Navigate Months
// ============================================
async function navigateMonth(delta) {
  currentMonth += delta;
  if (currentMonth > 12) {
    currentMonth = 1;
    currentYear++;
  } else if (currentMonth < 1) {
    currentMonth = 12;
    currentYear--;
  }
  await loadDashboard();
}

// ============================================
// Load All Dashboard Data
// ============================================
async function loadDashboard() {
  // Update header
  const header = document.getElementById('month-header');
  if (header) {
    header.textContent = `${MONTH_NAMES[currentMonth - 1]} ${currentYear}`;
  }

  // Fetch habits and logs
  habits = await fetchHabits(currentUser.id);
  const logs = await fetchLogsForMonth(currentUser.id, currentYear, currentMonth);
  logMap = buildLogMap(logs);

  // Render components
  renderHabitGrid();
  renderHeatmap();
}

// ============================================
// Render the Habit Tracking Grid
// ============================================
function renderHabitGrid() {
  const container = document.getElementById('habit-grid');
  if (!container) return;

  const daysInMonth = new Date(currentYear, currentMonth, 0).getDate();
  const grouped = groupBySession(habits);

  let html = '';

  // Day number header row
  html += '<div class="grid-table">';
  html += '<div class="grid-header-row">';
  html += '<div class="grid-habit-label grid-corner">Habit</div>';
  for (let d = 1; d <= daysInMonth; d++) {
    const isToday = isCurrentDay(d);
    html += `<div class="grid-day-header ${isToday ? 'today' : ''}">${d}</div>`;
  }
  html += '</div>';

  // Render each session group
  for (const session of ['pagi', 'siang', 'malam']) {
    const sessionHabits = grouped[session];
    if (!sessionHabits || sessionHabits.length === 0) continue;

    // Session separator row
    html += `<div class="grid-session-row">`;
    html += `<div class="grid-session-label" style="grid-column: 1 / -1">${SESSION_LABELS[session]}</div>`;
    html += `</div>`;

    // Habit rows
    for (const habit of sessionHabits) {
      html += `<div class="grid-row">`;
      html += `<div class="grid-habit-label" title="${habit.name}${habit.target > 1 ? ' (target: ' + habit.target + ')' : ''}">`;
      html += `<span class="habit-name-text">${escapeHtml(habit.name)}</span>`;
      if (habit.target > 1) {
        html += `<span class="habit-target-badge">${habit.target}</span>`;
      }
      html += `</div>`;

      for (let d = 1; d <= daysInMonth; d++) {
        const count = logMap[habit.id]?.[d] || 0;
        const isComplete = count >= habit.target;
        const isToday = isCurrentDay(d);
        const dateStr = `${currentYear}-${String(currentMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

        // Calculate fill percentage for partial completions
        const fillPct = habit.target > 1 ? Math.min((count / habit.target) * 100, 100) : (isComplete ? 100 : 0);

        let cellClass = 'grid-cell';
        if (isComplete) cellClass += ' complete';
        else if (count > 0) cellClass += ' partial';
        if (isToday) cellClass += ' today';

        let cellContent = '';
        if (habit.target > 1 && count > 0) {
          cellContent = `<span class="cell-count">${count}</span>`;
        } else if (isComplete) {
          cellContent = '<span class="cell-check">✓</span>';
        }

        html += `<div class="${cellClass}" 
                      data-habit-id="${habit.id}" 
                      data-date="${dateStr}" 
                      data-count="${count}" 
                      data-target="${habit.target}"
                      ${habit.target > 1 && count > 0 ? `style="--fill-pct: ${fillPct}%"` : ''}
                      title="${escapeHtml(habit.name)}: ${count}/${habit.target}">
                    ${cellContent}
                  </div>`;
      }
      html += `</div>`;
    }
  }

  html += '</div>';
  container.innerHTML = html;

  // Attach click handlers to cells
  container.querySelectorAll('.grid-cell').forEach((cell) => {
    cell.addEventListener('click', handleCellClick);
  });
}

// ============================================
// Handle Cell Click (Toggle/Cycle)
// ============================================
async function handleCellClick(e) {
  const cell = e.currentTarget;
  const habitId = cell.dataset.habitId;
  const date = cell.dataset.date;
  const currentCount = parseInt(cell.dataset.count, 10);
  const target = parseInt(cell.dataset.target, 10);

  // Optimistic UI update
  const nextCount = currentCount >= target ? 0 : currentCount + 1;
  const isComplete = nextCount >= target;
  const fillPct = target > 1 ? Math.min((nextCount / target) * 100, 100) : (isComplete ? 100 : 0);

  cell.dataset.count = nextCount;
  cell.classList.toggle('complete', isComplete);
  cell.classList.toggle('partial', nextCount > 0 && !isComplete);

  if (target > 1) {
    cell.style.setProperty('--fill-pct', `${fillPct}%`);
    cell.innerHTML = nextCount > 0 ? `<span class="cell-count">${nextCount}</span>` : '';
  } else {
    cell.innerHTML = isComplete ? '<span class="cell-check">✓</span>' : '';
  }

  cell.title = `${nextCount}/${target}`;

  try {
    // Persist to Supabase
    await toggleLog(currentUser.id, habitId, date, currentCount, target);

    // Update logMap locally
    if (!logMap[habitId]) logMap[habitId] = {};
    const day = parseInt(date.split('-')[2], 10);
    logMap[habitId][day] = nextCount;

    // Re-render heatmap to reflect changes
    renderHeatmap();
  } catch (err) {
    // Revert on error
    console.error('Failed to toggle log:', err);
    cell.dataset.count = currentCount;
    cell.classList.toggle('complete', currentCount >= target);
    cell.classList.toggle('partial', currentCount > 0 && currentCount < target);
    await loadDashboard(); // Full reload as fallback
  }
}

// ============================================
// Render GitHub-Style Heatmap
// ============================================
function renderHeatmap() {
  const container = document.getElementById('heatmap');
  if (!container) return;

  const daysInMonth = new Date(currentYear, currentMonth, 0).getDate();

  let html = '<div class="heatmap-grid">';

  for (let d = 1; d <= daysInMonth; d++) {
    const stats = getDayStats(habits, logMap, d);
    const color = getHeatmapColor(stats.completed);
    const dateStr = `${d} ${MONTH_NAMES[currentMonth - 1]}`;
    const tooltip = `${dateStr} — ${stats.completed}/${stats.total} habits completed`;

    html += `<div class="heatmap-cell" style="background-color: ${color}" title="${tooltip}">
               <span class="heatmap-tooltip">${tooltip}</span>
             </div>`;
  }

  html += '</div>';

  // Legend
  html += '<div class="heatmap-legend">';
  html += '<span class="heatmap-legend-label">Less</span>';
  for (const level of HEATMAP_COLORS) {
    html += `<div class="heatmap-legend-cell" style="background-color: ${level.color}"></div>`;
  }
  html += '<span class="heatmap-legend-label">More</span>';
  html += '</div>';

  container.innerHTML = html;
}

// ============================================
// Utility: Get Heatmap Color
// ============================================
function getHeatmapColor(completedCount) {
  for (const level of HEATMAP_COLORS) {
    if (completedCount >= level.min && completedCount <= level.max) {
      return level.color;
    }
  }
  return HEATMAP_COLORS[HEATMAP_COLORS.length - 1].color;
}

// ============================================
// Utility: Check if day is today
// ============================================
function isCurrentDay(day) {
  const now = new Date();
  return now.getFullYear() === currentYear
    && now.getMonth() + 1 === currentMonth
    && now.getDate() === day;
}

// ============================================
// Utility: Escape HTML to prevent XSS
// ============================================
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// Export for use in stats module
export function getDashboardState() {
  return { currentYear, currentMonth, habits, logMap };
}
