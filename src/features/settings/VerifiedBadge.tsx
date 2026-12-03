import { ShieldCheck, Check } from 'lucide-react';

export type VerificationTier = 'individual' | 'business' | 'pbo' | 'government';

const tierStyles: Record<VerificationTier, { label: string; color: string; shape: string }> = {
  individual: { label: 'PULSE+ verified individual', color: '#3B82F6', shape: 'pulse' },
  business: { label: 'Verified business', color: '#F59E0B', shape: 'shield' },
  pbo: { label: 'Verified community organisation', color: '#10B981', shape: 'leaf' },
  government: { label: 'Verified government or public official', color: '#94A3B8', shape: 'civic' },
};

export default function VerifiedBadge({ type, size = 18 }: { type: VerificationTier; size?: number }) {
  const item = tierStyles[type];
  return (
    <span className={`pulse-verified-badge pulse-verified-badge-${type}`} role="img" aria-label={item.label} title={item.label} style={{ width: size, height: size, color: item.color }}>
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
        {type === 'individual' ? (
          <><path d="M3 12h3l2-5 4 10 2-5h7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/><path d="M12 2.8a9.2 9.2 0 1 0 0 18.4 9.2 9.2 0 0 0 0-18.4Z" fill="none" stroke="currentColor" strokeWidth="1.5"/></>
        ) : type === 'business' ? (
          <><path d="M12 2.5 20 5.6v5.6c0 5-3.3 8.5-8 10.3-4.7-1.8-8-5.3-8-10.3V5.6L12 2.5Z" fill="currentColor" opacity=".18"/><path d="m8 12.2 2.5 2.5 5.7-5.8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/><path d="M12 2.5 20 5.6v5.6c0 5-3.3 8.5-8 10.3-4.7-1.8-8-5.3-8-10.3V5.6L12 2.5Z" fill="none" stroke="currentColor" strokeWidth="1.5"/></>
        ) : type === 'pbo' ? (
          <><path d="M12 2.5 20 6v5.1c0 5-3.4 8.5-8 10.4-4.6-1.9-8-5.4-8-10.4V6l8-3.5Z" fill="currentColor" opacity=".16"/><path d="M12 17c-3.6-2-4.9-5.1-3.7-7.1 1.2-2 3.6-.8 3.7 1.2.3-2.8 3.6-3.4 4.3-1.2.7 2.1-1.4 5.3-4.3 7.1Z" fill="currentColor"/><path d="M12 2.5 20 6v5.1c0 5-3.4 8.5-8 10.4-4.6-1.9-8-5.4-8-10.4V6l8-3.5Z" fill="none" stroke="currentColor" strokeWidth="1.4"/></>
        ) : (
          <><path d="M12 2.5 19.5 6v5c0 4.8-3.1 8.2-7.5 10.2C7.6 19.2 4.5 15.8 4.5 11V6L12 2.5Z" fill="currentColor" opacity=".16"/><path d="M8 15.5h8M9.5 12V8.5h5V12M12 8.5V6.8M7 18h10" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/><path d="M12 2.5 19.5 6v5c0 4.8-3.1 8.2-7.5 10.2C7.6 19.2 4.5 15.8 4.5 11V6L12 2.5Z" fill="none" stroke="currentColor" strokeWidth="1.4"/></>
        )}
      </svg>
    </span>
  );
}
