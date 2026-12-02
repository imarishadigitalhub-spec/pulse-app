import { useEffect, useState } from 'react';
import { ArrowLeft, BadgeCheck, FileText, ShieldCheck, XCircle } from 'lucide-react';
import {
  fetchPrivateVerificationDocument,
  reviewOrganizationApplication,
  watchPendingOrganizationApplications,
} from '../../lib/pulse-data';
import type { PulseOrganizationApplication } from '../../lib/pulse-data';

type Props = {
  uid: string;
  onBack: () => void;
};

export default function OrganizationReviewQueue({ uid, onBack }: Props) {
  const [applications, setApplications] = useState<PulseOrganizationApplication[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => watchPendingOrganizationApplications(
    value => { setApplications(value); setLoading(false); setError(''); },
    err => { setLoading(false); setError(err.message); },
  ), []);

  async function openEvidence(path: string) {
    const tab = window.open('about:blank', '_blank');
    if (tab) tab.opener = null;
    try {
      const blob = await fetchPrivateVerificationDocument(path);
      const url = URL.createObjectURL(blob);
      if (tab) tab.location.href = url;
      else {
        const link = document.createElement('a');
        link.href = url;
        link.target = '_blank';
        link.rel = 'noreferrer';
        link.click();
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 120000);
    } catch (err) {
      tab?.close();
      setError(err instanceof Error ? err.message : 'The private evidence document could not be opened.');
    }
  }

  async function decide(application: PulseOrganizationApplication, decision: 'approved' | 'rejected' | 'needs_information') {
    if (busyId) return;
    setBusyId(application.id);
    setError('');
    try {
      await reviewOrganizationApplication(uid, application, decision, notes[application.id] || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The verification decision could not be saved.');
    } finally { setBusyId(null); }
  }

  return (
    <section className="pulse-org-review-queue">
      <button type="button" className="pulse-org-back" onClick={onBack}><ArrowLeft size={16} /> Back to profile settings</button>
      <span className="pulse-org-eyebrow">PLATFORM ADMINISTRATION</span>
      <h2>Organization verification queue</h2>
      <p>Review private registration evidence. Approval changes the public verification status; every decision is recorded with the reviewer identity.</p>
      {error && <p className="pulse-org-error">{error}</p>}
      {loading ? <p className="pulse-org-status">Loading applications…</p> : applications.length === 0 ? (
        <div className="pulse-org-empty"><ShieldCheck size={27} /><strong>No pending applications</strong><p>New organization verification submissions will appear here.</p></div>
      ) : (
        <div className="pulse-org-review-list">
          {applications.map(application => (
            <article className="pulse-org-review-card" key={application.id}>
              <div className="pulse-org-review-heading">
                <span><strong>{application.organizationName}</strong><small>{application.organizationType.replaceAll('_', ' ')} · submitted by {application.submittedByUid.slice(0, 10)}</small></span>
                <span className="pulse-org-review-status">Pending</span>
              </div>
              <div className="pulse-org-evidence-list">
                {application.evidencePaths.map(path => (
                  <button type="button" key={path} onClick={() => void openEvidence(path)}><FileText size={14} /> {path.split('/').pop()}</button>
                ))}
              </div>
              <label>Review notes<textarea value={notes[application.id] || ''} onChange={event => setNotes(current => ({ ...current, [application.id]: event.target.value }))} maxLength={2000} rows={2} placeholder="Record verification findings or missing information." /></label>
              <div className="pulse-org-review-actions">
                <button type="button" disabled={busyId !== null} onClick={() => void decide(application, 'approved')}><BadgeCheck size={14} /> Approve</button>
                <button type="button" className="needs-info" disabled={busyId !== null} onClick={() => void decide(application, 'needs_information')}>Request information</button>
                <button type="button" className="reject" disabled={busyId !== null} onClick={() => void decide(application, 'rejected')}><XCircle size={14} /> Reject</button>
              </div>
              {busyId === application.id && <small className="pulse-org-status">Saving review decision…</small>}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
