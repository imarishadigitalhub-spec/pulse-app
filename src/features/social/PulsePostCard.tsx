import { useEffect, useId, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react';
import { BadgeCheck, MapPin, UserPlus, Repeat2, Heart } from 'lucide-react';
import type { PublicProfile, PulsePost } from '../../lib/pulse-data';
import PostActions from './PostActions';
import PostRichText from './PostRichText';
import ImageCarousel from './ImageCarousel';
import LinkPreview from './LinkPreview';
import PostInteractiveContent from './PostInteractiveContent';
import VerifiedBadge, { type VerificationTier } from '../settings/VerifiedBadge';

type Props = {
  post: PulsePost;
  uid: string;
  viewerName: string;
  viewerUsername: string;
  author?: PublicProfile | null;
  avatar: ReactNode;
  following: boolean;
  className?: string;
  repostContext?: string;
  repostAttribution?: { displayName: string; username: string; photoURL?: string | null; createdAt?: unknown };
  isPinned?: boolean;
  onOpenAuthor: () => void;
  onFollow?: () => void;
  onOpenDetail: () => void;
  onOpenImage: (url: string, items: Array<{ url: string; path: string; type: string }>, index: number) => void;
  onHashtag: (tag: string) => void;
  onMention: (username: string) => void;
  onMoreOptions: () => void;
  onSwipeDM?: () => void;
};

function timestampLabel(value: unknown): string {
  if (!value || typeof value !== 'object') return '';
  const timestamp = value as { toDate?: () => Date };
  if (typeof timestamp.toDate !== 'function') return '';
  return timestamp.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/** Canonical post renderer shared by Explore, Profile Posts and Repost history. */
export default function PulsePostCard({
  post, uid, viewerName, viewerUsername, author, avatar, following,
  className = '', repostContext, repostAttribution, isPinned = false, onOpenAuthor, onFollow,
  onOpenDetail, onOpenImage, onHashtag, onMention, onMoreOptions, onSwipeDM,
}: Props) {
  const verifiedAuthor = author as (PublicProfile & {
    isVerified?: boolean;
    verificationTier?: string;
  }) | null | undefined;
  const tier = verifiedAuthor?.verificationTier;
  const validTier = ['individual', 'business', 'pbo', 'government'].includes(tier || '');
  const firstLink = post.caption.match(/https:\/\/[^\s<>"']+/i)?.[0];
  const surfaceId = useId();
  const articleRef = useRef<HTMLElement | null>(null);
  const tapTimerRef = useRef<number | null>(null);
  const burstTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const pendingSingleTapRef = useRef<(() => void) | null>(null);
  const [heartBurst, setHeartBurst] = useState<{ x: number; y: number; token: number } | null>(null);

  useEffect(() => () => {
    if (tapTimerRef.current !== null) window.clearTimeout(tapTimerRef.current);
    if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
  }, []);

  const triggerDoubleTapLike = (event: ReactMouseEvent<HTMLElement>) => {
    const bounds = articleRef.current?.getBoundingClientRect();
    if (bounds) {
      setHeartBurst({
        x: event.clientX - bounds.left,
        y: event.clientY - bounds.top,
        token: Date.now(),
      });
    }
    window.dispatchEvent(new CustomEvent('pulse:double-tap-like', { detail: { postId: post.id, surfaceId } }));
    if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
    burstTimerRef.current = window.setTimeout(() => setHeartBurst(null), 850);
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(30);
    } catch { /* Haptics are optional and browser-controlled. */ }
  };

  const handleSurfaceTap = (
    event: ReactMouseEvent<HTMLElement>,
    singleTap: () => void,
  ) => {
    const now = Date.now();
    const previous = lastTapRef.current;
    const dx = previous ? event.clientX - previous.x : Infinity;
    const dy = previous ? event.clientY - previous.y : Infinity;
    if (previous && now - previous.time < 290 && Math.hypot(dx, dy) < 48) {
      if (tapTimerRef.current !== null) window.clearTimeout(tapTimerRef.current);
      tapTimerRef.current = null;
      lastTapRef.current = null;
      pendingSingleTapRef.current = null;
      triggerDoubleTapLike(event);
      return;
    }
    if (tapTimerRef.current !== null) {
      window.clearTimeout(tapTimerRef.current);
      tapTimerRef.current = null;
      pendingSingleTapRef.current?.();
    }
    lastTapRef.current = { time: now, x: event.clientX, y: event.clientY };
    pendingSingleTapRef.current = singleTap;
    tapTimerRef.current = window.setTimeout(() => {
      tapTimerRef.current = null;
      lastTapRef.current = null;
      const action = pendingSingleTapRef.current;
      pendingSingleTapRef.current = null;
      action?.();
    }, 290);
  };

  return (
    <article
      ref={articleRef}
      className={`pulse-post-card pulse-post-card-x ${className} ${heartBurst ? 'has-heart-burst' : ''}`}
      id={`pulse-post-${post.id}`}
      role="group"
      tabIndex={0}
      aria-label={`Open post by ${post.authorName || 'PULSE member'}`}
      onClick={event => {
        if ((event.target as HTMLElement).closest('button,a,input,textarea,video')) return;
        handleSurfaceTap(event, onOpenDetail);
      }}
      onKeyDown={event => {
        if ((event.key === 'Enter' || event.key === ' ') && event.target === event.currentTarget) {
          event.preventDefault();
          onOpenDetail();
        }
      }}
    >
      {repostAttribution && <div className="pulse-post-repost-context">
        <span className="pulse-post-repost-avatar">
          {repostAttribution.photoURL
            ? <img src={repostAttribution.photoURL} alt="" />
            : (repostAttribution.displayName.slice(0, 1).toUpperCase() || 'P')}
        </span>
        <Repeat2 size={14} aria-hidden="true" />
        <span><strong>{repostAttribution.displayName}</strong> <span>@{repostAttribution.username}</span> reposted</span>
        <time>{timestampLabel(repostAttribution.createdAt || post.repostedAt)}</time>
      </div>}
      {!repostAttribution && repostContext && <div className="pulse-post-repost-context">{repostContext}</div>}
      {isPinned && <div className="pulse-post-pinned-context">📌 Pinned</div>}
      <button type="button" className="pulse-post-avatar-trigger" aria-label="Open member profile" onClick={onOpenAuthor}>
        {avatar}
      </button>
      {heartBurst && (
        <span key={heartBurst.token} className="pulse-post-heart-burst" style={{ left: heartBurst.x, top: heartBurst.y }} aria-hidden="true">
          <Heart size={78} fill="currentColor" strokeWidth={1.5} />
        </span>
      )}
      <div className="pulse-post-main">
        <div className="pulse-post-x-header">
          <button type="button" className="pulse-post-author-button" onClick={onOpenAuthor}>
            <strong>{post.authorName || 'PULSE member'}</strong>
            {validTier ? <VerifiedBadge type={tier as VerificationTier} size={16} /> : verifiedAuthor?.isVerified ? <BadgeCheck size={15} className="pulse-profile-verified" /> : null}
            <span>@{post.authorUsername || 'member'}</span>
          </button>
          <span className="pulse-post-dot">·</span>
          <time>{timestampLabel(post.createdAt) || 'Recently'}</time>
          {author && author.uid !== uid && !following && onFollow && (
            <button type="button" className="pulse-post-follow" onClick={onFollow} aria-label={`Follow ${author.displayName}`}>
              <UserPlus size={13} aria-hidden="true" /> Follow
            </button>
          )}
          {Boolean(post.expiresAt) && <span className="pulse-post-temporary">24h</span>}
          <button type="button" className="pulse-post-more" aria-label="More post options" onClick={onMoreOptions}>···</button>
        </div>
        {post.locationTag && <div className="pulse-post-location-tag"><MapPin size={13} /> {post.locationTag}</div>}
        {post.caption && (
          <div className={`pulse-post-caption-wrap pulse-text-card-${post.cardStyle || 'default'}`}>
            <p className="pulse-post-caption">
              <PostRichText text={post.caption} onHashtag={onHashtag} onMention={onMention} />
            </p>
          </div>
        )}
        {firstLink && <LinkPreview url={firstLink} />}
        {post.quotedPostId && (
          <div className="pulse-quoted-post">
            <small>Quoted post</small>
            <strong>@{post.quotedAuthorUsername || 'member'} · {post.quotedAuthorName || 'PULSE member'}</strong>
            <p><PostRichText text={post.quotedCaption || 'Original post'} onHashtag={onHashtag} onMention={onMention} /></p>
          </div>
        )}
        {post.postType === 'image' && post.mediaItems && post.mediaItems.length > 1 ? (
          <ImageCarousel items={post.mediaItems} caption={post.caption} onTap={(event, url, items, index) => handleSurfaceTap(event, () => onOpenImage(url, items, index))} />
        ) : post.postType === 'image' && post.mediaURL ? (
          <button type="button" className="pulse-post-image-open" onClick={event => handleSurfaceTap(event, () => onOpenImage(post.mediaURL!, [{ url: post.mediaURL!, path: post.mediaPath || post.id, type: post.mediaType || 'image' }], 0))} aria-label="Expand photo">
            <img className="pulse-post-media" src={post.mediaURL} alt={post.caption || 'Photo shared by a PULSE member'} loading="lazy" />
          </button>
        ) : null}
        {post.postType === 'video' && post.mediaURL && (
          <video className="pulse-post-media pulse-post-inline-video" src={post.mediaURL} controls playsInline preload="metadata" onClick={event => handleSurfaceTap(event, () => undefined)} />
        )}
        {(post.postType === 'poll' || post.postType === 'event') && (
          <PostInteractiveContent postId={post.id} uid={uid} postType={post.postType}
            pollOptions={post.pollOptions} pollEndsAt={post.pollEndsAt} eventDate={post.eventDate} eventLocation={post.eventLocation} />
        )}
        <PostActions postId={post.id} uid={uid} ownerUid={post.ownerUid}
          authorName={viewerName} authorUsername={viewerUsername}
          postAuthorName={post.authorName} postAuthorUsername={post.authorUsername}
          postCaption={post.caption} onSwipeDM={onSwipeDM} onOpenDetail={onOpenDetail} surfaceId={surfaceId} />
      </div>
    </article>
  );
}
