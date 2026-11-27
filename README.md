# NutriTrackMobile

Cross-platform AI nutrition, macro, and hydration tracking app built with **Expo SDK 57**, **React Native 0.86**, **Supabase**, and an **xAI Grok** Supabase Edge Function.

Track meals naturally in **English, Tamil, Tanglish, Hindi**, or everyday slang—the backend AI parses portions into calories, protein, carbs, fat, fiber, and meal slots while keeping API keys strictly off client devices.

---

## How It Works

```mermaid
flowchart LR
  A[AuthView<br/>Google OAuth] --> B{Profile Metrics<br/>Set?}
  B -- No --> C[GoalSetupView<br/>Gender, Goal, Weight, Height, Age]
  C -->|Mifflin-St Jeor Targets| D[DashboardView<br/>Calorie Ring, Macros, Hydration, Meals]
  B -- Yes --> D
  D <--> E[QuickLogView<br/>Supabase Edge Function: parse-food]
  D <--> F[ProfileView<br/>Avatar, Metrics Summary, Sign Out]
```

1. **Sign In**: Authenticate via Google OAuth (`Web` redirect or `iOS`/`Android` in-app browser via `nutritrack://auth/callback`). Sessions persist in encrypted native Keychain/Keystore via chunked `expo-secure-store` (or `localStorage` on Web).
2. **Baseline Setup**: Enter **Gender**, **Goal** (`Fat Loss`, `Maintain`, or `Muscle Gain`), **Weight**, **Height**, and **Age** to compute daily calorie, protein, carbs, fat, fiber, and water targets.
3. **Quick AI Meal Log**: Describe a meal in plain text (e.g., *"3 idlis with sambar"* or *"200g chicken biryani"*). The `parse-food` Edge Function invokes xAI Grok server-side and returns structured item breakdowns and macro totals saved to `meal_logs`.
4. **Daily Overview**: Monitor the calorie progress ring, macro progress bars, persisted water glass counter (`0.25L` per glass), and today's meal journal with two-tap deletion and pull-to-refresh.

---

## Features

- **Cross-Platform OAuth Authentication**: Supports PKCE code exchange and implicit token callbacks on Web, iOS, and Android (`expo-web-browser` + `expo-auth-session` + custom scheme `nutritrack://`).
- **Encrypted Native Session Storage**: Chunks JWT payloads into <=500-char entries inside `expo-secure-store` (with one-time migration from legacy `AsyncStorage` sessions) and SSR-guarded Web `localStorage`.
- **Server-Side AI Nutrition Engine**: Calls xAI (`/v1/chat/completions`, defaulting to `grok-4`) strictly inside a JWT-authenticated Supabase Edge Function (`supabase/functions/parse-food/index.ts`) so `GROK_API_KEY` never enters client bundles.
- **Personalized Macro & Water Calculator**: Uses Mifflin-St Jeor BMR (`1.45` activity factor) adjusted for `fat_loss` (`-400 kcal`, `1200 kcal` floor), `maintenance`, or `muscle_gain` (`+350 kcal`).
- **Dual-Layer Hydration Persistence**: Updates `AsyncStorage` immediately and syncs daily glass counts to Supabase `hydration_logs` (`(user_id, log_date)`), gracefully handling offline or unmigrated databases.
- **Resilient Meal Journal**: Stores itemized AI breakdowns in `meal_logs.items` (`jsonb`) with automatic backward-compatible fallback if the `items` column has not yet been applied.
- **Dark-First Cross-Platform UI**: Apple Health inspired dark palette (`#000000`), `react-native-safe-area-context` insets, `expo-status-bar`, `KeyboardAvoidingView`, responsive Web layout (`maxWidth: 680`), and inline `ErrorBanner` alerts across every screen.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Expo `~57.0.34`, React `19.2.3`, React Native `0.86.3`, React Native Web `~0.21.0` |
| Auth & Database | `@supabase/supabase-js` (`^2.109.0`), PostgreSQL + Row Level Security |
| Native Modules | `expo-secure-store`, `expo-web-browser`, `expo-auth-session`, `expo-linking`, `expo-crypto`, `expo-status-bar`, `expo-splash-screen`, `react-native-safe-area-context`, `react-native-svg`, `@expo/vector-icons` |
| AI Backend | Supabase Edge Functions (Deno) + xAI Chat Completions (`grok-4` default) |
| Testing | Node.js built-in test runner (`node --test`) with custom ESM loader mocks |

---

## Project Structure

```text
.
├── App.js                             # Root SafeAreaProvider, auth/session sync, tab shell
├── app.json                           # Expo SDK 57 config, scheme `nutritrack`, dark UI & plugins
├── package.json                       # Dependencies and npm scripts
├── .env.example                       # Public Supabase environment variable template
├── src/
│   ├── aiFoodService.js               # Invokes Supabase `parse-food` Edge Function
│   ├── supabaseClient.js              # Singleton Supabase client + AppState auto-refresh
│   ├── theme.js                       # Dark palette, macro config, gender/goal options
│   ├── styles.js                      # Shared responsive styles
│   ├── components/
│   │   ├── ErrorBanner.js             # Inline dismissible cross-platform error banner
│   │   └── ProgressRing.js            # SVG daily calorie ring indicator
│   ├── screens/
│   │   ├── AuthView.js                # Google sign-in landing view
│   │   ├── GoalSetupView.js           # Metrics, gender & goal selectors, target preview
│   │   ├── DashboardView.js           # Calorie ring, macros, hydration, today's meals
│   │   ├── QuickLogView.js            # Natural-language AI meal logger & breakdown card
│   │   └── ProfileView.js             # Google avatar, body metrics summary, sign out
│   ├── services/
│   │   ├── authService.js             # Cross-platform Google OAuth & sign-out
│   │   ├── hydrationService.js        # Hydration sync (Supabase + AsyncStorage cache)
│   │   ├── mealService.js             # Meal log CRUD + schema fallback
│   │   └── profileService.js          # Profile read/upsert & user model builder
│   ├── storage/
│   │   └── secureStorage.js           # Chunked SecureStore adapter + Web localStorage
│   └── utils/
│       └── nutrition.js               # Pure target math, input validation, OAuth/AI parsers
├── supabase/
│   ├── config.toml                    # Edge Function config (`verify_jwt = true`)
│   ├── schema.sql                     # Tables (`profiles`, `meal_logs`, `hydration_logs`) & RLS
│   └── functions/parse-food/index.ts  # Server-side Grok food parser Edge Function
└── tests/
    ├── mocks/rn-loader.mjs            # Node module loader mocks for RN/Expo/Supabase
    ├── nutrition.test.mjs             # Unit tests for nutrition math & parsers
    └── services.test.mjs              # Service & SecureStore integration tests
```

---

## Setup & Deployment

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Client Environment Variables

Copy `.env.example` to `.env` and fill in your Supabase project values:

```bash
cp .env.example .env
```

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

> **Security Note:** Never add `GROK_API_KEY` or any `EXPO_PUBLIC_GROK_API_KEY` to `.env`. Keep the xAI key strictly in Supabase Edge Function secrets.

### 3. Apply Database Schema & Deploy the Edge Function

1. Run [supabase/schema.sql](supabase/schema.sql) inside the **Supabase Dashboard → SQL Editor** to create `profiles`, `meal_logs`, `hydration_logs`, indexes, and Row Level Security policies.
2. Link your project, set your xAI secret, and deploy `parse-food`:

```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase secrets set GROK_API_KEY=<your-xai-api-key>
# Optional: override the default model (grok-4)
# supabase secrets set GROK_MODEL=grok-4
supabase functions deploy parse-food
```

### 4. Configure Google OAuth Redirects

In **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**, allowlist:
- `http://localhost:8081` (Expo Web local dev)
- `nutritrack://auth/callback` (iOS & Android Development / Production builds)

> **Native OAuth Note:** Custom URL schemes (`nutritrack://`) require an **Expo Development Build** (`npx expo run:ios` / `npx expo run:android`) or standalone build rather than standard Expo Go.

---

## Scripts & Verification

```bash
npm start       # Start Expo dev server
npm run web     # Launch in Web browser
npm run ios     # Launch on iOS simulator / dev build
npm run android # Launch on Android emulator / dev build
npm test        # Run unit and service tests (13 tests)
```

Additional SDK & bundle verification commands:

```bash
npx expo install --check
npx expo config --json
npx expo export --platform web
npx expo export --platform ios
npx expo export --platform android
```

---

## License

Licensed under the [MIT License](LICENSE).
