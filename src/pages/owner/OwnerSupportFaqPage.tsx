import { OwnerLayout } from '@/components/layout/OwnerLayout';

const faqs = [
  {
    q: '근태 기록은 언제 집계되나요?',
    a: '출근/퇴근 기록이 저장되는 즉시 집계됩니다. 월별 정산은 급여 탭에서 확인할 수 있어요.',
  },
  {
    q: '근태 GPS 반경은 어디서 바꾸나요?',
    a: '더보기 → 사업장 설정에서 GPS 반경을 변경할 수 있어요.',
  },
  {
    q: '정산 상태가 검토필요로 뜨는 이유는?',
    a: '해당 월에 출근/퇴근이 누락된 날짜가 있으면 검토필요로 표시됩니다.',
  },
];

export function OwnerSupportFaqPage() {
  return (
    <OwnerLayout title="FAQ" showBusinessSelector={false}>
      <div className="px-4 py-4 space-y-3">
        {faqs.map((f) => (
          <section key={f.q} className="bg-card rounded-2xl border border-border soft-shadow p-4">
            <p className="text-sm font-bold">Q. {f.q}</p>
            <p className="text-sm text-muted-foreground mt-2">{f.a}</p>
          </section>
        ))}
      </div>
    </OwnerLayout>
  );
}
