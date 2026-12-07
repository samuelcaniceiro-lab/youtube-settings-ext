// Configurações compartilhadas (content scripts e página de opções).
// Salvas em chrome.storage.sync — acompanham a conta do Chrome.

(() => {
  const SECTION_INFO = {
    quality:  { label: 'Qualidade',      kind: 'column', desc: 'Resoluções disponíveis (Auto, 1080p, 720p…)' },
    speed:    { label: 'Velocidade',     kind: 'column', desc: '0.25× até 2×' },
    captions: { label: 'Legendas',       kind: 'column', desc: 'Desligar, escolher idioma ou traduzir para Português' },
    audio:    { label: 'Faixa de áudio', kind: 'column', desc: 'Original ou dublado (só aparece se o vídeo tiver mais de uma)' },
    loop:     { label: 'Repetir vídeo',  kind: 'action', desc: 'Liga/desliga o loop do vídeo' },
    reset:    { label: 'Resetar',        kind: 'action', desc: 'Volta ao padrão o que estiver marcado em "O que o Resetar faz"' },
  };

  const DEFAULTS = {
    sections: [
      { id: 'quality',  on: true  },
      { id: 'speed',    on: true  },
      { id: 'captions', on: false },
      { id: 'audio',    on: false },
      { id: 'loop',     on: false },
      { id: 'reset',    on: false },
    ],
    badge: {
      shorts:    true,     // mostrar nos Shorts
      long:      true,     // mostrar nos vídeos longos
      side:      'right',  // 'right' | 'left'
      top:       50,       // altura do centro do indicador, em % do vídeo
      invisible: 75,       // % de invisibilidade em repouso (75 = opacidade 0.25)
      size:      20,       // tamanho do texto, em px
      cycle:     [1, 1.5, 2],
      leftClick: 'none',   // 'none' | 'one' (volta para 1x) | 'cycle'
    },
    captions: {
      filter: true,          // listar só os idiomas abaixo, nessa ordem
      langs:  ['pt', 'en'],
      center: true,          // manter a legenda centralizada no rodapé
    },
    audio: {
      filter:   true,        // listar só as faixas da prioridade, nessa ordem
      priority: ['original', 'pt', 'en'],
      auto:     true,        // ao abrir um vídeo, escolhe sozinho a 1ª faixa disponível da prioridade
    },
    reset: {
      quality:  true,        // qualidade Auto
      speed:    true,        // velocidade 1x
      loop:     true,        // desliga o loop
      captions: false,       // desliga a legenda
      audio:    false,       // volta para a faixa preferida (prioridade de áudio)
    },
  };

  const clone = (o) => JSON.parse(JSON.stringify(o));

  // Junta o que foi salvo com os padrões (garante campos novos de versões futuras).
  function merge(saved) {
    const out = clone(DEFAULTS);
    if (!saved || typeof saved !== 'object') return out;

    if (Array.isArray(saved.sections)) {
      const seen = new Set();
      const list = [];
      for (const s of saved.sections) {
        if (s && SECTION_INFO[s.id] && !seen.has(s.id)) {
          seen.add(s.id);
          list.push({ id: s.id, on: !!s.on });
        }
      }
      for (const s of DEFAULTS.sections) if (!seen.has(s.id)) list.push({ ...s });
      out.sections = list;
    }

    if (saved.badge && typeof saved.badge === 'object') {
      const b = saved.badge;
      const num = (v, min, max, def) => (Number.isFinite(+v) ? Math.min(max, Math.max(min, +v)) : def);
      out.badge.shorts    = b.shorts !== undefined ? !!b.shorts : out.badge.shorts;
      out.badge.long      = b.long   !== undefined ? !!b.long   : out.badge.long;
      out.badge.side      = b.side === 'left' ? 'left' : 'right';
      out.badge.top       = num(b.top, 0, 100, out.badge.top);
      out.badge.invisible = num(b.invisible, 0, 100, out.badge.invisible);
      out.badge.size      = num(b.size, 10, 40, out.badge.size);
      out.badge.leftClick = ['none', 'one', 'cycle'].includes(b.leftClick) ? b.leftClick : 'none';
      const cyc = parseCycle(b.cycle);
      if (cyc) out.badge.cycle = cyc;
    }

    const bool = (v, def) => (v === undefined ? def : !!v);
    if (saved.captions && typeof saved.captions === 'object') {
      out.captions.filter = bool(saved.captions.filter, out.captions.filter);
      out.captions.center = bool(saved.captions.center, out.captions.center);
      const langs = parseLangs(saved.captions.langs, false);
      if (langs) out.captions.langs = langs;
    }
    if (saved.audio && typeof saved.audio === 'object') {
      out.audio.filter = bool(saved.audio.filter, out.audio.filter);
      out.audio.auto   = bool(saved.audio.auto, out.audio.auto);
      const pr = parseLangs(saved.audio.priority, true);
      if (pr) out.audio.priority = pr;
    }
    if (saved.reset && typeof saved.reset === 'object') {
      for (const k of Object.keys(out.reset)) out.reset[k] = bool(saved.reset[k], out.reset[k]);
    }
    return out;
  }

  // Aceita ['pt', 'en'] ou "pt, en". Códigos de idioma (pt, en, es, pt-BR…);
  // com allowOriginal, também a palavra "original" (faixa original do vídeo).
  function parseLangs(v, allowOriginal) {
    const arr = Array.isArray(v) ? v : String(v ?? '').split(/[\s,;>]+/);
    const out = [];
    for (const raw of arr) {
      const x = String(raw).trim().toLowerCase();
      if (!x) continue;
      const ok = (allowOriginal && x === 'original') || /^[a-z]{2,3}(-[a-z0-9]{2,8})?$/.test(x);
      if (ok && !out.includes(x)) out.push(x);
    }
    return out.length ? out : null;
  }

  // Aceita [1, 1.5, 2] ou "1, 1.5, 2". Velocidades válidas: 0.1 a 16 (limite do navegador).
  function parseCycle(v) {
    const arr = Array.isArray(v) ? v : String(v ?? '').split(/[\s,;]+/);
    const nums = [...new Set(arr.map((x) => parseFloat(String(x).replace(',', '.')))
      .filter((n) => Number.isFinite(n) && n >= 0.1 && n <= 16))].sort((a, b) => a - b);
    return nums.length >= 2 ? nums : null;
  }

  function load(cb) {
    try {
      chrome.storage.sync.get('settings', (r) => cb(merge(r && r.settings)));
    } catch (e) {
      cb(clone(DEFAULTS)); // contexto da extensão invalidado (extensão recarregada)
    }
  }

  function save(settings, cb) {
    chrome.storage.sync.set({ settings: merge(settings) }, () => cb && cb());
  }

  function onChange(cb) {
    try {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'sync' && changes.settings) cb(merge(changes.settings.newValue));
      });
    } catch (e) { /* ignore */ }
  }

  globalThis.YTS = { SECTION_INFO, DEFAULTS, defaults: () => clone(DEFAULTS), merge, parseCycle, parseLangs, load, save, onChange };
})();
