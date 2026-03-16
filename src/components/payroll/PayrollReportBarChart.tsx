import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps,
} from "recharts";

import { cn } from "@/lib/utils";

type Row = {
  label: string;
  total: number;
};

function formatManwon(value: number): string {
  if (!Number.isFinite(value)) return "-";
  const man = Math.round(value / 10_000);
  return `${man.toLocaleString("ko-KR")}만`;
}

function CustomTooltip({ active, payload, label }: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null;
  const v = payload[0]?.value ?? 0;
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2 text-xs soft-shadow">
      <div className="font-semibold text-foreground">{label}</div>
      <div className="mt-1 text-muted-foreground">{formatManwon(Number(v) * 10_000)}</div>
    </div>
  );
}

export function PayrollReportBarChart({
  rows,
  height = 280,
  barSize = 10,
  variant = "card",
}: {
  rows: Row[];
  height?: number;
  barSize?: number;
  variant?: "card" | "plain";
}) {
  // rows: newest -> oldest. Chart wants oldest -> newest.
  const data = useMemo(() => {
    const reversed = [...rows].reverse();
    return reversed.map((r, idx) => ({
      label: idx === reversed.length - 1 ? "이번 달" : r.label,
      totalManwon: Math.round((r.total ?? 0) / 10_000),
      isCurrent: idx === reversed.length - 1,
    }));
  }, [rows]);

  const chart = (
    <div className="mt-1" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} className="text-[11px] fill-muted-foreground" />
          <YAxis
            tickLine={false}
            axisLine={false}
            className="text-[11px] fill-muted-foreground"
            tickFormatter={(v) => `${v}`}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: "hsl(var(--muted) / 0.35)" }} />
          <Bar
            dataKey="totalManwon"
            barSize={barSize}
            radius={[10, 10, 10, 10]}
            isAnimationActive={false}
            shape={(props: any) => {
              const { x, y, width, height, payload } = props;
              const fill = payload?.isCurrent ? "hsl(var(--primary))" : "hsl(var(--muted-foreground) / 0.45)";
              return (
                <rect
                  x={x}
                  y={y}
                  width={width}
                  height={height}
                  rx={10}
                  ry={10}
                  className={cn("transition-colors")}
                  fill={fill}
                />
              );
            }}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );

  if (variant === "plain") return chart;

  return <div className="bg-card rounded-2xl p-4 border border-border soft-shadow">{chart}</div>;
}
