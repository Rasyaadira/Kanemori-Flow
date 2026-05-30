// ============================================
// Habits CRUD Module
// ============================================
// Handles creating, reading, updating, and deleting habits.
// All operations are scoped to the current user via RLS.

import { supabase } from './supabase.js';

// ============================================
// Fetch All Habits (for current user)
// ============================================
/**
 * Returns all habits for the given user, sorted by session and sort_order.
 */
export async function fetchHabits(userId) {
  const { data, error } = await supabase
    .from('habits')
    .select('*')
    .eq('user_id', userId)
    .order('sort_order', { ascending: true });

  if (error) {
    console.error('Error fetching habits:', error);
    return [];
  }
  return data || [];
}

// ============================================
// Group Habits by Session
// ============================================
/**
 * Groups a flat array of habits into { pagi: [...], siang: [...], malam: [...] }.
 */
export function groupBySession(habits) {
  const groups = { pagi: [], siang: [], malam: [] };
  for (const habit of habits) {
    if (groups[habit.session]) {
      groups[habit.session].push(habit);
    }
  }
  return groups;
}

// ============================================
// Create a New Habit
// ============================================
export async function createHabit(userId, name, session, target = 1) {
  // Get the current max sort_order for this session
  const { data: existing } = await supabase
    .from('habits')
    .select('sort_order')
    .eq('user_id', userId)
    .eq('session', session)
    .order('sort_order', { ascending: false })
    .limit(1);

  const nextOrder = existing && existing.length > 0 ? existing[0].sort_order + 1 : 0;

  const { data, error } = await supabase
    .from('habits')
    .insert({
      user_id: userId,
      name,
      session,
      target: target || 1,
      sort_order: nextOrder,
    })
    .select()
    .single();

  if (error) {
    console.error('Error creating habit:', error);
    throw error;
  }
  return data;
}

// ============================================
// Update a Habit (name or target)
// ============================================
export async function updateHabit(habitId, updates) {
  const { data, error } = await supabase
    .from('habits')
    .update(updates)
    .eq('id', habitId)
    .select()
    .single();

  if (error) {
    console.error('Error updating habit:', error);
    throw error;
  }
  return data;
}

// ============================================
// Delete a Habit
// ============================================
export async function deleteHabit(habitId) {
  const { error } = await supabase
    .from('habits')
    .delete()
    .eq('id', habitId);

  if (error) {
    console.error('Error deleting habit:', error);
    throw error;
  }
}
