import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Circle, ArrowLeft, RotateCcw } from 'lucide-react';
import { WorkerLayout } from '@/components/layout/WorkerLayout';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

type ContractFormRow = {
  id: string;
  business_id: string;
  owner_id: string;
  worker_id: string;
  status: 'requested' | 'in_progress' | 'submitted' | 'finalized';
  payload: any;
  pdf_path: string | null;
};

const checklistItems = [
  { key: 'workplace', label: '근로장소' },
  { key: 'job', label: '업무내용' },
  { key: 'wage', label: '시급' },
  { key: 'payday', label: '임금 지급일' },
  { key: 'worktime', label: '근로시간' },
  { key: 'breaktime', label: '휴게시간' },
];

export function WorkerContractWritePage() {
  const navigate = useNavigate();
  const { contractId } = useParams<{ contractId: string }>();
  const { user } = useAuth();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const allChecked = useMemo(() => checklistItems.every((i) => checked[i.key]), [checked]);

  const formQuery = useQuery({
    queryKey: ['worker-contract-form', contractId],
    enabled: !!contractId && !!user?.id,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('employment_contract_forms')
        .select('id,business_id,owner_id,worker_id,status,payload,pdf_path')
        .eq('id', contractId!)
        .maybeSingle();
      if (error) throw error;
      return data as ContractFormRow;
    },
  });

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  }, []);

  const clearSignature = () => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    drawing.current = true;
    const rect = c.getBoundingClientRect();
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    if (!drawing.current) return;
    const rect = c.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const onPointerUp = () => {
    drawing.current = false;
  };

  const submit = async () => {
    if (!formQuery.data || !user?.id) return;
    if (!allChecked) return;

    try {
      // 1) signature png
      const canvas = canvasRef.current;
      if (!canvas) throw new Error('no canvas');
      const sigBlob: Blob = await new Promise((resolve, reject) => {
        canvas.toBlob((b) => {
          if (!b) return reject(new Error('signature_empty'));
          resolve(b);
        }, 'image/png');
      });
      const sigPath = `${formQuery.data.business_id}/${formQuery.data.id}/signature.png`;
      const { error: upSigErr } = await supabase.storage.from('contracts').upload(sigPath, sigBlob, {
        contentType: 'image/png',
        upsert: true,
      });
      if (upSigErr) throw upSigErr;

      // 2) pdf
      const pdfDoc = await PDFDocument.create();
      const page = pdfDoc.addPage([595.28, 841.89]); // A4
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      page.drawText('근로계약서 (요약본)', { x: 50, y: 790, size: 18, font, color: rgb(0.1, 0.1, 0.1) });
      page.drawText(`작성자(알바생): ${user.email ?? 'worker'}`, { x: 50, y: 760, size: 12, font, color: rgb(0.2, 0.2, 0.2) });
      page.drawText(`계약서 ID: ${formQuery.data.id}`, { x: 50, y: 742, size: 10, font, color: rgb(0.35, 0.35, 0.35) });

      page.drawText('체크리스트 확인:', { x: 50, y: 700, size: 12, font });
      checklistItems.forEach((it, idx) => {
        page.drawText(`- ${it.label}: 확인`, { x: 70, y: 680 - idx * 16, size: 10, font, color: rgb(0.2, 0.2, 0.2) });
      });

      const sigBuf = await sigBlob.arrayBuffer();
      const sigBytes = new Uint8Array(sigBuf as ArrayBuffer);
      const sigImg = await pdfDoc.embedPng(sigBytes);
      const sigW = 220;
      const sigH = (sigImg.height / sigImg.width) * sigW;
      page.drawText('전자 서명:', { x: 50, y: 540, size: 12, font });
      page.drawRectangle({ x: 50, y: 380, width: 495, height: 140, borderColor: rgb(0.85, 0.85, 0.9), borderWidth: 1 });
      page.drawImage(sigImg, { x: 70, y: 410, width: sigW, height: sigH });

      const pdfBytes = await pdfDoc.save();
      // pdf-lib 반환 타입이 Uint8Array<ArrayBufferLike>로 잡혀 BlobPart와 타입 충돌이 나서 버퍼로 변환
      const pdfBlob = new Blob([(pdfBytes as Uint8Array).buffer as ArrayBuffer], { type: 'application/pdf' });
      const pdfPath = `${formQuery.data.business_id}/${formQuery.data.id}/contract.pdf`;
      const { error: upPdfErr } = await supabase.storage.from('contracts').upload(pdfPath, pdfBlob, {
        contentType: 'application/pdf',
        upsert: true,
      });
      if (upPdfErr) throw upPdfErr;

      // 3) update row
      const { error: upErr } = await (supabase as any)
        .from('employment_contract_forms')
        .update({
          status: 'submitted',
          worker_signature_path: sigPath,
          pdf_path: pdfPath,
          worker_signed_at: new Date().toISOString(),
        })
        .eq('id', formQuery.data.id);
      if (upErr) throw upErr;

      toast.success('계약서를 제출했어요.');
      navigate('/worker/contracts');
    } catch (e: any) {
      console.error(e);
      const msg = String(e?.message ?? '');
      if (msg.includes('signature_empty')) {
        toast.error('서명을 먼저 입력해 주세요.');
      } else if (msg.includes('row-level security') || msg.includes('RLS')) {
        toast.error('권한 문제로 제출할 수 없어요. 잠시 후 다시 시도해 주세요.');
      } else {
        toast.error('제출에 실패했어요.');
      }
    }
  };

  return (
    <WorkerLayout
      showBusinessSelector={false}
      customTitle={
        <div className="flex items-center gap-2">
          <button onClick={() => navigate(-1)} className="p-1" aria-label="뒤로">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-lg font-bold leading-tight tracking-tight">근로계약서</h2>
        </div>
      }
    >
      <div className="p-4 pb-24">
        <div className="bg-card rounded-2xl border border-border soft-shadow p-4">
          <p className="text-sm font-bold">근로계약서 작성 (체크리스트)</p>
          <p className="text-xs text-muted-foreground mt-1">필수 항목을 확인해야 서명 제출이 가능해요.</p>

          {!formQuery.data ? (
            <div className="py-10 text-center text-sm text-muted-foreground">불러오는 중…</div>
          ) : (
            <div className="mt-4 space-y-2">
              {checklistItems.map((it) => {
                const ok = !!checked[it.key];
                return (
                  <button
                    key={it.key}
                    type="button"
                    onClick={() => setChecked((p) => ({ ...p, [it.key]: !p[it.key] }))}
                    className="w-full flex items-center justify-between rounded-2xl bg-background/60 border border-border px-4 py-3"
                  >
                    <span className="text-sm font-medium text-foreground">{it.label}</span>
                    {ok ? <CheckCircle2 className="w-5 h-5 text-success" /> : <Circle className="w-5 h-5 text-muted-foreground" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-4 bg-card rounded-2xl border border-border soft-shadow p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold">전자 서명</p>
              <p className="text-xs text-muted-foreground mt-1">아래 영역에 서명해 주세요.</p>
            </div>
            <Button variant="outline" size="sm" className="rounded-xl" onClick={clearSignature}>
              <RotateCcw className="w-4 h-4 mr-1" /> 다시그리기
            </Button>
          </div>

          <div className="mt-3 rounded-2xl border border-border bg-muted/30 overflow-hidden">
            <canvas
              ref={canvasRef}
              width={360}
              height={220}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              className="w-full h-[220px] touch-none bg-background"
            />
          </div>

          <div className="mt-4 flex items-start gap-2">
            <input
              type="checkbox"
              checked={allChecked}
              readOnly
              className="mt-1"
              aria-label="체크리스트 확인"
            />
            <p className="text-sm text-muted-foreground">계약서 내용을 모두 확인했습니다.</p>
          </div>
        </div>

        <Button
          className="w-full mt-4 h-12 rounded-xl"
          disabled={!allChecked || !formQuery.data}
          onClick={submit}
        >
          서명 제출하기
        </Button>
      </div>
    </WorkerLayout>
  );
}
