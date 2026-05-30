// ============================================
// Habit Logs Module
// ============================================
// Handles reading and toggling daily habit completion logs.
// Uses upsert to efficiently create/update log entries.

import { supabase } from './supabase.js';

// ============================================
// Fetch Logs for a Given Month
// ============================================
/**
 * Returns all habit_logs for the user within a specific month.
 * @param {string} userId
 * @param {number} year - e.g. 2026
 * @param {number} month - 1-indexed (1 = January)
 * @returns {Array} Array of log objects
 */
export async function fetchLogsForMonth(userId, year, month) {
  // Build date range for the month
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

  const { data, error } = await supabase
    .from('habit_logs')
    .select('*')
    .eq('user_id', userId)
    .gte('log_date', startDate)
    .lte('log_date', endDate);

  if (error) {
    console.error('Error fetching logs:', error);
    return [];
  }
  return data || [];
}

// ============================================
// Toggle / Update a Habit Log
// ============================================
/**
 * Toggles or increments the count for a habit on a specific date.
 * For habits with target=1, it toggles between 0 and 1.
 * For habits with target>1, it cycles 0 → 1 → 2 → ... → target → 0.
 *
 * @param {string} userId
 * @param {string} habitId
 * @param {string} date - ISO date string (YYYY-MM-DD)
 * @param {number} currentCount - current count in the cell
 * @param {number} target - the habit's target value
 * @returns {object} The updated/created log entry
 */
export async function toggleLog(userId, habitId, date, currentCount, target) {
  // Calculate next count value (cycle through 0 to target)
  const nextCount = currentCount >= target ? 0 : currentCount + 1;

  const { data, error } = await supabase
    .from('habit_logs')
    .upsert(
      {
        habit_id: habitId,
        user_id: userId,
        log_date: date,
        count: nextCount,
      },
      {
        onConflict: 'habit_id,log_date',
      }
    )
    .select()
    .single();

  if (error) {
    console.error('Error toggling log:', error);
    throw error;
  }
  return data;
}

// ============================================
// Build a Lookup Map for Logs
// ============================================
/**
 * Converts an array of log entries into a nested map for fast lookups:
 * { habitId: { day: count } }
 *
 * @param {Array} logs - Array of habit_log objects
 * @returns {Object} Nested map
 */
export function buildLogMap(logs) {
  const map = {};
  for (const log of logs) {
    if (!map[log.habit_id]) {
      map[log.habit_id] = {};
    }
    // Extract day number from log_date
    const day = new Date(log.log_date).getDate();
    map[log.habit_id][day] = log.count;
  }
  return map;
}

// ============================================
// Get Completion Stats for a Day
// ============================================
/**
 * Counts how many habits were completed on a specific day.
 * A habit is "completed" if its count >= its target.
 *
 * @param {Array} habits - Array of habit objects
 * @param {Object} logMap - Nested log map from buildLogMap
 * @param {number} day - Day number (1-31)
 * @returns {{ completed: number, total: number }}
 */
export function getDayStats(habits, logMap, day) {
  let completed = 0;
  const total = habits.length;

  for (const habit of habits) {
    const count = logMap[habit.id]?.[day] || 0;
    if (count >= habit.target) {
      completed++;
    }
  }

  return { completed, total };
}
