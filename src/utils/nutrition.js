export const VALID_GENDERS = new Set(["male", "female"]);
export const VALID_GOALS = new Set(["fat_loss", "maintenance", "muscle_gain"]);
export const VALID_MEAL_TYPES = new Set(["Breakfast", "Lunch", "Dinner", "Snack"]);

/**
 * Validates raw weight, height, and age strings from the profile setup form.
 * Returns parsed finite numbers or field-level validation errors.
 */
export function validateProfileMetrics({ weight, height, age }) {
  const errors = [];
  const parsedWeight = Number(String(weight ?? "").trim());
  const parsedHeight = Number(String(height ?? "").trim());
  const parsedAge = Number(String(age ?? "").trim());

  if (!Number.isFinite(parsedWeight) || parsedWeight < 20 || parsedWeight > 350) {
    errors.push("Weight must be between 20 and 350 kg.");
  }
  if (!Number.isFinite(parsedHeight) || parsedHeight < 90 || parsedHeight > 260) {
    errors.push("Height must be between 90 and 260 cm.");
  }
  if (!Number.isInteger(parsedAge) || parsedAge < 12 || parsedAge > 110) {
    errors.push("Age must be a whole number between 12 and 110.");
  }

  return {
    valid: errors.length === 0,
    errors,
    parsed: {
      weight: parsedWeight,
      height: parsedHeight,
      age: parsedAge,
    },
  };
}

/**
 * Calculates daily energy and macro targets using the Mifflin-St Jeor equation.
 */
export function calculateTargets({ weight, height, age, gender, goal }) {
  const rawW = parseFloat(weight);
  const rawH = parseFloat(height);
  const rawA = parseInt(age, 10);

  const w = Number.isFinite(rawW) && rawW > 0 ? rawW : 70;
  const h = Number.isFinite(rawH) && rawH > 0 ? rawH : 175;
  const a = Number.isFinite(rawA) && rawA > 0 ? rawA : 24;

  const safeGender = VALID_GENDERS.has(gender) ? gender : "male";
  const safeGoal = VALID_GOALS.has(goal) ? goal : "maintenance";

  let bmr = 10 * w + 6.25 * h - 5 * a;
  bmr = safeGender === "female" ? bmr - 161 : bmr + 5;
  const tdee = Math.round(bmr * 1.45);

  let targetCals = tdee;
  if (safeGoal === "fat_loss") targetCals = Math.max(1200, Math.round(tdee - 400));
  if (safeGoal === "muscle_gain") targetCals = Math.round(tdee + 350);

  const targetProtein = Math.round(w * 2.0);
  const targetFat = Math.round((targetCals * 0.25) / 9);
  const targetCarbs = Math.max(
    0,
    Math.round((targetCals - (targetProtein * 4 + targetFat * 9)) / 4)
  );
  const targetFiber = 30;
  const waterTarget = Math.round(Math.max(2.0, w * 0.035) * 10) / 10;

  return { targetCals, targetProtein, targetCarbs, targetFat, targetFiber, waterTarget, tdee };
}

/**
 * Sums calories and macronutrients across an array of meal log records.
 */
export function summarizeMeals(meals) {
  if (!Array.isArray(meals)) {
    return { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  }
  return meals.reduce(
    (acc, item) => ({
      calories: acc.calories + (Number(item?.calories) || 0),
      protein: acc.protein + (Number(item?.protein) || 0),
      carbs: acc.carbs + (Number(item?.carbs) || 0),
      fat: acc.fat + (Number(item?.fat) || 0),
      fiber: acc.fiber + (Number(item?.fiber) || 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
  );
}

/**
 * Returns local calendar day ISO start/end timestamps plus a YYYY-MM-DD local date key.
 */
export function getLocalDayBounds(date = new Date()) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setDate(end.getDate() + 1);

  const year = start.getFullYear();
  const month = String(start.getMonth() + 1).padStart(2, "0");
  const day = String(start.getDate()).padStart(2, "0");

  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
    dateKey: `${year}-${month}-${day}`,
  };
}

/**
 * Extracts OAuth callback parameters (PKCE code, implicit tokens, or errors)
 * from both URL search query parameters and URL hash fragments.
 */
export function parseOAuthCallbackParams(callbackUrl) {
  if (!callbackUrl || typeof callbackUrl !== "string") {
    return { code: null, accessToken: null, refreshToken: null, error: null };
  }

  const parsed = new URL(callbackUrl, "https://nutritrack.local");
  const params = {};

  parsed.searchParams.forEach((value, key) => {
    params[key] = value;
  });

  if (parsed.hash) {
    new URLSearchParams(parsed.hash.replace(/^#/, "")).forEach((value, key) => {
      params[key] = value;
    });
  }

  return {
    code: params.code || null,
    accessToken: params.access_token || null,
    refreshToken: params.refresh_token || null,
    error: params.error_description || params.error || params.errorCode || null,
  };
}

function toSafeDecimal(value) {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? Math.round(num * 10) / 10 : 0;
}

/**
 * Normalizes and validates parsed AI food JSON before persisting or rendering.
 */
export function normalizeParsedFood(raw, fallbackSummary = "Meal") {
  if (!raw || typeof raw !== "object") {
    throw new Error("Could not parse meal data from AI.");
  }

  const items = Array.isArray(raw.items)
    ? raw.items.map((item) => ({
        name: typeof item?.name === "string" && item.name.trim() ? item.name.trim() : "Food item",
        portion: typeof item?.portion === "string" && item.portion.trim() ? item.portion.trim() : "1 serving",
        calories: toSafeDecimal(item?.calories),
        protein: toSafeDecimal(item?.protein),
        carbs: toSafeDecimal(item?.carbs),
        fat: toSafeDecimal(item?.fat),
        fiber: toSafeDecimal(item?.fiber),
      }))
    : [];

  const rawTotals = raw.totals && typeof raw.totals === "object" ? raw.totals : null;
  if (!rawTotals && items.length === 0) {
    throw new Error("AI response did not include nutrition totals or items.");
  }

  const fromItems = (key) =>
    Math.round(items.reduce((sum, item) => sum + item[key], 0) * 10) / 10;

  const totals = {
    calories: rawTotals ? toSafeDecimal(rawTotals.calories) || fromItems("calories") : fromItems("calories"),
    protein: rawTotals ? toSafeDecimal(rawTotals.protein) || fromItems("protein") : fromItems("protein"),
    carbs: rawTotals ? toSafeDecimal(rawTotals.carbs) || fromItems("carbs") : fromItems("carbs"),
    fat: rawTotals ? toSafeDecimal(rawTotals.fat) || fromItems("fat") : fromItems("fat"),
    fiber: rawTotals ? toSafeDecimal(rawTotals.fiber) || fromItems("fiber") : fromItems("fiber"),
  };

  const meal_type = VALID_MEAL_TYPES.has(raw.meal_type) ? raw.meal_type : "Snack";
  const summary =
    typeof raw.summary === "string" && raw.summary.trim()
      ? raw.summary.trim()
      : fallbackSummary;

  return { meal_type, summary, items, totals };
}
