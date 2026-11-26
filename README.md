# NutriTrackMobile

Cross-platform Expo (SDK 57 / React Native 0.86) nutrition and hydration tracker powered by Supabase and an xAI Grok Edge Function.

## Features

- **Google OAuth across Web, iOS, and Android**: Uses `expo-web-browser` + `expo-auth-session` with custom deep-link scheme `nutritrack://` on native and URL session detection on Web.
- **Encrypted Native Token Storage**: Stores Supabase auth sessions inside iOS Keychain / Android Keystore via chunked `expo-secure-store` (with `localStorage` on Web).
- **AI Natural-Language Meal Logger**: Parses meals in English, Tamil, Tanglish, or Hindi via a server-side Supabase Edge Function (`parse-food`) so API keys never ship in the client bundle.
- **Daily Nutrition & Hydration Tracking**: Displays calorie ring, protein/carbs/fat/fiber bars, persisted hydration counter, editable body metrics with Gender & Goal selection, and today's deletable meal journal.

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and fill in your public Supabase keys:

```bash
cp .env.example .env
```

> Never put `GROK_API_KEY` into `.env` with an `EXPO_PUBLIC_` prefix.

### 3. Apply Supabase SQL schema & deploy Edge Function

Run `supabase/schema.sql` in the Supabase SQL Editor, then deploy the Edge Function:

```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase secrets set GROK_API_KEY=<your-xai-api-key>
# Optional: override model slug (defaults to grok-4)
# supabase secrets set GROK_MODEL=grok-4
supabase functions deploy parse-food
```

### 4. Configure Google OAuth redirect URLs

In **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**, allow:
- `http://localhost:8081` (Expo Web dev)
- `nutritrack://auth/callback` (iOS/Android Dev & Production builds)

## Scripts

```bash
npm start     # Start Expo dev server
npm run web   # Launch Web target
npm run ios   # Launch iOS simulator/build
npm run android
npm test      # Run unit tests
```
