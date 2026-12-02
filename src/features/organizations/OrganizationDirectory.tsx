import { useEffect, useMemo, useState } from 'react';
import { BadgeCheck, Building2, MapPin, Newspaper, Search, Store, Users } from 'lucide-react';
import { watchPublicOrganizations } from '../../lib/pulse-data';
import type { PulseOrganization } from '../../lib/pulse-data';

type Props = {
  onSelect: (organization: PulseOrganization) => void;
  onCreate: () => void;
};

const typeLabels: Record<PulseOrganization['type'], string> = {
  pbo_ngo: 'PBO / NGO',
  cbo: 'Community organization',
  business: 'Business',
  publisher: 'News publisher',
  community_group: 'Community group',
  institution: 'Institution',
};

function OrganizationTypeIcon({ type }: { type: PulseOrganization['type'] }) {
  if (type === 'business') return <Store size={17} />;
  if (type === 'publisher') return <Newspaper size={17} />;
  if (type === 'community_group' || type === 'cbo') return <Users size={17} />;
  return <Building2 size={17} />;
}

export default function OrganizationDirectory({ onSelect, onCreate }: Props) {
  const [organizations, setOrganizations] = useState<PulseOrganization[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => watchPublicOrganizations(
    value => {
      setOrganizations(value);
      setLoading(false);
      setError('');
    },
    err => {
      setLoading(false);
      setError(err.message);
    },
  ), []);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return organizations;
    return organizations.filter(item =>
      item.name.toLowerCase().includes(term)
      || item.slug.toLowerCase().includes(term)
      || item.type.toLowerCase().includes(term)
      || (item.description || '').toLowerCase().includes(term)
      || [item.county, item.town, item.area].filter(Boolean).join(' ').toLowerCase().includes(term),
    );
  }, [organizations, search]);

  return (
    <section className="pulse-org-directory">
      <header className="pulse-org-directory-header">
        <div>
          <span className="pulse-org-eyebrow">PULSE COMMUNITY NETWORK</span>
          <h2>Organizations, businesses and newsrooms</h2>
          <p>Discover the groups, services and publishers sharing useful information with their communities.</p>
        </div>
        <button type="button" onClick={onCreate}>Create a page</button>
      </header>

      <label className="pulse-org-search">
        <Search size={17} />
        <input
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Search organizations, businesses, publishers or locations"
          aria-label="Search organizations"
        />
      </label>

      {error && <p className="pulse-org-error">{error}</p>}
      {loading ? (
        <p className="pulse-org-status">Loading public organizations…</p>
      ) : filtered.length ? (
        <div className="pulse-org-grid">
          {filtered.map(organization => (
            <article className="pulse-org-card" key={organization.id}>
              <button type="button" className="pulse-org-card-open" onClick={() => onSelect(organization)}>
                <span className="pulse-org-cover">
                  {organization.coverURL ? <img src={organization.coverURL} alt="" loading="lazy" /> : <span />}
                </span>
                <span className="pulse-org-logo">
                  {organization.logoURL
                    ? <img src={organization.logoURL} alt="" loading="lazy" />
                    : <OrganizationTypeIcon type={organization.type} />}
                </span>
                <span className="pulse-org-card-title">
                  <strong>{organization.name}</strong>
                  {organization.verificationStatus === 'verified' && (
                    <span className="pulse-org-verified" title="Verified organization"><BadgeCheck size={15} /></span>
                  )}
                </span>
                <span className="pulse-org-handle">@{organization.slug}</span>
                <span className="pulse-org-type">{typeLabels[organization.type]}</span>
                {organization.description && <span className="pulse-org-description">{organization.description}</span>}
                {(organization.county || organization.town) && (
                  <span className="pulse-org-location"><MapPin size={12} /> {[organization.town, organization.county].filter(Boolean).join(', ')}</span>
                )}
                <span className="pulse-org-card-link">View organization</span>
              </button>
            </article>
          ))}
        </div>
      ) : (
        <div className="pulse-org-empty">
          <Building2 size={28} />
          <strong>{search ? 'No matching organizations' : 'The PULSE organization network is just getting started'}</strong>
          <p>{search ? 'Try another name, category or location.' : 'Create the first public page for your PBO, community organization, business or newsroom.'}</p>
          {!search && <button type="button" onClick={onCreate}>Create an organization page</button>}
        </div>
      )}
    </section>
  );
}
