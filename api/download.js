// Téléchargement relayé : le téléphone ne parle qu'à ce site (même domaine), le site
// récupère l'APK dans la release GitHub et le renvoie en flux. Avantages : un seul
// domaine à joindre pour le téléphone, en-têtes propres, et reprise après coupure
// (Range) pour les réseaux instables. Seuls les .apk du dépôt ci-dessous sont servis.
export const config = { runtime: 'edge' };

const REPO = 'ad7840214/apps-abdoulaye';

export default async function handler(request) {
  const url = new URL(request.url);
  const tag = url.searchParams.get('tag') || '';
  const file = url.searchParams.get('file') || '';
  if (!/^[A-Za-z0-9._-]+$/.test(tag) || !/^[A-Za-z0-9._-]+\.apk$/.test(file)) {
    return new Response('Introuvable', { status: 404 });
  }

  const upstreamHeaders = {};
  const range = request.headers.get('range');
  if (range) upstreamHeaders.range = range;

  let upstream;
  try {
    upstream = await fetch(`https://github.com/${REPO}/releases/download/${tag}/${file}`, {
      headers: upstreamHeaders,
      redirect: 'follow',
    });
  } catch {
    return new Response('Téléchargement momentanément indisponible. Réessayez.', { status: 502 });
  }
  if (url.searchParams.get('debug') === '1') {
    return new Response(JSON.stringify({ status: upstream.status, headers: Object.fromEntries(upstream.headers) }, null, 1), {
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }
  if (!(upstream.status === 200 || upstream.status === 206)) {
    return new Response('Fichier introuvable.', { status: upstream.status === 404 ? 404 : 502 });
  }

  const headers = new Headers({
    'Content-Type': 'application/vnd.android.package-archive',
    'Content-Disposition': `attachment; filename="${file}"`,
    'Accept-Ranges': 'bytes',
    // Jamais de cache : une réponse partielle (Range) ne doit pas être resservie
    // comme un fichier complet.
    'Cache-Control': 'no-store',
  });
  for (const h of ['content-length', 'content-range', 'etag']) {
    const v = upstream.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(upstream.body, { status: upstream.status, headers });
}
