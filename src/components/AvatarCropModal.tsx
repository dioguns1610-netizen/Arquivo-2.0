import { useRef, useState, useCallback, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Loader2, ZoomIn, ZoomOut } from "lucide-react";

interface AvatarCropModalProps {
  file: File | null;
  open: boolean;
  uploading?: boolean;
  title?: string;
  shape?: "circle" | "square";
  onCancel: () => void;
  onConfirm: (blob: Blob) => void;
}

const SIZE = 256; // output square size in px

export function AvatarCropModal({ file, open, uploading, title = "Ajustar Foto de Perfil", shape = "circle", onCancel, onConfirm }: AvatarCropModalProps) {
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragging = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!file) {
      setImgSrc(null);
      setNatural(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setImgSrc(url);
    setNatural(null);
    setScale(1);
    setOffset({ x: 0, y: 0 });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // baseScale makes the image cover the SIZE x SIZE box at scale === 1
  const baseScale = natural ? Math.max(SIZE / natural.w, SIZE / natural.h) : 1;
  const displayW = natural ? natural.w * baseScale : SIZE;
  const displayH = natural ? natural.h * baseScale : SIZE;

  const onPointerDown = (e: React.PointerEvent) => {
    dragging.current = { x: e.clientX - offset.x, y: e.clientY - offset.y };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging.current) return;
    setOffset({ x: e.clientX - dragging.current.x, y: e.clientY - dragging.current.y });
  };
  const onPointerUp = () => {
    dragging.current = null;
  };

  const handleConfirm = useCallback(() => {
    const img = imgRef.current;
    if (!img || !natural) return;
    const canvas = document.createElement("canvas");
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Replicate the preview math: image covers the box (baseScale),
    // is scaled by `scale` around the center, and shifted by `offset`.
    const drawScale = baseScale * scale;
    const drawW = natural.w * drawScale;
    const drawH = natural.h * drawScale;
    const dx = (SIZE - drawW) / 2 + offset.x;
    const dy = (SIZE - drawH) / 2 + offset.y;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.drawImage(img, dx, dy, drawW, drawH);

    canvas.toBlob(
      (blob) => {
        if (blob) onConfirm(blob);
      },
      "image/jpeg",
      0.92,
    );
  }, [scale, offset, natural, baseScale, onConfirm]);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4 py-2">
          <div
            className={`relative overflow-hidden border-4 border-white shadow-premium bg-slate-100 touch-none cursor-move ${shape === "square" ? "rounded-2xl" : "rounded-full"}`}
            style={{ width: SIZE, height: SIZE }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerLeave={onPointerUp}
          >
            {imgSrc && (
              <img
                ref={imgRef}
                src={imgSrc}
                alt="Pré-visualização"
                draggable={false}
                className="absolute left-1/2 top-1/2 select-none max-w-none pointer-events-none"
                style={{
                  width: displayW,
                  height: displayH,
                  transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
                }}
                onLoad={(e) => {
                  const el = e.currentTarget;
                  setNatural({ w: el.naturalWidth, h: el.naturalHeight });
                }}
              />
            )}
          </div>

          <div className="flex items-center gap-3 w-full px-2">
            <ZoomOut className="h-4 w-4 text-muted-foreground shrink-0" />
            <Slider
              value={[scale]}
              min={1}
              max={3}
              step={0.01}
              onValueChange={(v) => setScale(v[0])}
            />
            <ZoomIn className="h-4 w-4 text-muted-foreground shrink-0" />
          </div>
          <p className="text-[11px] text-muted-foreground">Arraste para posicionar e use o controle para ampliar/reduzir.</p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={uploading}>
            Cancelar
          </Button>
          <Button onClick={handleConfirm} disabled={uploading || !natural} className="gap-2">
            {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
            Salvar Foto
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
