// Runs in MAIN world — has access to YouTube's player JS API.
// Communicates with content.js (isolated world) via DOM custom events.
// `playerId` selects the player: 'movie_player' (vídeos longos) ou 'shorts-player' (Shorts).
// `reqId` liga cada resposta ao pedido que a originou.
// As configurações de legenda/áudio chegam do content.js pelo evento '__yts_cfg__'.

(() => {
  const safe = (fn, fallback) => { try { const v = fn(); return v === undefined ? fallback : v; } catch (e) { return fallback; } };

  let cfg = {
    captions: { filter: true, langs: ['pt', 'en'] },
    audio:    { filter: true, priority: ['original', 'pt', 'en'], auto: true },
  };

  document.addEventListener('__yts_cfg__', (e) => {
    if (e.detail && e.detail.captions && e.detail.audio) cfg = JSON.parse(JSON.stringify(e.detail));
  });
  // Pede a configuração caso o content.js tenha carregado antes desta ponte.
  document.dispatchEvent(new CustomEvent('__yts_cfg_req__'));

  // ── Idiomas ─────────────────────────────────────────────────────────────────

  const langMatches = (code, token) => {
    const c = String(code || '').toLowerCase();
    return c === token || c.startsWith(token + '-');
  };

  // Posição na lista de prioridade (menor = preferido); Infinity se não estiver nela.
  function rankOf(meta, list) {
    for (let i = 0; i < list.length; i++) {
      const token = list[i];
      if (token === 'original' ? meta.original : langMatches(meta.lang, token)) return i;
    }
    return Infinity;
  }

  // Idioma para a tradução automática: o 1º do filtro, ou o da página (pt do pt-BR).
  const targetLang = () => (cfg.captions.filter && cfg.captions.langs[0])
    || (document.documentElement.lang || navigator.language || 'pt').split('-')[0].toLowerCase();

  // ── Legendas ────────────────────────────────────────────────────────────────

  const shortLabel = (s) => String(s || '').replace(/\s*\(gerada automaticamente\)/i, ' (auto)')
                                           .replace(/\s*\(auto-generated\)/i, ' (auto)');

  function captionTrackList(p) {
    let list = safe(() => p.getOption('captions', 'tracklist', { includeAsr: true }), []) || [];
    if (!list.length) {
      // Módulo de legendas não carregado: usa a lista da resposta do player.
      const raw = safe(() => p.getPlayerResponse().captions.playerCaptionsTracklistRenderer.captionTracks, []) || [];
      list = raw.map((t) => ({
        languageCode: t.languageCode,
        kind: t.kind || '',
        vss_id: t.vssId,
        displayName: t.name?.simpleText || (t.name?.runs || []).map((r) => r.text).join('') || t.languageCode,
        is_translateable: t.isTranslatable,
      }));
    }
    return list;
  }

  // Faixa usada como origem da tradução automática.
  function translationSource(list) {
    return list.find((t) => t.kind !== 'asr' && t.is_translateable !== false)
        || list.find((t) => t.is_translateable !== false)
        || null;
  }

  function translationName(p, code) {
    const langs = safe(() => p.getOption('captions', 'translationLanguages'), []) || [];
    return langs.find((l) => l.languageCode === code)?.languageName || code;
  }

  function captionsInfo(p) {
    const list = captionTrackList(p);
    const langs = cfg.captions.langs;
    const filter = cfg.captions.filter;

    // sub: 0 = legenda feita pelo canal, 1 = automática, 2 = tradução automática
    let items = list.map((t) => ({
      id: t.vss_id,
      label: shortLabel(t.displayName || t.languageName || t.languageCode),
      rank: rankOf({ lang: t.languageCode }, langs),
      sub: t.kind === 'asr' ? 1 : 0,
    }));

    const lang = targetLang();
    const hasTarget = list.some((t) => t.kind !== 'asr' && langMatches(t.languageCode, lang));
    if (!hasTarget && translationSource(list)) {
      items.push({ id: 'tr:' + lang, label: translationName(p, lang) + ' (tradução auto)', rank: rankOf({ lang }, langs), sub: 2 });
    }

    if (filter) {
      items = items.filter((i) => i.rank !== Infinity)
                   .sort((a, b) => a.rank - b.rank || a.sub - b.sub);
    }

    const track = safe(() => p.getOption('captions', 'track'), null);
    let current = 'off';
    if (track && track.languageCode) {
      current = track.translationLanguage ? 'tr:' + track.translationLanguage.languageCode : track.vss_id;
    }
    return {
      tracks: items.map(({ id, label }) => ({ id, label })),
      current,
      filtered: filter,
      hasAny: list.length > 0,
    };
  }

  // Redefinir: volta o estilo (tamanho, cor, fundo, fonte) ao padrão e a posição
  // para o rodapé centralizado. A posição arrastada fica guardada no módulo de
  // legendas, então ele é descarregado e carregado de novo, e a mesma faixa é reaplicada.
  function resetCaptions(p) {
    safe(() => p.resetSubtitlesUserSettings());
    const track = safe(() => p.getOption('captions', 'track'), null);
    if (!track || !track.languageCode) return;

    const vss = track.vss_id;
    const translation = track.translationLanguage || null;
    safe(() => p.unloadModule('captions'));
    setTimeout(() => {
      safe(() => p.loadModule('captions'));
      let tries = 0;
      const attempt = () => {
        const list = safe(() => p.getOption('captions', 'tracklist', { includeAsr: true }), []) || [];
        const fresh = list.find((t) => t.vss_id === vss);
        if (fresh) {
          safe(() => p.setOption('captions', 'track', translation ? { ...fresh, translationLanguage: translation } : fresh));
        } else if (tries++ < 20) {
          setTimeout(attempt, 200); // módulo ainda carregando
        }
      };
      attempt();
    }, 300);
  }

  function setCaptions(p, id) {
    if (id === 'reset') {
      resetCaptions(p);
      return;
    }
    if (id === 'off') {
      safe(() => p.setOption('captions', 'track', {}));
      return;
    }
    safe(() => p.loadModule('captions'));
    let tries = 0;
    const attempt = () => {
      const list = safe(() => p.getOption('captions', 'tracklist', { includeAsr: true }), []) || [];
      let track = null;
      if (id.startsWith('tr:')) {
        const src = translationSource(list);
        const code = id.slice(3);
        if (src) track = { ...src, translationLanguage: { languageCode: code, languageName: translationName(p, code) } };
      } else {
        track = list.find((t) => t.vss_id === id) || null;
      }
      if (track) {
        safe(() => p.setOption('captions', 'track', track));
      } else if (tries++ < 15) {
        setTimeout(attempt, 200); // módulo ainda carregando
      }
    };
    attempt();
  }

  // ── Faixas de áudio ─────────────────────────────────────────────────────────

  // O id da faixa traz, em base64 (protobuf), "acont: original|dubbed" e "lang: xx".
  function audioMeta(t) {
    const label = String(t);
    let lang = null;
    let original = /original/i.test(label);
    try {
      const b64 = String(t.id).split(';')[1];
      if (b64) {
        let s = b64.replace(/-/g, '+').replace(/_/g, '/');
        while (s.length % 4) s += '=';
        const bin = atob(s);
        if (bin.includes('original')) original = true;
        const i = bin.indexOf('lang\x12');
        if (i >= 0) {
          const len = bin.charCodeAt(i + 5);
          lang = bin.substr(i + 6, len).toLowerCase();
        }
      }
    } catch (e) { /* formato desconhecido: fica só com o nome */ }
    if (!lang) {
      // Plano B: objeto interno { name, id: 'pt.3', ... } da faixa.
      for (const v of Object.values(t)) {
        if (v && typeof v === 'object' && typeof v.id === 'string' && 'name' in v && /^[a-z]{2,3}([.-]|$)/i.test(v.id)) {
          lang = v.id.split('.')[0].toLowerCase();
          break;
        }
      }
    }
    return { label, lang, original };
  }

  function rankedAudio(p) {
    const list = safe(() => p.getAvailableAudioTracks(), []) || [];
    return list.map((t) => ({ t, id: t.id, label: String(t), rank: rankOf(audioMeta(t), cfg.audio.priority) }));
  }

  function bestAudio(p) {
    const ranked = rankedAudio(p).filter((a) => a.rank !== Infinity).sort((a, b) => a.rank - b.rank);
    return ranked[0] || null;
  }

  function audioInfo(p) {
    let tracks = rankedAudio(p);
    const total = tracks.length;
    if (cfg.audio.filter) {
      const kept = tracks.filter((a) => a.rank !== Infinity).sort((a, b) => a.rank - b.rank);
      if (kept.length) tracks = kept; // nenhuma da prioridade: mostra todas
    }
    return {
      tracks: tracks.map(({ id, label }) => ({ id, label })),
      total,
      current: safe(() => p.getAudioTrack().id, null),
    };
  }

  function setAudio(p, id) {
    const track = (safe(() => p.getAvailableAudioTracks(), []) || []).find((t) => t.id === id);
    if (track) safe(() => p.setAudioTrack(track));
  }

  function applyBestAudio(p) {
    const best = bestAudio(p);
    if (best && best.id !== safe(() => p.getAudioTrack().id, null)) safe(() => p.setAudioTrack(best.t));
  }

  // Áudio automático: a cada vídeo novo, escolhe uma vez a faixa preferida.
  // Depois disso, uma troca manual pelo painel é respeitada até o próximo vídeo.
  const autoState = {}; // playerId → { vid, tries, done }
  setInterval(() => {
    if (!cfg.audio.auto) return;
    for (const id of ['movie_player', 'shorts-player']) {
      const p = document.getElementById(id);
      if (!p || p.classList.contains('ad-showing')) continue;
      const vid = safe(() => p.getVideoData().video_id, null);
      if (!vid) continue;
      let st = autoState[id];
      if (!st || st.vid !== vid) st = autoState[id] = { vid, tries: 0, done: false };
      if (st.done) continue;
      const count = (safe(() => p.getAvailableAudioTracks(), []) || []).length;
      if (count > 1) {
        applyBestAudio(p);
        st.done = true;
      } else if (++st.tries > 10) {
        st.done = true; // vídeo com uma faixa só
      }
    }
  }, 700);

  // ── Pedidos do content.js ───────────────────────────────────────────────────

  document.addEventListener('__yts_req__', (e) => {
    const { type, reqId, playerId, quality, captions, audio, reset } = e.detail || {};
    const p = document.getElementById(playerId || 'movie_player');

    if (type === 'get') {
      document.dispatchEvent(new CustomEvent('__yts_res__', {
        detail: {
          reqId,
          qualities: safe(() => p.getAvailableQualityLevels(), []) || [],
          current:   safe(() => p.getPlaybackQuality(), 'auto') || 'auto',
          captions:  p ? captionsInfo(p) : { tracks: [], current: 'off', filtered: false, hasAny: false },
          audio:     p ? audioInfo(p)    : { tracks: [], total: 0, current: null },
        },
      }));
    } else if (!p) {
      return;
    } else if (type === 'set' && quality) {
      safe(() => p.setPlaybackQualityRange(quality, quality));
    } else if (type === 'captions' && captions) {
      setCaptions(p, captions);
    } else if (type === 'audio' && audio) {
      setAudio(p, audio);
    } else if (type === 'reset' && reset) {
      if (reset.quality)  safe(() => p.setPlaybackQualityRange('auto', 'auto'));
      if (reset.captions) setCaptions(p, 'off');
      if (reset.audio)    applyBestAudio(p);
    }
  });
})();
