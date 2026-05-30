// ============================================
// Authentication Module
// ============================================
// Handles login (Google OAuth + Email/Password), signup, logout,
// and session state management.

import { supabase, getCurrentUser } from './supabase.js';

// ============================================
// Login with Email & Password
// ============================================
export async function loginWithEmail(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
  return data;
}

// ============================================
// Sign Up with Email & Password
// ============================================
export async function signUpWithEmail(email, password) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
  });
  if (error) throw error;
  return data;
}

// ============================================
// Login with Google OAuth
// ============================================
export async function loginWithGoogle() {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin + '/app.html',
    },
  });
  if (error) throw error;
  return data;
}

// ============================================
// Logout
// ============================================
export async function logout() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
  window.location.href = '/index.html';
}

// ============================================
// Auth State Listener
// ============================================
/**
 * Sets up a listener for authentication state changes.
 * Calls the provided callback with the session whenever it changes.
 */
export function onAuthStateChange(callback) {
  supabase.auth.onAuthStateChange((event, session) => {
    callback(event, session);
  });
}

// ============================================
// Auth Guard — Redirect if not authenticated
// ============================================
/**
 * Call this on protected pages (app.html).
 * Redirects to login page if user is not authenticated.
 */
export async function requireAuth() {
  const user = await getCurrentUser();
  if (!user) {
    window.location.href = '/index.html';
    return null;
  }
  return user;
}

// ============================================
// Seed Default Habits for New Users
// ============================================
/**
 * Creates the default set of habits for a first-time user.
 * Checks if the user already has habits before inserting.
 */
export async function seedDefaultHabits(userId) {
  // Check if user already has habits
  const { data: existing, error: checkErr } = await supabase
    .from('habits')
    .select('id')
    .eq('user_id', userId)
    .limit(1);

  if (checkErr) {
    console.error('Error checking existing habits:', checkErr);
    return;
  }

  // Only seed if user has no habits yet
  if (existing && existing.length > 0) return;

  const defaults = [
    // Pagi (Morning)
    { name: 'Olahraga', session: 'pagi', target: 1, sort_order: 0 },
    { name: 'Minum air', session: 'pagi', target: 8, sort_order: 1 },
    { name: 'Ibadah/Sholat', session: 'pagi', target: 1, sort_order: 2 },
    // Siang/Sore (Afternoon/Evening)
    { name: 'Belajar/Kuliah', session: 'siang', target: 1, sort_order: 0 },
    { name: 'Minum air', session: 'siang', target: 8, sort_order: 1 },
    // Malam (Night)
    { name: 'Baca buku', session: 'malam', target: 1, sort_order: 0 },
    { name: 'Ibadah/Sholat', session: 'malam', target: 1, sort_order: 1 },
    { name: 'Belajar/Kuliah', session: 'malam', target: 1, sort_order: 2 },
  ];

  const rows = defaults.map((h) => ({ ...h, user_id: userId }));

  const { error } = await supabase.from('habits').insert(rows);
  if (error) {
    console.error('Error seeding default habits:', error);
  }
}
