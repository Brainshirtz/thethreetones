CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
ALTER TABLE public.bands ALTER COLUMN invite_code SET DEFAULT encode(extensions.gen_random_bytes(16), 'hex');
UPDATE public.bands SET invite_code = encode(extensions.gen_random_bytes(16), 'hex') WHERE length(invite_code) < 32;