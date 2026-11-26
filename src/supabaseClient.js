import { AppState, Platform } from "react-native";
import { createClient } from "@supabase/supabase-js";
import { secureStorage } from "./storage/secureStorage";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() || "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);
export const supabaseConfigError = isSupabaseConfigured
  ? null
  : "Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY in .env.";

function getOrCreateSupabaseClient() {
  if (!isSupabaseConfigured) return null;

  // Reuse singleton across Fast Refresh / HMR reloads to prevent duplicate GoTrueClient instances.
  const cached = globalThis.__nutritrackSupabase;
  if (cached && cached.url === supabaseUrl && cached.key === supabaseAnonKey) {
    return cached.client;
  }

  const client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      storage: secureStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: Platform.OS === "web",
      flowType: "pkce",
    },
  });

  globalThis.__nutritrackSupabase = {
    url: supabaseUrl,
    key: supabaseAnonKey,
    client,
  };

  return client;
}

export const supabase = getOrCreateSupabaseClient();

if (supabase && Platform.OS !== "web" && !globalThis.__nutritrackAuthRefreshListener) {
  globalThis.__nutritrackAuthRefreshListener = AppState.addEventListener("change", (state) => {
    if (state === "active") {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}

export function requireSupabase() {
  if (!supabase) {
    throw new Error(supabaseConfigError || "Supabase client is not initialized.");
  }
  return supabase;
}
