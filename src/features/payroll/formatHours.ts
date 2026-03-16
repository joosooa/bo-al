export function formatHalfHour(hours: number) {
  if (!Number.isFinite(hours)) return "-";
  // DB already floors to 0.5h, but keep formatting consistent.
  return Number.isInteger(hours) ? `${hours.toFixed(0)}` : `${hours.toFixed(1)}`;
}
