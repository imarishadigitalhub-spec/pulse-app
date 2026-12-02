import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, BadgeCheck, Building2, Plus } from 'lucide-react';
import {
  acceptOrganizationInvitation,
  createOrganization,
  watchMyOrganizationInvitations,
  watchMyOrganizations,
} from '../../lib/pulse-data';
import type { PulseOrganization, PulseOrganizationInvitation, PulseOrganizationType } from '../../lib/pulse-data';

type Props = {
  uid: string;
  onBack: () => void;
  onSelect: (organization: PulseOrganization) => void;
  onCreated: (organizationId: string) => void;
};

const typeOptions: Array<{ value: PulseOrganizationType; label: string }> = [
  { value: 'pbo_ngo', label: 'PBO / NGO' },
  { value: 'cbo', label: 'Community Based Organization (CBO)' },
  { value: 'business', label: 'Business' },
  { value: 'publisher', label: 'News publisher / media outlet' },
  { value: 'community_group', label: 'Community group' },
  { value: 'institution', label: 'Institution' },
];

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export default function OrganizationWorkspace({ uid, onBack, onSelect, onCreated }: Props) {
  const [organizations, setOrganizations] = useState<PulseOrganization[]>([]);
  const [invitations, setInvitations] = useState<PulseOrganizationInvitation[]>([]);
  const [acceptingInvitationId, setAcceptingInvitationId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [type, setType] = useState<PulseOrganizationType>('pbo_ngo');
  const [description, setDescription] = useState('');
  const [mission, setMission] = useState('');
  const [website, setWebsite] = useState('');
  const [county, setCounty] = useState('');
  const [town, setTown] = useState('');
  const [area, setArea] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => watchMyOrganizations(uid, setOrganizations, err => setError(err.message)), [uid]);
  useEffect(() => watchMyOrganizationInvitations(uid, setInvitations, err => setError(err.message)), [uid]);

  async function acceptInvitation(organizationId: string) {
    if (acceptingInvitationId) return;
    setAcceptingInvitationId(organizationId);
    setError('');
    try {
      await acceptOrganizationInvitation(uid, organizationId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The organization invitation could not be accepted.');
    } finally { setAcceptingInvitationId(null); }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const organizationId = await createOrganization(uid, {
        name, slug, type, description, mission, website, county, town, area,
      });
      setName('');
      setSlug('');
      setSlugTouched(false);
      setDescription('');
      setMission('');
      setWebsite('');
      setCounty('');
      setTown('');
      setArea('');
      onCreated(organizationId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The organization page could not be created.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="pulse-org-workspace">
      <header className="pulse-org-workspace-header">
        <button type="button" className="pulse-org-back" onClick={onBack}><ArrowLeft size={16} /> Back</button>
        <span className="pulse-org-eyebrow">ORGANIZATION MANAGEMENT</span>
        <h2>Your organization workspaces</h2>
        <p>Create a dedicated identity for your PBO, CBO, business, institution or publisher. Your personal account remains separate.</p>
      </header>

      {invitations.length > 0 && (
        <section className="pulse-org-invitations">
          <div className="pulse-org-team-heading"><div><strong>Organization invitations</strong><small>Accept an invitation to join an organization workspace.</small></div><span>{invitations.length} pending</span></div>
          {invitations.map(invitation => (
            <div className="pulse-org-invitation" key={invitation.organizationId}>
              <span><strong>{invitation.organizationName}</strong><small>{invitation.organizationType.replaceAll('_', ' ')} · invited as {invitation.role}</small></span>
              <button type="button" disabled={acceptingInvitationId !== null} onClick={() => void acceptInvitation(invitation.organizationId)}>
                {acceptingInvitationId === invitation.organizationId ? 'Joining…' : 'Accept'}
              </button>
            </div>
          ))}
        </section>
      )}

      {organizations.length > 0 && (
        <div className="pulse-org-owned-list">
          {organizations.map(organization => (
            <button type="button" key={organization.id} onClick={() => onSelect(organization)}>
              <span className="pulse-org-owned-icon"><Building2 size={18} /></span>
              <span><strong>{organization.name}</strong><small>@{organization.slug} · {typeOptions.find(item => item.value === organization.type)?.label}</small></span>
              {organization.verificationStatus === 'verified' && <BadgeCheck size={17} />}
            </button>
          ))}
        </div>
      )}

      <form className="pulse-org-create-form" onSubmit={handleSubmit}>
        <div className="pulse-org-form-title"><Plus size={18} /><strong>Create an organization page</strong></div>
        <label>Organization or business name<input required minLength={2} maxLength={100} value={name} onChange={event => { setName(event.target.value); if (!slugTouched) setSlug(slugify(event.target.value)); }} placeholder="e.g. Harbor Community Foundation" /></label>
        <label>Unique PULSE handle<input required minLength={3} maxLength={40} pattern="[a-z0-9][a-z0-9-]{2,39}" value={slug} onChange={event => { setSlugTouched(true); setSlug(slugify(event.target.value)); }} placeholder="harbor-community" /><small>3–40 lowercase letters, numbers or hyphens.</small></label>
        <label>Organization type<select value={type} onChange={event => setType(event.target.value as PulseOrganizationType)}>{typeOptions.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
        <label>Short description<textarea value={description} onChange={event => setDescription(event.target.value)} maxLength={1200} rows={3} placeholder="What does your organization do?" /></label>
        <label>Mission<textarea value={mission} onChange={event => setMission(event.target.value)} maxLength={1200} rows={2} placeholder="What change are you working towards?" /></label>
        <div className="pulse-org-form-grid">
          <label>County<input value={county} onChange={event => setCounty(event.target.value)} maxLength={100} placeholder="Mombasa" /></label>
          <label>Town<input value={town} onChange={event => setTown(event.target.value)} maxLength={100} placeholder="Mombasa" /></label>
          <label>Area<input value={area} onChange={event => setArea(event.target.value)} maxLength={100} placeholder="Kisauni" /></label>
          <label>Website<input type="url" value={website} onChange={event => setWebsite(event.target.value)} maxLength={240} placeholder="https://example.org" /></label>
        </div>
        {error && <p className="pulse-org-error">{error}</p>}
        <p className="pulse-org-form-note">New pages start as unverified. Verification is reviewed separately; no page can mark itself as verified.</p>
        <button type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create organization page'}</button>
      </form>
    </section>
  );
}
