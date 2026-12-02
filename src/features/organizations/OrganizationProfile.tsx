import { useEffect, useState } from 'react';
import { ArrowLeft, BadgeCheck, Building2, Globe, MapPin, MessageCircle, Newspaper, Store, Users } from 'lucide-react';
import {
  PulseOrganization,
  followOrganization,
  unfollowOrganization,
  watchOrganizationFollowState,
} from '../../lib/pulse-data';

type Props = {
  uid: string;
  organization: PulseOrganization;
  canPublish: boolean;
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

export default function OrganizationProfile({ uid, organization, canPublish, onBack, onPublish }: Props) {
  const [following, setFollowing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => watchOrganizationFollowState(
    uid,
    organization.id,
    setFollowing,
    err => setError(err.message),
  ), [uid, organization.id]);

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
          <button type="button" onClick={() => void toggleFollow()} disabled={busy}>{busy ? 'Please wait…' : following ? 'Following' : 'Follow'}</button>
          {canPublish && <button type="button" className="secondary" onClick={onPublish}>Publish as organization</button>}
        </div>
      </div>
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
