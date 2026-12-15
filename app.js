// Le catalogue vient de apps.json : pour ajouter une app, on ajoute une entrée
// (et son icône). Chaque app a sa propre release GitHub au tag fixe, donc son
// lien de téléchargement ne change jamais, même après une mise à jour.
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else n.setAttribute(k, v);
  }
  for (const kid of kids) n.append(kid);
  return n;
};

// Lien principal : relayé par ce site (même domaine). Lien de secours : directement sur GitHub.
const downloadUrl = (app) => `/dl/${app.tag}/${app.file}`;
const githubUrl = (repo, app) => `https://github.com/${repo}/releases/download/${app.tag}/${app.file}`;
const mb = (bytes) => Math.round(bytes / 1048576) + ' Mo';

async function releaseInfo(repo, tag) {
  try {
    const r = await fetch(`https://api.github.com/repos/${repo}/releases/tags/${tag}`, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(4000),
    });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

function renderApp(app, repo, info) {
  const asset = info?.assets?.find((a) => a.name === app.file);
  const meta = [];
  if (info?.name && /\d/.test(info.name)) meta.push(info.name);
  if (asset) meta.push(mb(asset.size));
  if (asset?.download_count > 0) {
    meta.push(`${asset.download_count} téléchargement${asset.download_count > 1 ? 's' : ''}`);
  }

  const card = el('a', {
      class: `card c-${app.color || 'tomato'}`,
      href: downloadUrl(app),
      download: app.file,
      rel: 'noopener',
      'aria-label': `Télécharger ${app.name}`,
    },
    el('img', { class: 'sticker', src: app.icon, alt: '', width: '96', height: '96' }),
    el('h3', { text: app.name }),
    el('p', { class: 'tagline', text: app.tagline }),
    el('p', { class: 'desc', text: app.description }),
    el('ul', { class: 'pills' }, ...(app.labels || []).map((t) => el('li', { text: t }))),
    el('span', { class: 'get', text: '⬇  Toucher pour télécharger' }),
    ...(meta.length ? [el('p', { class: 'meta', text: meta.join(' · ') })] : []),
    ...(app.note ? [el('p', { class: 'note', text: app.note })] : []),
  );
  const backup = el('a', { class: 'backup', href: githubUrl(repo, app), rel: 'noopener', text: 'Ça bloque ? Lien de secours' });
  return el('div', { class: 'card-wrap' }, card, backup);
}

const soonCard = () =>
  el('div', { class: 'card-wrap soon' },
    el('div', { class: 'card' }, el('span', { text: 'La prochaine arrive…' }), el('small', { text: 'Revenez bientôt' })));

(async () => {
  const list = document.getElementById('app-list');
  try {
    const cat = await (await fetch('apps.json')).json();
    // 1) Affichage immédiat : le téléchargement marche même si GitHub est lent ou injoignable.
    list.replaceChildren(...cat.apps.map((a) => renderApp(a, cat.repo, null)), soonCard());
    // 2) Enrichissement (version, taille, téléchargements) si GitHub répond.
    const infos = await Promise.all(cat.apps.map((a) => releaseInfo(cat.repo, a.tag)));
    if (infos.some(Boolean)) {
      list.replaceChildren(...cat.apps.map((a, i) => renderApp(a, cat.repo, infos[i])), soonCard());
    }
  } catch {
    list.replaceChildren(el('p', { class: 'loading', text: 'Impossible de charger les applis. Réessayez dans un instant.' }));
  }
})();
