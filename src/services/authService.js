import { Platform } from "react-native";
import * as WebBrowser from "expo-web-browser";
import * as AuthSession from "expo-auth-session";
import { requireSupabase } from "../supabaseClient";
import { parseOAuthCallbackParams } from "../utils/nutrition";

WebBrowser.maybeCompleteAuthSession();

/**
 * Initiates Google OAuth sign-in across Web, iOS, and Android.
 * - On Web: triggers browser redirect back to window.location.origin.
 * - On Native: uses Expo AuthSession redirect URI + WebBrowser.openAuthSessionAsync
 *   and completes either PKCE code exchange or token session setup.
 */
export async function signInWithGoogle() {
  const supabase = requireSupabase();

  if (Platform.OS === "web") {
    const redirectTo = typeof window !== "undefined" ? window.location.origin : undefined;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
    if (error) throw error;
    return { cancelled: false };
  }

  const redirectTo = AuthSession.makeRedirectUri({
    scheme: "nutritrack",
    path: "auth/callback",
  });

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      skipBrowserRedirect: true,
    },
  });

  if (error) throw error;
  if (!data?.url) {
    throw new Error("Supabase did not return an OAuth authorization URL.");
  }

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type === "cancel" || result.type === "dismiss") {
    return { cancelled: true };
  }
  if (result.type !== "success" || !result.url) {
    throw new Error(`Authentication failed (${result.type}).`);
  }

  const { code, accessToken, refreshToken, error: callbackError } =
    parseOAuthCallbackParams(result.url);

  if (callbackError) {
    throw new Error(callbackError);
  }

  if (code) {
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) throw exchangeError;
    return { cancelled: false };
  }

  if (accessToken && refreshToken) {
    const { error: sessionError } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (sessionError) throw sessionError;
    return { cancelled: false };
  }

  throw new Error("OAuth callback completed without a session token or authorization code.");
}

export async function signOutUser() {
  const supabase = requireSupabase();
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
