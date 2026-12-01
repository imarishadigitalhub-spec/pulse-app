import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

type GalleryItem = { url: string; path: string; type: string };
type Props = {
  items: GalleryItem[];
  caption: string;
  onOpen: (url: string) => void;
};

export default function ImageCarousel({ items, caption, onOpen }: Props) {
  const [index, setIndex] = useState(0);
  const current = items[index];
  if (!current) return null;
  return (
    <div className="pulse-image-carousel" aria-label={`Photo gallery, image ${index + 1} of ${items.length}`}>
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
