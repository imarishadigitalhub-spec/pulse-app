import { useEffect, useState } from 'react';
import { fetchPublicProfilesByUid, type PulseTaggedMember } from '../../lib/pulse-data';

type PostTaggedMembersProps = {
  memberUids: string[];
  onMention: (username: string) => void;
};

export default function PostTaggedMembers({ memberUids, onMention }: PostTaggedMembersProps) {
  const uidKey = memberUids.slice(0, 10).join('|');
  const [members, setMembers] = useState<PulseTaggedMember[]>([]);

  useEffect(() => {
    let active = true;
    const uids = uidKey ? uidKey.split('|') : [];
    if (!uids.length) {
      setMembers([]);
      return () => { active = false; };
    }
    void fetchPublicProfilesByUid(uids).then(result => {
      if (active) setMembers(result);
    }).catch(() => {
      if (active) setMembers([]);
    });
    return () => { active = false; };
  }, [uidKey]);

  if (!members.length) return null;
  return (
    <div className="pulse-post-tagged-members" aria-label="Tagged members">
      <span>With</span>
      {members.map(member => (
        <button key={member.uid} type="button" onClick={() => onMention(member.username)}>
          @{member.username}
        </button>
      ))}
    </div>
  );
}
