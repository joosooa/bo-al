-- 직원별 메모(사장님 전용)
CREATE TABLE IF NOT EXISTS public.employee_memos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL,
  worker_id UUID NOT NULL,
  owner_id UUID NOT NULL,
  memo TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (business_id, worker_id, owner_id)
);

CREATE INDEX IF NOT EXISTS idx_employee_memos_business ON public.employee_memos (business_id);
CREATE INDEX IF NOT EXISTS idx_employee_memos_worker ON public.employee_memos (worker_id);

ALTER TABLE public.employee_memos ENABLE ROW LEVEL SECURITY;

-- 사장님이 본인 사업장/직원에 대해 메모 CRUD 가능
CREATE POLICY "Owners can view their employee memos"
ON public.employee_memos
FOR SELECT
USING (
  owner_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = employee_memos.business_id
      AND b.owner_id = auth.uid()
  )
);

CREATE POLICY "Owners can create their employee memos"
ON public.employee_memos
FOR INSERT
WITH CHECK (
  owner_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = employee_memos.business_id
      AND b.owner_id = auth.uid()
  )
);

CREATE POLICY "Owners can update their employee memos"
ON public.employee_memos
FOR UPDATE
USING (
  owner_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = employee_memos.business_id
      AND b.owner_id = auth.uid()
  )
)
WITH CHECK (
  owner_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = employee_memos.business_id
      AND b.owner_id = auth.uid()
  )
);

CREATE POLICY "Owners can delete their employee memos"
ON public.employee_memos
FOR DELETE
USING (
  owner_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = employee_memos.business_id
      AND b.owner_id = auth.uid()
  )
);

-- updated_at 자동 갱신
DROP TRIGGER IF EXISTS update_employee_memos_updated_at ON public.employee_memos;
CREATE TRIGGER update_employee_memos_updated_at
BEFORE UPDATE ON public.employee_memos
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();