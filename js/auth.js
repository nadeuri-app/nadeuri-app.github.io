import { CONFIG } from './config.js';
export const authReady = !!(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);
let client;
async function sb() {
  if (!client) {
    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
    client = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);
  }
  return client;
}
export async function signIn(provider) {
  const { error } = await (await sb()).auth.signInWithOAuth({ provider, options: { redirectTo: location.origin + location.pathname } });
  if (error) throw error;
}
export async function currentUser() {
  if (!authReady) return null;
  const { data } = await (await sb()).auth.getSession();
  const u = data.session?.user;
  return u ? { name: u.user_metadata?.name || u.user_metadata?.full_name || '회원', provider: u.app_metadata?.provider } : null;
}
export async function signOut() { if (authReady) await (await sb()).auth.signOut(); }
