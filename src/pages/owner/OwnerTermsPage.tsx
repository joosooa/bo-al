import { OwnerLayout } from '@/components/layout/OwnerLayout';

export function OwnerTermsPage() {
  return (
    <OwnerLayout title="약관 및 정책" showBusinessSelector={false}>
      <div className="px-4 py-4 space-y-3">
        <section className="bg-card rounded-2xl border border-border soft-shadow p-4">
          <p className="text-sm font-bold">이용약관</p>
          <p className="text-sm text-muted-foreground mt-2">
            Bo-al 서비스 이용을 위한 기본 약관 요약 화면입니다. (추후 실제 약관 전문 연결 예정)
          </p>
        </section>
        <section className="bg-card rounded-2xl border border-border soft-shadow p-4">
          <p className="text-sm font-bold">개인정보 처리방침</p>
          <p className="text-sm text-muted-foreground mt-2">
            개인정보 수집/이용 항목 및 보관 기간을 안내합니다. (추후 실제 정책 전문 연결 예정)
          </p>
        </section>
        <section className="bg-card rounded-2xl border border-border soft-shadow p-4">
          <p className="text-sm font-bold">위치정보 이용약관</p>
          <p className="text-sm text-muted-foreground mt-2">
            근태 기능 제공을 위해 위치 권한을 사용할 수 있습니다. (추후 실제 정책 전문 연결 예정)
          </p>
        </section>
      </div>
    </OwnerLayout>
  );
}
