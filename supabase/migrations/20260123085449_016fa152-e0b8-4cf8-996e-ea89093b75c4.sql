-- Fix RPC ambiguity: keep a single confirm_payroll signature so PostgREST can resolve it reliably.
-- There are currently two overloads: (uuid,date,uuid) and (uuid,uuid,date).
-- Drop the (uuid,uuid,date) overload.

DROP FUNCTION IF EXISTS public.confirm_payroll(uuid, uuid, date);

-- Ensure canonical function exists (noop if already present)
-- We intentionally keep this signature: confirm_payroll(_business_id uuid, _month date, _worker_id uuid)
