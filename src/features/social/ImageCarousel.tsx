import type { GalleryItem } from './PostMediaLightbox';

type Props = {
  items: GalleryItem[];
  caption: string;
  onOpen: (url: string, items: GalleryItem[], index: number) => void;
};

export default function ImageCarousel({ items, caption, onOpen }: Props) {
  const visibleItems = items.slice(0, 4);
  if (!visibleItems.length) return null;

  return (
    <div className={`pulse-image-grid pulse-image-grid-${visibleItems.length}`} aria-label={`Photo gallery, ${items.length} photos`}>
      {visibleItems.map((item, index) => (
        <button
          type="button"
          className={`pulse-image-grid-tile pulse-image-grid-tile-${index + 1}`}
          key={item.path || item.url}
          onClick={() => onOpen(item.url, items, index)}
          aria-label={`Open photo ${index + 1} of ${items.length}`}
        >
          <img src={item.url} alt={caption || `Photo ${index + 1}`} loading="lazy" />
          {index === 3 && items.length > 4 && <span className="pulse-image-grid-more">+{items.length - 4}</span>}
        </button>
      ))}
    </div>
  );
}
