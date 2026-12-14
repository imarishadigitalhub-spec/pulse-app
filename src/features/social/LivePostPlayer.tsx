import { useEffect, useState } from 'react';
import { Radio } from 'lucide-react';
import { getLiveInputStatus } from '../../lib/pulse-live';

type LivePostPlayerProps = {
  liveProvider?: 'cloudflare' | 'youtube';
  liveInputUid?: string;
  embedUrl: string;
};

export default function LivePostPlayer({ liveProvider = 'cloudflare', liveInputUid, embedUrl }: LivePostPlayerProps) {
  const [status, setStatus] = useState<'checking' | 'live' | 'offline'>('checking');

  useEffect(() => {
    const inputUid = liveInputUid;
    if (liveProvider === 'youtube' || !inputUid) {
      setStatus('live');
      return;
    }
    let active = true;
    async function refreshStatus() {
      try {
        const result = await getLiveInputStatus(inputUid as string);
        if (active) setStatus(result.live ? 'live' : 'offline');
      } catch {
        if (active) setStatus('offline');
      }
    }
    void refreshStatus();
    const interval = window.setInterval(() => void refreshStatus(), 8000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [liveInputUid, liveProvider]);

  if (status === 'live') {
    return (
      <div className="pulse-live-post-player">
        <iframe
          src={embedUrl}
          title="PULSE live broadcast"
          allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          loading="lazy"
        />
        <span className="pulse-live-player-label"><i /> LIVE</span>
      </div>
    );
  }

  return (
    <div className="pulse-live-post-offline" role="status">
      <Radio size={17} />
      <span>{status === 'checking' ? 'Checking live broadcast…' : 'This broadcast is not currently live.'}</span>
    </div>
  );
}
