import { useEffect, useMemo, useState } from 'react';
import { Plus, X, Send } from 'lucide-react';
import type { PulseNote, PulsePost } from '../../lib/pulse-data';

type StoryGroup = {
  uid: string;
  name: string;
  photoURL?: string;
  posts: PulsePost[];
};

type Props = {
  currentUid: string;
  currentName: string;
  currentPhotoURL?: string | null;
  noteEditorOpen: boolean;
  onNoteEditorOpenChange: (open: boolean) => void;
  stories: StoryGroup[];
  notes: Record<string, PulseNote | null>;
  viewedStoryIds: string[];
  onOpenStories: (posts: PulsePost[]) => void;
  onCreateStory: () => void;
  onSaveNote: (text: string) => Promise<void>;
  onDeleteNote: () => Promise<void>;
  onReplyToNote: (uid: string) => void;
};

function activeNote(note?: PulseNote | null): note is PulseNote {
  if (!note?.text) return false;
  const expiry = note.expiresAt as { toDate?: () => Date } | Date | undefined;
  const expiryDate = expiry instanceof Date
    ? expiry
    : expiry && typeof expiry.toDate === 'function' ? expiry.toDate() : null;
  return Boolean(expiryDate && expiryDate.getTime() > Date.now());
}

export default function StoriesMomentsRail({
  currentUid, currentName, currentPhotoURL, noteEditorOpen, onNoteEditorOpenChange, stories, notes, viewedStoryIds, onOpenStories, onCreateStory,
  onSaveNote, onDeleteNote, onReplyToNote,
}: Props) {
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [, setExpiryTick] = useState(0);
  const ownNote = notes[currentUid] ?? null;
  const ownStory = stories.find(group => group.uid === currentUid);
  const orderedStories = useMemo(() => stories.filter(group => group.uid !== currentUid && (group.posts.length > 0 || activeNote(notes[group.uid]))), [stories, currentUid, notes]);

  useEffect(() => {
    const expiries = Object.values(notes).map(note => {
      const value = note?.expiresAt as { toDate?: () => Date } | Date | undefined;
      if (value instanceof Date) return value.getTime();
      if (value && typeof value.toDate === 'function') return value.toDate().getTime();
      return 0;
    }).filter(value => value > Date.now());
    if (!expiries.length) return;
    const timeout = window.setTimeout(
      () => setExpiryTick(current => current + 1),
      Math.max(0, Math.min(...expiries) - Date.now() + 100),
    );
    return () => window.clearTimeout(timeout);
  }, [notes]);

  const submitNote = async () => {
    const value = draft.trim();
    if (!value || value.length > 60 || saving) return;
    setSaving(true);
    setSaveError('');
    try {
      await onSaveNote(value);
      onNoteEditorOpenChange(false);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Your Note could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <section className="pulse-moments-rail" aria-label="Stories and Notes">
        <div className="pulse-moments-heading">
          <div><span className="pulse-moments-eyebrow">24-HOUR MOMENTS</span><strong>Stories & Notes</strong></div>
          <span className="pulse-moments-live">LIVE</span>
        </div>
        <div className="pulse-moments-scroll">
          <div className="pulse-moment-item pulse-moment-own">
            <button type="button" className="pulse-moment-note" onClick={() => {
              setDraft(ownNote?.text || '');
              onNoteEditorOpenChange(true);
            }}>
              <span className="pulse-moment-note-text">{activeNote(ownNote) ? ownNote.text : 'Add a Note…'}</span>
              <span className="pulse-moment-note-tail" />
            </button>
            <button type="button" className="pulse-moment-avatar-button" onClick={() => ownStory ? onOpenStories(ownStory.posts) : onCreateStory()} aria-label={ownStory ? 'View your story' : 'Add to your story'}>
              <span className={ownStory ? 'pulse-moment-ring is-own' : 'pulse-moment-ring is-empty'}>
                {currentPhotoURL ? <img src={currentPhotoURL} alt="" /> : <span className="pulse-moment-avatar-fallback">{currentName.slice(0, 1).toUpperCase()}</span>}
              </span>
              {!ownStory && <span className="pulse-moment-add"><Plus size={13} /></span>}
            </button>
            <strong>Your story</strong>
            <button type="button" className="pulse-moment-note-action" onClick={() => {
              setDraft(ownNote?.text || '');
              onNoteEditorOpenChange(true);
            }}>{activeNote(ownNote) ? 'Edit note' : 'Add note'}</button>
          </div>

          {orderedStories.map(group => {
            const unseen = group.posts.length > 0 && group.posts.some(post => !viewedStoryIds.includes(post.id));
            const note = notes[group.uid];
            return (
              <div className="pulse-moment-item" key={group.uid}>
                {activeNote(note) && (
                  <button type="button" className="pulse-moment-note" onClick={() => onReplyToNote(group.uid)} aria-label={`Reply to ${group.name}'s Note`}>
                    <span className="pulse-moment-note-text">{note.text}</span><span className="pulse-moment-note-tail" />
                  </button>
                )}
                <button type="button" className="pulse-moment-avatar-button" onClick={() => group.posts.length ? onOpenStories(group.posts) : onReplyToNote(group.uid)} aria-label={group.posts.length ? `View ${group.name}'s story` : `Reply to ${group.name}'s Note`}>
                  <span className={`pulse-moment-ring ${group.posts.length === 0 ? 'is-empty' : unseen ? 'is-unseen' : 'is-seen'}`}>
                    {group.photoURL
                      ? <img src={group.photoURL} alt="" />
                      : <span className="pulse-moment-avatar-fallback">{group.name.slice(0, 1).toUpperCase()}</span>}
                  </span>
                </button>
                <strong>{group.name.split(' ')[0]}</strong>
                {activeNote(note) && <button type="button" className="pulse-moment-note-action" onClick={() => onReplyToNote(group.uid)}>Reply</button>}
              </div>
            );
          })}
          {orderedStories.length === 0 && (
            <div className="pulse-moments-empty">Your friends' stories will appear here</div>
          )}
        </div>
      </section>

      {noteEditorOpen && (
        <div className="pulse-note-editor-backdrop" role="presentation" onClick={() => onNoteEditorOpenChange(false)}>
          <section className="pulse-note-editor" role="dialog" aria-modal="true" aria-label="Edit Pulse Note" onClick={event => event.stopPropagation()}>
            <header><strong>Your Note</strong><button type="button" onClick={() => onNoteEditorOpenChange(false)} aria-label="Close"><X size={19} /></button></header>
            <textarea autoFocus maxLength={60} value={draft} onChange={event => setDraft(event.target.value)} placeholder="Share a little moment…" />
            {saveError && <p className="pulse-note-error" role="alert">{saveError}</p>}
            <footer><span>{draft.length}/60 · Expires in 24 hours</span>
              {activeNote(ownNote) && <button type="button" className="pulse-note-delete" onClick={async () => { try { await onDeleteNote(); onNoteEditorOpenChange(false); setSaveError(''); } catch (error) { setSaveError(error instanceof Error ? error.message : 'Your Note could not be removed.'); } }}>Remove</button>}
              <button type="button" className="pulse-note-save" disabled={!draft.trim() || draft.length > 60 || saving} onClick={() => void submitNote()}>{saving ? 'Saving…' : <><Send size={14} /> Share</>}</button>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}
