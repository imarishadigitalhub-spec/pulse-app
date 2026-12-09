import { useEffect, useMemo, useRef, useState, type FormEvent, type TouchEvent } from 'react';
import {
  collection, deleteDoc, doc, onSnapshot, orderBy, query, setDoc,
  serverTimestamp, writeBatch, type Unsubscribe,
} from 'firebase/firestore';
import { Bookmark, Heart, MessageCircle, Repeat2, Send, X } from 'lucide-react';
import { auth, db } from '../../lib/firebase';
import { publishQuotePost, type PublicProfile } from '../../lib/pulse-data';
import PostRichText from './PostRichText';

type CommentItem = { id: string; authorUid: string; authorName: string; authorUsername: string; authorPhotoURL?: string; text: string; replyToCommentId?: string; replyToAuthorUid?: string; replyToAuthorUsername?: string; createdAt?: { toDate?: () => Date } };
type PostActionProps = {
  postId: string; uid: string; authorName: string; authorUsername: string; ownerUid?: string;
  postAuthorName?: string; postAuthorUsername?: string; postCaption?: string; onSwipeDM?: () => void; focusCommentId?: string; surfaceId?: string;
  onOpenDetail?: () => void; onViewQuotes?: () => void; onWhisper?: (comment: CommentItem) => void; onOpenProfile?: (profile: PublicProfile) => void; profiles?: Map<string, PublicProfile>; detailMode?: boolean; authorPhotoURL?: string | null;
};

function notify(message: string) {
  window.dispatchEvent(new CustomEvent('pulse:toast', { detail: message }));
}

function hasActiveSession(uid: string): boolean {
  const currentUser = auth?.currentUser;
  if (currentUser && currentUser.uid === uid) return true;
  notify('Your session is not ready. Please sign in again and retry.');
  return false;
}

export default function PostActions({ postId, uid, authorName, authorUsername, ownerUid, postAuthorName, postAuthorUsername, postCaption, onSwipeDM, focusCommentId, onOpenDetail, onViewQuotes, onWhisper, onOpenProfile, profiles, detailMode = false, authorPhotoURL, surfaceId }: PostActionProps) {
  const [likes, setLikes] = useState<string[]>([]);
  const [likesLoaded, setLikesLoaded] = useState(false);
  const [reposts, setReposts] = useState<string[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [draft, setDraft] = useState('');
  const [replyingTo, setReplyingTo] = useState<CommentItem | null>(null);
  const [showComments, setShowComments] = useState(detailMode);
  const [commentSort, setCommentSort] = useState<'Relevant' | 'Newest' | 'Top'>('Relevant');
  const [pending, setPending] = useState(false);
  const [bookmarkBusy, setBookmarkBusy] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [repostMenuOpen, setRepostMenuOpen] = useState(false);
  const [quoteComposerOpen, setQuoteComposerOpen] = useState(false);
  const [quoteDraft, setQuoteDraft] = useState('');
  const [quoteBusy, setQuoteBusy] = useState(false);
  const [commentLikes, setCommentLikes] = useState<Record<string, string[]>>({});
  const commentLikePendingRef = useRef<Set<string>>(new Set());
  const composerInputRef = useRef<HTMLInputElement>(null);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!focusCommentId) return;
    setShowComments(true);
    const timer = window.setTimeout(() => {
      document.getElementById(`pulse-comment-${focusCommentId}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 280);
    return () => window.clearTimeout(timer);
  }, [focusCommentId, comments.length, postId]);

  useEffect(() => {
    if (!db || !postId) return;
    const publishCount = (metric: 'likes' | 'comments' | 'reposts', count: number) => {
      window.dispatchEvent(new CustomEvent('pulse:post-engagement', { detail: { postId, metric, count } }));
    };
    const unsubs: Unsubscribe[] = [
      onSnapshot(collection(db, 'posts', postId, 'likes'), snap => {
        setLikes(snap.docs.map(item => item.id));
        setLikesLoaded(true);
        publishCount('likes', snap.size);
      }),
      onSnapshot(collection(db, 'posts', postId, 'reposts'), snap => {
        setReposts(snap.docs.map(item => item.id));
        publishCount('reposts', snap.size);
      }),
      onSnapshot(query(collection(db, 'posts', postId, 'comments'), orderBy('createdAt', 'asc')),
        snap => {
          const values = snap.docs.map(item => ({ id: item.id, ...item.data() } as CommentItem));
          setComments(values);
          publishCount('comments', values.length);
        }),
      onSnapshot(doc(db, 'users', uid, 'savedPosts', postId), snap => setBookmarked(snap.exists())),
    ];
    return () => unsubs.forEach(unsub => unsub());
  }, [postId, uid]);

  async function toggleLike() {
    if (!db || pending || !hasActiveSession(uid)) return;
    const wasLiked = likes.includes(uid);
    const likeRef = doc(db, 'posts', postId, 'likes', uid);
    const notificationRef = doc(collection(db, 'notifications'));
    setPending(true);
    setLikes(current => wasLiked ? current.filter(id => id !== uid) : [...current, uid]);
    try {
      const batch = writeBatch(db);
      if (wasLiked) batch.delete(likeRef);
      else {
        batch.set(likeRef, { uid, createdAt: serverTimestamp() });
      }
      await batch.commit();
      if (!wasLiked && ownerUid && ownerUid !== uid) {
        try {
          await setDoc(notificationRef, {
            recipientUid: ownerUid, actorUid: uid, type: 'like', postId,
            relationshipId: postId + '_' + uid + '_like',
            createdAt: serverTimestamp(), readAt: null,
          });
        } catch {
          notify('Your like was saved, but its Activity alert could not be delivered.');
        }
      }
    } catch {
      setLikes(current => wasLiked ? [...new Set([...current, uid])] : current.filter(id => id !== uid));
      notify('Your like could not be saved. Please try again.');
    } finally { setPending(false); }
  }

  useEffect(() => {
    const handleDoubleTapLike = (event: Event) => {
      const detail = (event as CustomEvent<{ postId?: string; surfaceId?: string }>).detail;
      if (detail?.postId === postId && detail.surfaceId === surfaceId && likesLoaded && !likes.includes(uid) && !pending) {
        void toggleLike();
      }
    };
    window.addEventListener('pulse:double-tap-like', handleDoubleTapLike);
    return () => window.removeEventListener('pulse:double-tap-like', handleDoubleTapLike);
  }, [postId, uid, likes, likesLoaded, pending, ownerUid, surfaceId]);

  async function toggleRepost(quote = false) {
    if (!db || pending || !hasActiveSession(uid)) return;
    setRepostMenuOpen(false);
    if (quote) { setQuoteComposerOpen(true); return; }
    const wasReposted = reposts.includes(uid);
    const repostRef = doc(db, 'posts', postId, 'reposts', uid);
    const notificationRef = doc(collection(db, 'notifications'));
    setPending(true);
    setReposts(current => wasReposted ? current.filter(id => id !== uid) : [...current, uid]);
    try {
      const batch = writeBatch(db);
      if (wasReposted) batch.delete(repostRef);
      else {
        batch.set(repostRef, { uid, createdAt: serverTimestamp() });
      }
      await batch.commit();
      if (!wasReposted && ownerUid && ownerUid !== uid) {
        try {
          await setDoc(notificationRef, {
            recipientUid: ownerUid, actorUid: uid, type: 'repost', postId,
            relationshipId: postId + '_' + uid + '_repost',
            createdAt: serverTimestamp(), readAt: null,
          });
        } catch {
          notify('Your repost was saved, but its Activity alert could not be delivered.');
        }
      }
    } catch {
      setReposts(current => wasReposted ? [...new Set([...current, uid])] : current.filter(id => id !== uid));
      notify('Your repost could not be saved. Please try again.');
    } finally { setPending(false); }
  }

  async function submitQuote(event: FormEvent) {
    event.preventDefault();
    if (quoteBusy || !hasActiveSession(uid) || !ownerUid || !postAuthorName || !postAuthorUsername) {
      notify('This post cannot be quoted because its author details are unavailable.');
      return;
    }
    setQuoteBusy(true);
    try {
      await publishQuotePost(uid, { displayName: authorName, username: authorUsername }, quoteDraft, {
        id: postId, ownerUid, authorName: postAuthorName, authorUsername: postAuthorUsername,
        caption: postCaption || '',
      });
      setQuoteDraft('');
      setQuoteComposerOpen(false);
      notify('Your quote post has been published.');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Your quote post could not be published.');
    } finally { setQuoteBusy(false); }
  }

  useEffect(() => {
    const firestore = db;
    if (!firestore || !detailMode || comments.length === 0) return;
    const unsubs = comments.map(comment => onSnapshot(collection(firestore, 'posts', postId, 'comments', comment.id, 'likes'), snap => {
      setCommentLikes(current => ({ ...current, [comment.id]: snap.docs.map(item => item.id) }));
    }));
    return () => unsubs.forEach(unsub => unsub());
  }, [comments.map(comment => comment.id).join('|'), detailMode, postId]);

  async function toggleCommentLike(comment: CommentItem) {
    if (!db || !hasActiveSession(uid) || commentLikePendingRef.current.has(comment.id)) return;
    commentLikePendingRef.current.add(comment.id);
    const liked = (commentLikes[comment.id] || []).includes(uid);
    const ref = doc(db, 'posts', postId, 'comments', comment.id, 'likes', uid);
    setCommentLikes(current => ({ ...current, [comment.id]: liked ? (current[comment.id] || []).filter(id => id !== uid) : [...(current[comment.id] || []), uid] }));
    try {
      if (liked) {
        await deleteDoc(ref);
      } else {
        await setDoc(ref, { uid, createdAt: serverTimestamp() });
        if (comment.authorUid !== uid) {
          try {
            await setDoc(doc(collection(db, 'notifications')), {
              recipientUid: comment.authorUid,
              actorUid: uid,
              type: 'comment_like',
              postId,
              commentId: comment.id,
              relationshipId: comment.id + '_' + uid + '_comment_like',
              createdAt: serverTimestamp(),
              readAt: null,
            });
          } catch {
            notify('Your comment like was saved, but its Activity alert could not be delivered.');
          }
        }
      }
    } catch {
      setCommentLikes(current => ({ ...current, [comment.id]: liked ? [...(current[comment.id] || []), uid] : (current[comment.id] || []).filter(id => id !== uid) }));
      notify('Your comment like could not be saved.');
    } finally {
      commentLikePendingRef.current.delete(comment.id);
    }
  }

  function beginReply(comment: CommentItem) {
    setReplyingTo(comment);
    composerInputRef.current?.focus();
  }

  async function addComment(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!db || !text || pending || !hasActiveSession(uid)) return;
    setPending(true);
    const commentRef = doc(collection(db, 'posts', postId, 'comments'));
    const optimistic: CommentItem = {
      id: commentRef.id, authorUid: uid, authorName, authorUsername, authorPhotoURL: authorPhotoURL || '', text,
      ...(replyingTo ? { replyToCommentId: replyingTo.id, replyToAuthorUid: replyingTo.authorUid, replyToAuthorUsername: replyingTo.authorUsername } : {}),
      createdAt: { toDate: () => new Date() },
    };
    setComments(current => [...current, optimistic]);
    setDraft('');
    setShowComments(true);
    try {
      await setDoc(commentRef, {
        authorUid: uid, authorName, authorUsername, authorPhotoURL: authorPhotoURL || '', text,
        ...(replyingTo ? { replyToCommentId: replyingTo.id, replyToAuthorUid: replyingTo.authorUid, replyToAuthorUsername: replyingTo.authorUsername } : {}),
        createdAt: serverTimestamp(),
      });
      const notificationRecipient = replyingTo?.authorUid || ownerUid;
      if (notificationRecipient && notificationRecipient !== uid) {
        try {
          await setDoc(doc(collection(db, 'notifications')), {
            recipientUid: notificationRecipient,
            actorUid: uid,
            type: replyingTo ? 'reply' : 'comment',
            postId,
            commentId: commentRef.id,
            previewText: text,
            ...(replyingTo ? { parentCommentId: replyingTo.id } : {}),
            relationshipId: commentRef.id,
            createdAt: serverTimestamp(),
            readAt: null,
          });
        } catch {
          notify('Your comment was published, but its Activity alert could not be delivered.');
        }
      }
      // Deliver a separate, verifiable Activity alert for each @handle in the comment.
      // Handles containing dots are skipped until the rules support escaped-handle matching.
      const mentionedHandles = [...new Set(
        [...text.matchAll(/@([a-z0-9_]{3,30})(?=$|[^a-z0-9._])/gi)]
          .map(match => match[1].toLowerCase()),
      )];
      for (const handle of mentionedHandles) {
        const mentionedProfile = [...(profiles?.values() ?? [])]
          .find(person => person.username.toLowerCase() === handle);
        if (!mentionedProfile || mentionedProfile.uid === uid || mentionedProfile.uid === notificationRecipient) continue;
        try {
          await setDoc(doc(collection(db, 'notifications')), {
            recipientUid: mentionedProfile.uid,
            actorUid: uid,
            type: 'mention',
            postId,
            commentId: commentRef.id,
            mentionUsername: handle,
            previewText: text,
            relationshipId: commentRef.id,
            createdAt: serverTimestamp(),
            readAt: null,
          });
        } catch {
          notify('Your comment was published, but one or more mention alerts could not be delivered.');
        }
      }
      setReplyingTo(null);
    } catch {
      setComments(current => current.filter(comment => comment.id !== commentRef.id));
      setDraft(text);
      notify('Your comment could not be published. Please try again.');
    } finally { setPending(false); }
  }

  async function sharePost() {
    const url = new URL(window.location.href);
    url.searchParams.set('post', postId);
    try {
      if (navigator.share) await navigator.share({ title: 'PULSE post', url: url.toString() });
      else { await navigator.clipboard.writeText(url.toString()); notify('Post link copied.'); }
    } catch (error) {
      if ((error as Error)?.name !== 'AbortError') notify('Sharing is not available on this device.');
    }
  }

  const sortedRootComments = useMemo(() => {
    const roots = comments.filter(comment => !comment.replyToCommentId);
    const time = (comment: CommentItem) => comment.createdAt?.toDate?.().getTime() || 0;
    if (commentSort === 'Newest') return [...roots].sort((a, b) => time(b) - time(a));
    if (commentSort === 'Top') {
      const replyCount = (id: string) => comments.filter(comment => comment.replyToCommentId === id).length;
      return [...roots].sort((a, b) => replyCount(b.id) - replyCount(a.id) || time(b) - time(a));
    }
    return [...roots].sort((a, b) => time(a) - time(b));
  }, [comments, commentSort]);

  async function toggleBookmark() {
    if (!db || bookmarkBusy || !hasActiveSession(uid)) return;
    const wasBookmarked = bookmarked;
    const bookmarkRef = doc(db, 'users', uid, 'savedPosts', postId);
    setBookmarkBusy(true);
    setBookmarked(!wasBookmarked);
    try {
      if (wasBookmarked) {
        await deleteDoc(bookmarkRef);
        notify('Removed from your saved posts.');
      } else {
        await setDoc(bookmarkRef, { postId, savedAt: serverTimestamp() });
        notify('Post saved to your account.');
      }
    } catch {
      setBookmarked(wasBookmarked);
      notify('Your bookmark could not be saved. Please try again.');
    } finally {
      setBookmarkBusy(false);
    }
  }

  return (
    <div className={`pulse-post-actions ${detailMode ? "pulse-post-actions-detail" : ""}`}
      onClick={event => event.stopPropagation()}
      onTouchStart={(event: TouchEvent<HTMLDivElement>) => {
        const touch = event.touches[0];
        if (touch) swipeStart.current = { x: touch.clientX, y: touch.clientY };
      }}
      onTouchEnd={(event: TouchEvent<HTMLDivElement>) => {
        const start = swipeStart.current;
        const touch = event.changedTouches[0];
        swipeStart.current = null;
        if (!start || !touch) return;
        const dx = touch.clientX - start.x;
        const dy = touch.clientY - start.y;
        if (Math.abs(dx) < 85 || Math.abs(dy) > 55) return;
        if (dx > 0) void toggleBookmark();
        else if (ownerUid && ownerUid !== uid) onSwipeDM?.();
      }}>

      <div className="pulse-post-action-row" aria-label="Post actions">
        <button type="button" className={showComments ? 'is-active' : ''} onClick={() => detailMode ? setShowComments(value => !value) : onOpenDetail?.()}
          aria-label={'Comments, ' + comments.length} title="Comments">
          <MessageCircle size={18} />{comments.length > 0 && <span>{comments.length}</span>}
        </button>
        <div className="pulse-post-repost-wrap">
          <button type="button" className={reposts.includes(uid) ? 'is-active' : ''} onClick={() => setRepostMenuOpen(value => !value)}
            disabled={pending} aria-pressed={reposts.includes(uid)} aria-label={'Repost, ' + reposts.length} title="Repost">
            <Repeat2 size={18} />{reposts.length > 0 && <span>{reposts.length}</span>}
          </button>
          {repostMenuOpen && <div className="pulse-post-repost-menu">
            <button type="button" onClick={() => void toggleRepost(false)}>Repost</button>
            <button type="button" onClick={() => void toggleRepost(true)}>Quote post</button>
          </div>}
        </div>
        <button type="button" className={likes.includes(uid) ? 'is-active pulse-like-active' : ''} onClick={() => void toggleLike()}
          disabled={pending} aria-pressed={likes.includes(uid)} aria-label={'Like, ' + likes.length} title="Like">
          <Heart size={18} fill={likes.includes(uid) ? 'currentColor' : 'none'} />{likes.length > 0 && <span>{likes.length}</span>}
        </button>
        <button type="button" onClick={() => void sharePost()} aria-label="Send or share post" title="Send or share"><Send size={18} /></button>
        <button type="button" className={bookmarked ? 'is-active' : ''} onClick={() => void toggleBookmark()}
          disabled={bookmarkBusy} aria-pressed={bookmarked} aria-label={bookmarked ? 'Remove saved post' : 'Save post'} title="Save post">
          <Bookmark size={18} fill={bookmarked ? 'currentColor' : 'none'} />
        </button>
      </div>
      {quoteComposerOpen && <form className="pulse-quote-composer" onSubmit={submitQuote}>
        <div className="pulse-quote-composer-heading"><strong>Quote this post</strong>
          <button type="button" aria-label="Close quote composer" onClick={() => setQuoteComposerOpen(false)}><X size={18} /></button>
        </div>
        <div className="pulse-quote-original"><strong>@{postAuthorUsername || 'member'}</strong><span>{postCaption || 'Original post'}</span></div>
        <textarea value={quoteDraft} onChange={event => setQuoteDraft(event.target.value)}
          maxLength={2200} placeholder="Add your thoughts…" aria-label="Add your thoughts to this quote post" />
        <div className="pulse-quote-composer-footer"><small>{quoteDraft.length}/2200</small>
          <button type="submit" disabled={quoteBusy}>{quoteBusy ? 'Publishing…' : 'Publish quote'}</button></div>
      </form>}
      {detailMode && showComments && <div className="pulse-post-comments pulse-post-detail-comments">
        <div className="pulse-post-reply-sort pulse-post-detail-thread-toolbar">
          <label>Conversation
            <select value={commentSort} onChange={event => setCommentSort(event.target.value as typeof commentSort)}>
              <option value="Relevant">Relevant</option><option value="Newest">Newest</option><option value="Top">Top</option>
            </select>
          </label>
          <button type="button" onClick={onViewQuotes}>View quotes ›</button>
        </div>
        {sortedRootComments.map(comment => (
          <div className="pulse-comment-thread" key={comment.id}>
            {[comment, ...comments.filter(reply => reply.replyToCommentId === comment.id)].map(item => {
              const likesForComment = commentLikes[item.id] || [];
              const date = item.createdAt?.toDate?.();
              const age = date ? Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000)) : null;
              const timeLabel = age === null ? 'now' : age < 1 ? 'now' : age < 60 ? age + 'm' : age < 1440 ? Math.floor(age / 60) + 'h' : Math.floor(age / 1440) + 'd';
              return (
                <article id={`pulse-comment-${item.id}`} className={item.replyToCommentId ? 'pulse-post-comment pulse-post-comment-reply' : 'pulse-post-comment'} key={item.id}>
                  <div className="pulse-comment-avatar">
                    <button type="button" aria-label={`View ${item.authorName || item.authorUsername || 'member'} profile`} onClick={() => onOpenProfile?.(profiles?.get(item.authorUid) || { uid: item.authorUid, displayName: item.authorName || 'PULSE member', username: item.authorUsername || 'member', photoURL: item.authorPhotoURL || '', bio: '', discoverable: true } as PublicProfile)}>
                      {(profiles?.get(item.authorUid)?.photoURL || item.authorPhotoURL) ? <img src={(profiles?.get(item.authorUid)?.photoURL || item.authorPhotoURL) || ''} alt="" /> : <span>{(item.authorName || item.authorUsername || 'P').slice(0, 1).toUpperCase()}</span>}
                    </button>
                  </div>
                  <div className="pulse-comment-content">
                    <div className="pulse-comment-heading">
                      <button type="button" className="pulse-comment-profile-link" onClick={() => onOpenProfile?.(profiles?.get(item.authorUid) || { uid: item.authorUid, displayName: item.authorName || 'PULSE member', username: item.authorUsername || 'member', photoURL: item.authorPhotoURL || '', bio: '', discoverable: true } as PublicProfile)}>{item.authorName || item.authorUsername || 'PULSE member'}</button>
                      <span>@{item.authorUsername || 'member'}</span><time>· {timeLabel}</time>
                    </div>
                    {item.replyToAuthorUsername && <small className="pulse-comment-reply-context">Replying to @{item.replyToAuthorUsername}</small>}
                    <p><PostRichText text={item.text} /></p>
                    <div className="pulse-comment-actions">
                      <button type="button" onClick={() => beginReply(item)}><MessageCircle size={14} /> Reply</button>
                      <button type="button" className={likesForComment.includes(uid) ? 'is-liked' : ''} onClick={() => void toggleCommentLike(item)}><Heart size={14} fill={likesForComment.includes(uid) ? 'currentColor' : 'none'} /> {likesForComment.length || 'Like'}</button>
                      <button type="button" onClick={() => onWhisper?.(item)}><Send size={14} /> Whisper</button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ))}
        <form onSubmit={addComment}>
          <span className="pulse-reply-composer-avatar" aria-hidden="true">{authorPhotoURL ? <img src={authorPhotoURL} alt="" /> : (authorName.trim().charAt(0).toUpperCase() || 'P')}</span>
          {replyingTo && <div className="pulse-replying-indicator">Replying to @{replyingTo.authorUsername}
            <button type="button" onClick={() => setReplyingTo(null)} aria-label="Cancel reply"><X size={14} /></button>
          </div>}
          <input ref={composerInputRef} value={draft} onChange={event => setDraft(event.target.value)} maxLength={1000}
            placeholder={replyingTo ? `Reply to @${replyingTo.authorUsername}…` : 'Write a comment…'} aria-label="Write a comment or reply" />
          <button type="submit" disabled={!draft.trim() || pending}>Post</button>
        </form>
      </div>}
    </div>
  );
}
