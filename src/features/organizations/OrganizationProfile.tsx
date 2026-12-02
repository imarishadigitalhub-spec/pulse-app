import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, BadgeCheck, Building2, Globe, MapPin } from 'lucide-react';
import { followOrganization, unfollowOrganization, updateOrganizationProfile, watchOrganizationFollowState } from '../../lib/pulse-data';
import type { PulseOrganization } from '../../lib/pulse-data';

type Props = {
  uid: string;
  organization: PulseOrganization;
  canPublish: boolean;
  canManage: boolean;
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

export default function OrganizationProfile({ uid, organization, canPublish, canManage, onBack, onPublish }: Props) {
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
      {organization.description && <p className="pulse-org-profile-description">{organization.description}</p>}
      {organization.mission && <div className="pulse-org-mission"><strong>Our mission</strong><p>{organization.mission}</p></div>}
      <div className="pulse-org-profile-meta">
        {(organization.town || organization.county) && <span><MapPin size={14} /> {[organization.town, organization.county].filter(Boolean).join(', ')}</span>}
        {organization.website && <a href={organization.website} target="_blank" rel="noreferrer"><Globe size={14} /> Website</a>}
      </div>
      {error && <p className="pulse-org-error">{error}</p>}
    </section>
  );
}
