(() => {
const BASE = '/Low-Island/';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, cls, html = '') => Object.assign(document.createElement(tag), { className: cls, innerHTML: html });
const get = (s, k) => { try { return s.getItem(k); } catch { return null; } };
const set = (s, k, v) => { try { s.setItem(k, v); } catch {} };

/* neve em 3 profundidades; o ponteiro muda o vento */
let wind = 0.3, gust = 0;
function snow(canvas, count) {
  if (calm) return;
  const c = canvas.getContext('2d');
  const size = () => { canvas.width = innerWidth; canvas.height = innerHeight; };
  size(); addEventListener('resize', size);
  const flakes = Array.from({ length: count }, () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, z: Math.random() }));
  let last = 0;
  (function frame(t) {
    if (!canvas.isConnected) return;
    const d = Math.min((t - last) / 16.7 || 1, 3); last = t;
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.fillStyle = c.strokeStyle = '#e4f4f6';
    gust *= 0.97;
    for (const f of flakes) {
      const vx = (wind + gust + Math.sin(t / 900 + f.z * 20) * 0.3) * (0.4 + f.z * 2);
      f.x = (f.x + vx * d + canvas.width) % canvas.width;
      f.y = (f.y + (0.3 + f.z * 1.3) * d) % canvas.height;
      c.globalAlpha = 0.25 + f.z * 0.6;
      c.lineWidth = 0.5 + f.z * 2;
      c.lineCap = 'round';
      c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(f.x - vx * 2, f.y - 1); c.stroke();
    }
    requestAnimationFrame(frame);
  })(0);
}

/* briefing: segure para aceitar (uma vez por sessão) */
function intro() {
  if (get(sessionStorage, 'm-accepted')) return;
  const box = el('div', 'm-intro', `<canvas aria-hidden="true"></canvas><div class="m-radar" aria-hidden="true"></div>
  <div class="m-brief"><h2 id="m-title">Low Island</h2>
  <p>A neve esconde histórias mais antigas do que se espera.</p>
  <p>Sua equipe precisa de você na estação.</p>
  <p>Prepare a ficha, leia o território e descubra o que está sob o gelo.</p>
  <button class="m-hold"><span>${calm ? 'Aceitar a missão' : 'Segure para aceitar a missão'}</span></button>
  <button class="m-skip">Pular apresentação</button></div>`);
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'm-title');
  document.body.append(box);
  document.documentElement.style.overflow = 'hidden';
  snow(box.querySelector('canvas'), 220);
  const hold = box.querySelector('.m-hold'), skip = box.querySelector('.m-skip');
  let p = 0, down = false, done = false;
  const finish = () => {
    if (done) return; done = true;
    set(sessionStorage, 'm-accepted', '1');
    document.documentElement.style.overflow = '';
    gust = 9; box.classList.add('out');
    setTimeout(() => box.remove(), calm ? 0 : 1150);
  };
  const charge = () => {
    if (done) return;
    p = Math.max(0, Math.min(1, p + (down ? 0.014 : -0.03)));
    hold.style.setProperty('--p', p); gust = p * 7;
    if (p >= 1) return finish();
    if (down || p > 0) requestAnimationFrame(charge);
  };
  const press = () => { if (calm) return finish(); if (!down) { down = true; charge(); } };
  const release = () => { down = false; };
  hold.onpointerdown = press;
  ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach(n => hold.addEventListener(n, release));
  hold.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); press(); } };
  hold.onkeyup = release;
  hold.onclick = e => { if (e.detail === 0) finish(); };
  skip.onclick = finish;
  box.onkeydown = e => {
    if (e.key === 'Escape') finish();
    if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === hold ? skip : hold).focus(); }
  };
  hold.focus();
}

/* diário de missão */
const goals = [
  ['fichas', 'Apresente-se', 'Abra sua ficha de personagem'],
  ['mapa', 'Leia o território', 'Estude o mapa da ilha'],
  ['bases', 'Garanta o abrigo', 'Verifique bases e suprimentos'],
  ['comunicacoes', 'Faça contato', 'Abra as comunicações'],
  ['pesquisa', 'Sob o gelo', 'Procure o projeto Opium Bird']
];
function journal() {
  const fab = el('button', 'm-fab'), log = el('aside', 'm-log');
  log.hidden = true; log.setAttribute('aria-label', 'Diário de missão');
  fab.setAttribute('aria-expanded', 'false');
  document.body.append(log, fab);
  const toggle = open => { log.hidden = !open; fab.setAttribute('aria-expanded', open); };
  fab.onclick = () => toggle(log.hidden);
  addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });
  log.onclick = e => {
    const to = e.target.closest('button')?.dataset.to;
    if (!to) return;
    toggle(false);
    const link = document.querySelector(`.sidebar a[href="${BASE}${to}"]`);
    link ? link.click() : location.assign(BASE + to);
  };
  return () => {
    let seen; try { seen = JSON.parse(get(localStorage, 'm-seen')) || []; } catch { seen = []; }
    const here = location.pathname.replace(BASE, '').replace(/\/$/, '');
    if (goals.some(g => g[0] === here) && !seen.includes(here)) { seen.push(here); set(localStorage, 'm-seen', JSON.stringify(seen)); }
    const n = goals.filter(g => seen.includes(g[0])).length;
    fab.style.setProperty('--p', n / goals.length);
    fab.innerHTML = `<i aria-hidden="true"></i>Missão ${n}/${goals.length}`;
    log.innerHTML = `<h3>Diário de missão</h3><p>${n === goals.length ? 'Reconhecimento concluído. A ilha está esperando.' : 'Complete o reconhecimento da estação.'}</p><ol>` +
      goals.map(g => `<li class="${seen.includes(g[0]) ? 'done' : ''}"><button data-to="${g[0]}">${g[1]}<small>${g[2]}${seen.includes(g[0]) ? ' (feito)' : ''}</small></button></li>`).join('') + '</ol>';
  };
}

/* intercepta o clique ANTES da troca, para linha e tela andarem juntas */
let replay = false, busy = false;
addEventListener('click', e => {
  const a = e.target.closest?.('a[href^="' + BASE + '"]');
  if (!a || replay || calm || !document.startViewTransition || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const target = a.getAttribute('href').replace(BASE, '').replace(/\/$/, '');
  const now = location.pathname.replace(BASE, '').replace(/\/$/, '');
  if (target === (now === 'inicio' ? '' : now)) return;
  e.preventDefault(); e.stopPropagation();
  if (busy) return;
  busy = true;
  const root = document.documentElement, area = document.querySelector('.workspace');
  scrollTo(0, 0);
  const r = area.getBoundingClientRect();
  root.style.setProperty('--from', r.left + 'px');
  root.style.setProperty('--to', r.right + 'px');
  root.classList.add('m-moving');
  const line = el('div', 'm-line');
  const t = document.startViewTransition(() => new Promise(done => {
    let timer;
    const end = () => { watch.disconnect(); clearTimeout(timer); clearTimeout(limit); done(); };
    const watch = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(end, 80); });
    watch.observe(area, { childList: true, subtree: true, attributes: true });
    const limit = setTimeout(end, 900);
    root.classList.add('m-arrived');
    document.body.append(line);
    replay = true; a.click(); replay = false;
  }));
  t.finished.finally(() => { line.remove(); root.classList.remove('m-moving'); busy = false; });
}, true);

intro();
addEventListener('load', () => setTimeout(() => {
  const canvas = el('canvas', 'm-snow');
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  snow(canvas, innerWidth < 700 ? 45 : 110);
  const update = journal();
  let path;
  const sync = () => {
    document.querySelectorAll('.quick-card:not([data-tilt])').forEach(n => n.dataset.tilt = '');
    if (path === location.pathname) return;
    path = location.pathname; update();
  };
  sync();
  new MutationObserver(sync).observe(document.body, { childList: true, subtree: true });
  addEventListener('popstate', () => setTimeout(sync, 50));
  if (calm) return;
  addEventListener('pointermove', e => {
    wind = (e.clientX / innerWidth - 0.5) * 1.6;
    const t = e.target.closest?.('[data-tilt], .expedition-banner');
    if (!t) return;
    const r = t.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    t.style.setProperty('--x', x * 100 + '%'); t.style.setProperty('--y', y * 100 + '%');
    if (t.hasAttribute('data-tilt')) {
      t.style.setProperty('--rx', (0.5 - y) * 8 + 'deg'); t.style.setProperty('--ry', (x - 0.5) * 8 + 'deg');
    } else {
      t.style.setProperty('--px', (0.5 - x) * 18 + 'px'); t.style.setProperty('--py', (0.5 - y) * 12 + 'px');
    }
  }, { passive: true });
  document.addEventListener('pointerout', e => {
    const t = e.target.closest?.('[data-tilt]');
    if (t && !t.contains(e.relatedTarget)) { t.style.setProperty('--rx', '0deg'); t.style.setProperty('--ry', '0deg'); }
  });
}, 200));
})();
