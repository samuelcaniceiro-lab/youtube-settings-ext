// Runs in isolated world — handles UI and event interception.
// Player API calls are bridged to bridge.js (MAIN world) via custom events.
// O conteúdo do painel segue as configurações (settings.js / página de opções).

const QUALITY_LABELS = {
  highres:   '4320p',
  hd2160:    '2160p',   hd2160hfr: '2160p60',
  hd1440:    '1440p',   hd1440hfr: '1440p60',
  hd1080:    '1080p',   hd1080hfr: '1080p60',
  hd720:     '720p',    hd720hfr:  '720p60',
  large:     '480p',
  medium:    '360p',
  small:     '240p',
  tiny:      '144p',
  auto:      'Auto',
};

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

let settings = YTS.defaults();
// A ponte (bridge.js, mundo da página) precisa do filtro de legendas e da prioridade de áudio.
function sendCfg() {
  document.dispatchEvent(new CustomEvent('__yts_cfg__', {
    detail: JSON.parse(JSON.stringify({ captions: settings.captions, audio: settings.audio })),
  }));
}
document.addEventListener('__yts_cfg_req__', () => sendCfg());

// Legenda centralizada no rodapé: classe no <html> que o styles.css usa.
// Arrastar a legenda desliga a centralização (para não brigar com o arrasto);
// o "Redefinir" das legendas liga de novo.
let captionDragged = false;

function applyCaptionCenter() {
  document.documentElement.classList.toggle('yts-cap-center', !!settings.captions.center && !captionDragged);
}

document.addEventListener('mousedown', (e) => {
  if (e.button === 0 && e.target.closest?.('.caption-window') && !captionDragged) {
    captionDragged = true;
    applyCaptionCenter();
  }
}, true);

YTS.load((s) => { settings = s; sendCfg(); applyCaptionCenter(); });
YTS.onChange((s) => { settings = s; sendCfg(); applyCaptionCenter(); closePanel(); });

let panel          = null;
let playerEl       = null;
let gearBtn        = null;
let passThrough    = false;
let outsideHandler = null;
let keyHandler     = null;
let wheelHandler   = null;
let retryTimer     = null;
let mode           = 'long';   // 'long' (vídeo normal) ou 'shorts'

const enabledSections = () => settings.sections.filter((s) => s.on && YTS.SECTION_INFO[s.id]);
const getVideo = () => (playerEl ? playerEl.querySelector('video') : null);

// ── Bridge helpers ────────────────────────────────────────────────────────────

let reqSeq = 0;

function bridge(type, payload, callback) {
  const reqId = ++reqSeq;
  if (callback) {
    const onRes = (e) => {
      if (!e.detail || e.detail.reqId !== reqId) return;
      document.removeEventListener('__yts_res__', onRes);
      callback(e.detail);
    };
    document.addEventListener('__yts_res__', onRes);
  }
  document.dispatchEvent(new CustomEvent('__yts_req__', {
    detail: { type, reqId, playerId: playerEl?.id, ...(payload || {}) },
  }));
}

// ── Panel helpers ─────────────────────────────────────────────────────────────

function clearRetry() {
  if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
}

function closePanel() {
  clearRetry();
  if (panel)         { panel.remove(); panel = null; }
  if (outsideHandler){ document.removeEventListener('click',   outsideHandler, true); outsideHandler = null; }
  if (keyHandler)    { document.removeEventListener('keydown', keyHandler);           keyHandler     = null; }
  if (wheelHandler)  { document.removeEventListener('wheel',   wheelHandler,   true); wheelHandler   = null; }
}

function makeColumn(title) {
  const col = document.createElement('div');
  col.className = 'yts-col';
  const t = document.createElement('div');
  t.className = 'yts-col-title';
  t.textContent = title;
  const list = document.createElement('div');
  list.className = 'yts-list';
  col.append(t, list);
  return { col, list };
}

// Preenche uma lista; items = [{ id, label }]. onPick(id) é chamado no clique.
function fillList(list, items, activeId, onPick) {
  list.textContent = '';
  for (const it of items) {
    const el = document.createElement('div');
    el.className = 'yts-item' + (it.id === activeId ? ' active' : '');
    el.textContent = it.label;
    el.title = it.label;
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      onPick(it.id);
      list.querySelectorAll('.yts-item').forEach((i) => i.classList.remove('active'));
      el.classList.add('active');
    });
    list.appendChild(el);
  }
  // Lista longa (ex.: 27 legendas): já abre mostrando o item ativo.
  const active = list.querySelector('.yts-item.active');
  if (active && list.scrollHeight > list.clientHeight) {
    list.scrollTop = active.offsetTop - list.offsetTop - list.clientHeight / 2 + active.offsetHeight / 2;
  }
}

// Cria <span class="cls">texto</span> sem innerHTML (o YouTube exige Trusted Types).
function span(text, cls) {
  const el = document.createElement('span');
  if (cls) el.className = cls;
  el.textContent = text;
  return el;
}

function placeholder(list, text) {
  list.textContent = '';
  const el = document.createElement('div');
  el.className = 'yts-item yts-muted';
  el.textContent = text;
  list.appendChild(el);
}

// ── Seções do painel ──────────────────────────────────────────────────────────

// Colunas que dependem de dados do player (qualidade, legendas, áudio) são
// preenchidas quando a ponte responde; tentamos de novo enquanto o player carrega.
function buildColumnSection(id, cols, dataCols) {
  const info = YTS.SECTION_INFO[id];
  const { col, list } = makeColumn(info.label);

  if (id === 'speed') {
    const video = getVideo();
    const speed = video ? Math.round(video.playbackRate * 100) / 100 : 1;
    fillList(list, SPEEDS.map((s) => ({ id: s, label: s === 1 ? 'Normal' : s + '×' })), speed, (s) => {
      const v = getVideo();
      if (v) v.playbackRate = s;
    });
  } else {
    placeholder(list, id === 'quality' ? 'Auto' : 'Carregando…');
    dataCols[id] = { col, list };
  }

  if (id === 'captions') {
    // "Redefinir" fica fixo no rodapé da coluna, fora da lista (que rola).
    const sep = document.createElement('div');
    sep.className = 'yts-col-sep';
    const reset = document.createElement('div');
    reset.className = 'yts-item yts-sub';
    reset.textContent = 'Redefinir';
    reset.title = 'Volta tamanho, cor, fundo e posição da legenda ao padrão';
    reset.addEventListener('click', (e) => {
      e.stopPropagation();
      bridge('captions', { captions: 'reset' });
      captionDragged = false;
      applyCaptionCenter();
      reset.textContent = 'Redefinida ✓';
      setTimeout(() => { reset.textContent = 'Redefinir'; }, 1200);
    });
    col.append(sep, reset);
  }
  cols.appendChild(col);
}

function populateData(dataCols, data) {
  if (dataCols.quality) {
    const qs = data.qualities.length > 0 ? data.qualities : ['auto'];
    fillList(dataCols.quality.list, qs.map((q) => ({ id: q, label: QUALITY_LABELS[q] || q })), data.current,
      (q) => bridge('set', { quality: q }));
  }

  if (dataCols.captions) {
    const c = data.captions || { tracks: [] };
    if (!c.hasAny) {
      placeholder(dataCols.captions.list, 'Sem legendas');
    } else {
      const items = [{ id: 'off', label: 'Desativada' }, ...c.tracks];
      fillList(dataCols.captions.list, items, c.current, (id) => bridge('captions', { captions: id }));
      if (!c.tracks.length) {
        // Filtro ligado e o vídeo não tem nenhum dos idiomas escolhidos.
        const note = document.createElement('div');
        note.className = 'yts-item yts-muted';
        note.textContent = 'Nenhuma em ' + settings.captions.langs.join('/').toUpperCase();
        dataCols.captions.list.appendChild(note);
      }
    }
  }

  if (dataCols.audio) {
    const a = data.audio || { tracks: [] };
    // Só faz sentido se o vídeo tiver mais de uma faixa; senão a coluna some.
    dataCols.audio.col.style.display = a.total > 1 ? '' : 'none';
    if (a.total > 1) {
      fillList(dataCols.audio.list, a.tracks, a.current, (id) => bridge('audio', { audio: id }));
    }
  }
}

function fetchData(dataCols) {
  if (!Object.keys(dataCols).length) return;
  let attempts = 0;
  const run = () => {
    bridge('get', null, (data) => {
      if (!panel) return; // painel fechou enquanto esperava
      populateData(dataCols, data);
      // Player ainda carregando (só "auto" disponível): tenta de novo.
      if (data.qualities.length <= 1 && attempts < 15) {
        attempts++;
        retryTimer = setTimeout(run, 400);
      }
    });
  };
  run();
}

function buildActionSection(id, actions) {
  const el = document.createElement('div');
  el.className = 'yts-action';

  if (id === 'loop') {
    const render = () => {
      const on = !!getVideo()?.loop;
      el.replaceChildren(span('Repetir vídeo'), span('', 'yts-switch' + (on ? ' on' : '')));
    };
    render();
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const v = getVideo();
      if (v) v.loop = !v.loop;
      render();
    });
  } else if (id === 'reset') {
    // O que o Resetar faz vem das configurações.
    const r = settings.reset;
    const parts = [];
    if (r.quality)  parts.push('Auto');
    if (r.speed)    parts.push('1x');
    if (r.captions) parts.push('sem legenda');
    if (r.audio)    parts.push('áudio pref.');
    if (r.loop)     parts.push('sem loop');
    el.append(span('Resetar'), span(parts.join(' · ') || 'nada marcado', 'yts-hint'));
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const v = getVideo();
      if (v && r.speed) v.playbackRate = 1;
      if (v && r.loop)  v.loop = false;
      bridge('reset', { reset: { quality: r.quality, captions: r.captions, audio: r.audio } });
      closePanel();
    });
  }
  actions.appendChild(el);
}

function buildPanel() {
  closePanel();

  panel = document.createElement('div');
  panel.id = 'yt-simplifier-panel';

  const cols = document.createElement('div');
  cols.className = 'yts-cols';
  const actions = document.createElement('div');
  actions.className = 'yts-actions';
  const dataCols = {};

  for (const s of enabledSections()) {
    if (YTS.SECTION_INFO[s.id].kind === 'column') buildColumnSection(s.id, cols, dataCols);
    else buildActionSection(s.id, actions);
  }

  if (cols.children.length) panel.appendChild(cols);
  if (actions.children.length) {
    if (cols.children.length) panel.appendChild(Object.assign(document.createElement('div'), { className: 'yts-divider' }));
    panel.appendChild(actions);
  }

  // Mais opções
  const divider = document.createElement('div');
  divider.className = 'yts-divider';
  panel.appendChild(divider);

  const more = document.createElement('div');
  more.className = 'yts-more';
  more.append(span('Mais opções'), span('▾', 'yts-arrow'));
  more.addEventListener('click', (e) => {
    e.stopPropagation();
    closePanel();
    passThrough = true;
    gearBtn.click();
  });
  panel.appendChild(more);

  const gearRect = gearBtn.getBoundingClientRect();
  if (mode === 'shorts') {
    // Shorts: o botão ⋮ fica no topo do player → painel abre para baixo,
    // fixo na janela (o contêiner do Short corta o que transborda).
    panel.classList.add('yts-shorts');
    panel.style.top   = (gearRect.bottom + 8) + 'px';
    panel.style.right = Math.max(8, window.innerWidth - gearRect.right) + 'px';
    panel.style.maxHeight = Math.max(200, window.innerHeight - gearRect.bottom - 24) + 'px';
    document.body.appendChild(panel);
  } else {
    // Position inside the player container
    const playerRect = playerEl.getBoundingClientRect();
    panel.style.bottom = (playerRect.height - (gearRect.top - playerRect.top) + 8) + 'px';
    panel.style.right  = (playerRect.right - gearRect.right) + 'px';
    panel.style.maxHeight = Math.max(160, gearRect.top - playerRect.top - 16) + 'px';
    // O painel cresce para a esquerda a partir da engrenagem: não pode passar da borda do player.
    panel.style.maxWidth  = Math.max(280, gearRect.right - playerRect.left - 16) + 'px';
    playerEl.appendChild(panel);
  }

  fetchData(dataCols);

  // Close on outside click
  outsideHandler = (e) => {
    if (panel && !panel.contains(e.target) && !gearBtn?.contains(e.target)) {
      if (playerEl && playerEl.contains(e.target)) {
        e.stopPropagation();
        e.preventDefault();
      }
      closePanel();
    }
  };
  setTimeout(() => { if (outsideHandler) document.addEventListener('click', outsideHandler, true); }, 50);

  // Close on Escape
  keyHandler = (e) => { if (e.key === 'Escape' && panel) closePanel(); };
  document.addEventListener('keydown', keyHandler);

  // Shorts: rolar para o próximo vídeo fecha o painel
  if (mode === 'shorts') {
    wheelHandler = (e) => { if (panel && !panel.contains(e.target)) closePanel(); };
    document.addEventListener('wheel', wheelHandler, true);
  }
}

// ── Gear button interception ──────────────────────────────────────────────────

function onGearClick(e) {
  if (passThrough) { passThrough = false; return; }
  if (!enabledSections().length) return; // nada configurado: abre o menu original
  e.stopImmediatePropagation();
  e.preventDefault();
  if (panel) { closePanel(); return; }
  mode = 'long';
  // Se o painel dos Shorts trocou o player, volta para o player normal.
  playerEl = document.getElementById('movie_player') || playerEl;
  gearBtn  = e.currentTarget;
  buildPanel();
}

// ── Shorts: botão ⋮ ("Mais ações") do player ─────────────────────────────────
// Os Shorts recriam os controles a cada vídeo, então usamos delegação no document.

const SHORTS_MENU_SELECTOR = 'ytd-shorts-player-controls #menu-button button';

document.addEventListener('click', (e) => {
  if (!location.pathname.startsWith('/shorts')) return;
  const btn = e.target.closest?.(SHORTS_MENU_SELECTOR);
  if (!btn) return;
  if (passThrough) { passThrough = false; return; }
  if (!enabledSections().length) return;

  const shortsPlayer = document.getElementById('shorts-player');
  if (!shortsPlayer) return; // sem player, deixa o menu original abrir

  e.stopImmediatePropagation();
  e.preventDefault();
  if (panel) { closePanel(); return; }

  mode     = 'shorts';
  playerEl = shortsPlayer;
  gearBtn  = btn;
  buildPanel();
}, true);

function attachToPlayer() {
  const newPlayer = document.getElementById('movie_player');
  if (!newPlayer) return false;

  const newGear = newPlayer.querySelector('.ytp-settings-button');
  if (!newGear) return false;

  if (gearBtn === newGear) return true;

  playerEl = newPlayer;
  gearBtn  = newGear;
  newGear.addEventListener('click', onGearClick, true);
  return true;
}

const initObserver = new MutationObserver(() => {
  if (attachToPlayer()) initObserver.disconnect();
});

if (!attachToPlayer()) {
  initObserver.observe(document.body, { childList: true, subtree: true });
}

document.addEventListener('yt-navigate-finish', () => {
  closePanel();
  gearBtn  = null;
  playerEl = null;
  if (!attachToPlayer()) {
    initObserver.observe(document.body, { childList: true, subtree: true });
  }
});
