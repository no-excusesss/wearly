CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text UNIQUE NOT NULL,
  gender text NOT NULL DEFAULT 'nonbinary',
  avatar_url text,
  provider text NOT NULL DEFAULT 'email',
  password_hash text,
  google_sub text UNIQUE,
  style_preferences text[] DEFAULT '{}',
  mood_preferences text[] DEFAULT '{}',
  onboarding_complete boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS onboarding_complete boolean DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS gender text NOT NULL DEFAULT 'nonbinary';

CREATE UNIQUE INDEX IF NOT EXISTS users_google_sub_idx ON users(google_sub) WHERE google_sub IS NOT NULL;

CREATE TABLE IF NOT EXISTS wardrobe_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  image_uri text NOT NULL,
  category text NOT NULL,
  color text NOT NULL,
  style text,
  season text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS outfits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  occasion text NOT NULL,
  moods text[] DEFAULT '{}',
  items jsonb DEFAULT '[]'::jsonb,
  signature text,
  explanation text,
  status text NOT NULL DEFAULT 'recommended',
  saved boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE outfits ADD COLUMN IF NOT EXISTS items jsonb DEFAULT '[]'::jsonb;
ALTER TABLE outfits ADD COLUMN IF NOT EXISTS signature text;
ALTER TABLE outfits ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'recommended';

CREATE INDEX IF NOT EXISTS wardrobe_items_user_id_idx ON wardrobe_items(user_id);
CREATE INDEX IF NOT EXISTS outfits_user_id_idx ON outfits(user_id);
CREATE INDEX IF NOT EXISTS outfits_signature_idx ON outfits(user_id, signature, created_at DESC);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);
CREATE TABLE IF NOT EXISTS password_resets (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
-- Versioned aggregate for the web app, including custom/default string IDs,
-- wear events, feedback, plans and trips. Existing mobile tables are preserved.
CREATE TABLE IF NOT EXISTS app_states (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  state jsonb NOT NULL DEFAULT '{}'::jsonb,
  revision integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
