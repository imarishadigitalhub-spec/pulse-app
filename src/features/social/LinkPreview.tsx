import { useEffect, useRef, useState } from 'react';
import { auth } from '../../lib/firebase';

type Preview = { url: string; title: string; description: string; siteName: string; image: string };
const cache = new Map<string, Preview | null>();

export default function LinkPreview({ url }: { url: string }) {
  const root = useRef<HTMLDivElement | null>(null);
  const [preview, setPreview] = useState<Preview | null>(cache.get(url) || null);
  const [loaded, setLoaded] = useState(cache.has(url));

  useEffect(() => {
    if (cache.has(url)) { setPreview(cache.get(url) || null); setLoaded(true); return; }
    let cancelled = false;
    const load = async () => {
      try {
        const token = await auth?.currentUser?.getIdToken();
        if (!token) { cache.set(url, null); if (!cancelled) setLoaded(true); return; }
        const response = await fetch('/api/link-preview?url=' + encodeURIComponent(url), {
          headers: { Authorization: 'Bearer ' + token },
        });
        if (!response.ok) throw new Error('Preview unavailable');
        const result = await response.json() as Preview;
        cache.set(url, result);
        if (!cancelled) setPreview(result);
      } catch {
        cache.set(url, null);
      } finally { if (!cancelled) setLoaded(true); }
    };
    const node = root.current;
    if (!node || typeof IntersectionObserver === 'undefined') { void load(); return () => { cancelled = true; }; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); void load(); }
    }, { rootMargin: '160px' });
    observer.observe(node);
    return () => { cancelled = true; observer.disconnect(); };
  }, [url]);

  return (
    <div ref={root} className="pulse-link-preview">
      {preview ? (
        <a href={preview.url} target="_blank" rel="noopener noreferrer">
          {preview.image && <img src={preview.image} alt="" loading="lazy" referrerPolicy="no-referrer" />}
          <span className="pulse-link-preview-copy">
            <small>{preview.siteName}</small><strong>{preview.title}</strong>
            {preview.description && <span>{preview.description}</span>}
            <em>{new URL(preview.url).hostname}</em>
          </span>
        </a>
      ) : !loaded ? <span className="pulse-link-preview-loading">Loading link preview…</span> : null}
    </div>
  );
}
