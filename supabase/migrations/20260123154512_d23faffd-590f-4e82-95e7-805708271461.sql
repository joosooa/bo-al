-- Create enum for worker job application status
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'job_application_status') THEN
    CREATE TYPE public.job_application_status AS ENUM ('support', 'chat', 'interview', 'accept', 'reject');
  END IF;
END $$;

-- Ensure updated_at trigger function exists
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Applications table
CREATE TABLE IF NOT EXISTS public.job_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  posting_id UUID NOT NULL,
  worker_id UUID NOT NULL,
  status public.job_application_status NOT NULL DEFAULT 'support',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT job_applications_posting_fk FOREIGN KEY (posting_id) REFERENCES public.local_job_postings(id) ON DELETE CASCADE,
  CONSTRAINT job_applications_unique UNIQUE (posting_id, worker_id)
);

CREATE INDEX IF NOT EXISTS idx_job_applications_worker_id ON public.job_applications(worker_id);
CREATE INDEX IF NOT EXISTS idx_job_applications_posting_id ON public.job_applications(posting_id);

DROP TRIGGER IF EXISTS update_job_applications_updated_at ON public.job_applications;
CREATE TRIGGER update_job_applications_updated_at
BEFORE UPDATE ON public.job_applications
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.job_applications ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='job_applications' AND policyname='Workers can view their own job applications'
  ) THEN
    CREATE POLICY "Workers can view their own job applications"
    ON public.job_applications
    FOR SELECT
    USING (auth.uid() = worker_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='job_applications' AND policyname='Workers can apply to jobs'
  ) THEN
    CREATE POLICY "Workers can apply to jobs"
    ON public.job_applications
    FOR INSERT
    WITH CHECK (auth.uid() = worker_id);
  END IF;
END $$;

-- Favorites table
CREATE TABLE IF NOT EXISTS public.job_favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  posting_id UUID NOT NULL,
  worker_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT job_favorites_posting_fk FOREIGN KEY (posting_id) REFERENCES public.local_job_postings(id) ON DELETE CASCADE,
  CONSTRAINT job_favorites_unique UNIQUE (posting_id, worker_id)
);

CREATE INDEX IF NOT EXISTS idx_job_favorites_worker_id ON public.job_favorites(worker_id);
CREATE INDEX IF NOT EXISTS idx_job_favorites_posting_id ON public.job_favorites(posting_id);

ALTER TABLE public.job_favorites ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='job_favorites' AND policyname='Workers can view their own favorites'
  ) THEN
    CREATE POLICY "Workers can view their own favorites"
    ON public.job_favorites
    FOR SELECT
    USING (auth.uid() = worker_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='job_favorites' AND policyname='Workers can favorite jobs'
  ) THEN
    CREATE POLICY "Workers can favorite jobs"
    ON public.job_favorites
    FOR INSERT
    WITH CHECK (auth.uid() = worker_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='job_favorites' AND policyname='Workers can unfavorite their jobs'
  ) THEN
    CREATE POLICY "Workers can unfavorite their jobs"
    ON public.job_favorites
    FOR DELETE
    USING (auth.uid() = worker_id);
  END IF;
END $$;
