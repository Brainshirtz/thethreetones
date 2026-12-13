ALTER TABLE public.votes DROP CONSTRAINT votes_value_check;
ALTER TABLE public.votes ADD CONSTRAINT votes_value_check CHECK (value IN (-1, 0, 1));