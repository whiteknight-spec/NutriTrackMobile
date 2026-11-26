const VIRTUAL_MODULES = new Map([
  [
    "react-native",
    `
export const Platform = {
  get OS() { return globalThis.__TEST_MOCKS__.platformOS ?? "ios"; },
};
export const AppState = {
  addEventListener(event, handler) {
    globalThis.__TEST_MOCKS__.appStateListeners.push({ event, handler });
    return { remove() {} };
  },
};
`,
  ],
  [
    "expo-secure-store",
    `
export function getItemAsync(k) { return globalThis.__TEST_MOCKS__.secureStore.getItemAsync(k); }
export function setItemAsync(k, v) { return globalThis.__TEST_MOCKS__.secureStore.setItemAsync(k, v); }
export function deleteItemAsync(k) { return globalThis.__TEST_MOCKS__.secureStore.deleteItemAsync(k); }
`,
  ],
  [
    "@react-native-async-storage/async-storage",
    `
export default {
  getItem: (k) => globalThis.__TEST_MOCKS__.asyncStorage.getItem(k),
  setItem: (k, v) => globalThis.__TEST_MOCKS__.asyncStorage.setItem(k, v),
  removeItem: (k) => globalThis.__TEST_MOCKS__.asyncStorage.removeItem(k),
};
`,
  ],
  [
    "expo-web-browser",
    `
export function maybeCompleteAuthSession() { return globalThis.__TEST_MOCKS__.webBrowser.maybeCompleteAuthSession(); }
export function openAuthSessionAsync(url, redirect) { return globalThis.__TEST_MOCKS__.webBrowser.openAuthSessionAsync(url, redirect); }
`,
  ],
  [
    "expo-auth-session",
    `
export function makeRedirectUri(opts) { return globalThis.__TEST_MOCKS__.authSession.makeRedirectUri(opts); }
`,
  ],
  [
    "@supabase/supabase-js",
    `
export function createClient(url, key, opts) {
  return globalThis.__TEST_MOCKS__.createClient(url, key, opts);
}
`,
  ],
]);

export async function resolve(specifier, context, nextResolve) {
  if (VIRTUAL_MODULES.has(specifier)) {
    return { shortCircuit: true, url: `mock:${specifier}` };
  }
  if (
    (specifier.startsWith("./") || specifier.startsWith("../")) &&
    !/\.[a-z0-9]+$/i.test(specifier)
  ) {
    return nextResolve(`${specifier}.js`, context);
  }
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url.startsWith("mock:")) {
    const specifier = url.slice("mock:".length);
    return {
      shortCircuit: true,
      format: "module",
      source: VIRTUAL_MODULES.get(specifier),
    };
  }
  return nextLoad(url, context);
}
