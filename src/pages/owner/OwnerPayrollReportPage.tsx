import { useMemo } from "react";
import { OwnerLayout } from "@/components/layout/OwnerLayout";
import { supabase } from "@/integrations/supabase/client";
import { useOwnerBusiness } from "@/hooks/useOwnerBusiness";
import { useQuery } from "@tanstack/react-query";
import { getMonthLabel } from "@/features/payroll/mockPayroll";
import { format } from "date-fns";
import { PayrollReportBarChart } from "@/components/payroll/PayrollReportBarChart";
import { ChevronLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";

function buildRecentMonths(base: Date, count = 6) {
  const out: Date[] = [];
  const d = new Date(base);
  d.setDate(1);
  for (let i = 0; i < count; i++) {
    out.push(new Date(d));
    d.setMonth(d.getMonth() - 1);
  }
  return out;
}

export function OwnerPayrollReportPage() {
  const { businessId } = useOwnerBusiness();
  const now = useMemo(() => new Date(), []);
  const months = useMemo(() => buildRecentMonths(now, 6), [now]);
  const navigate = useNavigate();

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["payroll", "report", businessId],
    enabled: !!businessId,
    queryFn: async () => {
      const results = await Promise.all(
        months.map(async (m) => {
          const monthDate = format(new Date(m.getFullYear(), m.getMonth(), 1), "yyyy-MM-dd");
          const { data, error } = await supabase.rpc("get_payroll_month_summary", {
            _business_id: businessId,
            _month: monthDate,
          });
          if (error) throw error;
          const total = (data ?? []).reduce((sum: number, e: any) => sum + (e.total_pay ?? 0), 0);
          return { label: getMonthLabel(m), total };
        })
      );
      return results;
    },
  });

  return (
    <OwnerLayout
      showBusinessSelector={false}
      showChatButton={false}
      customTitle={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="-ml-1 flex size-9 items-center justify-center rounded-full hover:bg-muted transition-colors"
            aria-label="뒤로가기"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h2 className="text-lg font-bold leading-tight tracking-tight">월별 급여 리포트</h2>
        </div>
      }
    >
      <div className="bg-background px-4 py-4 space-y-3">
        <div className="px-1">
          <p className="text-[14px] text-muted-foreground font-bold">사장님,</p>
          <p className="text-[15px] font-bold leading-snug text-foreground">
            최근 6개월간의 급여 리포트를 정리했어요!
          </p>
          <p className="text-[11px] text-muted-foreground mt-1 text-right">단위: 만원</p>
        </div>

        {isLoading ? (
          <p className="text-sm text-muted-foreground">불러오는 중…</p>
        ) : (
          <PayrollReportBarChart rows={rows} height={340} barSize={6} variant="plain" />
        )}
      </div>
    </OwnerLayout>
  );
}
