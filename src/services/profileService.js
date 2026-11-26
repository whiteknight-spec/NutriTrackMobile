import { requireSupabase } from "../supabaseClient";
import { calculateTargets, validateProfileMetrics } from "../utils/nutrition";

/**
 * Combines the Supabase Auth user record with the persisted `profiles` row.
 */
export function buildUserModel(authUser, profile) {
  const email = authUser?.email || "";
  const fallbackName = email ? email.split("@")[0] : "Athlete";

  return {
    id: authUser.id,
    email,
    name: profile?.name || authUser.user_metadata?.full_name || fallbackName,
    avatar: authUser.user_metadata?.avatar_url || "",
    weight: profile?.weight != null ? Number(profile.weight) : null,
    height: profile?.height != null ? Number(profile.height) : null,
    age: profile?.age != null ? Number(profile.age) : null,
    gender: profile?.gender || "male",
    goal: profile?.goal || "maintenance",
    targetCals: profile?.calorie_target != null ? Number(profile.calorie_target) : 2400,
    targetProtein: profile?.protein_target != null ? Number(profile.protein_target) : 150,
    targetCarbs: profile?.carbs_target != null ? Number(profile.carbs_target) : 260,
    targetFat: profile?.fat_target != null ? Number(profile.fat_target) : 70,
    targetFiber: profile?.fiber_target != null ? Number(profile.fiber_target) : 30,
    waterTarget: profile?.water_target != null ? Number(profile.water_target) : 3.0,
  };
}

export async function fetchUserProfileModel(authUser) {
  const supabase = requireSupabase();
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", authUser.id)
    .maybeSingle();

  if (error) throw error;
  return buildUserModel(authUser, profile);
}

export async function saveUserProfileMetrics(authUser, form) {
  const validation = validateProfileMetrics(form);
  if (!validation.valid) {
    throw new Error(validation.errors[0]);
  }

  const targets = calculateTargets({
    ...validation.parsed,
    gender: form.gender,
    goal: form.goal,
  });

  const payload = {
    id: authUser.id,
    name: authUser.user_metadata?.full_name || authUser.email?.split("@")[0] || "Athlete",
    weight: validation.parsed.weight,
    height: validation.parsed.height,
    age: validation.parsed.age,
    gender: form.gender,
    goal: form.goal,
    calorie_target: targets.targetCals,
    protein_target: targets.targetProtein,
    carbs_target: targets.targetCarbs,
    fat_target: targets.targetFat,
    fiber_target: targets.targetFiber,
    water_target: targets.waterTarget,
    updated_at: new Date().toISOString(),
  };

  const supabase = requireSupabase();
  const { error } = await supabase.from("profiles").upsert(payload);
  if (error) throw error;

  return buildUserModel(authUser, payload);
}
