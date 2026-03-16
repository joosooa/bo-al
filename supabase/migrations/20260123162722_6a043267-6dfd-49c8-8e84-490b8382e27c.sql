-- 1:1 문의(고객지원) 테이블
CREATE TABLE IF NOT EXISTS public.support_inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  role public.app_role NOT NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.support_inquiries ENABLE ROW LEVEL SECURITY;

-- Recreate policies safely
DROP POLICY IF EXISTS "Users can create their own support inquiries" ON public.support_inquiries;
DROP POLICY IF EXISTS "Users can view their own support inquiries" ON public.support_inquiries;
DROP POLICY IF EXISTS "Owners can view all support inquiries" ON public.support_inquiries;
DROP POLICY IF EXISTS "Owners can update inquiry status" ON public.support_inquiries;

-- Users can create their own inquiries
CREATE POLICY "Users can create their own support inquiries"
ON public.support_inquiries
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can view their own inquiries
CREATE POLICY "Users can view their own support inquiries"
ON public.support_inquiries
FOR SELECT
USING (auth.uid() = user_id);

-- Owners can view all inquiries (owner role only)
CREATE POLICY "Owners can view all support inquiries"
ON public.support_inquiries
FOR SELECT
USING (public.has_role(auth.uid(), 'OWNER'::public.app_role));

-- allow owners to update status
CREATE POLICY "Owners can update inquiry status"
ON public.support_inquiries
FOR UPDATE
USING (public.has_role(auth.uid(), 'OWNER'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'OWNER'::public.app_role));
