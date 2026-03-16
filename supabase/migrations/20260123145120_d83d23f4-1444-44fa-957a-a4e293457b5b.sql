-- Fix ON CONFLICT inference for chat_threads upsert
-- PostgREST upsert needs a non-partial unique index/constraint that matches onConflict columns.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND tablename = 'chat_threads'
      AND indexname = 'ux_chat_threads_business_worker'
  ) THEN
    EXECUTE 'DROP INDEX public.ux_chat_threads_business_worker';
  END IF;
END $$;

-- A normal unique index works even with NULL worker_id (Postgres allows multiple NULLs)
CREATE UNIQUE INDEX IF NOT EXISTS ux_chat_threads_business_worker
  ON public.chat_threads (business_id, worker_id);
