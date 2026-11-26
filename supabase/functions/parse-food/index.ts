// Supabase Edge Function: parse-food
// Deploy with:
//   supabase secrets set GROK_API_KEY=your_xai_key
//   supabase functions deploy parse-food

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const VALID_MEAL_TYPES = new Set(["Breakfast", "Lunch", "Dinner", "Snack"]);
const MAX_INPUT_LENGTH = 500;

const SYSTEM_PROMPT = `You are a certified sports nutritionist and precision food intelligence engine.
The user will describe their meal in ANY language (Tamil, Tanglish, English, Hindi, etc.) or slang.

Your task:
1. Identify all food items and portions.
2. Accurately calculate: Calories (kcal), Protein (g), Carbs (g), Fat (g), Fiber (g).
3. Detect meal slot: "Breakfast", "Lunch", "Dinner", or "Snack".
4. Provide a clean summary in English.
5. Return ONLY a valid raw JSON object without markdown wrappers or commentary.

Required JSON Structure:
{
  "meal_type": "Breakfast",
  "summary": "3 Idlis with Sambar",
  "items": [
    {
      "name": "Idli",
      "portion": "3 pieces",
      "calories": 174,
      "protein": 6.0,
      "carbs": 33.0,
      "fat": 0.9,
      "fiber": 1.5
    }
  ],
  "totals": {
    "calories": 174,
    "protein": 6.0,
    "carbs": 33.0,
    "fat": 0.9,
    "fiber": 1.5
  }
}`;

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

function toSafeNumber(value: unknown): number {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? Math.round(num * 10) / 10 : 0;
}

function extractJsonObject(rawContent: string): Record<string, unknown> {
  const cleaned = rawContent
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("AI response was not valid JSON.");
  }
}

async function verifyAuthenticatedUser(req: Request): Promise<{ ok: true } | { ok: false; response: Response }> {
  const authHeader = req.headers.get("Authorization");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");

  if (!authHeader) {
    return { ok: false, response: jsonResponse({ error: "Missing Authorization header." }, 401) };
  }
  if (!supabaseUrl || !supabaseAnonKey) {
    return { ok: false, response: jsonResponse({ error: "Supabase runtime env is missing." }, 500) };
  }

  const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      Authorization: authHeader,
      apikey: supabaseAnonKey,
    },
  });

  if (!userRes.ok) {
    return { ok: false, response: jsonResponse({ error: "Unauthorized session." }, 401) };
  }
  return { ok: true };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  const authCheck = await verifyAuthenticatedUser(req);
  if (!authCheck.ok) {
    return authCheck.response;
  }

  const grokApiKey = Deno.env.get("GROK_API_KEY");
  if (!grokApiKey) {
    return jsonResponse(
      { error: "GROK_API_KEY secret is not configured in Supabase Edge Function secrets." },
      500
    );
  }

  let body: { input?: unknown };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON request body." }, 400);
  }

  const userInput = typeof body.input === "string" ? body.input.trim() : "";
  if (!userInput) {
    return jsonResponse({ error: "Meal description cannot be empty." }, 400);
  }
  if (userInput.length > MAX_INPUT_LENGTH) {
    return jsonResponse(
      { error: `Meal description exceeds ${MAX_INPUT_LENGTH} characters.` },
      400
    );
  }

  const model = Deno.env.get("GROK_MODEL") || "grok-4";

  try {
    const xaiRes = await fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${grokApiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: `User consumed: "${userInput}"` },
        ],
        temperature: 0.1,
      }),
    });

    const payload = await xaiRes.json().catch(() => ({}));
    if (!xaiRes.ok) {
      const apiMessage =
        (payload as { error?: { message?: string } | string })?.error &&
        typeof (payload as { error?: unknown }).error === "object"
          ? ((payload as { error?: { message?: string } }).error?.message ?? "Unknown xAI API error")
          : String((payload as { error?: unknown })?.error ?? xaiRes.statusText);
      return jsonResponse(
        { error: `xAI API error (${xaiRes.status}): ${apiMessage}` },
        502
      );
    }

    const content = (payload as { choices?: Array<{ message?: { content?: string } }> })
      ?.choices?.[0]?.message?.content;
    if (!content) {
      return jsonResponse({ error: "xAI returned an empty completion." }, 502);
    }

    const parsed = extractJsonObject(content);
    const items = Array.isArray(parsed.items)
      ? parsed.items.map((item: Record<string, unknown>) => ({
          name: typeof item?.name === "string" && item.name.trim() ? item.name.trim() : "Food item",
          portion: typeof item?.portion === "string" && item.portion.trim() ? item.portion.trim() : "1 serving",
          calories: toSafeNumber(item?.calories),
          protein: toSafeNumber(item?.protein),
          carbs: toSafeNumber(item?.carbs),
          fat: toSafeNumber(item?.fat),
          fiber: toSafeNumber(item?.fiber),
        }))
      : [];

    const rawTotals = (parsed.totals && typeof parsed.totals === "object" ? parsed.totals : {}) as Record<
      string,
      unknown
    >;

    const sumFromItems = (key: "calories" | "protein" | "carbs" | "fat" | "fiber") =>
      Math.round(items.reduce((acc, item) => acc + item[key], 0) * 10) / 10;

    const totals = {
      calories: toSafeNumber(rawTotals.calories) || sumFromItems("calories"),
      protein: toSafeNumber(rawTotals.protein) || sumFromItems("protein"),
      carbs: toSafeNumber(rawTotals.carbs) || sumFromItems("carbs"),
      fat: toSafeNumber(rawTotals.fat) || sumFromItems("fat"),
      fiber: toSafeNumber(rawTotals.fiber) || sumFromItems("fiber"),
    };

    const mealType =
      typeof parsed.meal_type === "string" && VALID_MEAL_TYPES.has(parsed.meal_type)
        ? parsed.meal_type
        : "Snack";

    const summary =
      typeof parsed.summary === "string" && parsed.summary.trim()
        ? parsed.summary.trim()
        : userInput;

    return jsonResponse({
      meal_type: mealType,
      summary,
      items,
      totals,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to parse meal input.";
    return jsonResponse({ error: message }, 500);
  }
});
