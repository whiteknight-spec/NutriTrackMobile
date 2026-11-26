import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireSupabase } from "../supabaseClient";
import { getLocalDayBounds } from "../utils/nutrition";

function getStorageKey(userId, dateKey) {
  return `@nutritrack:hydration:${userId}:${dateKey}`;
}

function isMissingHydrationTable(error) {
  const msg = String(error?.message || "").toLowerCase();
  return msg.includes("hydration_logs") && (msg.includes("does not exist") || msg.includes("schema cache"));
}

/**
 * Loads today's hydration count from Supabase when available, falling back to AsyncStorage.
 */
export async function loadTodayHydration(userId, date = new Date()) {
  const { dateKey } = getLocalDayBounds(date);
  const storageKey = getStorageKey(userId, dateKey);

  try {
    const supabase = requireSupabase();
    const { data, error } = await supabase
      .from("hydration_logs")
      .select("glasses")
      .eq("user_id", userId)
      .eq("log_date", dateKey)
      .maybeSingle();

    if (!error && data && typeof data.glasses === "number") {
      await AsyncStorage.setItem(storageKey, String(data.glasses));
      return data.glasses;
    }

    if (error && !isMissingHydrationTable(error)) {
      throw error;
    }
  } catch (err) {
    if (!isMissingHydrationTable(err)) {
      // Fall through to local AsyncStorage cache on offline error
    }
  }

  const cached = await AsyncStorage.getItem(storageKey);
  const parsed = parseInt(cached || "0", 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

/**
 * Saves today's hydration count to AsyncStorage immediately and syncs to Supabase.
 */
export async function saveTodayHydration(userId, glasses, date = new Date()) {
  const safeGlasses = Math.max(0, Math.min(100, Math.round(glasses)));
  const { dateKey } = getLocalDayBounds(date);
  const storageKey = getStorageKey(userId, dateKey);

  await AsyncStorage.setItem(storageKey, String(safeGlasses));

  const supabase = requireSupabase();
  const { error } = await supabase.from("hydration_logs").upsert(
    {
      user_id: userId,
      log_date: dateKey,
      glasses: safeGlasses,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,log_date" }
  );

  if (error && !isMissingHydrationTable(error)) {
    throw error;
  }
}
