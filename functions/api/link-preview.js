async function verifyFirebaseUser(request, env) {
  const authorization = request.headers.get('Authorization') || '';
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match || !env.FIREBASE_WEB_API_KEY || !env.FIREBASE_PROJECT_ID) return null;

  const tokenParts = match[1].split('.');
  if (tokenParts.length !== 3) return null;
  let claims;
  try {
    const encoded = tokenParts[1].replace(/-/g, '+').replace(/_/g, '/');
    claims = JSON.parse(atob(encoded));
  } catch {
    return null;
  }
  if (
    claims.aud !== env.FIREBASE_PROJECT_ID
    || claims.iss !== 'https://securetoken.google.com/' + env.FIREBASE_PROJECT_ID
    || typeof claims.sub !== 'string'
    || claims.exp <= Math.floor(Date.now() / 1000)
  ) return null;

  const response = await fetch(
    'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(env.FIREBASE_WEB_API_KEY),
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ idToken: match[1] }),
    },
  );
  if (!response.ok) return null;
  const payload = await response.json();
  const user = payload.users?.[0];
  return typeof user?.localId === 'string' && user.localId === claims.sub ? user.localId : null;
}


function json(body, status = 200, cache = 'no-store') {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache },
  });
}

function safeTarget(value) {
  let url;
  try { url = new URL(value); } catch { return null; }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== 'https:' || url.username || url.password) return null;
  if (!host.includes('.') || host === 'localhost' || host.endsWith('.localhost')
    || host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.onion')
    || host.endsWith('.arpa') || host.endsWith('.nip.io') || host.endsWith('.sslip.io')
    || host.endsWith('.xip.io') || host.endsWith('.localtest.me')
    || host === 'metadata.google.internal' || /^[0-9.]+$/.test(host)
    || host.includes(':') || host === '0.0.0.0') return null;
  url.hash = '';
  return url;
}

function decodeEntities(value) {
  return value.replace(/&amp;/gi, '&').replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'").replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>').replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, number) => String.fromCodePoint(Number(number)));
}

function meta(html, key) {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const property = tag.match(/(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase();
    if (property !== key) continue;
    const content = tag.match(/content\s*=\s*["']([^"']*)["']/i)?.[1];
    if (content) return decodeEntities(content.trim()).slice(0, 500);
  }
  return '';
}

async function readLimited(response, maxBytes) {
  const reader = response.body?.getReader();
  if (!reader) return '';
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (total + value.byteLength > maxBytes) {
      const remaining = maxBytes - total;
      if (remaining > 0) chunks.push(value.slice(0, remaining));
      total = maxBytes;
      await reader.cancel();
      break;
    }
    total += value.byteLength;
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

export async function onRequestGet({ request, env }) {
  if (!env.FIREBASE_WEB_API_KEY || !env.FIREBASE_PROJECT_ID) return json({ error: 'Preview service is not configured.' }, 503);
  const uid = await verifyFirebaseUser(request, env);
  if (!uid) return json({ error: 'Sign in to load link previews.' }, 401);
  const requestUrl = new URL(request.url);
  const rawTarget = requestUrl.searchParams.get('url') || '';
  if (rawTarget.length > 2048) return json({ error: 'The link is too long to preview.' }, 400);
  const target = safeTarget(rawTarget);
  if (!target) return json({ error: 'Only public HTTPS links can be previewed.' }, 400);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    let current = target;
    let response;
    for (let redirects = 0; redirects <= 2; redirects += 1) {
      response = await fetch(current.toString(), {
        redirect: 'manual', signal: controller.signal,
        headers: { 'user-agent': 'PULSE-LinkPreview/1.0', accept: 'text/html,application/xhtml+xml' },
      });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get('location');
        if (!location || redirects === 2) return json({ error: 'The link redirects too many times.' }, 400);
        const next = safeTarget(new URL(location, current).toString());
        if (!next) return json({ error: 'The link redirects to an unsupported address.' }, 400);
        current = next;
        continue;
      }
      break;
    }
    if (!response?.ok) return json({ error: 'A preview is not available for this link.' }, 502);
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('text/html')) return json({ error: 'This link does not point to a web page.' }, 415);
    const html = await readLimited(response, 512 * 1024);
    const title = meta(html, 'og:title') || html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<[^>]*>/g, '').trim().slice(0, 180) || current.hostname;
    const description = meta(html, 'og:description') || meta(html, 'description');
    const siteName = meta(html, 'og:site_name') || current.hostname;
    let image = meta(html, 'og:image');
    if (image) {
      try {
        const imageUrl = safeTarget(new URL(image, current).toString());
        image = imageUrl ? imageUrl.toString() : '';
      } catch { image = ''; }
    }
    return json({ url: current.toString(), title: decodeEntities(title).slice(0, 180), description, siteName: siteName.slice(0, 80), image },
      200, 'private, max-age=1800');
  } catch (error) {
    return json({ error: error?.name === 'AbortError' ? 'The preview request timed out.' : 'A preview is not available.' }, 502);
  } finally {
    clearTimeout(timeout);
  }
}
