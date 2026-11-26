-- NutriTrackMobile PostgreSQL Schema & Row-Level Security Policies
-- Run in Supabase SQL Editor or via `supabase db push`.

create extension if not exists pgcrypto;

-- 1. User Profiles & Nutrition Targets
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text,
  weight numeric(5, 2) check (weight is null or (weight > 0 and weight <= 500)),
  height numeric(5, 2) check (height is null or (height > 0 and height <= 300)),
  age integer check (age is null or (age >= 10 and age <= 120)),
  gender text not null default 'male' check (gender in ('male', 'female')),
  goal text not null default 'maintenance' check (goal in ('fat_loss', 'maintenance', 'muscle_gain')),
  calorie_target integer not null default 2400 check (calorie_target > 0),
  protein_target integer not null default 150 check (protein_target >= 0),
  carbs_target integer not null default 260 check (carbs_target >= 0),
  fat_target integer not null default 70 check (fat_target >= 0),
  fiber_target integer not null default 30 check (fiber_target >= 0),
  water_target numeric(4, 2) not null default 3.0 check (water_target > 0),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

grant select, insert, update on public.profiles to authenticated;

-- 2. Meal Logs
create table if not exists public.meal_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  meal_type text not null default 'Snack',
  food_name text not null,
  items jsonb not null default '[]'::jsonb,
  calories integer not null default 0 check (calories >= 0),
  protein integer not null default 0 check (protein >= 0),
  carbs integer not null default 0 check (carbs >= 0),
  fat integer not null default 0 check (fat >= 0),
  fiber integer not null default 0 check (fiber >= 0),
  created_at timestamptz not null default now()
);

-- Safe column upgrade if meal_logs already exists from earlier prototype
alter table public.meal_logs
  add column if not exists items jsonb not null default '[]'::jsonb;

create index if not exists meal_logs_user_created_idx
  on public.meal_logs (user_id, created_at desc);

alter table public.meal_logs enable row level security;

drop policy if exists "Users can read own meal logs" on public.meal_logs;
create policy "Users can read own meal logs"
  on public.meal_logs for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own meal logs" on public.meal_logs;
create policy "Users can insert own meal logs"
  on public.meal_logs for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own meal logs" on public.meal_logs;
create policy "Users can update own meal logs"
  on public.meal_logs for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own meal logs" on public.meal_logs;
create policy "Users can delete own meal logs"
  on public.meal_logs for delete
  to authenticated
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.meal_logs to authenticated;

-- 3. Daily Hydration Logs
create table if not exists public.hydration_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  log_date date not null,
  glasses integer not null default 0 check (glasses >= 0 and glasses <= 100),
  updated_at timestamptz not null default now(),
  unique (user_id, log_date)
);

create index if not exists hydration_logs_user_date_idx
  on public.hydration_logs (user_id, log_date desc);

alter table public.hydration_logs enable row level security;

drop policy if exists "Users can read own hydration logs" on public.hydration_logs;
create policy "Users can read own hydration logs"
  on public.hydration_logs for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own hydration logs" on public.hydration_logs;
create policy "Users can insert own hydration logs"
  on public.hydration_logs for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own hydration logs" on public.hydration_logs;
create policy "Users can update own hydration logs"
  on public.hydration_logs for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update on public.hydration_logs to authenticated;
