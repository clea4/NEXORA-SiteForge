-- NEXORA SiteForge™ — Safe, Additive Supabase Schema, Indexes, Triggers & RLS Migration
-- 100% Non-Destructive: Contains ZERO DROP, DELETE, or TRUNCATE statements.
-- Safe to run in Supabase Dashboard -> SQL Editor -> New Query -> Run.

-- 1. User Profiles Table
CREATE TABLE IF NOT EXISTS public.user_profiles (
  id TEXT PRIMARY KEY,
  auth_user_id UUID,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'creator',
  tier TEXT NOT NULL DEFAULT 'free' CHECK (tier IN ('free', 'starter', 'pro', 'business', 'creator', 'agency')),
  credits INTEGER NOT NULL DEFAULT 5,
  monthly_ai_credits INTEGER NOT NULL DEFAULT 5,
  ai_credits_used INTEGER NOT NULL DEFAULT 0,
  project_limit INTEGER NOT NULL DEFAULT 3,
  subscription_status TEXT NOT NULL DEFAULT 'active' CHECK (subscription_status IN ('active', 'trial', 'past_due', 'canceled', 'incomplete', 'unpaid')),
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  stripe_price_id TEXT,
  billing_period_start TIMESTAMPTZ,
  billing_period_end TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Customer Projects Table (Permanent Project Storage)
CREATE TABLE IF NOT EXISTS public.projects (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  auth_user_id UUID,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT,
  industry TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  project_type TEXT DEFAULT 'website',
  prompt TEXT,
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  pages JSONB NOT NULL DEFAULT '[]'::jsonb,
  files JSONB NOT NULL DEFAULT '[]'::jsonb,
  code_versions JSONB NOT NULL DEFAULT '[]'::jsonb,
  deployment_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Stripe Webhook Idempotency Table (Prevents Duplicate Event Processing)
CREATE TABLE IF NOT EXISTS public.stripe_webhook_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  livemode BOOLEAN NOT NULL DEFAULT FALSE,
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  user_id TEXT,
  status TEXT NOT NULL DEFAULT 'processed',
  summary TEXT,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Customer Subscriptions Table (Stripe Subscription State & AI Credit Allowance)
CREATE TABLE IF NOT EXISTS public.customer_subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  user_email TEXT NOT NULL,
  stripe_customer_id TEXT NOT NULL,
  stripe_subscription_id TEXT UNIQUE NOT NULL,
  stripe_price_id TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('free', 'starter', 'pro', 'business', 'creator', 'agency')),
  subscription_status TEXT NOT NULL CHECK (subscription_status IN ('active', 'trial', 'past_due', 'canceled', 'incomplete', 'unpaid')),
  monthly_ai_credits INTEGER NOT NULL DEFAULT 5,
  credits_remaining INTEGER NOT NULL DEFAULT 5,
  billing_period_start TIMESTAMPTZ NOT NULL,
  billing_period_end TIMESTAMPTZ NOT NULL,
  cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
  livemode BOOLEAN NOT NULL DEFAULT FALSE,
  last_stripe_event_id TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Indexes for Fast Lookups
CREATE INDEX IF NOT EXISTS idx_user_profiles_auth_user_id ON public.user_profiles (auth_user_id);
CREATE INDEX IF NOT EXISTS idx_user_profiles_stripe_customer_id ON public.user_profiles (stripe_customer_id);
CREATE INDEX IF NOT EXISTS idx_projects_user_id ON public.projects (user_id);
CREATE INDEX IF NOT EXISTS idx_projects_auth_user_id ON public.projects (auth_user_id);
CREATE INDEX IF NOT EXISTS idx_customer_subscriptions_user_id ON public.customer_subscriptions (user_id);
CREATE INDEX IF NOT EXISTS idx_customer_subscriptions_stripe_customer_id ON public.customer_subscriptions (stripe_customer_id);

-- 6. Automatic updated_at Timestamp Trigger Function & Triggers
CREATE OR REPLACE FUNCTION public.set_updated_at_timestamp()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_user_profiles_updated_at'
  ) THEN
    CREATE TRIGGER trg_user_profiles_updated_at
      BEFORE UPDATE ON public.user_profiles
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at_timestamp();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_projects_updated_at'
  ) THEN
    CREATE TRIGGER trg_projects_updated_at
      BEFORE UPDATE ON public.projects
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at_timestamp();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_customer_subscriptions_updated_at'
  ) THEN
    CREATE TRIGGER trg_customer_subscriptions_updated_at
      BEFORE UPDATE ON public.customer_subscriptions
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at_timestamp();
  END IF;
END $$;

-- 7. Enable Row Level Security (RLS) on All Tables
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stripe_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_subscriptions ENABLE ROW LEVEL SECURITY;

-- 8. Non-Destructive Row Level Security Policies (Prevents Cross-Customer Access)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_profiles' AND policyname = 'Users can view own profile'
  ) THEN
    CREATE POLICY "Users can view own profile"
      ON public.user_profiles FOR SELECT
      USING (auth.uid() = auth_user_id OR auth.uid()::text = id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'projects' AND policyname = 'Users can view own projects'
  ) THEN
    CREATE POLICY "Users can view own projects"
      ON public.projects FOR SELECT
      USING (auth.uid() = auth_user_id OR auth.uid()::text = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'projects' AND policyname = 'Users can insert own projects'
  ) THEN
    CREATE POLICY "Users can insert own projects"
      ON public.projects FOR INSERT
      WITH CHECK (auth.uid() = auth_user_id OR auth.uid()::text = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'projects' AND policyname = 'Users can update own projects'
  ) THEN
    CREATE POLICY "Users can update own projects"
      ON public.projects FOR UPDATE
      USING (auth.uid() = auth_user_id OR auth.uid()::text = user_id)
      WITH CHECK (auth.uid() = auth_user_id OR auth.uid()::text = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'projects' AND policyname = 'Users can delete own projects'
  ) THEN
    CREATE POLICY "Users can delete own projects"
      ON public.projects FOR DELETE
      USING (auth.uid() = auth_user_id OR auth.uid()::text = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'customer_subscriptions' AND policyname = 'Users can view own subscription'
  ) THEN
    CREATE POLICY "Users can view own subscription"
      ON public.customer_subscriptions FOR SELECT
      USING (auth.uid()::text = user_id OR (auth.jwt() ->> 'email') = user_email);
  END IF;
END $$;
