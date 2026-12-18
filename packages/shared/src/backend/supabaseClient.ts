import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getBackendConfig } from "./config";

/**
 * Supabase client singleton. Returns null in mock mode (no env keys), so
 * callers must handle null — the service layer does this for the screens.
 *
 * The app passes AsyncStorage as the session storage adapter (React Native
 * has no localStorage). Import "react-native-url-polyfill/auto" in the app
 * entry/service module BEFORE anything touches this client.
 */
export interface SessionStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

let client: SupabaseClient | null = null;

export function getSupabaseClient(storage?: SessionStorage): SupabaseClient | null {
  if (client) return client;
  const { mode, supabaseUrl, supabaseAnonKey } = getBackendConfig();
  if (mode !== "supabase" || !supabaseUrl || !supabaseAnonKey) return null;
  client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      storage,
      autoRefreshToken: true,
      persistSession: Boolean(storage),
      detectSessionInUrl: false,
    },
  });
  return client;
}
