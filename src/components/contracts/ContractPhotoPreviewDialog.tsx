import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { PDFDocument } from 'pdf-lib';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workerName: string;
  businessName?: string;
};

type Rendered = {
  dataUrl: string;
  width: number;
  height: number;
  pngBytes: Uint8Array;
};

// NOTE: This is a lightweight “photo-style” preview generated client-side from a template image.
// It intentionally avoids storing any binary in DB; download is generated on demand.
export function ContractPhotoPreviewDialog({ open, onOpenChange, workerName, businessName }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rendered, setRendered] = useState<Rendered | null>(null);
  const [isRendering, setIsRendering] = useState(false);

  const safeBusinessName = useMemo(() => (businessName && businessName.trim().length > 0 ? businessName : '사업장'), [businessName]);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    const run = async () => {
      setIsRendering(true);
      setRendered(null);

      try {
        // Use semantic token color for text.
        const root = getComputedStyle(document.documentElement);
        const foreground = root.getPropertyValue('--foreground').trim() || '222 47% 11%';

  const img = new Image();
        // Ensures proper rendering when served by Vite.
        img.decoding = 'async';
  // Use existing source file present in repo. The original import referenced a missing
  // `contract-template.png` file; `contract-template-source.png` exists and is suitable
  // as the template image.
  img.src = (await import('@/assets/contract-template-source.png')).default;

        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('template_load_failed'));
        });

        if (cancelled) return;

        const canvas = canvasRef.current;
        if (!canvas) return;

        // Render a bit larger for readability but avoid oversized overlays.
        const scale = 1.5;
        const w = Math.floor(img.naturalWidth * scale);
        const h = Math.floor(img.naturalHeight * scale);
        canvas.width = w;
        canvas.height = h;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);

        // Force all blue-ish ink to pure black so the document looks consistent.
        // This is deterministic and avoids relying on template preprocessing.
        try {
          const imageData = ctx.getImageData(0, 0, w, h);
          const d = imageData.data;
          for (let i = 0; i < d.length; i += 4) {
            const r = d[i];
            const g = d[i + 1];
            const b = d[i + 2];
            const a = d[i + 3];
            if (a === 0) continue;

            // Detect saturated blue (handwriting/marks) while keeping grayscale text untouched.
            const max = Math.max(r, g, b);
            const min = Math.min(r, g, b);
            const sat = max - min;

            const isBlueDominant = b > r + 25 && b > g + 25;
            const isSaturated = sat > 35;
            const isNotTooDark = max > 40;

            if (isBlueDominant && isSaturated && isNotTooDark) {
              d[i] = 0;
              d[i + 1] = 0;
              d[i + 2] = 0;
            }
          }
          ctx.putImageData(imageData, 0, 0);
        } catch {
          // If getImageData fails (very old browsers), ignore.
        }

        // Fill a few key blanks in a “similar” and clean way.
        // (We keep it subtle so it doesn't look odd or overflow.)
        const now = new Date();
        const yyyy = String(now.getFullYear());
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const dd = String(now.getDate()).padStart(2, '0');
        const today = `${yyyy}.${mm}.${dd}`;

        ctx.fillStyle = `hsl(${foreground})`;

        const baseFont = 14; // px @ scale=1
        const write = (text: string, x: number, y: number, opts?: { size?: number; maxWidth?: number; weight?: number }) => {
          const size = (opts?.size ?? baseFont) * scale;
          const weight = opts?.weight ?? 600;
          ctx.font = `${weight} ${size}px "Noto Sans KR", system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
          if (opts?.maxWidth) {
            // shrink-to-fit if needed
            let curSize = size;
            while (curSize > 10 * scale && ctx.measureText(text).width > opts.maxWidth * scale) {
              curSize -= 1 * scale;
              ctx.font = `${weight} ${curSize}px "Noto Sans KR", system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
            }
          }
          ctx.fillText(text, x * scale, y * scale);
        };

        // (이하 “사업주”) / (이하 “근로자”) 영역
        write(safeBusinessName, 190, 112, { size: 13, maxWidth: 210 });
        write(workerName, 515, 112, { size: 13, maxWidth: 150 });

        // 1. 근로계약기간 (예시)
        write(yyyy, 320, 156, { size: 12, weight: 500 });
        write(mm, 420, 156, { size: 12, weight: 500 });
        write(dd, 488, 156, { size: 12, weight: 500 });
        write(yyyy, 560, 156, { size: 12, weight: 500 });
        write(mm, 655, 156, { size: 12, weight: 500 });
        write(dd, 722, 156, { size: 12, weight: 500 });

        // 2. 근로장소
        write('매장(주소지)', 250, 202, { size: 12, maxWidth: 260, weight: 500 });

        // 3. 업무내용
        write('매장 운영 보조', 250, 246, { size: 12, maxWidth: 260, weight: 500 });

        // 4. 소정근로시간 (예시)
        write('09', 320, 292, { size: 12, weight: 500 });
        write('00', 365, 292, { size: 12, weight: 500 });
        write('18', 450, 292, { size: 12, weight: 500 });
        write('00', 495, 292, { size: 12, weight: 500 });

        // 5. 근무일/휴일
        write('월~금', 285, 338, { size: 12, weight: 500 });

        // 6. 임금 (시급)
        write('10,320', 305, 382, { size: 12, weight: 600 });

        // 마지막 날짜
        write(yyyy, 365, 604, { size: 12, weight: 500 });
        write(mm, 455, 604, { size: 12, weight: 500 });
        write(dd, 525, 604, { size: 12, weight: 500 });

        // 사업주/근로자 표시(예시)
        write('사업주', 220, 652, { size: 12, weight: 600 });
        write('근로자', 220, 706, { size: 12, weight: 600 });

        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('png_blob_failed'))), 'image/png');
        });
        const pngBytes = new Uint8Array(await blob.arrayBuffer());
        const dataUrl = URL.createObjectURL(blob);
        if (cancelled) return;
        setRendered({ dataUrl, width: w, height: h, pngBytes });
      } finally {
        if (!cancelled) setIsRendering(false);
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [open, safeBusinessName, workerName]);

  useEffect(() => {
    return () => {
      if (rendered?.dataUrl?.startsWith('blob:')) URL.revokeObjectURL(rendered.dataUrl);
    };
  }, [rendered]);

  const downloadPdf = async () => {
    if (!rendered?.pngBytes) return;
    const pdf = await PDFDocument.create();
    const png = await pdf.embedPng(rendered.pngBytes);

    // Size page to image ratio (PDF points). Use 0.75 scaling from px as a reasonable approximation.
    const pageW = Math.max(320, rendered.width * 0.75);
    const pageH = Math.max(480, rendered.height * 0.75);
    const page = pdf.addPage([pageW, pageH]);

    const fit = (() => {
      const scale = Math.min(pageW / png.width, pageH / png.height);
      return { w: png.width * scale, h: png.height * scale };
    })();
    page.drawImage(png, {
      x: (pageW - fit.w) / 2,
      y: (pageH - fit.h) / 2,
      width: fit.w,
      height: fit.h,
    });

    const bytes = await pdf.save();
    const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const blob = new Blob([ab], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${workerName}-근로계약서.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[92vw] sm:max-w-[560px] p-0 overflow-hidden" hideClose>
        <DialogHeader className="px-4 py-3 border-b border-border flex flex-row items-center justify-between">
          <DialogTitle className="text-sm font-bold">근로계약서</DialogTitle>
          <Button size="sm" variant="outline" className="rounded-xl" onClick={() => onOpenChange(false)}>
            닫기
          </Button>
        </DialogHeader>

        <div className="px-4 py-3 flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground truncate">{workerName}</p>
          <Button size="sm" className="rounded-xl" onClick={downloadPdf} disabled={!rendered || isRendering}>
            PDF 다운로드
          </Button>
        </div>

        <div className="px-4 pb-4">
          <div className="rounded-2xl border border-border bg-background overflow-hidden">
            <div className="max-h-[70vh] overflow-auto">
              {/* Canvas is used for rendering and download. */}
              <canvas ref={canvasRef} className="hidden" />

              {isRendering ? (
                <div className="p-6 text-sm text-muted-foreground">문서 준비 중…</div>
              ) : rendered ? (
                <img
                  src={rendered.dataUrl}
                  alt="근로계약서 이미지 미리보기"
                  loading="lazy"
                  className="block w-full h-auto"
                />
              ) : (
                <div className="p-6 text-sm text-muted-foreground">문서를 불러올 수 없어요.</div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
