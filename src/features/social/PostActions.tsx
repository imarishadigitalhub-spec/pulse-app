import { useEffect, useMemo, useRef, useState, type FormEvent, type TouchEvent } from 'react';
import {
  collection, deleteDoc, doc, onSnapshot, orderBy, query, setDoc,
  serverTimestamp, writeBatch, type Unsubscribe,
} from 'firebase/firestore';
import { Bookmark, Heart, MessageCircle, Repeat2, Send, X } from 'lucide-react';
import { db } from '../../lib/firebase';
import { publishQuotePost } from '../../lib/pulse-data';

type CommentItem = { id: string; authorUid: string; authorName: string; authorUsername: string; text: string; replyToCommentId?: string; replyToAuthorUid?: string; replyToAuthorUsername?: string; createdAt?: { toDate?: () => Date } };
type PostActionProps = {
  postId: string; uid: string; authorName: string; authorUsername: string; ownerUid?: string;
  postAuthorName?: string; postAuthorUsername?: string; postCaption?: string; onSwipeDM?: () => void;
  onOpenDetail?: () => void; detailMode?: boolean; authorPhotoURL?: string | null;
};

function notify(message: string) {
  window.dispatchEvent(new CustomEvent('pulse:toast', { detail: message }));
}

export default function PostActions({ postId, uid, authorName, authorUsername, ownerUid, postAuthorName, postAuthorUsername, postCaption, onSwipeDM, onOpenDetail, detailMode = false, authorPhotoURL }: PostActionProps) {
  const [likes, setLikes] = useState<string[]>([]);
  const [reposts, setReposts] = useState<string[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [draft, setDraft] = useState('');
  const [replyingTo, setReplyingTo] = useState<CommentItem | null>(null);
  const [showComments, setShowComments] = useState(detailMode);
  const [commentSort, setCommentSort] = useState<'Relevant' | 'Newest' | 'Most replied'>('Relevant');
  const [pending, setPending] = useState(false);
  const [bookmarkBusy, setBookmarkBusy] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [repostMenuOpen, setRepostMenuOpen] = useState(false);
  const [quoteComposerOpen, setQuoteComposerOpen] = useState(false);
  const [quoteDraft, setQuoteDraft] = useState('');
  const [quoteBusy, setQuoteBusy] = useState(false);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!db || !postId) return;
    const publishCount = (metric: 'likes' | 'comments' | 'reposts', count: number) => {
      window.dispatchEvent(new CustomEvent('pulse:post-engagement', { detail: { postId, metric, count } }));
    };
    const unsubs: Unsubscribe[] = [
      onSnapshot(collection(db, 'posts', postId, 'likes'), snap => {
        setLikes(snap.docs.map(item => item.id));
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
    if (!db || pending) return;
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
        if (ownerUid && ownerUid !== uid) batch.set(notificationRef, {
          recipientUid: ownerUid, actorUid: uid, type: 'like', postId,
          relationshipId: postId + '_' + uid + '_like',
          createdAt: serverTimestamp(), readAt: null,
        });
      }
      await batch.commit();
    } catch {
      setLikes(current => wasLiked ? [...new Set([...current, uid])] : current.filter(id => id !== uid));
      notify('Your like could not be saved. Please try again.');
    } finally { setPending(false); }
  }

  async function toggleRepost(quote = false) {
    if (!db || pending) return;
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
        if (ownerUid && ownerUid !== uid) batch.set(notificationRef, {
          recipientUid: ownerUid, actorUid: uid, type: 'repost', postId,
          relationshipId: postId + '_' + uid + '_repost',
          createdAt: serverTimestamp(), readAt: null,
        });
      }
      await batch.commit();
    } catch {
      setReposts(current => wasReposted ? [...new Set([...current, uid])] : current.filter(id => id !== uid));
      notify('Your repost could not be saved. Please try again.');
    } finally { setPending(false); }
  }

  async function submitQuote(event: FormEvent) {
    event.preventDefault();
    if (quoteBusy || !ownerUid || !postAuthorName || !postAuthorUsername) {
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

  async function addComment(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!db || !text || pending) return;
    setPending(true);
    const commentRef = doc(collection(db, 'posts', postId, 'comments'));
    const notificationRef = doc(collection(db, 'notifications'));
    const optimistic: CommentItem = {
      id: commentRef.id, authorUid: uid, authorName, authorUsername, text,
      ...(replyingTo ? { replyToCommentId: replyingTo.id, replyToAuthorUid: replyingTo.authorUid, replyToAuthorUsername: replyingTo.authorUsername } : {}),
      createdAt: { toDate: () => new Date() },
    };
    setComments(current => [...current, optimistic]);
    setDraft('');
    setShowComments(true);
    try {
      const batch = writeBatch(db);
      batch.set(commentRef, {
        authorUid: uid, authorName, authorUsername, text,
        ...(replyingTo ? { replyToCommentId: replyingTo.id, replyToAuthorUid: replyingTo.authorUid, replyToAuthorUsername: replyingTo.authorUsername } : {}),
        createdAt: serverTimestamp(),
      });
      const notificationRecipient = replyingTo?.authorUid || ownerUid;
      if (notificationRecipient && notificationRecipient !== uid) batch.set(notificationRef, {
        recipientUid: notificationRecipient, actorUid: uid, type: 'comment', postId,
        relationshipId: commentRef.id,
        createdAt: serverTimestamp(), readAt: null,
      });
      await batch.commit();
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
    if (commentSort === 'Most replied') {
      const replyCount = (id: string) => comments.filter(comment => comment.replyToCommentId === id).length;
      return [...roots].sort((a, b) => replyCount(b.id) - replyCount(a.id) || time(b) - time(a));
    }
    return [...roots].sort((a, b) => time(a) - time(b));
  }, [comments, commentSort]);

  async function toggleBookmark() {
    if (!db || bookmarkBusy) return;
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
        <label className="pulse-post-reply-sort">Sort replies
          <select value={commentSort} onChange={event => setCommentSort(event.target.value as typeof commentSort)}>
            <option>Relevant</option><option>Newest</option><option>Most replied</option>
          </select>
        </label>
        {sortedRootComments.map(comment => (
          <div className="pulse-comment-thread" key={comment.id}>
            <div className="pulse-post-comment">
              <strong>@{comment.authorUsername || 'member'}</strong><span>{comment.text}</span>
              <button type="button" className="pulse-comment-reply-button" onClick={() => setReplyingTo(comment)}>Reply</button>
            </div>
            {comments.filter(reply => reply.replyToCommentId === comment.id).map(reply => (
              <div className="pulse-post-comment pulse-post-comment-reply" key={reply.id}>
                <div className="pulse-post-comment-copy"><strong>@{reply.authorUsername || 'member'}</strong>
                  <small>Replying to @{reply.replyToAuthorUsername || comment.authorUsername}</small><span>{reply.text}</span></div>
              </div>
            ))}
          </div>
        ))}
        <form onSubmit={addComment}>
          <span className="pulse-reply-composer-avatar" aria-hidden="true">{authorPhotoURL ? <img src={authorPhotoURL} alt="" /> : (authorName.trim().charAt(0).toUpperCase() || 'P')}</span>
          {replyingTo && <div className="pulse-replying-indicator">Replying to @{replyingTo.authorUsername}
            <button type="button" onClick={() => setReplyingTo(null)} aria-label="Cancel reply"><X size={14} /></button>
          </div>}
          <input value={draft} onChange={event => setDraft(event.target.value)} maxLength={1000}
            placeholder={replyingTo ? `Reply to @${replyingTo.authorUsername}…` : 'Write a comment…'} aria-label="Write a comment or reply" />
          <button type="submit" disabled={!draft.trim() || pending}>Post</button>
        </form>
      </div>}
    </div>
  );
}
