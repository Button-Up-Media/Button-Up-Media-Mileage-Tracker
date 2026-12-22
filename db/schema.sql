-- Mileage: Button Up Media's mileage tracker. Safe to run again (npm run db:migrate).
-- Money is numeric, never float. Dates of trips are plain dates (the day the drive happened).

create table if not exists users (
  id text primary key,
  email text not null unique,                  -- always lower case
  name text not null default '',
  password_hash text,                          -- null for Google-only accounts
  email_verified boolean not null default false,
  role text not null default 'employee',       -- employee | admin
  status text not null default 'active',       -- pending (waiting for an admin) | active | disabled
  home_label text not null default 'Home',
  home_address text,
  home_lat double precision,
  home_lng double precision,
  setup jsonb not null default '{}'::jsonb,    -- first-run wizard: {home, calendar, install, notify, done}
  prefs jsonb not null default '{}'::jsonb,    -- admin notification choices
  created_at timestamptz not null default now(),
  last_seen_at timestamptz
);

create table if not exists settings (
  key text primary key,                        -- rate | payroll | signup
  value jsonb not null,
  updated_by text,
  updated_at timestamptz not null default now()
);

create table if not exists rate_changes (
  id bigserial primary key,
  rate numeric(6,3) not null,
  changed_by text,
  applied_to_unpaid int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists clients (
  id text primary key,
  name text not null,
  color text not null default 'sun',
  notes text not null default '',
  active boolean not null default true,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists client_locations (
  id text primary key,
  client_id text not null references clients(id) on delete cascade,
  label text not null default '',
  address text not null,
  lat double precision not null,
  lng double precision not null,
  place_id text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists client_locations_client on client_locations (client_id);

create table if not exists payouts (
  id text primary key,
  created_by text,
  user_id text,                                -- set when one person was paid out on their own
  trip_count int not null,
  total_miles numeric(10,1) not null,
  total_amount numeric(10,2) not null,
  created_at timestamptz not null default now()
);

create table if not exists trips (
  id text primary key,
  user_id text not null references users(id),
  trip_date date not null,
  start_point jsonb not null,                  -- {kind: home|client|custom, label, address, lat, lng, clientId, locationId}
  stops jsonb not null,                        -- [{kind: client|custom, clientId, clientName, locationId, label, address, lat, lng, purpose, miles}]
  round_trip boolean not null default false,
  return_miles numeric(8,1) not null default 0,
  calc_miles numeric(8,1) not null,            -- what the app worked out
  miles numeric(8,1) not null,                 -- what gets paid (an admin can change it)
  rate numeric(6,3) not null,                  -- dollars per mile when it was logged
  amount numeric(10,2) not null,
  source text not null default 'estimate',     -- google | osrm | estimate: where the road distance came from
  note text not null default '',
  event_id text,                               -- the calendar shoot it was logged for
  status text not null default 'submitted',    -- submitted | paid
  payout_id text references payouts(id),
  edited_by text,
  edited_at timestamptz,
  edit_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists trips_user_date on trips (user_id, trip_date desc);
create index if not exists trips_status_date on trips (status, trip_date desc);
create index if not exists trips_payout on trips (payout_id);

create table if not exists push_subscriptions (
  id bigserial primary key,
  user_id text not null references users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  label text not null default '',
  fails int not null default 0,
  last_ok_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user on push_subscriptions (user_id);

create table if not exists notify_log (
  id bigserial primary key,
  user_id text not null,
  item text not null default '',
  title text not null default '',
  body text not null default '',
  url text not null default '/',
  sent int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists notify_log_user_item on notify_log (user_id, item, created_at desc);

create table if not exists app_keys (
  name text primary key,
  data jsonb not null
);

create table if not exists calendar_connections (
  user_id text primary key references users(id) on delete cascade,
  google_email text not null default '',
  refresh_token text not null,                 -- encrypted (AES-GCM, key from AUTH_SECRET)
  access_token text,                           -- encrypted
  access_expires_at timestamptz,
  keyword text not null default 'shoot',
  connected_at timestamptz not null default now(),
  last_sync_at timestamptz,
  last_error text
);

create table if not exists calendar_events (
  user_id text not null references users(id) on delete cascade,
  event_id text not null,
  title text not null,
  starts_at timestamptz,
  ends_at timestamptz,
  all_day boolean not null default false,
  day date,                                    -- the day of the shoot (Eastern time)
  location text not null default '',
  client_id text,
  location_id text,
  reminded_at timestamptz,
  trip_id text,
  dismissed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, event_id)
);

create table if not exists payroll_notices (
  run_date date primary key,
  sent_at timestamptz not null default now(),
  summary jsonb
);

create table if not exists auth_tokens (
  token_hash text primary key,                 -- sha-256 of the token in the email link
  user_id text not null references users(id) on delete cascade,
  purpose text not null,                       -- verify | reset
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists auth_attempts (
  id bigserial primary key,
  key text not null,
  created_at timestamptz not null default now()
);
create index if not exists auth_attempts_key on auth_attempts (key, created_at);

create table if not exists distance_cache (
  key text primary key,
  meters double precision not null,
  source text not null,
  created_at timestamptz not null default now()
);

-- A client's logo: one small square picture. Lists only carry its fingerprint (v), which goes in the picture's
-- address, so each phone downloads a logo once and keeps it.
create table if not exists client_logos (
  client_id text primary key references clients(id) on delete cascade,
  mime text not null,
  data text not null,                          -- the picture, base64
  v text not null,
  source text not null default 'admin',        -- 'admin': added in the app. 'list': came with the client list.
  updated_at timestamptz not null default now()
);
