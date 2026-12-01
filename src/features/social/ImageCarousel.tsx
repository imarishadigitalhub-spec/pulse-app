import { useRef, useState, type TouchEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

type GalleryItem = { url: string; path: string; type: string };
type Props = {
  items: GalleryItem[];
  caption: string;
  onOpen: (url: string) => void;
};

export default function ImageCarousel({ items, caption, onOpen }: Props) {
  const [index, setIndex] = useState(0);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const current = items[index];
  if (!current) return null;
  return (
    <div className="pulse-image-carousel" aria-label={`Photo gallery, image ${index + 1} of ${items.length}`}
      onTouchStart={(event: TouchEvent<HTMLDivElement>) => {
        const touch = event.touches[0];
        if (touch) touchStart.current = { x: touch.clientX, y: touch.clientY };
      }}
      onTouchEnd={(event: TouchEvent<HTMLDivElement>) => {
        const start = touchStart.current;
        const touch = event.changedTouches[0];
        touchStart.current = null;
        if (!start || !touch) return;
        const dx = touch.clientX - start.x;
        const dy = touch.clientY - start.y;
        if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy)) return;
        setIndex(current => Math.max(0, Math.min(items.length - 1, current + (dx < 0 ? 1 : -1))));
      }}>
      <img src={current.url} alt={caption || `Photo ${index + 1}`} loading="lazy" onClick={() => onOpen(current.url)} />
      <span className="pulse-image-carousel-count">{index + 1}/{items.length}</span>
      {items.length > 1 && (
        <div className="pulse-image-carousel-controls">
          <button type="button" aria-label="Previous photo" disabled={index === 0} onClick={() => setIndex(value => Math.max(0, value - 1))}>
            <ChevronLeft size={20} />
          </button>
          <button type="button" aria-label="Next photo" disabled={index === items.length - 1} onClick={() => setIndex(value => Math.min(items.length - 1, value + 1))}>
            <ChevronRight size={20} />
          </button>
        </div>
      )}
      <div className="pulse-image-carousel-dots" aria-hidden="true">
        {items.map((item, itemIndex) => <span key={item.path} className={itemIndex === index ? 'is-active' : ''} />)}
      </div>
    </div>
  );
}
