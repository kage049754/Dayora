import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';

interface ImageCropperProps {
  imageUrl: string;
  aspectRatio?: number;
  title: string;
  onCancel: () => void;
  onComplete: (dataUrl: string) => void;
}

export default function ImageCropper({ imageUrl, aspectRatio = 1, title, onCancel, onComplete }: ImageCropperProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const dragRef = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const [frame, setFrame] = useState({ width: 300, height: 300 });
  const [natural, setNatural] = useState({ width: 1, height: 1 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const node = frameRef.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      setFrame({ width, height: width / aspectRatio });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [aspectRatio]);

  const baseScale = Math.max(frame.width / natural.width, frame.height / natural.height);
  const scale = baseScale * zoom;
  const imageWidth = natural.width * scale;
  const imageHeight = natural.height * scale;
  const maxX = Math.max(0, (imageWidth - frame.width) / 2);
  const maxY = Math.max(0, (imageHeight - frame.height) / 2);
  const clamp = (value: number, max: number) => Math.min(max, Math.max(-max, value));

  const complete = () => {
    const image = imageRef.current;
    if (!image || !image.complete) return;
    const outputWidth = 1024;
    const outputHeight = Math.round(outputWidth / aspectRatio);
    const canvas = document.createElement('canvas');
    canvas.width = outputWidth;
    canvas.height = outputHeight;
    const context = canvas.getContext('2d');
    if (!context) return;
    const ratio = outputWidth / frame.width;
    const drawWidth = imageWidth * ratio;
    const drawHeight = imageHeight * ratio;
    const centerX = (frame.width / 2 + offset.x - imageWidth / 2) * ratio;
    const centerY = (frame.height / 2 + offset.y - imageHeight / 2) * ratio;
    context.drawImage(image, centerX, centerY, drawWidth, drawHeight);
    onComplete(canvas.toDataURL('image/jpeg', 0.9));
  };

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/80 px-5 py-8" role="dialog" aria-modal="true" aria-label={title}>
      <div className="w-full max-w-[420px] rounded-[24px] bg-white p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[16px] font-extrabold text-ink-900">{title}</h2>
          <button type="button" onClick={onCancel} aria-label="Cancel crop" className="rounded-full p-2 text-ink-500"><X className="h-5 w-5"/></button>
        </div>
        <div ref={frameRef} className="relative mx-auto w-full max-w-[340px] overflow-hidden rounded-xl bg-black touch-none" style={{ aspectRatio: String(aspectRatio) }}
          onPointerDown={(event) => { dragRef.current = { x: event.clientX, y: event.clientY, left: offset.x, top: offset.y }; event.currentTarget.setPointerCapture(event.pointerId); }}
          onPointerMove={(event) => { if (!dragRef.current) return; setOffset({ x: clamp(dragRef.current.left + event.clientX - dragRef.current.x, maxX), y: clamp(dragRef.current.top + event.clientY - dragRef.current.y, maxY) }); }}
          onPointerUp={() => { dragRef.current = null; }}>
          <img ref={imageRef} src={imageUrl} alt="Crop preview" onLoad={(event) => setNatural({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
            draggable={false} className="pointer-events-none max-w-none select-none" style={{ position: 'absolute', width: imageWidth, height: imageHeight, left: '50%', top: '50%', transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))` }} />
        </div>
        <p className="mt-3 text-center text-[11px] text-ink-500">Drag the image to position it. Adjust zoom to frame the area you want.</p>
        <label className="mt-4 block text-[11px] font-bold text-ink-700">Zoom</label>
        <input aria-label="Crop zoom" type="range" min="1" max="3" step="0.01" value={zoom} onChange={(event) => { setZoom(Number(event.target.value)); setOffset({ x: 0, y: 0 }); }} className="mt-2 w-full accent-brand-600"/>
        <div className="mt-5 flex gap-2">
          <button type="button" onClick={onCancel} className="min-h-11 flex-1 rounded-xl border border-[#E8E3F2] text-[12px] font-bold text-ink-600">Cancel</button>
          <button type="button" onClick={complete} className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-brand-600 text-[12px] font-bold text-white"><Check className="h-4 w-4"/>Use crop</button>
        </div>
      </div>
    </div>
  );
}
