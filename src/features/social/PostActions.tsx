import { useEffect, useState, type FormEvent } from 'react';
import {
  addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query,
  serverTimestamp, setDoc, type Unsubscribe,
} from 'firebase/firestore';
import { Heart, MessageCircle, Repeat2, Send } from 'lucide-react';
import { db } from '../../lib/firebase';

type CommentItem = { id: string; authorUid: string; authorName: string; authorUsername: string; text: string; createdAt?: { toDate?: () => Date } };

export default function PostActions({ postId, uid, authorName, authorUsername }: {
  postId: string; uid: string; authorName: string; authorUsername: string;
}) {
  const [likes, setLikes] = useState<string[]>([]);
  const [reposts, setReposts] = useState<string[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [draft, setDraft] = useState('');
  const [showComments, setShowComments] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!db || !postId) return;
    const base = collection(db, 'posts', postId, 'likes');
    const repostBase = collection(db, 'posts', postId, 'reposts');
    const commentBase = query(collection(db, 'posts', postId, 'comments'), orderBy('createdAt', 'asc'));
    const unsubs: Unsubscribe[] = [
      onSnapshot(base, snap => setLikes(snap.docs.map(item => item.id))),
      onSnapshot(repostBase, snap => setReposts(snap.docs.map(item => item.id))),
      onSnapshot(commentBase, snap => setComments(snap.docs.map(item => ({ id: item.id, ...item.data() } as CommentItem)))),
    ];
    return () => unsubs.forEach(unsub => unsub());
  }, [postId]);

  async function toggleLike() {
    if (!db || busy) return;
    setBusy(true);
    try {
      const ref = doc(db, 'posts', postId, 'likes', uid);
      if (likes.includes(uid)) await deleteDoc(ref);
      else await setDoc(ref, { uid, createdAt: serverTimestamp() });
    } catch { setNotice('Could not update your like. Check your connection and try again.'); }
    finally { setBusy(false); }
  }

  async function toggleRepost() {
    if (!db || busy) return;
    setBusy(true);
    try {
      const ref = doc(db, 'posts', postId, 'reposts', uid);
      if (reposts.includes(uid)) await deleteDoc(ref);
      else await setDoc(ref, { uid, createdAt: serverTimestamp() });
    } catch { setNotice('Could not repost this update.'); }
    finally { setBusy(false); }
  }

  async function addComment(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!db || !text || busy) return;
    setBusy(true);
    try {
      await addDoc(collection(db, 'posts', postId, 'comments'), {
        authorUid: uid, authorName, authorUsername, text, createdAt: serverTimestamp(),
      });
      setDraft('');
      setShowComments(true);
    } catch { setNotice('Your comment could not be published.'); }
    finally { setBusy(false); }
  }

  async function sharePost() {
    const url = new URL(window.location.href);
    url.searchParams.set('post', postId);
    try {
      if (navigator.share) await navigator.share({ title: 'PULSE post', url: url.toString() });
      else {
        await navigator.clipboard.writeText(url.toString());
        setNotice('Post link copied.');
      }
    } catch (error) {
      if ((error as Error)?.name !== 'AbortError') setNotice('Sharing is not available on this device.');
    }
  }

  return (
    <div className="pulse-post-actions">
      <div className="pulse-post-action-row">
        <button type="button" className={likes.includes(uid) ? 'is-active' : ''} onClick={() => void toggleLike()} disabled={busy} aria-pressed={likes.includes(uid)}>
          <Heart size={18} fill={likes.includes(uid) ? 'currentColor' : 'none'} /> <span>{likes.length}</span> Like
        </button>
        <button type="button" className={showComments ? 'is-active' : ''} onClick={() => setShowComments(value => !value)}>
          <MessageCircle size={18} /> <span>{comments.length}</span> Comment
        </button>
        <button type="button" className={reposts.includes(uid) ? 'is-active' : ''} onClick={() => void toggleRepost()} disabled={busy} aria-pressed={reposts.includes(uid)}>
          <Repeat2 size={18} /> <span>{reposts.length}</span> Repost
        </button>
        <button type="button" onClick={() => void sharePost()}><Send size={17} /> Share</button>
      </div>
      {notice && <p className="pulse-post-action-notice" role="status">{notice}</p>}
      {showComments && (
        <div className="pulse-post-comments">
          {comments.map(comment => (
            <div className="pulse-post-comment" key={comment.id}>
              <strong>@{comment.authorUsername || 'member'}</strong>
              <span>{comment.text}</span>
            </div>
          ))}
          <form onSubmit={addComment}>
            <input value={draft} onChange={event => setDraft(event.target.value)} maxLength={1000} placeholder="Write a comment…" aria-label="Write a comment" />
            <button type="submit" disabled={!draft.trim() || busy}>Post</button>
          </form>
        </div>
      )}
    </div>
  );
}
