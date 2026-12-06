-- Sesh-V2 staging: test accounts.
--
-- FOR THE TEST SUPABASE PROJECT ONLY. Never run this on the live project:
-- it creates accounts with a shared, published password.
--
-- Creates three sign-in-able accounts (password for all: sesh-test-1234)
--   yanmife@example.com  - admin, can approve and reject in the Backroom
--   tunde@example.com    - ordinary skater
--   chidi@example.com    - ordinary skater



-- ------------------------------------------------------------------ accounts
-- The UUIDs match the ones the seed files use. The sign-up trigger creates
-- each profile from raw_user_meta_data.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated',
  u.email, extensions.crypt('sesh-test-1234', extensions.gen_salt('bf')),
  now(), '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('name', u.name, 'handle', u.handle, 'shareLocation', true),
  now(), now(), '', '', '', ''
from (values
  ('78e41789-b06c-42b6-aa0d-9a70a5018b4a', 'yanmife@example.com', 'Yanmife', 'yanmife'),
  ('4bdc78ce-1810-4fa2-9e3e-5180edb20c99', 'tunde@example.com',   'Tunde',   'tunde'),
  ('f3dd57ad-6801-4291-a20b-ffcc66d445d2', 'chidi@example.com',   'Chidi',   'chidi')
) as u(id, email, name, handle)
on conflict (id) do nothing;

-- Email sign-in needs an identity row per user.
insert into auth.identities (
  id, provider_id, user_id, identity_data, provider,
  last_sign_in_at, created_at, updated_at
)
select
  gen_random_uuid(), u.id::text, u.id,
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  'email', now(), now(), now()
from auth.users u
where u.email in ('yanmife@example.com', 'tunde@example.com', 'chidi@example.com')
  and not exists (
    select 1 from auth.identities i where i.user_id = u.id and i.provider = 'email'
  );

-- Skip onboarding so you land straight in the app.
update profiles set onboarding_completed = true
where id in (
  '78e41789-b06c-42b6-aa0d-9a70a5018b4a',
  '4bdc78ce-1810-4fa2-9e3e-5180edb20c99',
  'f3dd57ad-6801-4291-a20b-ffcc66d445d2'
);

update profiles set is_admin = true
where id = '78e41789-b06c-42b6-aa0d-9a70a5018b4a';
