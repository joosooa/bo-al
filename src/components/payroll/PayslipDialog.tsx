import { format } from "date-fns";
import { FileText, Share2, Printer } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { formatCurrencyKRW, getMonthLabel } from "@/features/payroll/mockPayroll";

type PayslipData = {
  employeeName: string;
  roleLabel: string;
  month: Date;
  basePay: number;
  holidayPay: number;
  totalPay: number;
  bankName: string;
  accountNumber: string;
};

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn("flex items-center justify-between", strong ? "font-semibold" : "")}> 
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className={cn("text-sm", strong ? "text-foreground" : "text-foreground")}>{value}</span>
    </div>
  );
}

export function PayslipDialog({
  open,
  onOpenChange,
  data,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  data: PayslipData;
}) {
  const monthLabel = getMonthLabel(data.month);

  // Demo/placeholder deductions (can be wired later)
  const deductions = {
    국민연금: 0,
    건강보험: 0,
    고용보험: 0,
    소득세: 0,
    지방소득세: 0,
  } as const;
  const totalDeduction = Object.values(deductions).reduce((s, v) => s + v, 0);
  const netPay = Math.max(0, (data.totalPay ?? 0) - totalDeduction);

  const shareText = `${format(data.month, "yyyy")}년 ${monthLabel} 급여명세서\n- 성명: ${data.employeeName}\n- 차인지급액: ${formatCurrencyKRW(netPay)}원`;

  const handleShare = async () => {
    try {
      // Web Share API
      if (typeof navigator !== "undefined" && (navigator as any).share) {
        await (navigator as any).share({
          title: "급여명세서",
          text: shareText,
        });
        return;
      }
      // fallback: copy
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
        return;
      }
    } catch {
      // ignore
    }
  };

  const handlePrint = () => {
    const html = `
      <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>급여명세서</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Noto Sans KR", Arial, sans-serif; padding: 24px; }
            h1 { font-size: 18px; margin: 0 0 12px; }
            .card { border: 1px solid #e5e7eb; border-radius: 16px; padding: 16px; margin: 12px 0; }
            .row { display:flex; justify-content:space-between; font-size: 13px; margin: 6px 0; }
            .muted { color: #6b7280; }
            .strong { font-weight: 700; }
          </style>
        </head>
        <body>
          <h1>${format(data.month, "yyyy")}년 ${monthLabel} 급여명세서</h1>
          <div class="card">
            <div class="row"><span class="muted">성명</span><span class="strong">${data.employeeName}</span></div>
            <div class="row"><span class="muted">직급</span><span class="strong">${data.roleLabel}</span></div>
            <div class="row"><span class="muted">입금계좌</span><span class="strong">${data.bankName} · ${data.accountNumber}</span></div>
          </div>
          <div class="card">
            <div class="row"><span class="muted">기본급</span><span>${formatCurrencyKRW(data.basePay)}원</span></div>
            <div class="row"><span class="muted">주휴수당</span><span>${formatCurrencyKRW(data.holidayPay)}원</span></div>
            <div class="row strong"><span class="muted">지급총액</span><span>${formatCurrencyKRW(data.totalPay)}원</span></div>
          </div>
          <div class="card">
            <div class="row strong"><span class="muted">차인지급액</span><span>${formatCurrencyKRW(netPay)}원</span></div>
          </div>
        </body>
      </html>
    `;
    const w = window.open("", "_blank", "noopener,noreferrer");
    if (!w) return;
    w.document.open();
    w.document.write(html);
    w.document.close();
    w.focus();
    w.print();
    w.close();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[100vw] h-[100dvh] max-w-none rounded-none bg-card border-0 p-0 overflow-hidden">
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-border">
          <DialogTitle className="font-display flex items-center gap-2 text-base font-bold">
            <span className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
              <FileText className="w-5 h-5 text-primary" />
            </span>
            <span>
              {format(data.month, "yyyy")}년 {monthLabel} 급여명세서
            </span>
          </DialogTitle>
        </DialogHeader>

        <div className="px-5 py-4 space-y-4 overflow-auto h-[calc(100dvh-76px)]">
          {/* 네이브바 아래 우상단 액션 */}
          <div className="flex justify-end">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleShare}
                className="h-9 w-9 rounded-xl hover:bg-muted transition-colors flex items-center justify-center"
                aria-label="공유"
              >
                <Share2 className="w-4.5 h-4.5 text-muted-foreground" />
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="h-9 w-9 rounded-xl hover:bg-muted transition-colors flex items-center justify-center"
                aria-label="출력"
              >
                <Printer className="w-4.5 h-4.5 text-muted-foreground" />
              </button>
            </div>
          </div>

          <div className="bg-card rounded-2xl border border-border soft-shadow p-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-muted-foreground">성명</p>
                <p className="text-sm font-semibold text-foreground mt-1">{data.employeeName}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">직급</p>
                <p className="text-sm font-semibold text-foreground mt-1">{data.roleLabel}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">지급월</p>
                <p className="text-sm font-semibold text-foreground mt-1">{monthLabel}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">입금계좌</p>
                <p className="text-sm font-semibold text-foreground mt-1 truncate">{data.bankName} · {data.accountNumber}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-card rounded-2xl border border-border soft-shadow p-4">
              <p className="text-sm font-bold text-foreground">지급내역 (A)</p>
              <div className="mt-3 space-y-2">
                <Row label="기본급" value={`${formatCurrencyKRW(data.basePay)}원`} />
                <Row label="주휴수당" value={`${formatCurrencyKRW(data.holidayPay)}원`} />
              </div>
              <div className="mt-3 pt-3 border-t border-border">
                <Row label="지급총액" value={`${formatCurrencyKRW(data.totalPay)}원`} strong />
              </div>
            </div>

            <div className="bg-card rounded-2xl border border-border soft-shadow p-4">
              <p className="text-sm font-bold text-foreground">공제내역 (B)</p>
              <div className="mt-3 space-y-2">
                {Object.entries(deductions).map(([k, v]) => (
                  <Row key={k} label={k} value={`${formatCurrencyKRW(v)}원`} />
                ))}
              </div>
              <div className="mt-3 pt-3 border-t border-border">
                <Row label="공제액 계" value={`${formatCurrencyKRW(totalDeduction)}원`} strong />
              </div>
            </div>
          </div>

          <div className="bg-primary/10 rounded-2xl border border-primary/20 p-4">
            <Row label="차인지급액 (C)" value={`${formatCurrencyKRW(netPay)}원`} strong />
            <p className="text-[11px] text-muted-foreground mt-2">
              * 현재는 데모 화면으로, 공제 항목은 추후 설정(4대보험/세금 등)과 연동될 수 있어요.
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
