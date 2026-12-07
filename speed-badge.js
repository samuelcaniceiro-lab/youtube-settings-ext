// Indicador de velocidade sempre visível nos Shorts e vídeos longos (quase transparente).
// Clique direito: avança no ciclo de velocidades. Clique esquerdo: configurável.
// Posição, tamanho, invisibilidade e ciclo vêm das configurações (página de opções).

(() => {
  let settings = YTS.defaults();
  let badge = null;

  const label = (r) => (Math.round(r * 100) / 100) + 'x';

  function nextSpeed(current) {
    const cycle = settings.badge.cycle;
    const next = cycle.find((s) => s > current + 1e-9);
    return next === undefined ? cycle[0] : next;
  }

  const isShorts = () => location.pathname.startsWith('/shorts');
  const isWatch  = () => location.pathname === '/watch' || location.pathname.startsWith('/live/');

  function getVideo() {
    if (isShorts()) return document.querySelector('#shorts-player video');
    return document.querySelector('#movie_player video');
  }

  // Onde o indicador fica: contêiner do Short, ou o próprio player nos vídeos longos.
  function getContainer() {
    if (isShorts()) return settings.badge.shorts ? document.getElementById('shorts-player')?.closest('#player-container') : null;
    if (isWatch())  return settings.badge.long   ? document.getElementById('movie_player') : null;
    return null;
  }

  function refresh() {
    const v = getVideo();
    if (badge && v) badge.textContent = label(v.playbackRate);
  }

  function applyStyle() {
    if (!badge) return;
    const b = settings.badge;
    badge.style.top   = b.top + '%';
    badge.style.left  = b.side === 'left'  ? '12px' : 'auto';
    badge.style.right = b.side === 'right' ? '12px' : 'auto';
    badge.style.setProperty('--yts-size', b.size + 'px');
    badge.style.setProperty('--yts-idle', String((100 - b.invisible) / 100));
    const cyc = b.cycle.map(label).join(' · ');
    badge.title = 'Clique direito: alternar velocidade (' + cyc + ')';
  }

  function flash(el) {
    el.classList.remove('yts-flash');
    void el.offsetWidth; // reinicia a animação
    el.classList.add('yts-flash');
  }

  function setRate(rate) {
    const v = getVideo();
    if (!v) return;
    v.playbackRate = rate;
    refresh();
    flash(badge);
  }

  function createBadge() {
    const el = document.createElement('div');
    el.id = 'yts-speed-badge';

    // Não deixa o clique chegar ao player (que pausaria o vídeo).
    for (const type of ['dblclick', 'pointerdown', 'pointerup', 'mousedown', 'mouseup']) {
      el.addEventListener(type, (e) => e.stopPropagation());
    }

    el.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      const v = getVideo();
      if (!v) return;
      if (settings.badge.leftClick === 'one')   setRate(1);
      if (settings.badge.leftClick === 'cycle') setRate(nextSpeed(v.playbackRate));
    });

    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const v = getVideo();
      if (v) setRate(nextSpeed(v.playbackRate));
    });
    el.addEventListener('animationend', () => el.classList.remove('yts-flash'));
    return el;
  }

  function ensureBadge() {
    const container = getContainer();
    if (!container) {
      if (badge) { badge.remove(); badge = null; }
      return;
    }
    if (!badge) { badge = createBadge(); applyStyle(); }
    if (badge.parentElement !== container) container.appendChild(badge);
    refresh();
  }

  YTS.load((s) => { settings = s; applyStyle(); ensureBadge(); });
  YTS.onChange((s) => { settings = s; applyStyle(); ensureBadge(); });

  // ratechange não borbulha, mas a fase de captura pega (inclui mudanças pelo painel).
  document.addEventListener('ratechange', refresh, true);
  document.addEventListener('yt-navigate-finish', ensureBadge);
  setInterval(ensureBadge, 1000); // os Shorts recriam o player ao trocar de vídeo
})();
