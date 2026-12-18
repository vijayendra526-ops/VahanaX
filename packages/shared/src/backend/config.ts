/**
 * Backend configuration from Expo public env vars.
 *
 * The apps run in MOCK mode unless BOTH Supabase values are present, so the
 * approved demo flow keeps working with no keys at all. Set
 * EXPO_PUBLIC_BACKEND_MODE=mock to force mock even when keys exist
 * (useful while testing), or =supabase to require real mode.
 *
 * NOTE: Expo inlines EXPO_PUBLIC_* vars at bundle time and only reads .env
 * from each app folder (apps/farmer/.env, apps/driver/.env) — see
 * SETUP-SUNDAY.md. After editing .env, restart Metro with a cleared cache.
 */
export type BackendMode = "mock" | "supabase";

export interface BackendConfig {
  mode: BackendMode;
  supabaseUrl: string | null;
  supabaseAnonKey: string | null;
  googleMapsApiKey: string | null;
}

const clean = (v: string | undefined): string | null => {
  const t = (v ?? "").trim();
  return t.length > 0 && !t.startsWith("your-") ? t : null;
};

export function getBackendConfig(): BackendConfig {
  // Literal process.env.EXPO_PUBLIC_* access is required for Expo inlining.
  const supabaseUrl = clean(process.env.EXPO_PUBLIC_SUPABASE_URL);
  const supabaseAnonKey = clean(process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);
  const googleMapsApiKey = clean(process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY);
  const forced = clean(process.env.EXPO_PUBLIC_BACKEND_MODE)?.toLowerCase();

  let mode: BackendMode = supabaseUrl && supabaseAnonKey ? "supabase" : "mock";
  if (forced === "mock") mode = "mock";
  if (forced === "supabase" && !(supabaseUrl && supabaseAnonKey)) {
    // Never crash the demo because keys are missing — fall back to mock.
    console.warn("[VahanaX] EXPO_PUBLIC_BACKEND_MODE=supabase but Supabase URL/anon key missing; using mock mode.");
    mode = "mock";
  }
  return { mode, supabaseUrl, supabaseAnonKey, googleMapsApiKey };
}

export const isSupabaseConfigured = (): boolean => getBackendConfig().mode === "supabase";
