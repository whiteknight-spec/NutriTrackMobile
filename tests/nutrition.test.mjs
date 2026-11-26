import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateTargets,
  validateProfileMetrics,
  summarizeMeals,
  getLocalDayBounds,
  parseOAuthCallbackParams,
  normalizeParsedFood,
} from "../src/utils/nutrition.js";

test("calculateTargets computes Mifflin-St Jeor targets for fat_loss, maintenance, and muscle_gain", () => {
  const maint = calculateTargets({
    weight: 70,
    height: 175,
    age: 24,
    gender: "male",
    goal: "maintenance",
  });
  assert.equal(maint.tdee, 2434);
  assert.equal(maint.targetCals, 2434);
  assert.equal(maint.targetProtein, 140);
  assert.equal(maint.targetFiber, 30);

  const cut = calculateTargets({
    weight: 70,
    height: 175,
    age: 24,
    gender: "female",
    goal: "fat_loss",
  });
  assert.equal(cut.targetCals, cut.tdee - 400);

  const bulk = calculateTargets({
    weight: 70,
    height: 175,
    age: 24,
    gender: "male",
    goal: "muscle_gain",
  });
  assert.equal(bulk.targetCals, bulk.tdee + 350);
});

test("validateProfileMetrics rejects NaN, non-integer age, and out-of-range metrics", () => {
  assert.equal(validateProfileMetrics({ weight: "", height: "175", age: "24" }).valid, false);
  assert.equal(validateProfileMetrics({ weight: "70", height: "175", age: "24.5" }).valid, false);
  assert.equal(validateProfileMetrics({ weight: "10", height: "175", age: "24" }).valid, false);

  const ok = validateProfileMetrics({ weight: "72.5", height: "178", age: "26" });
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.parsed, { weight: 72.5, height: 178, age: 26 });
});

test("summarizeMeals aggregates numeric strings and guards missing fields", () => {
  const totals = summarizeMeals([
    { calories: "350", protein: 20, carbs: 40, fat: 10, fiber: 4 },
    { calories: 150, protein: "10", carbs: null, fat: undefined, fiber: 2 },
  ]);
  assert.deepEqual(totals, { calories: 500, protein: 30, carbs: 40, fat: 10, fiber: 6 });
  assert.deepEqual(summarizeMeals(null), { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
});

test("getLocalDayBounds returns 24h range and YYYY-MM-DD local dateKey", () => {
  const sample = new Date(2026, 10, 26, 15, 30, 0);
  const bounds = getLocalDayBounds(sample);
  assert.equal(bounds.dateKey, "2026-11-26");
  const diffMs = new Date(bounds.endIso).getTime() - new Date(bounds.startIso).getTime();
  assert.equal(diffMs, 24 * 60 * 60 * 1000);
});

test("parseOAuthCallbackParams extracts PKCE code, implicit tokens, and OAuth errors", () => {
  const pkce = parseOAuthCallbackParams("nutritrack://auth/callback?code=abc-123");
  assert.equal(pkce.code, "abc-123");
  assert.equal(pkce.error, null);

  const implicit = parseOAuthCallbackParams(
    "nutritrack://auth/callback#access_token=tok1&refresh_token=ref1"
  );
  assert.equal(implicit.accessToken, "tok1");
  assert.equal(implicit.refreshToken, "ref1");

  const err = parseOAuthCallbackParams(
    "nutritrack://auth/callback?error=access_denied&error_description=User+cancelled"
  );
  assert.equal(err.error, "User cancelled");
});

test("normalizeParsedFood falls back to item sums and guards invalid meal_type", () => {
  const normalized = normalizeParsedFood(
    {
      meal_type: "Brunch",
      summary: "2 Idlis",
      items: [
        { name: "Idli", portion: "2 pcs", calories: 116, protein: 4, carbs: 22, fat: 0.6, fiber: 1 },
      ],
      totals: {},
    },
    "2 idlis"
  );
  assert.equal(normalized.meal_type, "Snack");
  assert.equal(normalized.summary, "2 Idlis");
  assert.equal(normalized.totals.calories, 116);
  assert.equal(normalized.items.length, 1);

  // Zero-calorie beverages should normalize cleanly without failing
  const coffee = normalizeParsedFood(
    {
      meal_type: "Snack",
      summary: "Black Coffee",
      items: [{ name: "Black Coffee", portion: "1 cup", calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }],
      totals: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
    },
    "black coffee"
  );
  assert.equal(coffee.totals.calories, 0);
  assert.equal(coffee.meal_type, "Snack");

  // Minimum calorie floor for extreme fat_loss case
  const tinyCut = calculateTargets({
    weight: 42,
    height: 150,
    age: 60,
    gender: "female",
    goal: "fat_loss",
  });
  assert.equal(tinyCut.targetCals >= 1200, true);

  assert.throws(() => normalizeParsedFood(null), /Could not parse meal data/);
});
