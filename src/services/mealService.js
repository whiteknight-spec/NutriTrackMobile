import { requireSupabase } from "../supabaseClient";
import { getLocalDayBounds } from "../utils/nutrition";

function isMissingColumnError(error, columnName) {
  const msg = String(error?.message || "").toLowerCase();
  return msg.includes(columnName.toLowerCase()) && (msg.includes("column") || msg.includes("schema cache"));
}

export async function fetchTodayMeals(userId, date = new Date()) {
  const supabase = requireSupabase();
  const { startIso, endIso } = getLocalDayBounds(date);

  const { data, error } = await supabase
    .from("meal_logs")
    .select("*")
    .eq("user_id", userId)
    .gte("created_at", startIso)
    .lt("created_at", endIso)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function insertMealLog(userId, parsedFood) {
  const supabase = requireSupabase();

  const baseRecord = {
    user_id: userId,
    meal_type: parsedFood.meal_type || "Snack",
    food_name: parsedFood.summary,
    calories: Math.round(parsedFood.totals.calories || 0),
    protein: Math.round(parsedFood.totals.protein || 0),
    carbs: Math.round(parsedFood.totals.carbs || 0),
    fat: Math.round(parsedFood.totals.fat || 0),
    fiber: Math.round(parsedFood.totals.fiber || 0),
  };

  const recordWithItems = {
    ...baseRecord,
    items: Array.isArray(parsedFood.items) ? parsedFood.items : [],
  };

  const { data, error } = await supabase
    .from("meal_logs")
    .insert([recordWithItems])
    .select()
    .single();

  if (!error) return data;

  // Backward compatibility if `supabase/schema.sql` has not been applied to add `items` column yet
  if (isMissingColumnError(error, "items")) {
    const fallback = await supabase
      .from("meal_logs")
      .insert([baseRecord])
      .select()
      .single();
    if (fallback.error) throw fallback.error;
    return { ...fallback.data, items: parsedFood.items || [] };
  }

  throw error;
}

export async function deleteMealLog(userId, mealId) {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("meal_logs")
    .delete()
    .eq("id", mealId)
    .eq("user_id", userId);

  if (error) throw error;
}
