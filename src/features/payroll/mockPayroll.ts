export type PayrollStatus = "confirmed" | "pending";

export interface EmployeePayrollSummary {
  id: string;
  name: string;
  role: string;
  status: PayrollStatus;
  workHours: number;
  basePay: number;
  holidayPay: number;
  totalPay: number;
  bankName: string;
  accountNumberMasked: string;
}

export const mockEmployees: EmployeePayrollSummary[] = [
  {
    id: "1",
    name: "김지수",
    role: "주간 파트타이머",
    status: "confirmed",
    workHours: 160,
    basePay: 1_577_600,
    holidayPay: 315_520,
    totalPay: 1_893_120,
    bankName: "국민은행",
    accountNumberMasked: "123-****-****-45",
  },
  {
    id: "2",
    name: "이서준",
    role: "야간 파트타이머",
    status: "pending",
    workHours: 120,
    basePay: 1_183_200,
    holidayPay: 236_640,
    totalPay: 1_419_840,
    bankName: "신한은행",
    accountNumberMasked: "110-****-****-89",
  },
  {
    id: "3",
    name: "박지민",
    role: "주말 파트타이머",
    status: "pending",
    workHours: 48,
    basePay: 473_280,
    holidayPay: 94_656,
    totalPay: 567_936,
    bankName: "우리은행",
    accountNumberMasked: "1002-****-****-12",
  },
];

export function formatCurrencyKRW(value: number) {
  return value.toLocaleString("ko-KR");
}

export function getMonthLabel(date: Date) {
  return `${date.getMonth() + 1}월`;
}
