import { useEffect, useRef, useState, type TouchEvent, type WheelEvent } from 'react';
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut, Download } from 'lucide-react';

export type GalleryItem = { url: string; path: string; type: string };

type Props = {
  items: GalleryItem[];
  initialIndex: number;
  caption: string;
  onClose: () => void;
};

type Point = { x: number; y: number };
type TouchOrigin = { x: number; y: number; offset: Point };
type PinchOrigin = { distance: number; scale: number };
type TouchPoint = { clientX: number; clientY: number };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const distance = (a: TouchPoint, b: TouchPoint) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

export default function PostMediaLightbox({ items, initialIndex, caption, onClose }: Props) {
  const [index, setIndex] = useState(clamp(initialIndex, 0, Math.max(0, items.length - 1)));
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState<Point>({ x: 0, y: 0 });
  const [downloadNotice, setDownloadNotice] = useState('');
  const touchOrigin = useRef<TouchOrigin | null>(null);
  const pinchOrigin = useRef<PinchOrigin | null>(null);
  const current = items[index];

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowLeft') setIndex(value => Math.max(0, value - 1));
      if (event.key === 'ArrowRight') setIndex(value => Math.min(items.length - 1, value + 1));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [items.length, onClose]);

  useEffect(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
    touchOrigin.current = null;
    pinchOrigin.current = null;
  }, [index]);

  useEffect(() => {
    if (scale <= 1.05) setOffset({ x: 0, y: 0 });
  }, [scale]);

  if (!current) return null;

  const onTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (event.touches.length === 2) {
      const first = event.touches[0];
      const second = event.touches[1];
      pinchOrigin.current = { distance: distance(first, second), scale };
      touchOrigin.current = null;
      return;
    }
    const touch = event.touches[0];
    if (touch) touchOrigin.current = { x: touch.clientX, y: touch.clientY, offset };
  };

  const onTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    if (event.touches.length === 2 && pinchOrigin.current) {
      event.preventDefault();
      const nextDistance = distance(event.touches[0], event.touches[1]);
      setScale(clamp(pinchOrigin.current.scale * nextDistance / Math.max(1, pinchOrigin.current.distance), 1, 4));
      return;
    }
    const touch = event.touches[0];
    if (touch && touchOrigin.current && scale > 1) {
      event.preventDefault();
      setOffset({
        x: touchOrigin.current.offset.x + touch.clientX - touchOrigin.current.x,
        y: touchOrigin.current.offset.y + touch.clientY - touchOrigin.current.y,
      });
    }
  };

  const onTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    if (pinchOrigin.current && event.touches.length < 2) {
      pinchOrigin.current = null;
      return;
    }
    const start = touchOrigin.current;
    const touch = event.changedTouches[0];
    touchOrigin.current = null;
    if (!start || !touch || scale > 1.05) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (dy > 105 && Math.abs(dy) > Math.abs(dx) * 1.2) onClose();
    else if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy)) {
      setIndex(value => clamp(value + (dx < 0 ? 1 : -1), 0, items.length - 1));
    }
  };

  const onWheel = (event: WheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    setScale(value => clamp(value + (event.deltaY < 0 ? 0.2 : -0.2), 1, 4));
  };

  const downloadCurrentImage = async () => {
    if (!current) return;
    try { const response = await fetch(current.url, { mode: 'cors', credentials: 'omit' }); if (!response.ok) throw new Error('Image download failed'); const blob = await response.blob(); const objectUrl = URL.createObjectURL(blob); const anchor = document.createElement('a'); const extension = (current.path.split('?')[0].split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'; anchor.href = objectUrl; anchor.download = `pulse-photo-${index + 1}.${extension}`; document.body.appendChild(anchor); anchor.click(); anchor.remove(); window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500); setDownloadNotice('Download started'); }
    catch { window.open(current.url, '_blank', 'noopener,noreferrer'); setDownloadNotice('Opened original image. Use your browser menu to save it.'); }
  };

  const resetZoom = () => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  };

  return (
    <div className="pulse-media-lightbox" role="dialog" aria-modal="true" aria-label="Photo viewer" onClick={onClose}>
      <header className="pulse-media-lightbox-header" onClick={event => event.stopPropagation()}>
        <span>{index + 1} / {items.length}</span>
        <div>
          <button type="button" onClick={downloadCurrentImage} aria-label="Download image" title="Download image"><Download size={19} /></button>
          <button type="button" onClick={() => setScale(value => clamp(value - 0.5, 1, 4))} aria-label="Zoom out" disabled={scale <= 1}><ZoomOut size={19} /></button>
          <button type="button" onClick={() => setScale(value => clamp(value + 0.5, 1, 4))} aria-label="Zoom in" disabled={scale >= 4}><ZoomIn size={19} /></button>
          <button type="button" onClick={resetZoom} aria-label="Reset zoom">1:1</button>
          <button type="button" onClick={onClose} aria-label="Close photo viewer"><X size={22} /></button>
        </div>
      </header>
      <div className="pulse-media-lightbox-stage" onClick={event => event.stopPropagation()}
        onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onWheel={onWheel}>
        {items.length > 1 && <button type="button" className="pulse-media-lightbox-arrow is-left" onClick={() => setIndex(value => Math.max(0, value - 1))} disabled={index === 0} aria-label="Previous photo"><ChevronLeft size={25} /></button>}
        <img
          src={current.url}
          alt={caption || `Photo ${index + 1}`}
          draggable={false}
          onDoubleClick={() => setScale(value => value > 1 ? 1 : 2)}
          style={{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})` }}
        />
        {items.length > 1 && <button type="button" className="pulse-media-lightbox-arrow is-right" onClick={() => setIndex(value => Math.min(items.length - 1, value + 1))} disabled={index === items.length - 1} aria-label="Next photo"><ChevronRight size={25} /></button>}
      </div>
      {downloadNotice && <p className="pulse-media-download-notice" role="status">{downloadNotice}</p>}
      {caption && <p className="pulse-media-lightbox-caption" onClick={event => event.stopPropagation()}>{caption}</p>}
      <span className="pulse-media-lightbox-hint">Pinch to zoom · Swipe down to close</span>
    </div>
  );
}
