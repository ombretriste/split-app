'use strict';

// Versión de la app (se ve en la pantalla de inicio). Arreglos y ajustes: 0.1.x; novedades: 0.x.0.
const APP_VERSION = '0.2.0';
// Uso de la app en Vercel Analytics: es una sola página, así que cada función se cuenta como una
// página virtual. Solo se envía el nombre de la función, nunca nombres de archivo ni contenido.
const track = (path) => { try { window.va?.('pageview', { path }); } catch (_) { /* sin analítica */ } };
const trackLabel = (label) => track(`/${label.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`);
const DISPLAY_KEY = 'split:display';
const INSTALL_HINT_KEY = 'split:installHint';
const PDFJS_SRC = 'vendor/pdf.min.js'; // pdf.js 3.11.174 (Apache 2.0): solo para las miniaturas
const PDFJS_WORKER = 'vendor/pdf.worker.min.js';
const BLOCK_COLORS = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#c084fc', '#f472b6', '#2dd4bf', '#fb923c'];

const ICONS = {
  open: '<path d="M3.5 18V7a1.5 1.5 0 0 1 1.5-1.5h4l2 2.5h6.5A1.5 1.5 0 0 1 19 9.5V11"/><path d="M3.5 18l2.5-7h15l-2.5 7.5h-14z"/>',
  cut: '<circle cx="6.5" cy="6.5" r="2.5"/><circle cx="6.5" cy="17.5" r="2.5"/><path d="M8.6 8l11.4 9M8.6 16L20 7"/>',
  join: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  pages: '<rect x="4" y="3.5" width="7" height="9" rx="1"/><rect x="13" y="3.5" width="7" height="9" rx="1"/><rect x="4" y="14.5" width="7" height="6" rx="1"/><rect x="13" y="14.5" width="7" height="6" rx="1"/>',
  every: '<path d="M4 6h16M4 12h16M4 18h16"/><path d="M2 9h3M2 15h3" stroke-dasharray="1 2"/>',
  reset: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4h4"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M4 4l16 16"/><path d="M9.9 5.8A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-3.1 3.8M6.3 7.3A16 16 0 0 0 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4-.9"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.9 1.2-1.8-.5-1-.1-2.2 1.1-2.2H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r=".6" fill="currentColor"/>',
  save: '<path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5"/><path d="M4.5 16v2.5A1.5 1.5 0 0 0 6 20h12a1.5 1.5 0 0 0 1.5-1.5V16"/>',
  zip: '<path d="M7 3.5h7l4.5 4.5v12.5H7a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 7 3.5z"/><path d="M11 3.5v2h1.5v2H11v2h1.5v2H11v2.5"/>',
  file: '<path d="M7 3.5h7l4.5 4.5v12.5H7a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 7 3.5z"/><path d="M14 3.5V8h4.5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.9.7c0 1.7-2.5 2.2-2.5 3.8"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>',
  chevron: '<path d="M9 5l7 7-7 7"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
};
const icon = (name, size = 22) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

// Logo de SplitCTRL (by OmT Finance), como UnderCTRL 2.0: una hoja blanca partida en dos por una línea de
// corte sobre un cuadrado redondeado con degradado carmín. En la entrada el cuadrado aparece, se dibujan
// las dos mitades, salta la línea de corte y un brillo lo recorre (clases lg-*, animadas solo dentro de
// .splash). Cada logo lleva sus propios id (puede haber varios en la página).
let logoCount = 0;
function logoSVG(size) {
  const n = logoCount++;
  return `
    <svg class="logo-mark" viewBox="0 0 120 120" width="${size}" height="${size}" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <defs>
        <linearGradient id="spl-bg${n}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#7f1d1d"/><stop offset=".55" stop-color="#dc2626"/><stop offset="1" stop-color="#f87171"/>
        </linearGradient>
        <linearGradient id="spl-gl${n}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="spl-sh${n}" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
        </linearGradient>
        <clipPath id="spl-cl${n}"><rect width="120" height="120" rx="26.9"/></clipPath>
      </defs>
      <g class="lg-tile">
        <rect width="120" height="120" rx="26.9" fill="url(#spl-bg${n})"/>
        <rect width="120" height="120" rx="26.9" fill="url(#spl-gl${n})"/>
      </g>
      <g clip-path="url(#spl-cl${n})"><rect class="lg-shine" x="-50" y="-10" width="34" height="140" fill="url(#spl-sh${n})"/></g>
      ${LOGO_EMBLEM}
    </svg>`;
}
// Mismas coordenadas en icons/icon.svg (rejilla de 120)
const LOGO_EMBLEM = `
      <g transform="translate(6 6) scale(.9)">
      <path class="lg-doc" pathLength="1" d="M51 25H34a6 6 0 0 0-6 6v58a6 6 0 0 0 6 6h17z" stroke="#fff" stroke-width="6"/>
      <path class="lg-fold" pathLength="1" d="M69 31h12l11 11v47a6 6 0 0 1-6 6H69zM81 31v11h11" stroke="#fff" stroke-width="6"/>
      <path class="lg-lines" d="M37 46h6M37 58h6M37 70h4M77 60h7M77 72h7" stroke="#fff" stroke-width="4.5" opacity=".85"/>
      <path class="lg-dot" d="M60 18v84" stroke="#fff" stroke-width="4" stroke-dasharray="6 7"/>
      </g>`;
document.querySelectorAll('[data-logo]').forEach((el) => { el.innerHTML = logoSVG(Number(el.dataset.logo)); });
document.getElementById('app-version').textContent = `Versión ${APP_VERSION}`;

// ---------- Utilidades ----------

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const load = (key, fallback) => { try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch (_) { return fallback; } };
const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) { /* sin almacenamiento */ } };
const isTouch = matchMedia('(pointer: coarse)').matches;
const fmtSize = (n) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB`);
// Los caracteres que no valen en nombres de archivo pasan a guion («2026: ventas/costes» → «2026 - ventas-costes»)
const cleanName = (s) => s.replace(/[\u0000-\u001f]/g, '').replace(/\s*:\s*/g, ' - ').replace(/[\\/*?"<>|]/g, '-').replace(/\s+/g, ' ').trim().replace(/\.pdf$/i, '').slice(0, 120);
const loadScript = (src) => new Promise((resolve, reject) => {
  const el = document.createElement('script');
  el.src = src;
  el.onload = resolve;
  el.onerror = reject;
  document.head.append(el);
});
// isEvalSupported: false en getDocument: la política de seguridad (CSP) no permite eval
async function loadPdfjs() {
  if (!window.pdfjsLib) await loadScript(PDFJS_SRC);
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
  return window.pdfjsLib;
}

// ---------- Estado: el PDF abierto y cómo se divide ----------
// cuts: páginas (desde 0) donde empieza un bloque nuevo. names/off: por página de inicio de bloque,
// así cortar en otro sitio no borra los nombres ya puestos.

let S = null;
const view = $('view');

function blocks() {
  const starts = [0, ...[...S.cuts].sort((a, b) => a - b)];
  return starts.map((start, i) => {
    const end = (starts[i + 1] ?? S.count) - 1;
    const range = start === end ? `pág. ${start + 1}` : `págs. ${start + 1}-${end + 1}`;
    return { i, start, end, range, def: `${S.base} - ${range}`, name: S.names.get(start) || '', off: S.off.has(start) };
  });
}
const activeBlocks = () => blocks().filter((b) => !b.off);
const blockName = (b) => cleanName(b.name) || cleanName(b.def) || `Parte ${b.i + 1}`;

// ---------- Inicio ----------

function renderHome() {
  closeThumbs();
  S = null;
  document.body.classList.remove('splitting');
  $('brand').hidden = false;
  $('back-btn').hidden = true;
  $('file-title').hidden = true;
  view.innerHTML = `
    <section class="home-hero">
      <h1>Divide tus PDF</h1>
      <p>Separa un PDF en varios archivos, por páginas o por bloques, y ponle nombre a cada uno.</p>
    </section>
    <button class="drop card" id="drop" type="button">
      <span class="drop-icon">${logoSVG(64)}</span>
      <b>Abrir PDF</b>
      <small>${isTouch ? 'Elige un PDF de tus archivos' : 'Elige un PDF o arrástralo aquí'}</small>
    </button>
    <ol class="how">
      <li><span>1</span><p>Abre el PDF y verás todas sus páginas.</p></li>
      <li><span>2</span><p>Toca ${icon('cut', 16)} entre dos páginas para cortar ahí, o divide en una página por archivo.</p></li>
      <li><span>3</span><p>Pon nombre a cada parte y crea los archivos.</p></li>
    </ol>
    <p class="home-note">El PDF no sale de tu dispositivo: todo se hace aquí, sin subir nada.</p>`;
  $('drop').addEventListener('click', () => $('file-open').click());
}

$('file-open').addEventListener('change', (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (file) openFile(file);
});

// Arrastrar un PDF a la ventana (ordenador)
document.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); document.body.classList.add('dragging'); } });
document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('dragging'); });
document.addEventListener('drop', (e) => {
  e.preventDefault();
  document.body.classList.remove('dragging');
  const file = [...(e.dataTransfer?.files || [])].find((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
  if (file) openFile(file);
  else if (e.dataTransfer?.files?.length) toast('Solo se pueden abrir archivos PDF', { warn: true });
});

async function openFile(file) {
  track('/abrir');
  toast('Abriendo…', { stay: true });
  let bytes;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
    if (!/%PDF-/.test(String.fromCharCode(...bytes.subarray(0, 1024)))) throw new Error('no-pdf');
  } catch (_) { toast('Ese archivo no es un PDF', { warn: true }); return; }

  // pdf.js para ver las páginas; PdfSplit para copiarlas sin perder nada
  let pdf;
  try {
    pdf = await openWithPdfjs(bytes, file.name);
  } catch (err) {
    if (err?.name === 'cancel') { $('toast').hidden = true; return; }
    toast('No se puede abrir este PDF. ¿Está dañado?', { warn: true });
    return;
  }
  let doc = null;
  try {
    doc = await PdfSplit.open(bytes);
    if (doc.pages.length !== pdf.numPages) doc = null;
  } catch (_) { doc = null; }

  closeThumbs();
  S = {
    file, bytes, pdf, doc,
    base: cleanName(file.name) || 'Documento',
    count: pdf.numPages,
    cuts: new Set(), names: new Map(), off: new Set(),
    thumbs: new Map(), // página -> <canvas>
  };
  $('toast').hidden = true;
  if (S.count === 1) toast('Este PDF solo tiene una página', { warn: true });
  else if (!doc) toast('Este PDF se copiará como imagen: el texto no se podrá seleccionar', { warn: true });
  renderSplit();
}

// Pide la contraseña si el PDF la tiene
async function openWithPdfjs(bytes, name) {
  const lib = await loadPdfjs();
  let password;
  for (;;) {
    try {
      return await lib.getDocument({ data: bytes.slice(), password, isEvalSupported: false }).promise;
    } catch (err) {
      if (err?.name !== 'PasswordException') throw err;
      $('toast').hidden = true;
      password = await askPassword(name, err.code === lib.PasswordResponses.INCORRECT_PASSWORD);
    }
  }
}
function askPassword(name, wrong) {
  return new Promise((resolve, reject) => {
    const back = newSheet(true);
    back.innerHTML = `
      <form class="sheet" role="dialog" aria-modal="true" aria-label="PDF protegido">
        <span class="install-logo accent">${icon('lock', 40)}</span>
        <h2 class="sheet-title">PDF protegido</h2>
        <p class="small muted">${wrong ? 'La contraseña no es correcta. Prueba otra vez.' : `«${esc(name)}» necesita contraseña para abrirse.`}</p>
        <label class="field"><span>Contraseña</span><input id="pw" type="password" autocomplete="off" required /></label>
        <div class="sheet-actions">
          <button class="ghost-btn" type="button" data-close>Cancelar</button>
          <button class="done-btn" type="submit">Abrir</button>
        </div>
      </form>`;
    const input = back.querySelector('#pw');
    setTimeout(() => input.focus(), 50);
    const cancel = () => { closeSheet(); reject(Object.assign(new Error('cancel'), { name: 'cancel' })); };
    back.querySelector('[data-close]').addEventListener('click', cancel);
    back.addEventListener('click', (e) => { if (e.target === back) cancel(); });
    back.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); const v = input.value; closeSheet(); resolve(v); });
  });
}

// ---------- Dividir ----------

function renderSplit() {
  document.body.classList.add('splitting');
  $('brand').hidden = true;
  $('back-btn').hidden = false;
  const title = $('file-title');
  title.hidden = false;
  title.textContent = S.file.name;
  title.title = S.file.name;

  const list = blocks();
  const active = list.filter((b) => !b.off);
  const scrollY = window.scrollY;
  view.innerHTML = `
    <section class="summary card">
      <p><b>${S.count}</b> ${S.count === 1 ? 'página' : 'páginas'} · ${fmtSize(S.bytes.length)}</p>
      <div class="quick">
        <button class="chip" type="button" data-quick="each">${icon('pages', 16)} Una por página</button>
        <button class="chip" type="button" data-quick="every">${icon('every', 16)} Cada…</button>
        ${S.cuts.size ? `<button class="chip" type="button" data-quick="reset">${icon('reset', 16)} Sin cortes</button>` : ''}
      </div>
    </section>
    <p class="hint">${S.count > 1 ? `Toca ${icon('cut', 15)} entre dos páginas para cortar ahí. Toca una página para verla en grande.` : 'Toca la página para verla en grande.'}</p>
    ${list.map((b) => blockHTML(b)).join('')}
    <div class="act-bar">
      <button class="primary-btn" id="create" type="button" ${active.length ? '' : 'disabled'}>
        ${icon('save', 20)} ${active.length ? `Crear ${active.length} ${active.length === 1 ? 'archivo' : 'archivos'}` : 'Ninguna parte incluida'}
      </button>
    </div>`;
  window.scrollTo(0, scrollY);

  view.querySelectorAll('[data-quick]').forEach((b) => b.addEventListener('click', () => quick(b.dataset.quick)));
  view.querySelectorAll('[data-cut]').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation();
    const p = +b.dataset.cut;
    S.cuts.add(p);
    track('/cortar');
    renderSplit();
  }));
  view.querySelectorAll('[data-join]').forEach((b) => b.addEventListener('click', () => {
    const p = +b.dataset.join;
    S.cuts.delete(p);
    S.names.delete(p);
    S.off.delete(p);
    renderSplit();
  }));
  view.querySelectorAll('[data-off]').forEach((b) => b.addEventListener('click', () => {
    const p = +b.dataset.off;
    if (S.off.has(p)) S.off.delete(p); else S.off.add(p);
    renderSplit();
  }));
  view.querySelectorAll('[data-name]').forEach((inp) => {
    inp.addEventListener('input', () => { S.names.set(+inp.dataset.name, inp.value); });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') inp.blur(); });
  });
  view.querySelectorAll('[data-page]').forEach((t) => t.addEventListener('click', () => openPreview(+t.dataset.page)));
  $('create').addEventListener('click', openCreateSheet);
  watchThumbs();
}

function blockHTML(b) {
  const color = BLOCK_COLORS[b.i % BLOCK_COLORS.length];
  const pages = [];
  for (let p = b.start; p <= b.end; p++) {
    pages.push(`
      <div class="pg-wrap">
        ${p > b.start ? `<button class="cut-btn" type="button" data-cut="${p}" aria-label="Cortar antes de la página ${p + 1}" title="Cortar aquí">${icon('cut', 15)}</button>` : ''}
        <button class="pg" type="button" data-page="${p}" aria-label="Página ${p + 1}">
          <span class="pg-img" data-thumb="${p}"></span>
          <small>${p + 1}</small>
        </button>
      </div>`);
  }
  return `
    <section class="block card${b.off ? ' off' : ''}" style="--bc:${color}">
      <header class="block-head">
        <span class="block-num">${b.i + 1}</span>
        <label class="block-name">
          <input data-name="${b.start}" value="${esc(b.name)}" placeholder="${esc(b.def)}" maxlength="120" aria-label="Nombre del archivo ${b.i + 1}" autocomplete="off" enterkeyhint="done" ${b.off ? 'disabled' : ''} />
          <small>${b.range}${b.off ? ' · no se creará' : ''}</small>
        </label>
        ${b.i > 0 ? `<button class="mini-btn" type="button" data-join="${b.start}" aria-label="Unir con la parte anterior" title="Unir con la anterior">${icon('join', 18)}</button>` : ''}
        <button class="mini-btn" type="button" data-off="${b.start}" aria-label="${b.off ? 'Incluir esta parte' : 'No crear esta parte'}" title="${b.off ? 'Incluir' : 'No crear'}" aria-pressed="${!b.off}">${icon(b.off ? 'eyeOff' : 'eye', 18)}</button>
      </header>
      <div class="pg-grid">${pages.join('')}</div>
    </section>`;
}

function quick(kind) {
  track(`/${kind === 'each' ? 'una-por-pagina' : kind === 'every' ? 'cada' : 'sin-cortes'}`);
  if (kind === 'each') {
    S.cuts = new Set(Array.from({ length: S.count - 1 }, (_, i) => i + 1));
    renderSplit();
  } else if (kind === 'reset') {
    S.cuts = new Set();
    S.names = new Map([...S.names].filter(([k]) => k === 0));
    S.off = new Set();
    renderSplit();
  } else openEverySheet();
}

function openEverySheet() {
  const back = newSheet(true);
  let n = Math.min(2, S.count);
  const draw = () => {
    const parts = Math.ceil(S.count / n);
    back.innerHTML = `
      <div class="sheet" role="dialog" aria-modal="true" aria-label="Dividir cada N páginas">
        <h2 class="sheet-title">Dividir cada…</h2>
        <div class="stepper">
          <button type="button" class="icon-btn" data-step="-1" aria-label="Menos" ${n <= 1 ? 'disabled' : ''}>−</button>
          <span><b>${n}</b> ${n === 1 ? 'página' : 'páginas'}</span>
          <button type="button" class="icon-btn" data-step="1" aria-label="Más" ${n >= S.count ? 'disabled' : ''}>+</button>
        </div>
        <p class="small muted">Salen ${parts} ${parts === 1 ? 'archivo' : 'archivos'}${S.count % n && parts > 1 ? `; el último, con ${S.count % n} ${S.count % n === 1 ? 'página' : 'páginas'}` : ''}.</p>
        <div class="sheet-actions">
          <button class="ghost-btn" type="button" data-close>Cancelar</button>
          <button class="done-btn" type="button" id="every-ok">Dividir</button>
        </div>
      </div>`;
    back.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => { n = Math.max(1, Math.min(S.count, n + +b.dataset.step)); draw(); }));
    back.querySelector('[data-close]').addEventListener('click', closeSheet);
    back.querySelector('#every-ok').addEventListener('click', () => {
      S.cuts = new Set();
      for (let p = n; p < S.count; p += n) S.cuts.add(p);
      closeSheet();
      renderSplit();
    });
  };
  draw();
}

// ---------- Miniaturas: se dibujan al verse, una a una ----------

let thumbObserver = null;
let thumbQueue = [];
let thumbBusy = false;
let thumbGen = 0;
function closeThumbs() {
  thumbObserver?.disconnect();
  thumbObserver = null;
  thumbQueue = [];
  thumbGen++;
}
function watchThumbs() {
  thumbObserver?.disconnect();
  thumbObserver = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      thumbObserver.unobserve(e.target);
      const p = +e.target.dataset.thumb;
      if (S.thumbs.has(p)) e.target.replaceChildren(S.thumbs.get(p));
      else if (!thumbQueue.includes(p)) thumbQueue.push(p);
    }
    pumpThumbs();
  }, { rootMargin: '400px 0px' });
  view.querySelectorAll('[data-thumb]').forEach((el) => {
    const p = +el.dataset.thumb;
    if (S.thumbs.has(p)) el.replaceChildren(S.thumbs.get(p));
    else thumbObserver.observe(el);
  });
}
async function renderPage(p, width) {
  const page = await S.pdf.getPage(p + 1);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: width / base.width });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport }).promise;
  return { canvas, base };
}
async function pumpThumbs() {
  if (thumbBusy) return;
  thumbBusy = true;
  const gen = thumbGen;
  while (thumbQueue.length && gen === thumbGen) {
    const p = thumbQueue.shift();
    try {
      const { canvas } = await renderPage(p, 132 * Math.min(window.devicePixelRatio || 1, 2));
      if (gen !== thumbGen) break;
      S.thumbs.set(p, canvas);
      document.querySelector(`[data-thumb="${p}"]`)?.replaceChildren(canvas);
    } catch (_) { /* página ilegible: se queda en blanco */ }
  }
  thumbBusy = false;
  if (thumbQueue.length && gen !== thumbGen) pumpThumbs();
}

// Vista grande de una página
async function openPreview(p) {
  const back = newSheet(true);
  back.classList.add('preview');
  const inBlock = blocks().find((b) => p >= b.start && p <= b.end);
  const canCut = p > inBlock.start;
  back.innerHTML = `
    <div class="sheet" role="dialog" aria-modal="true" aria-label="Página ${p + 1}">
      <div class="pv-img"><span class="pv-wait">Cargando…</span></div>
      <p class="small muted">Página ${p + 1} de ${S.count} · parte ${inBlock.i + 1}</p>
      <div class="sheet-actions">
        ${canCut ? `<button class="ghost-btn" type="button" id="pv-cut">${icon('cut', 16)} Cortar antes</button>` : ''}
        <button class="done-btn" type="button" data-close>Cerrar</button>
      </div>
    </div>`;
  back.querySelector('[data-close]').addEventListener('click', closeSheet);
  back.querySelector('#pv-cut')?.addEventListener('click', () => { S.cuts.add(p); closeSheet(); renderSplit(); });
  try {
    const box = back.querySelector('.pv-img');
    const { canvas } = await renderPage(p, Math.min(box.clientWidth || 360, 700) * Math.min(window.devicePixelRatio || 1, 2));
    box.replaceChildren(canvas);
  } catch (_) {
    back.querySelector('.pv-wait').textContent = 'No se puede mostrar esta página';
  }
}

// ---------- Crear los archivos ----------

function uniqueNames(list) {
  const seen = new Map();
  return list.map((b) => {
    const base = blockName(b);
    const key = base.toLowerCase();
    const k = (seen.get(key) || 0) + 1;
    seen.set(key, k);
    return `${base}${k > 1 ? ` (${k})` : ''}.pdf`;
  });
}

function openCreateSheet() {
  document.activeElement?.blur?.();
  const list = activeBlocks();
  const names = uniqueNames(list);
  const canShare = isTouch && !!navigator.canShare;
  const back = newSheet();
  back.innerHTML = `
    <div class="sheet" role="dialog" aria-modal="true" aria-label="Crear archivos">
      <h2 class="sheet-title">Crear ${list.length} ${list.length === 1 ? 'archivo' : 'archivos'}</h2>
      <ul class="out-list">
        ${list.map((b, i) => `<li style="--bc:${BLOCK_COLORS[b.i % BLOCK_COLORS.length]}"><span class="block-num">${b.i + 1}</span><span><b>${esc(names[i])}</b><small>${b.range}</small></span></li>`).join('')}
      </ul>
      <div class="fmt-list">
        <button class="fmt" type="button" data-out="files">${icon('file', 22)}<span><b>${canShare ? 'Guardar o compartir' : list.length === 1 ? 'Descargar' : 'Descargar por separado'}</b><small>${canShare ? 'En Archivos, por correo, WhatsApp…' : list.length === 1 ? 'Un PDF' : `${list.length} PDF sueltos`}</small></span></button>
        ${list.length > 1 ? `<button class="fmt" type="button" data-out="zip">${icon('zip', 22)}<span><b>Todo en un .zip</b><small>Un solo archivo con los ${list.length} PDF</small></span></button>` : ''}
      </div>
      <div class="sheet-actions"><button class="ghost-btn" type="button" data-close>Cerrar</button></div>
    </div>`;
  back.querySelector('[data-close]').addEventListener('click', closeSheet);
  back.querySelectorAll('[data-out]').forEach((b) => b.addEventListener('click', () => {
    back.querySelectorAll('button').forEach((x) => { x.disabled = true; });
    createFiles(list, names, b.dataset.out).finally(() => { back.querySelectorAll('button').forEach((x) => { x.disabled = false; }); });
  }));
}

let rasterWarned = false;
async function buildPdf(b, name) {
  const pages = [];
  for (let p = b.start; p <= b.end; p++) pages.push(p);
  const title = name.replace(/\.pdf$/i, '');
  if (S.doc) {
    try { return S.doc.extract(pages, title); } catch (err) {
      if (err.code !== 'encrypted') console.warn(err);
      if (!rasterWarned) { rasterWarned = true; toast('Este PDF está protegido: se copia como imagen', { warn: true }); }
    }
  }
  return rasterPdf(pages, title);
}
// Copia de cada página como imagen (≈150 ppp), para los PDF que no se pueden copiar tal cual
async function rasterPdf(pages, title) {
  const out = [];
  for (const p of pages) {
    const page = await S.pdf.getPage(p + 1);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(150 / 72, 2600 / Math.max(base.width, base.height));
    const { canvas } = await renderPage(p, base.width * scale);
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.88));
    out.push({ width: base.width, height: base.height, px: canvas.width, py: canvas.height, jpeg: new Uint8Array(await blob.arrayBuffer()) });
    canvas.width = canvas.height = 0;
  }
  return PdfSplit.imagesToPdf(out, title);
}

async function createFiles(list, names, mode) {
  track(`/crear/${mode === 'zip' ? 'zip' : 'archivos'}`);
  const files = [];
  try {
    for (let i = 0; i < list.length; i++) {
      toast(`Creando ${i + 1} de ${list.length}…`, { stay: true });
      files.push({ name: names[i], data: await buildPdf(list[i], names[i]) });
    }
  } catch (err) {
    console.warn(err);
    toast('No se han podido crear los archivos', { warn: true });
    return;
  }
  if (mode === 'zip') {
    await deliver([new File(zipStore(files), `${S.base}.zip`, { type: 'application/zip' })]);
  } else {
    await deliver(files.map((f) => new File([f.data], f.name, { type: 'application/pdf' })));
  }
}

async function deliver(files) {
  if (isTouch && navigator.canShare?.({ files })) { // en móvil, abre «Guardar en Archivos» y compañía
    $('toast').hidden = true;
    try { await navigator.share({ files }); closeSheet(); toast(files.length === 1 ? 'Listo' : `Listos ${files.length} archivos`); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  for (const [i, file] of files.entries()) {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    if (i < files.length - 1) await new Promise((r) => setTimeout(r, 350)); // los navegadores frenan descargas seguidas
  }
  closeSheet();
  toast(files.length === 1 ? `Guardado: ${files[0].name}` : `Descargados ${files.length} archivos`);
}

// Zip sin compresión (los PDF ya van comprimidos), con nombres en UTF-8
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function zipStore(files) {
  const parts = [];
  const central = [];
  let offset = 0;
  const now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  for (const { name, data } of files) {
    const nameBytes = new TextEncoder().encode(name);
    const crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true);
    h.setUint16(10, time, true); h.setUint16(12, date, true);
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nameBytes.length, true);
    parts.push(h.buffer, nameBytes, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint16(12, time, true); c.setUint16(14, date, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nameBytes.length, true);
    c.setUint32(42, offset, true);
    central.push(c.buffer, nameBytes);
    offset += 30 + nameBytes.length + data.length;
  }
  const size = central.reduce((n, p) => n + p.byteLength, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, size, true); end.setUint32(16, offset, true);
  return [...parts, ...central, end.buffer];
}

// ---------- Hojas ----------

function closeSheet() {
  document.querySelector('.sheet-backdrop')?.remove();
}
function newSheet(center = false) {
  closeSheet();
  const back = document.createElement('div');
  back.className = `sheet-backdrop${center ? ' center' : ''}`;
  document.body.append(back);
  back.addEventListener('click', (e) => { if (e.target === back) closeSheet(); });
  return back;
}

// ---------- Menú ⋯ ----------

const HOME_MENU = [
  { label: 'Abrir PDF', icon: 'open', run: () => $('file-open').click() },
];
const SPLIT_MENU = [
  { label: 'Abrir otro PDF', icon: 'open', run: () => $('file-open').click() },
  { label: 'Una página por archivo', icon: 'pages', run: () => quick('each') },
  { label: 'Dividir cada…', icon: 'every', run: () => quick('every') },
  { label: 'Quitar los cortes', icon: 'reset', run: () => quick('reset') },
];
const COMMON_MENU = [
  { label: 'Opciones de visualización', icon: 'palette', run: () => openDisplaySheet() },
  { label: 'Instrucciones de uso', icon: 'help', run: () => openHelpSheet() },
  { label: 'Información', icon: 'info', run: () => openInfoSheet() },
];

function openMenu() {
  const menu = $('menu');
  const items = [...(S ? SPLIT_MENU.filter((m) => S.count > 1 || m.icon === 'open') : HOME_MENU), ...COMMON_MENU];
  menu.innerHTML = items.map((m, i) =>
    `<button class="menu-item" role="menuitem" data-i="${i}">${icon(m.icon, 20)}<span>${m.label}</span></button>`).join('');
  menu.querySelectorAll('.menu-item').forEach((b) => b.addEventListener('click', () => {
    closeMenu();
    trackLabel(items[b.dataset.i].label);
    items[b.dataset.i].run();
  }));
  const r = $('menu-btn').getBoundingClientRect();
  menu.style.top = `${r.bottom + 6}px`;
  menu.style.right = `${Math.max(8, window.innerWidth - r.right)}px`;
  menu.hidden = false;
  $('menu-btn').setAttribute('aria-expanded', 'true');
}
function closeMenu() {
  $('menu').hidden = true;
  $('menu-btn').setAttribute('aria-expanded', 'false');
}
$('menu-btn').addEventListener('click', (e) => {
  e.stopPropagation();
  if ($('menu').hidden) openMenu();
  else closeMenu();
});
document.addEventListener('click', (e) => {
  if (!$('menu').hidden && !e.target.closest('#menu')) closeMenu();
});
window.addEventListener('resize', closeMenu);
$('back-btn').addEventListener('click', () => { S?.pdf?.destroy?.(); renderHome(); window.scrollTo(0, 0); });

function openInfoSheet() {
  const back = newSheet(true);
  back.innerHTML = `
    <div class="sheet" role="dialog" aria-modal="true" aria-label="Información">
      <span class="install-logo">${logoSVG(56)}</span>
      <h2 class="sheet-title">SplitCTRL</h2>
      <p class="small muted">Versión ${APP_VERSION} · by OmT Finance</p>
      <p class="small">Divide un PDF en varios archivos: corta entre las páginas que quieras, en una página por archivo o cada cierto número de páginas, y pon nombre a cada parte. Las páginas se copian tal cual, sin perder calidad y con el texto seleccionable.</p>
      <p class="small muted">Todo se hace en este dispositivo: el PDF no se sube a ningún sitio y la app no guarda ninguna copia.</p>
      <div class="sheet-actions"><button type="button" class="done-btn" data-close>Cerrar</button></div>
    </div>`;
  back.querySelector('[data-close]').addEventListener('click', closeSheet);
}

// ---------- Instrucciones de uso (menú ⋯) ----------
// Textos fijos. Cada apartado se abre y se cierra tocándolo; los abiertos se recuerdan mientras la app esté abierta.
const HELP = [
  { icon: 'info', title: 'Primeros pasos', items: [
    '<b>Instálala en el móvil</b> para abrirla como una app más: en el iPhone o iPad, desde Safari, botón Compartir › <b>Añadir a pantalla de inicio</b>; en Android, desde Chrome, menú de los tres puntos › <b>Instalar aplicación</b>.',
    'Pulsa <b>Abrir PDF</b> y elige el archivo. En el ordenador también puedes <b>arrastrarlo</b> a la ventana.',
    'Si el PDF tiene contraseña, la app te la pide para abrirlo.',
    'Todo se hace <b>en este dispositivo</b>: el PDF no se sube a ningún sitio y la app no guarda copias.',
  ] },
  { icon: 'cut', title: 'Dividir', items: [
    'Verás todas las páginas en miniatura. Toca las <b>tijeras</b> entre dos páginas para cortar ahí: lo que va detrás pasa a ser una parte nueva.',
    'Para dividir de golpe: <b>Una por página</b> (cada página, un archivo) o <b>Cada…</b> (cada 2, 3… páginas).',
    'Con el botón de <b>unir</b> de una parte la juntas con la anterior; <b>Sin cortes</b> lo deja todo como al principio.',
    'Toca una página para <b>verla en grande</b>; desde ahí también puedes cortar antes de ella.',
  ] },
  { icon: 'file', title: 'Nombres', items: [
    'Cada parte tiene su casilla de nombre. Si la dejas vacía, se llama como el PDF con sus páginas (<b>«Informe - págs. 1-3»</b>).',
    'Los caracteres que no valen en un nombre de archivo (como / o :) se cambian por guiones.',
    'Con el <b>ojo</b> dejas una parte fuera: no se crea su archivo.',
  ] },
  { icon: 'save', title: 'Crear los archivos', items: [
    'Pulsa <b>Crear archivos</b>. En el móvil se abre el menú de compartir: <b>Guardar en Archivos</b>, correo, WhatsApp…',
    'En el ordenador se descargan <b>por separado</b> o <b>todo en un .zip</b>.',
    'Las páginas se copian tal cual: misma calidad y el texto se puede seleccionar. Si el PDF está protegido de una forma que no se puede copiar, se copian como imagen y la app lo avisa.',
  ] },
];
const helpOpen = new Set();
function openHelpSheet() {
  const back = newSheet();
  back.innerHTML = `
    <div class="sheet help-sheet" role="dialog" aria-modal="true" aria-label="Instrucciones de uso">
      <h2 class="sheet-title">Instrucciones de uso</h2>
      <p class="muted small">Toca cada apartado para ver cómo funciona.</p>
      <div class="help-list">${HELP.map((h, i) => `
        <details class="help-sec" data-h="${i}" ${helpOpen.has(i) ? 'open' : ''}>
          <summary><span class="help-icon">${icon(h.icon, 20)}</span><b>${h.title}</b><span class="help-chev">${icon('chevron', 18)}</span></summary>
          <ul>${h.items.map((t) => `<li>${t}</li>`).join('')}</ul>
        </details>`).join('')}
      </div>
      <div class="sheet-actions"><button class="done-btn" type="button">Listo</button></div>
    </div>`;
  back.querySelector('.done-btn').addEventListener('click', closeSheet);
  back.querySelectorAll('.help-sec').forEach((d) => d.addEventListener('toggle', () => {
    const i = Number(d.dataset.h);
    if (d.open) helpOpen.add(i); else helpOpen.delete(i);
  }));
}

// ---------- Opciones de visualización (estilo, modo y fondo) ----------

const WALLS = {
  carmin: { name: 'Carmín', c: ['239 68 68', '251 146 60', '220 38 38', '236 72 153'] },
  noche: { name: 'Noche', c: ['99 102 241', '56 189 248', '139 92 246', '30 64 175'] },
  sepia: { name: 'Sepia', c: ['250 204 21', '245 158 11', '234 179 8', '217 119 6'] },
  menta: { name: 'Menta', c: ['20 184 166', '74 222 128', '6 182 212', '16 185 129'] },
};
const lightQuery = matchMedia('(prefers-color-scheme: light)');
let display = { theme: 'auto', wall: 'carmin', ui: 'apple', ...load(DISPLAY_KEY, {}) };
if (!WALLS[display.wall]) display.wall = 'carmin';

function applyDisplay() {
  const light = display.theme === 'light' || (display.theme === 'auto' && lightQuery.matches);
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  document.documentElement.dataset.wall = display.wall;
  const apple = display.ui !== 'omt'; // estilo Apple por defecto, como UnderCTRL 2.0; OmT es el de siempre
  document.documentElement.dataset.ui = apple ? 'apple' : 'omt';
  document.querySelector('meta[name="theme-color"]').setAttribute('content', apple ? (light ? '#f2f2f7' : '#000000') : light ? '#fff5f5' : '#160a0c');
}
lightQuery.addEventListener('change', () => { if (display.theme === 'auto') applyDisplay(); });

function wallPreview(key) {
  const [c1, c2, c3, c4] = WALLS[key].c;
  const light = document.documentElement.dataset.theme === 'light';
  const a = light ? 0.4 : 0.5;
  const base = light ? '#fff5f5' : '#160a0c';
  return `radial-gradient(70% 60% at 15% 10%, rgb(${c1} / ${a}), transparent 70%), radial-gradient(60% 55% at 90% 25%, rgb(${c2} / ${a * 0.8}), transparent 72%),
    radial-gradient(70% 60% at 75% 95%, rgb(${c3} / ${a * 0.85}), transparent 70%), radial-gradient(60% 55% at 5% 85%, rgb(${c4} / ${a * 0.8}), transparent 72%), ${base}`;
}

function openDisplaySheet() {
  const back = newSheet();
  const draw = () => {
    back.innerHTML = `
      <div class="sheet" role="dialog" aria-modal="true" aria-label="Opciones de visualización">
        <h2 class="sheet-title">Opciones de visualización</h2>
        <p class="opt-label">Modo</p>
        <div class="seg" role="group" aria-label="Modo">
          ${[['dark', 'Oscuro'], ['light', 'Claro'], ['auto', 'Automático']].map(([v, l]) =>
            `<button type="button" data-theme-opt="${v}" class="${display.theme === v ? 'on' : ''}" aria-pressed="${display.theme === v}">${l}</button>`).join('')}
        </div>
        <p class="muted small">${display.theme === 'auto' ? 'Sigue el modo claro u oscuro del sistema.' : '&nbsp;'}</p>
        <p class="opt-label">Estilo</p>
        <div class="seg" role="group" aria-label="Estilo">
          ${[['apple', 'Apple'], ['omt', 'OmT']].map(([v, l]) =>
            `<button type="button" data-ui-opt="${v}" class="${(display.ui === 'omt' ? 'omt' : 'apple') === v ? 'on' : ''}" aria-pressed="${(display.ui === 'omt' ? 'omt' : 'apple') === v}">${l}</button>`).join('')}
        </div>
        <p class="muted small">${display.ui === 'omt' ? 'El estilo de siempre, con fondos de color.' : 'Como las apps de Apple: fondo liso, listas agrupadas y colores del sistema.'}</p>
        ${display.ui === 'omt' ? `<p class="opt-label">Fondo</p>
        <div class="walls">
          ${Object.entries(WALLS).map(([k, w]) =>
            `<button type="button" class="wall ${display.wall === k ? 'on' : ''}" data-wall-opt="${k}" style="background:${wallPreview(k)}" aria-pressed="${display.wall === k}">${w.name}</button>`).join('')}
        </div>` : ''}
        <div class="sheet-actions"><button class="done-btn" type="button">Listo</button></div>
      </div>`;
    back.querySelectorAll('[data-theme-opt]').forEach((b) => b.addEventListener('click', () => {
      display.theme = b.dataset.themeOpt;
      save(DISPLAY_KEY, display);
      applyDisplay();
      draw();
    }));
    back.querySelectorAll('[data-ui-opt]').forEach((b) => b.addEventListener('click', () => {
      display.ui = b.dataset.uiOpt;
      save(DISPLAY_KEY, display);
      applyDisplay();
      draw();
    }));
    back.querySelectorAll('[data-wall-opt]').forEach((b) => b.addEventListener('click', () => {
      display.wall = b.dataset.wallOpt;
      save(DISPLAY_KEY, display);
      applyDisplay();
      draw();
    }));
    back.querySelector('.done-btn').addEventListener('click', closeSheet);
  };
  draw();
}

// ---------- Aviso breve ----------

let toastTimer = 0;
function toast(text, { warn = false, stay = false } = {}) {
  const el = $('toast');
  el.textContent = text;
  el.classList.toggle('warn', warn);
  el.hidden = false;
  clearTimeout(toastTimer);
  if (!stay) toastTimer = setTimeout(() => { el.hidden = true; }, warn ? 5000 : 2400);
}

// ---------- Pantalla de inicio ----------
// Sin botón Entrar: el icono aparece, se dibujan las dos mitades de la hoja, salta la línea de corte y lo
// recorre un brillo; luego se pasa sola a la app con la transición de cristal, como en las demás apps. La
// espera acaba cuando el brillo lo ha recorrido una vez: si se cambian los tiempos de .lg-shine en
// styles.css, cambiarlos aquí.
const SHINE_DELAY_MS = 600, SHINE_CYCLE_MS = 2400;
const SPLASH_HOLD_MS = SHINE_DELAY_MS + SHINE_CYCLE_MS * 0.41 + 100;
const SPLASH_OUT_MS = 700;
function enterApp() {
  const body = document.body;
  if (!$('splash') || body.classList.contains('entering')) return;
  body.classList.add('entering');
  setTimeout(() => {
    $('splash').remove();
    body.classList.remove('booting', 'entering');
    maybeShowInstallHint();
  }, SPLASH_OUT_MS);
}
setTimeout(enterApp, SPLASH_HOLD_MS);

// ---------- Aviso: añadir a la pantalla de inicio (solo móvil y tablet) ----------

const ua = navigator.userAgent;
const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const isAndroid = /Android/.test(ua);
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const HINT_ICONS = {
  share: '<path d="M12 3.5v11M8 7.5l4-4 4 4"/><path d="M7 10.5H6a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 6 20.5h12a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5h-1"/>',
  more: '<circle cx="12" cy="5.5" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="18.5" r="1.5" fill="currentColor"/>',
  add: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M12 8.5v7M8.5 12h7"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
};
const hintIcon = (name) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${HINT_ICONS[name]}</svg>`;

function maybeShowInstallHint() {
  if (!(isIOS || isAndroid) || isStandalone()) return;
  if (load(INSTALL_HINT_KEY, null) === 'off') return;
  const steps = isIOS
    ? [
        ['share', 'Pulsa el botón <b>Compartir</b> de Safari (abajo en el iPhone, arriba en el iPad).'],
        ['add', 'Desliza hacia abajo y elige <b>Añadir a pantalla de inicio</b>.'],
        ['check', 'Pulsa <b>Añadir</b>. El icono de SplitCTRL aparecerá junto a tus apps.'],
      ]
    : [
        ['more', 'Pulsa el menú <b>⋮</b> de Chrome, arriba a la derecha.'],
        ['add', 'Elige <b>Añadir a pantalla de inicio</b> o <b>Instalar aplicación</b>.'],
        ['check', 'Confirma con <b>Instalar</b>. El icono de SplitCTRL aparecerá junto a tus apps.'],
      ];
  const back = newSheet(true);
  back.innerHTML = `
    <div class="sheet install-sheet" role="dialog" aria-modal="true" aria-labelledby="install-title">
      <span class="install-logo">${logoSVG(56)}</span>
      <h2 class="sheet-title" id="install-title">Añade SplitCTRL a tu pantalla de inicio</h2>
      <p class="muted small">Así la abrirás como una app más, a pantalla completa y con un solo toque.</p>
      <ol class="install-steps">
        ${steps.map(([ic, text]) => `<li><span class="step-icon">${hintIcon(ic)}</span><span>${text}</span></li>`).join('')}
      </ol>
      <div class="install-footer">
        <label class="no-more"><input type="checkbox" id="install-no-more" /> No mostrar más</label>
        <button class="done-btn" type="button" id="install-ok">Aceptar</button>
      </div>
    </div>`;
  back.querySelector('#install-ok').addEventListener('click', () => {
    if (back.querySelector('#install-no-more').checked) save(INSTALL_HINT_KEY, 'off');
    closeSheet();
  });
}

// ---------- Sin zoom (Safari en iOS ignora user-scalable=no) ----------
document.addEventListener('gesturestart', (e) => e.preventDefault());

// ---------- Service worker ----------
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

applyDisplay();
renderHome();
