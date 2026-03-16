-- Local job postings table ("우리 동네 공고")
CREATE TABLE IF NOT EXISTS public.local_job_postings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  title text NOT NULL,
  store_name text NOT NULL,
  address_short text NOT NULL,
  hourly_wage integer NOT NULL,
  time_range text NOT NULL,
  weekdays int[] NOT NULL DEFAULT ARRAY[1,2,3,4,5],
  distance_km numeric NOT NULL DEFAULT 1,
  description text NOT NULL DEFAULT '',
  tags text[] NOT NULL DEFAULT ARRAY[]::text[],
  image_url text NULL
);

ALTER TABLE public.local_job_postings ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'local_job_postings'
      AND policyname = 'Owners can view local job postings'
  ) THEN
    CREATE POLICY "Owners can view local job postings"
    ON public.local_job_postings
    FOR SELECT
    USING (public.has_role(auth.uid(), 'OWNER'::app_role));
  END IF;
END $$;