import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { collection, deleteDoc, doc, onSnapshot, setDoc, serverTimestamp, type Unsubscribe } from 'firebase/firestore';
import { db } from '../../lib/firebase';

type Vote = { uid: string; optionIndex: number };
type RSVP = { uid: string; status: 'going' | 'interested' };

export default function PostInteractiveContent({
  postId, uid, postType, pollOptions, pollEndsAt, eventDate, eventLocation,
}: {
  postId: string;
  uid: string;
  postType: 'poll' | 'event';
  pollOptions?: string[];
  pollEndsAt?: unknown;
  eventDate?: unknown;
  eventLocation?: string;
}) {
  const [votes, setVotes] = useState<Vote[]>([]);
  const [rsvps, setRsvps] = useState<RSVP[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [clock, setClock] = useState(Date.now());

  useEffect(() => {
    if (!db || !postId) return;
    const path = postType === 'poll' ? 'votes' : 'rsvps';
    const unsubscribe: Unsubscribe = onSnapshot(
      collection(db, 'posts', postId, path),
      snapshot => {
        const values = snapshot.docs.map(item => ({ uid: item.id, ...item.data() }));
        if (postType === 'poll') setVotes(values as Vote[]);
        else setRsvps(values as RSVP[]);
      },
      () => setNotice('Live responses are temporarily unavailable.'),
    );
    return unsubscribe;
  }, [postId, postType]);

  const pollEndDate = pollEndsAt && typeof pollEndsAt === 'object' && 'toDate' in pollEndsAt
    ? (pollEndsAt as { toDate: () => Date }).toDate()
    : pollEndsAt instanceof Date ? pollEndsAt : null;
  const pollClosed = !pollEndDate || clock >= pollEndDate.getTime();
  useEffect(() => {
    if (!pollEndDate || pollClosed) return;
    const timer = window.setInterval(() => setClock(Date.now()), 15000);
    return () => window.clearInterval(timer);
  }, [pollEndDate?.getTime(), pollClosed]);

  async function vote(optionIndex: number) {
    if (!db || busy || pollClosed) return;
    const previousVotes = votes;
    const currentVote = votes.find(item => item.uid === uid);
    setVotes(current => currentVote
      ? current.map(item => item.uid === uid ? { ...item, optionIndex } : item)
      : [...current, { uid, optionIndex }]);
    setBusy(true);
    setNotice('');
    try {
      await setDoc(doc(db, 'posts', postId, 'votes', uid), {
        uid, optionIndex, createdAt: serverTimestamp(),
      });
    } catch {
      setVotes(previousVotes);
      setNotice('Your vote could not be saved. Please try again.');
    } finally { setBusy(false); }
  }

  async function respond(status: 'going' | 'interested') {
    if (!db || busy) return;
    setBusy(true);
    setNotice('');
    try {
      const current = rsvps.find(item => item.uid === uid);
      const ref = doc(db, 'posts', postId, 'rsvps', uid);
      if (current?.status === status) {
        await deleteDoc(ref);
      } else {
        await setDoc(ref, { uid, status, updatedAt: serverTimestamp() });
      }
    } catch { setNotice('Your event response could not be saved.'); }
    finally { setBusy(false); }
  }

  if (postType === 'poll') {
    const options = pollOptions || [];
    const mine = votes.find(item => item.uid === uid);
    return (
      <div className="pulse-interactive-post">
        <div className="pulse-interactive-heading">PULSE POLL <span>{votes.length} votes</span></div>
        <div className="pulse-poll-options">
          {options.map((option, index) => {
            const count = votes.filter(item => item.optionIndex === index).length;
            const percent = votes.length ? Math.round(count / votes.length * 100) : 0;
            return (
              <button
                type="button"
                key={index}
                disabled={busy || pollClosed}
                onClick={() => void vote(index)}
                className={mine?.optionIndex === index ? 'is-selected' : ''}
                aria-pressed={mine?.optionIndex === index}
              >
                <span className="pulse-poll-option-label">
                  {mine?.optionIndex === index && <Check size={14} aria-hidden="true" />}
                  {option}
                </span>
                <span className="pulse-poll-track"><span style={{ width: percent + '%' }} /></span>
                <strong>{percent}%</strong>
              </button>
            );
          })}
        </div>
        <small>{pollClosed ? (pollEndDate ? 'This poll has closed.' : 'This poll has no valid closing time and cannot accept votes.') : `Closes ${pollEndDate.toLocaleString()}`}</small>
        {!pollClosed && <small>{mine ? 'Your vote is recorded. You can change it.' : 'Choose an option to vote.'}</small>}
        {notice && <small role="status">{notice}</small>}
      </div>
    );
  }

  const date = eventDate && typeof eventDate === 'object' && 'toDate' in eventDate
    ? (eventDate as { toDate: () => Date }).toDate()
    : eventDate instanceof Date ? eventDate : null;
  const mine = rsvps.find(item => item.uid === uid);
  return (
    <div className="pulse-interactive-post pulse-event-content">
      <div className="pulse-interactive-heading">PULSE EVENT <span>{rsvps.filter(item => item.status === 'going').length} going</span></div>
      <strong>{date ? date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Date to be confirmed'}</strong>
      <span>{eventLocation || 'Location to be confirmed'}</span>
      <div className="pulse-event-actions">
        <button type="button" disabled={busy} className={mine?.status === 'going' ? 'is-selected' : ''} onClick={() => void respond('going')}>Going</button>
        <button type="button" disabled={busy} className={mine?.status === 'interested' ? 'is-selected' : ''} onClick={() => void respond('interested')}>Interested</button>
      </div>
      {notice && <small role="status">{notice}</small>}
    </div>
  );
}
