import { useEffect, useId, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react';
import { BadgeCheck, MapPin, UserPlus, Repeat2, Heart, MoreVertical, Copy, Download, UserRound, Share2 , Radio } from 'lucide-react';
import type { PublicProfile, PulsePost } from '../../lib/pulse-data';
import PostActions from './PostActions';
import PostRichText from './PostRichText';
import PostMediaGrid from './PostMediaGrid';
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
  onOpenDetail, onOpenImage, onHashtag, onMention, onSwipeDM,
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
  const [authorPreviewOpen, setAuthorPreviewOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const previewTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (tapTimerRef.current !== null) window.clearTimeout(tapTimerRef.current);
    if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
    if (previewTimerRef.current !== null) window.clearTimeout(previewTimerRef.current);
  }, []);

  const clearPreviewTimer = () => { if (previewTimerRef.current !== null) window.clearTimeout(previewTimerRef.current); previewTimerRef.current = null; };
  const scheduleAuthorPreview = () => { if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) { clearPreviewTimer(); previewTimerRef.current = window.setTimeout(() => setAuthorPreviewOpen(true), 380); } };
  const dismissAuthorPreview = () => { clearPreviewTimer(); previewTimerRef.current = window.setTimeout(() => setAuthorPreviewOpen(false), 180); };
  const copyPostLink = async () => { const url = new URL(window.location.href); url.searchParams.set('post', post.id); try { await navigator.clipboard.writeText(url.toString()); window.dispatchEvent(new CustomEvent('pulse:toast', { detail: 'Post link copied.' })); } catch { window.dispatchEvent(new CustomEvent('pulse:toast', { detail: 'Copy is unavailable in this browser.' })); } setMoreMenuOpen(false); };
  const sharePost = async () => { const url = new URL(window.location.href); url.searchParams.set('post', post.id); try { if (navigator.share) await navigator.share({ title: 'PULSE post', url: url.toString() }); else await navigator.clipboard.writeText(url.toString()); } catch (error) { if ((error as Error)?.name !== 'AbortError') window.dispatchEvent(new CustomEvent('pulse:toast', { detail: 'Sharing is unavailable on this device.' })); } setMoreMenuOpen(false); };
  const downloadFirstPhoto = async () => {
    const first = post.mediaItems?.[0] || (post.mediaURL ? { url: post.mediaURL, path: post.mediaPath || post.id, type: post.mediaType || 'image' } : null);
    if (!first) return;
    try { const response = await fetch(first.url, { mode: 'cors', credentials: 'omit' }); if (!response.ok) throw new Error('Image download failed'); const blob = await response.blob(); const objectUrl = URL.createObjectURL(blob); const anchor = document.createElement('a'); const extension = (first.path.split('?')[0].split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'; anchor.href = objectUrl; anchor.download = `pulse-photo-${post.id.slice(0, 8)}.${extension}`; document.body.appendChild(anchor); anchor.click(); anchor.remove(); window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500); window.dispatchEvent(new CustomEvent('pulse:toast', { detail: 'Image download started.' })); }
    catch { window.open(first.url, '_blank', 'noopener,noreferrer'); window.dispatchEvent(new CustomEvent('pulse:toast', { detail: 'Opened the original image. Use your browser menu to save it.' })); }
    setMoreMenuOpen(false);
  };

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
      <button type="button" className="pulse-post-avatar-trigger" aria-label="Preview member profile" onClick={() => setAuthorPreviewOpen(value => !value)} onMouseEnter={scheduleAuthorPreview} onMouseLeave={dismissAuthorPreview}>
        {avatar}
      </button>
      {heartBurst && (
        <span key={heartBurst.token} className="pulse-post-heart-burst" style={{ left: heartBurst.x, top: heartBurst.y }} aria-hidden="true">
          <Heart size={78} fill="currentColor" strokeWidth={1.5} />
        </span>
      )}
      <div className="pulse-post-main">
        <div className="pulse-post-x-header">
          <button type="button" className="pulse-post-author-button" onClick={() => setAuthorPreviewOpen(value => !value)} onMouseEnter={scheduleAuthorPreview} onMouseLeave={dismissAuthorPreview} aria-expanded={authorPreviewOpen}>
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
          <button type="button" className="pulse-post-more" aria-label="More post options" aria-expanded={moreMenuOpen} onClick={() => setMoreMenuOpen(value => !value)}><MoreVertical size={19} /></button>
        </div>
        {moreMenuOpen && <div className="pulse-post-context-menu" role="menu" aria-label="Post actions">
          <button type="button" role="menuitem" onClick={() => void copyPostLink()}><Copy size={15} /> Copy post link</button>
          <button type="button" role="menuitem" onClick={() => { setMoreMenuOpen(false); onOpenAuthor(); }}><UserRound size={15} /> View profile</button>
          {post.postType === 'image' && (Boolean(post.mediaURL) || Boolean(post.mediaItems?.length)) && <button type="button" role="menuitem" onClick={() => void downloadFirstPhoto()}><Download size={15} /> Download first photo</button>}
          <button type="button" role="menuitem" onClick={() => void sharePost()}><Share2 size={15} /> Share post</button>
        </div>}
        {authorPreviewOpen && author && <section className="pulse-author-hover-card" aria-label={`${author.displayName} profile preview`} onMouseEnter={clearPreviewTimer} onMouseLeave={dismissAuthorPreview}>
          <div className="pulse-author-hover-cover">{(author.bannerURL || author.coverPhotoURL) && <img src={(author.bannerURL || author.coverPhotoURL) || ''} alt="" loading="lazy" />}</div>
          <div className="pulse-author-hover-body">
            <div className="pulse-author-hover-top"><span className="pulse-author-hover-avatar">{author.photoURL ? <img src={author.photoURL} alt="" /> : (author.displayName.slice(0, 1).toUpperCase() || 'P')}</span>
              {author.uid !== uid && onFollow && <button type="button" onClick={onFollow} className="pulse-author-hover-follow"><UserPlus size={13} /> {following ? 'Following' : 'Follow'}</button>}
            </div>
            <strong className="pulse-author-hover-name">{author.displayName || post.authorName}{verifiedAuthor?.isVerified && <BadgeCheck size={15} />}</strong>
            <span className="pulse-author-hover-handle">@{author.username || post.authorUsername || 'member'}</span>
            {author.bio && <p>{author.bio}</p>}
            <div className="pulse-author-hover-stats"><span><b>{author.followingCount || 0}</b> Following</span><span><b>{author.followersCount || 0}</b> Followers</span></div>
            <button type="button" className="pulse-author-hover-view" onClick={onOpenAuthor}>View profile</button>
          </div>
        </section>}
        {post.locationTag && <div className="pulse-post-location-tag"><MapPin size={13} /> {post.locationTag}</div>}
        {post.caption && (
          <div className={`pulse-post-caption-wrap pulse-text-card-${post.cardStyle || 'default'}`}>
            <p className="pulse-post-caption">
              <PostRichText text={post.caption} onHashtag={onHashtag} onMention={onMention} />
            </p>
          </div>
        )}
        {post.taggedMembers && post.taggedMembers.length > 0 && (
          <div className="pulse-post-tagged-members" aria-label="Tagged members">
            <span>With</span>
            {post.taggedMembers.map(member => (
              <button key={member.uid} type="button" onClick={() => onMention(member.username)}>
                @{member.username}
              </button>
            ))}
          </div>
        )}
        {post.postType === 'live' && post.liveStatus === 'live' && post.liveEmbedUrl && (
          <div className="pulse-live-post-player">
            <iframe
              src={post.liveEmbedUrl}
              title={post.caption || 'PULSE live broadcast'}
              allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              loading="lazy"
            />
          </div>
        )}
        {post.postType === 'live' && post.liveStatus === 'ended' && (
          <div className="pulse-live-post-ended"><Radio size={16} /> This live broadcast has ended.</div>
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
          <PostMediaGrid items={post.mediaItems} caption={post.caption} onTap={(event, url, items, index) => handleSurfaceTap(event, () => onOpenImage(url, items, index))} />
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
