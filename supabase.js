// ============================================
// Supabase Client Initialization
// ============================================
// Replace these with your actual Supabase project credentials.
// Find them at: Supabase Dashboard → Settings → API

const SUPABASE_URL = 'https://setwashrvimkhlkxcwvr.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNldHdhc2hydmlta2hsa3hjd3ZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAxNDA5ODIsImV4cCI6MjA5NTcxNjk4Mn0.aqpixo5n74P3Lxb9mCDwHFBiwGd1d66agHF3RkbC2uM';

// Import the Supabase JS client from CDN
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Create and export the Supabase client instance
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ============================================
// Session Helper
// ============================================

/**
 * Returns the current authenticated user, or null if not logged in.
 */
export async function getCurrentUser() {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) {
    console.error('Error getting user:', error.message);
    return null;
  }
  return user;
}

/**
 * Returns the current session, or null if not active.
 */
export async function getSession() {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) {
    console.error('Error getting session:', error.message);
    return null;
  }
  return session;
}
