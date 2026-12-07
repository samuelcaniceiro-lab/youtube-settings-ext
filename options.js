// Página de opções: edita as configurações e salva na hora (chrome.storage.sync).

(() => {
  const $ = (id) => document.getElementById(id);
  let settings = YTS.defaults();
  let savedTimer = null;

  // ── Salvar ──────────────────────────────────────────────────────────────────

  function save() {
    YTS.save(settings, () => {
      const el = $('saved');
      el.textContent = 'Salvo ✓';
      el.classList.add('show');
      clearTimeout(savedTimer);
      savedTimer = setTimeout(() => el.classList.remove('show'), 1400);
    });
    renderPreview();
  }

  // ── Seções do painel ────────────────────────────────────────────────────────

  function renderSections() {
    const ul = $('sections');
    ul.textContent = '';
    settings.sections.forEach((s, i) => {
      const info = YTS.SECTION_INFO[s.id];
      const li = document.createElement('li');
      li.className = s.on ? '' : 'off';

      const label = document.createElement('label');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = s.on;
      cb.addEventListener('change', () => { s.on = cb.checked; renderSections(); save(); });
      const text = document.createElement('span');
      text.innerHTML = '<span class="name"></span><span class="desc"></span>';
      text.querySelector('.name').textContent = info.label;
      text.querySelector('.desc').textContent = info.desc;
      label.append(cb, text);

      const up = document.createElement('button');
      up.className = 'move';
      up.textContent = '↑';
      up.title = 'Subir';
      up.disabled = i === 0;
      up.addEventListener('click', () => move(i, -1));

      const down = document.createElement('button');
      down.className = 'move';
      down.textContent = '↓';
      down.title = 'Descer';
      down.disabled = i === settings.sections.length - 1;
      down.addEventListener('click', () => move(i, 1));

      li.append(label, up, down);
      ul.appendChild(li);
    });
  }

  function move(i, dir) {
    const list = settings.sections;
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    renderSections();
    save();
  }

  // ── Indicador ───────────────────────────────────────────────────────────────

  function renderBadgeControls() {
    const b = settings.badge;
    $('b-long').checked   = b.long;
    $('b-shorts').checked = b.shorts;
    $('b-right').checked  = b.side === 'right';
    $('b-left').checked   = b.side === 'left';
    $('b-top').value      = b.top;
    $('b-inv').value      = b.invisible;
    $('b-size').value     = b.size;
    $('b-cycle').value    = b.cycle.join(', ');
    $('b-cycle').classList.remove('invalid');
    $('b-left-click').value = b.leftClick;
    renderOutputs();
  }

  function renderOutputs() {
    const b = settings.badge;
    $('o-top').textContent  = b.top + '%';
    $('o-inv').textContent  = b.invisible + '%';
    $('o-size').textContent = b.size + 'px';
  }

  // Prévia: mesmo CSS do YouTube (styles.css), com os mesmos ajustes do speed-badge.js.
  let previewRate = 1;

  function renderPreview() {
    const b = settings.badge;
    const el = $('yts-speed-badge');
    el.style.top   = b.top + '%';
    el.style.left  = b.side === 'left'  ? '12px' : 'auto';
    el.style.right = b.side === 'right' ? '12px' : 'auto';
    el.style.setProperty('--yts-size', b.size + 'px');
    el.style.setProperty('--yts-idle', String((100 - b.invisible) / 100));
    el.textContent = (Math.round(previewRate * 100) / 100) + 'x';
  }

  function previewNext() {
    const cyc = settings.badge.cycle;
    previewRate = cyc.find((s) => s > previewRate + 1e-9) ?? cyc[0];
    renderPreview();
    const el = $('yts-speed-badge');
    el.classList.remove('yts-flash');
    void el.offsetWidth;
    el.classList.add('yts-flash');
  }

  function bindBadgeControls() {
    const b = () => settings.badge;
    $('b-long').addEventListener('change',   (e) => { b().long   = e.target.checked; save(); });
    $('b-shorts').addEventListener('change', (e) => { b().shorts = e.target.checked; save(); });
    for (const r of document.querySelectorAll('input[name="side"]')) {
      r.addEventListener('change', (e) => { if (e.target.checked) { b().side = e.target.value; save(); } });
    }
    // Sliders: prévia ao arrastar, salva ao soltar.
    const slider = (id, key) => {
      $(id).addEventListener('input',  (e) => { b()[key] = +e.target.value; renderOutputs(); renderPreview(); });
      $(id).addEventListener('change', () => save());
    };
    slider('b-top', 'top');
    slider('b-inv', 'invisible');
    slider('b-size', 'size');

    $('b-cycle').addEventListener('input', (e) => {
      const cyc = YTS.parseCycle(e.target.value);
      e.target.classList.toggle('invalid', !cyc);
      if (cyc) { b().cycle = cyc; previewRate = cyc[0]; save(); }
    });
    $('b-cycle').addEventListener('blur', (e) => {
      e.target.value = b().cycle.join(', '); // normaliza (ordena, tira repetidos)
      e.target.classList.remove('invalid');
    });

    $('b-left-click').addEventListener('change', (e) => { b().leftClick = e.target.value; save(); });

    const badge = $('yts-speed-badge');
    badge.addEventListener('contextmenu', (e) => { e.preventDefault(); previewNext(); });
    badge.addEventListener('click', () => {
      if (b().leftClick === 'one')   { previewRate = 1; renderPreview(); }
      if (b().leftClick === 'cycle') previewNext();
    });
    badge.addEventListener('animationend', () => badge.classList.remove('yts-flash'));
  }

  // ── Legendas, áudio e Resetar ──────────────────────────────────────────────

  const RESET_KEYS = ['quality', 'speed', 'captions', 'audio', 'loop'];

  function renderLangControls() {
    $('c-filter').checked = settings.captions.filter;
    $('c-langs').value = settings.captions.langs.join(', ');
    $('c-center').checked = settings.captions.center;
    $('a-filter').checked = settings.audio.filter;
    $('a-priority').value = settings.audio.priority.join(', ');
    $('a-auto').checked = settings.audio.auto;
    for (const k of RESET_KEYS) $('r-' + k).checked = settings.reset[k];
    for (const id of ['c-langs', 'a-priority']) $(id).classList.remove('invalid');
  }

  function bindLangControls() {
    $('c-filter').addEventListener('change', (e) => { settings.captions.filter = e.target.checked; save(); });
    $('c-center').addEventListener('change', (e) => { settings.captions.center = e.target.checked; save(); });
    $('a-filter').addEventListener('change', (e) => { settings.audio.filter = e.target.checked; save(); });
    $('a-auto').addEventListener('change',   (e) => { settings.audio.auto   = e.target.checked; save(); });
    for (const k of RESET_KEYS) {
      $('r-' + k).addEventListener('change', (e) => { settings.reset[k] = e.target.checked; save(); });
    }

    // Lista de idiomas: salva quando é válida; ao sair do campo, mostra a versão normalizada.
    const langInput = (id, allowOriginal, setter, getter) => {
      $(id).addEventListener('input', (e) => {
        const v = YTS.parseLangs(e.target.value, allowOriginal);
        e.target.classList.toggle('invalid', !v);
        if (v) { setter(v); save(); }
      });
      $(id).addEventListener('blur', (e) => {
        e.target.value = getter().join(', ');
        e.target.classList.remove('invalid');
      });
    };
    langInput('c-langs', false, (v) => { settings.captions.langs = v; }, () => settings.captions.langs);
    langInput('a-priority', true, (v) => { settings.audio.priority = v; }, () => settings.audio.priority);
  }

  // ── Início ──────────────────────────────────────────────────────────────────

  $('reset').addEventListener('click', () => {
    if (!confirm('Voltar todas as configurações para o padrão?')) return;
    settings = YTS.defaults();
    previewRate = 1;
    renderAll();
    save();
  });

  function renderAll() {
    renderSections();
    renderBadgeControls();
    renderLangControls();
    renderPreview();
  }

  bindBadgeControls();
  bindLangControls();
  YTS.load((s) => { settings = s; renderAll(); });
})();
