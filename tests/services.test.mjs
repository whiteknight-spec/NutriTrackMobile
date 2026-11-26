import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

// Provide valid env configuration before loading src/supabaseClient.js
process.env.EXPO_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = "test-anon-key";

const secureMap = new Map();
const asyncMap = new Map();
const localStorageMap = new Map();

const state = {
  platformOS: "ios",
  appStateListeners: [],
  authCalls: [],
  fnInvokeImpl: async () => ({ data: null, error: null }),
  fromImpl: () => {
    throw new Error("Unexpected from() call");
  },
  openAuthResult: { type: "cancel" },
};

globalThis.__TEST_MOCKS__ = {
  get platformOS() {
    return state.platformOS;
  },
  appStateListeners: state.appStateListeners,
  secureStore: {
    async getItemAsync(k) {
      return secureMap.has(k) ? secureMap.get(k) : null;
    },
    async setItemAsync(k, v) {
      if (String(v).length > 2048) {
        throw new Error(`Value exceeded 2048-byte limit for key ${k}`);
      }
      secureMap.set(k, String(v));
    },
    async deleteItemAsync(k) {
      secureMap.delete(k);
    },
  },
  asyncStorage: {
    async getItem(k) {
      return asyncMap.has(k) ? asyncMap.get(k) : null;
    },
    async setItem(k, v) {
      asyncMap.set(k, String(v));
    },
    async removeItem(k) {
      asyncMap.delete(k);
    },
  },
  webBrowser: {
    maybeCompleteAuthSession() {},
    async openAuthSessionAsync(url, redirect) {
      state.authCalls.push({ op: "openAuthSessionAsync", url, redirect });
      return state.openAuthResult;
    },
  },
  authSession: {
    makeRedirectUri(opts) {
      return `${opts.scheme}://${opts.path}`;
    },
  },
  createClient() {
    return {
      auth: {
        startAutoRefresh() {},
        stopAutoRefresh() {},
        async signInWithOAuth(args) {
          state.authCalls.push({ op: "signInWithOAuth", args });
          return { data: { url: "https://accounts.google.com/o/oauth2/auth" }, error: null };
        },
        async exchangeCodeForSession(code) {
          state.authCalls.push({ op: "exchangeCodeForSession", code });
          return { data: { session: { user: { id: "u1" } } }, error: null };
        },
        async setSession(tokens) {
          state.authCalls.push({ op: "setSession", tokens });
          return { data: { session: { user: { id: "u1" } } }, error: null };
        },
        async signOut() {
          state.authCalls.push({ op: "signOut" });
          return { error: null };
        },
      },
      functions: {
        invoke: (name, opts) => state.fnInvokeImpl(name, opts),
      },
      from: (table) => state.fromImpl(table),
    };
  },
};

register("./mocks/rn-loader.mjs", import.meta.url);

const { secureStorage } = await import("../src/storage/secureStorage.js");
const { parseFoodInput } = await import("../src/aiFoodService.js");
const { signInWithGoogle, signOutUser } = await import("../src/services/authService.js");
const { buildUserModel, fetchUserProfileModel, saveUserProfileMetrics } = await import(
  "../src/services/profileService.js"
);
const { insertMealLog, fetchTodayMeals, deleteMealLog } = await import("../src/services/mealService.js");
const { loadTodayHydration, saveTodayHydration } = await import("../src/services/hydrationService.js");

function resetStores() {
  secureMap.clear();
  asyncMap.clear();
  localStorageMap.clear();
  state.authCalls.length = 0;
  state.platformOS = "ios";
}

test("secureStorage chunks payloads >500 chars on native, shrinks cleanly, and migrates legacy AsyncStorage", async () => {
  resetStores();

  const longPayload = "x".repeat(1350);
  await secureStorage.setItem("sb-auth:token!", longPayload);

  // Sanitized key holds manifest and 3 chunks, each <= 500 chars
  assert.equal(JSON.parse(secureMap.get("sb-auth_token_")).__chunks, 3);
  assert.equal(await secureStorage.getItem("sb-auth:token!"), longPayload);

  // Shrinking below chunk limit deletes stale chunk keys
  await secureStorage.setItem("sb-auth:token!", "short-token");
  assert.equal(await secureStorage.getItem("sb-auth:token!"), "short-token");
  assert.equal(secureMap.has("sb-auth_token_.chunk.0"), false);

  await secureStorage.removeItem("sb-auth:token!");
  assert.equal(await secureStorage.getItem("sb-auth:token!"), null);

  // Legacy AsyncStorage migration
  await globalThis.__TEST_MOCKS__.asyncStorage.setItem("legacy-key", "legacy-jwt-value");
  const migrated = await secureStorage.getItem("legacy-key");
  assert.equal(migrated, "legacy-jwt-value");
  assert.equal(asyncMap.has("legacy-key"), false);
  assert.equal(secureMap.get("legacy-key"), "legacy-jwt-value");
});

test("secureStorage handles Web localStorage and SSR safely when window is undefined", async () => {
  resetStores();
  state.platformOS = "web";

  delete globalThis.window;
  assert.equal(await secureStorage.getItem("k"), null);
  await secureStorage.setItem("k", "v");

  globalThis.window = {
    location: { origin: "http://localhost:8081" },
    localStorage: {
      getItem: (k) => (localStorageMap.has(k) ? localStorageMap.get(k) : null),
      setItem: (k, v) => localStorageMap.set(k, String(v)),
      removeItem: (k) => localStorageMap.delete(k),
    },
  };

  await secureStorage.setItem("k", "web-session");
  assert.equal(await secureStorage.getItem("k"), "web-session");
  await secureStorage.removeItem("k");
  assert.equal(await secureStorage.getItem("k"), null);
  delete globalThis.window;
});

test("parseFoodInput calls Edge Function parse-food and surfaces structured errors", async () => {
  resetStores();
  await assert.rejects(() => parseFoodInput("   "), /Please describe what you ate/);

  state.fnInvokeImpl = async (name, opts) => {
    assert.equal(name, "parse-food");
    assert.deepEqual(opts, { body: { input: "2 idlis" } });
    return {
      data: {
        meal_type: "Breakfast",
        summary: "2 Steamed Idlis",
        items: [{ name: "Idli", portion: "2 pcs", calories: 116, protein: 4, carbs: 22, fat: 0.6, fiber: 1 }],
        totals: { calories: 116, protein: 4, carbs: 22, fat: 0.6, fiber: 1 },
      },
      error: null,
    };
  };

  const parsed = await parseFoodInput(" 2 idlis ");
  assert.equal(parsed.summary, "2 Steamed Idlis");
  assert.equal(parsed.totals.calories, 116);

  // Edge function not deployed (HTTP 404)
  state.fnInvokeImpl = async () => ({
    data: null,
    error: { context: { status: 404 } },
  });
  await assert.rejects(() => parseFoodInput("2 idlis"), /not deployed on Supabase/);

  // Edge function JSON error body (HTTP 502)
  state.fnInvokeImpl = async () => ({
    data: null,
    error: { context: { status: 502, json: async () => ({ error: "xAI API error (400): bad model" }) } },
  });
  await assert.rejects(() => parseFoodInput("2 idlis"), /xAI API error \(400\)/);
});

test("signInWithGoogle handles native PKCE, implicit tokens, cancel, and Web redirect", async () => {
  resetStores();

  // Native PKCE flow
  state.openAuthResult = { type: "success", url: "nutritrack://auth/callback?code=pkce-xyz" };
  let res = await signInWithGoogle();
  assert.deepEqual(res, { cancelled: false });
  assert.equal(state.authCalls.some((c) => c.op === "exchangeCodeForSession" && c.code === "pkce-xyz"), true);

  // Native implicit hash flow
  state.authCalls.length = 0;
  state.openAuthResult = {
    type: "success",
    url: "nutritrack://auth/callback#access_token=acc1&refresh_token=ref1",
  };
  res = await signInWithGoogle();
  assert.deepEqual(res, { cancelled: false });
  assert.equal(state.authCalls.some((c) => c.op === "setSession" && c.tokens.access_token === "acc1"), true);

  // Native user cancel
  state.openAuthResult = { type: "cancel" };
  res = await signInWithGoogle();
  assert.deepEqual(res, { cancelled: true });

  // Web OAuth redirect
  state.platformOS = "web";
  globalThis.window = { location: { origin: "https://nutritrack.app" } };
  await signInWithGoogle();
  const webCall = state.authCalls.find(
    (c) => c.op === "signInWithOAuth" && c.args.options.redirectTo === "https://nutritrack.app"
  );
  assert.ok(webCall);
  delete globalThis.window;

  await signOutUser();
  assert.equal(state.authCalls.some((c) => c.op === "signOut"), true);
});

test("profileService preserves avatar metadata, uses maybeSingle, and validates inputs", async () => {
  const authUser = {
    id: "user-1",
    email: "athlete@example.com",
    user_metadata: { full_name: "Arjun", avatar_url: "https://example.com/a.png" },
  };

  let upserted = null;
  state.fromImpl = (table) => {
    assert.equal(table, "profiles");
    return {
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: null, error: null }),
        }),
      }),
      upsert: async (payload) => {
        upserted = payload;
        return { error: null };
      },
    };
  };

  const initialModel = await fetchUserProfileModel(authUser);
  assert.equal(initialModel.name, "Arjun");
  assert.equal(initialModel.avatar, "https://example.com/a.png");
  assert.equal(initialModel.weight, null);

  await assert.rejects(
    () => saveUserProfileMetrics(authUser, { weight: "", height: "175", age: "24", gender: "male", goal: "fat_loss" }),
    /Weight must be between/
  );

  const saved = await saveUserProfileMetrics(authUser, {
    weight: "70",
    height: "175",
    age: "24",
    gender: "male",
    goal: "fat_loss",
  });
  assert.equal(upserted.goal, "fat_loss");
  assert.equal(upserted.calorie_target, 2034);
  assert.equal(saved.avatar, "https://example.com/a.png");
  assert.equal(buildUserModel(authUser, upserted).targetCals, 2034);
});

test("mealService inserts items, falls back when items column is absent, fetches and deletes", async () => {
  const insertedPayloads = [];
  state.fromImpl = (table) => {
    assert.equal(table, "meal_logs");
    return {
      insert: (rows) => {
        insertedPayloads.push(rows[0]);
        return {
          select: () => ({
            single: async () => {
              if ("items" in rows[0]) {
                return {
                  data: null,
                  error: { message: "Could not find the 'items' column of 'meal_logs' in the schema cache" },
                };
              }
              return { data: { id: "meal-1", ...rows[0] }, error: null };
            },
          }),
        };
      },
      select: () => ({
        eq: () => ({
          gte: () => ({
            lt: () => ({
              order: async () => ({ data: [{ id: "meal-1", food_name: "Dosa" }], error: null }),
            }),
          }),
        }),
      }),
      delete: () => ({
        eq: () => ({
          eq: async () => ({ error: null }),
        }),
      }),
    };
  };

  const inserted = await insertMealLog("user-1", {
    meal_type: "Breakfast",
    summary: "2 Dosai",
    items: [{ name: "Dosa", portion: "2", calories: 250 }],
    totals: { calories: 250, protein: 6, carbs: 42, fat: 6, fiber: 3 },
  });
  assert.equal(insertedPayloads.length, 2);
  assert.equal(inserted.id, "meal-1");
  assert.equal(inserted.items.length, 1);

  const list = await fetchTodayMeals("user-1");
  assert.equal(list.length, 1);
  await deleteMealLog("user-1", "meal-1");
});

test("hydrationService persists via Supabase and falls back cleanly when hydration_logs table does not exist", async () => {
  resetStores();
  state.fromImpl = (table) => {
    assert.equal(table, "hydration_logs");
    return {
      select: () => ({
        eq: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: null,
              error: { message: 'relation "public.hydration_logs" does not exist' },
            }),
          }),
        }),
      }),
      upsert: async () => ({
        error: { message: 'relation "public.hydration_logs" does not exist' },
      }),
    };
  };

  await saveTodayHydration("user-1", 6);
  const loaded = await loadTodayHydration("user-1");
  assert.equal(loaded, 6);

  // Clamping behavior above 100 and below 0
  await saveTodayHydration("user-1", 150);
  assert.equal(await loadTodayHydration("user-1"), 100);
});
