import { auth } from './firebase';

export type PulseLiveInput = {
  liveInputUid: string;
  publishUrl: string;
  embedUrl: string;
  status: string;
  recording: 'off';
};

export type PulseLiveBroadcast = {
  peerConnection: RTCPeerConnection;
  sessionUrl: string;
  localStream: MediaStream;
};

async function authorizedFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const user = auth?.currentUser;
  if (!user) throw new Error('Sign in to use PULSE Live.');
  const token = await user.getIdToken();
  return fetch(path, {
    ...init,
    headers: {
      authorization: 'Bearer ' + token,
      ...(init.headers || {}),
    },
    cache: 'no-store',
  });
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof payload?.error === 'string' ? payload.error : 'PULSE Live request failed.';
    throw new Error(message);
  }
  return payload;
}

export async function createLiveInput(title: string): Promise<PulseLiveInput> {
  const response = await authorizedFetch('/api/live', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'create', title }),
  });
  return await readJson(response) as unknown as PulseLiveInput;
}

export async function getLiveInputStatus(liveInputUid: string): Promise<{ live: boolean; status: string; title: string }> {
  const response = await authorizedFetch('/api/live?uid=' + encodeURIComponent(liveInputUid));
  const payload = await readJson(response);
  return {
    live: payload.live === true,
    status: typeof payload.status === 'string' ? payload.status : 'not_started',
    title: typeof payload.title === 'string' ? payload.title : 'PULSE Live',
  };
}

export async function endLiveInput(liveInputUid: string): Promise<void> {
  const response = await authorizedFetch('/api/live', {
    method: 'DELETE',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ liveInputUid }),
  });
  await readJson(response);
}

export async function startWhipBroadcast(
  publishUrl: string,
  localStream: MediaStream,
): Promise<PulseLiveBroadcast> {
  const peerConnection = new RTCPeerConnection();
  try {
    localStream.getTracks().forEach(track => {
      peerConnection.addTransceiver(track, { direction: 'sendonly' });
    });
    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);
    const response = await fetch(publishUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/sdp' },
      body: offer.sdp,
    });
    if (!response.ok) throw new Error('Cloudflare could not connect the broadcast (' + response.status + ').');
    const answer = await response.text();
    await peerConnection.setRemoteDescription({ type: 'answer', sdp: answer });
    const location = response.headers.get('Location');
    if (!location) throw new Error('The streaming provider did not return a session control URL.');
    return {
      peerConnection,
      sessionUrl: new URL(location, publishUrl).toString(),
      localStream,
    };
  } catch (error) {
    peerConnection.close();
    localStream.getTracks().forEach(track => track.stop());
    throw error;
  }
}

export async function stopWhipBroadcast(broadcast: PulseLiveBroadcast): Promise<void> {
  try {
    await fetch(broadcast.sessionUrl, { method: 'DELETE' });
  } finally {
    broadcast.peerConnection.close();
    broadcast.localStream.getTracks().forEach(track => track.stop());
  }
}
