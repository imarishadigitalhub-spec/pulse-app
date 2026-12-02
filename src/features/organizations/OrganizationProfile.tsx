import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, BadgeCheck, Building2, Clock3, FileCheck2, Globe, MapPin, UploadCloud } from 'lucide-react';
import {
  findPublicProfileByUsername,
  followOrganization,
  submitOrganizationVerification,
  uploadOrganizationVerificationDocument,
  watchOrganizationApplications,
  inviteOrganizationMember,
  removeOrganizationMember,
  unfollowOrganization,
  updateOrganizationMemberRole,
  updateOrganizationProfile,
  watchOrganizationFollowState,
  watchOrganizationMembers,
} from '../../lib/pulse-data';
import type { PulseOrganization, PulseOrganizationApplication, PulseOrganizationMember, PulseOrganizationRole } from '../../lib/pulse-data';

type Props = {
  uid: string;
  organization: PulseOrganization;
  canPublish: boolean;
  canManage: boolean;
  canAssignAdmin: boolean;
  onBack: () => void;
  onPublish: () => void;
};

const typeLabels: Record<PulseOrganization['type'], string> = {
  pbo_ngo: 'PBO / NGO',
  cbo: 'Community Based Organization',
  business: 'Business',
  publisher: 'News publisher',
  community_group: 'Community group',
  institution: 'Institution',
};

export default function OrganizationProfile({ uid, organization, canPublish, canManage, canAssignAdmin, onBack, onPublish }: Props) {
  const [following, setFollowing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [editName, setEditName] = useState(organization.name);
  const [editDescription, setEditDescription] = useState(organization.description || '');
  const [editMission, setEditMission] = useState(organization.mission || '');
  const [editWebsite, setEditWebsite] = useState(organization.website || '');
  const [editCounty, setEditCounty] = useState(organization.county || '');
  const [editTown, setEditTown] = useState(organization.town || '');
  const [editArea, setEditArea] = useState(organization.area || '');
  const [editVisibility, setEditVisibility] = useState(organization.visibility);
  const [members, setMembers] = useState<PulseOrganizationMember[]>([]);
  const [inviteUsername, setInviteUsername] = useState('');
  const [inviteRole, setInviteRole] = useState<Exclude<PulseOrganizationRole, 'owner'>>('editor');
  const [teamBusy, setTeamBusy] = useState(false);
  const [applications, setApplications] = useState<PulseOrganizationApplication[]>([]);
  const [verificationFile, setVerificationFile] = useState<File | null>(null);
  const [verificationBusy, setVerificationBusy] = useState(false);
  const [verificationProgress, setVerificationProgress] = useState(0);

  useEffect(() => {
    setEditName(organization.name);
    setEditDescription(organization.description || '');
    setEditMission(organization.mission || '');
    setEditWebsite(organization.website || '');
    setEditCounty(organization.county || '');
    setEditTown(organization.town || '');
    setEditArea(organization.area || '');
    setEditVisibility(organization.visibility);
    setEditing(false);
  }, [organization.id]);

  useEffect(() => {
    if (!canManage) {
      setMembers([]);
      return;
    }
    return watchOrganizationMembers(
      organization.id,
      setMembers,
      err => setError(err.message),
    );
  }, [organization.id, canManage]);

  useEffect(() => {
    if (!canManage) {
      setApplications([]);
      return;
    }
    return watchOrganizationApplications(
      organization.id,
      setApplications,
      err => setError(err.message),
    );
  }, [organization.id, canManage]);

  useEffect(() => watchOrganizationFollowState(
    uid,
    organization.id,
    setFollowing,
    err => setError(err.message),
  ), [uid, organization.id]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage || savingProfile) return;
    setSavingProfile(true);
    setError('');
    try {
      await updateOrganizationProfile(uid, organization.id, {
        name: editName.trim(), description: editDescription.trim(), mission: editMission.trim(),
        website: editWebsite.trim(), county: editCounty.trim(), town: editTown.trim(),
        area: editArea.trim(), visibility: editVisibility,
      });
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Organization profile could not be saved.');
    } finally { setSavingProfile(false); }
  }

  async function submitVerification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage || !verificationFile || verificationBusy) return;
    setVerificationBusy(true);
    setVerificationProgress(0);
    setError('');
    try {
      const path = await uploadOrganizationVerificationDocument(
        uid,
        organization.id,
        verificationFile,
        setVerificationProgress,
      );
      await submitOrganizationVerification(uid, organization.id, [path]);
      setVerificationFile(null);
      setVerificationProgress(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification evidence could not be submitted.');
    } finally { setVerificationBusy(false); }
  }

  async function inviteMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage || teamBusy) return;
    setTeamBusy(true);
    setError('');
    try {
      const profile = await findPublicProfileByUsername(inviteUsername);
      if (!profile?.uid) throw new Error('No PULSE member was found with that username.');
      await inviteOrganizationMember(uid, organization.id, profile.uid, inviteRole);
      setInviteUsername('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The invitation could not be sent.');
    } finally { setTeamBusy(false); }
  }

  async function changeMemberRole(member: PulseOrganizationMember, role: Exclude<PulseOrganizationRole, 'owner'>) {
    if (!canManage || member.role === 'owner' || teamBusy) return;
    setTeamBusy(true);
    setError('');
    try {
      await updateOrganizationMemberRole(uid, organization.id, member.uid, role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The team role could not be changed.');
    } finally { setTeamBusy(false); }
  }

  async function removeMember(member: PulseOrganizationMember) {
    if (!canManage || member.role === 'owner' || teamBusy) return;
    if (!window.confirm(`Remove @${member.username || member.uid} from this organization?`)) return;
    setTeamBusy(true);
    setError('');
    try {
      await removeOrganizationMember(uid, organization.id, member.uid);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The team member could not be removed.');
    } finally { setTeamBusy(false); }
  }

  async function toggleFollow() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (following) await unfollowOrganization(uid, organization.id);
      else await followOrganization(uid, organization.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The follow action could not be completed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="pulse-org-profile">
      <button type="button" className="pulse-org-back" onClick={onBack}><ArrowLeft size={16} /> Back to Discover</button>
      <div className="pulse-org-profile-cover">
        {organization.coverURL ? <img src={organization.coverURL} alt="" /> : <span />}
      </div>
      <div className="pulse-org-profile-heading">
        <div className="pulse-org-profile-logo">
          {organization.logoURL ? <img src={organization.logoURL} alt="" /> : <Building2 size={30} />}
        </div>
        <div className="pulse-org-profile-title">
          <h2>{organization.name} {organization.verificationStatus === 'verified' && <BadgeCheck size={19} />}</h2>
          <p>@{organization.slug} · {typeLabels[organization.type]}</p>
        </div>
        <div className="pulse-org-profile-actions">
          {organization.ownerUid !== uid && (
            <button type="button" onClick={() => void toggleFollow()} disabled={busy}>{busy ? 'Please wait…' : following ? 'Following' : 'Follow'}</button>
          )}
          {canManage && <button type="button" className="secondary" onClick={() => setEditing(value => !value)}>{editing ? 'Close settings' : 'Edit profile'}</button>}
          {canPublish && <button type="button" className="secondary" onClick={onPublish}>Publish as organization</button>}
        </div>
      </div>
      {editing && canManage && (
        <form className="pulse-org-edit-form" onSubmit={saveProfile}>
          <strong>Organization profile settings</strong>
          <label>Public name<input required minLength={2} maxLength={100} value={editName} onChange={event => setEditName(event.target.value)} /></label>
          <label>Description<textarea maxLength={1200} rows={3} value={editDescription} onChange={event => setEditDescription(event.target.value)} /></label>
          <label>Mission<textarea maxLength={1200} rows={2} value={editMission} onChange={event => setEditMission(event.target.value)} /></label>
          <label>Website<input type="url" maxLength={240} value={editWebsite} onChange={event => setEditWebsite(event.target.value)} placeholder="https://example.org" /></label>
          <div className="pulse-org-form-grid">
            <label>County<input maxLength={100} value={editCounty} onChange={event => setEditCounty(event.target.value)} /></label>
            <label>Town<input maxLength={100} value={editTown} onChange={event => setEditTown(event.target.value)} /></label>
            <label>Area<input maxLength={100} value={editArea} onChange={event => setEditArea(event.target.value)} /></label>
            <label>Visibility<select value={editVisibility} onChange={event => setEditVisibility(event.target.value as 'public' | 'private')}><option value="public">Public directory</option><option value="private">Private</option></select></label>
          </div>
          <p className="pulse-org-form-note">Handle, organization type, ownership and verification status cannot be changed here.</p>
          <button type="submit" disabled={savingProfile}>{savingProfile ? 'Saving…' : 'Save organization profile'}</button>
        </form>
      )}
      {organization.verificationStatus !== 'verified' && <p className="pulse-org-unverified">Not verified yet. PULSE has not independently confirmed this organization.</p>}
      {canManage && organization.verificationStatus !== 'verified' && (
        <section className="pulse-org-verification">
          <div className="pulse-org-team-heading"><div><strong><FileCheck2 size={15} /> Organization verification</strong><small>Submit official registration evidence for independent review.</small></div></div>
          {applications[0]?.status === 'pending' ? (
            <p className="pulse-org-verification-status"><Clock3 size={15} /> Verification application received and awaiting review.</p>
          ) : (
            <form onSubmit={submitVerification}>
              {applications[0] && <p className="pulse-org-verification-status">Previous application: {applications[0].status.replaceAll('_', ' ')}. You may submit updated evidence.</p>}
              <label className="pulse-org-file-picker">Registration document (PDF, JPG or PNG)
                <input type="file" accept="application/pdf,image/jpeg,image/png" onChange={event => setVerificationFile(event.target.files?.[0] || null)} />
              </label>
              {verificationBusy && <div className="pulse-org-upload-progress"><span style={{ width: `${verificationProgress}%` }} /></div>}
              <button type="submit" disabled={!verificationFile || verificationBusy}><UploadCloud size={14} /> {verificationBusy ? `Uploading ${verificationProgress}%` : 'Submit for verification'}</button>
            </form>
          )}
        </section>
      )}
      {organization.description && <p className="pulse-org-profile-description">{organization.description}</p>}
      {organization.mission && <div className="pulse-org-mission"><strong>Our mission</strong><p>{organization.mission}</p></div>}
      {canManage && (
        <section className="pulse-org-team">
          <div className="pulse-org-team-heading"><div><strong>Team access</strong><small>Invite trusted PULSE members and control what they can do.</small></div><span>{members.filter(member => member.status === 'active').length} active</span></div>
          <form className="pulse-org-invite-form" onSubmit={inviteMember}>
            <label>PULSE username<input value={inviteUsername} onChange={event => setInviteUsername(event.target.value.replace(/^@/, ''))} placeholder="@username" required /></label>
            <label>Role<select value={inviteRole} onChange={event => setInviteRole(event.target.value as Exclude<PulseOrganizationRole, 'owner'>)}>
              {canAssignAdmin && <option value="admin">Administrator</option>}
              <option value="editor">Editor · publish and manage content</option>
              <option value="analyst">Analyst · view performance</option>
              <option value="moderator">Moderator · community safety</option>
            </select></label>
            <button type="submit" disabled={teamBusy}>{teamBusy ? 'Working…' : 'Invite member'}</button>
          </form>
          <div className="pulse-org-team-list">
            {members.map(member => {
              const canEditMember = member.role !== 'owner' && (canAssignAdmin || member.role !== 'admin');
              const allowedRoles: PulseOrganizationRole[] = canAssignAdmin
                ? ['admin', 'editor', 'analyst', 'moderator']
                : ['editor', 'analyst', 'moderator'];
              return (
                <div className="pulse-org-team-member" key={member.uid}>
                  <span className="pulse-org-team-avatar">{member.photoURL ? <img src={member.photoURL} alt="" /> : (member.displayName || 'P').slice(0, 1).toUpperCase()}</span>
                  <span className="pulse-org-team-member-info"><strong>{member.displayName || member.uid}</strong><small>@{member.username || member.uid.slice(0, 8)} · {member.status === 'invited' ? 'Invitation pending' : member.status}</small></span>
                  {member.role === 'owner' ? <span className="pulse-org-role-pill">Owner</span> : canEditMember ? (
                    <select aria-label={`Role for ${member.username || member.uid}`} value={member.role} disabled={teamBusy} onChange={event => void changeMemberRole(member, event.target.value as Exclude<PulseOrganizationRole, 'owner'>)}>
                      {allowedRoles.map(role => <option key={role} value={role}>{role}</option>)}
                    </select>
                  ) : <span className="pulse-org-role-pill">{member.role}</span>}
                  {canEditMember && <button type="button" className="pulse-org-remove-member" disabled={teamBusy} onClick={() => void removeMember(member)}>Remove</button>}
                </div>
              );
            })}
          </div>
        </section>
      )}
      <div className="pulse-org-profile-meta">
        {(organization.town || organization.county) && <span><MapPin size={14} /> {[organization.town, organization.county].filter(Boolean).join(', ')}</span>}
        {organization.website && <a href={organization.website} target="_blank" rel="noreferrer"><Globe size={14} /> Website</a>}
      </div>
      {error && <p className="pulse-org-error">{error}</p>}
    </section>
  );
}
