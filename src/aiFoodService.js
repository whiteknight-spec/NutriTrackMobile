import { requireSupabase } from "./supabaseClient";
import { normalizeParsedFood } from "./utils/nutrition";

/**
 * Extracts a descriptive message when Supabase Functions invoke fails.
 */
async function extractEdgeFunctionError(error, data) {
  if (data && typeof data === "object" && typeof data.error === "string" && data.error.trim()) {
    return data.error;
  }

  const context = error?.context;
  if (context && typeof context.json === "function") {
    try {
      const jsonBody = await context.json();
      if (jsonBody?.error) return String(jsonBody.error);
    } catch {
      // Ignore non-JSON error body
    }
  }

  if (context && typeof context.status === "number") {
    if (context.status === 404) {
      return "Edge Function 'parse-food' is not deployed on Supabase yet.";
    }
    return `AI nutrition service error (HTTP ${context.status}).`;
  }

  return error?.message || "Failed to connect to AI nutrition service.";
}

/**
 * Parses a natural-language meal description via the server-side Supabase Edge Function
 * so the xAI Grok API key never ships inside client bundles.
 */
export async function parseFoodInput(userInput) {
  const trimmed = String(userInput ?? "").trim();
  if (!trimmed) {
    throw new Error("Please describe what you ate before logging.");
  }

  const client = requireSupabase();
  const { data, error } = await client.functions.invoke("parse-food", {
    body: { input: trimmed },
  });

  if (error) {
    const message = await extractEdgeFunctionError(error, data);
    throw new Error(message);
  }

  if (data?.error) {
    throw new Error(String(data.error));
  }

  return normalizeParsedFood(data, trimmed);
}
