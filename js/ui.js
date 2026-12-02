// Slot101 — arayüz: render, animasyonlar, sürükle-bırak, diyaloglar, sohbet.
(function () {
  const R = window.R;
  const GM = window.GAME;
  const { G, A, CARD_DEFS, COMBOS } = GM;
  const $ = (s) => document.querySelector(s);

  const SYM_HTML = {
    seven: '<span class="sym s7">7</span>', star: '<span class="sym sstar">★</span>',
    cherry: '<span class="sym">🍒</span>', bell: '<span class="sym">🔔</span>',
    skull: '<span class="sym">💀</span>', card: '<span class="sym">🃏</span>',
  };
  const SYM_KEYS = Object.keys(SYM_HTML);
  const SEATS = [3, 2, 1];
  const SEAT_NAME = { 0: 'Sen', 1: 'Sağ', 2: 'Karşı', 3: 'Sol' };
  const SEAT_EL = { 0: '#rackWrap', 1: '#seatRight', 2: '#seatTop', 3: '#seatLeft' };

  function tileHTML(t, extra = '') {
    let cls = 'tile', inner;
    if (t.kind === 'fake') { cls += ' fake'; inner = '<span class="n">♣</span><span class="lbl">SAHTE</span>'; }
    else if (t.kind === 'bonus') { cls += ' bonus joker'; inner = '<span class="n">★</span><span class="lbl">OKEY</span>'; }
    else {
      cls += ' c-' + t.color;
      inner = `<span class="n">${t.num}</span><span class="dot"></span>`;
      if (R.isJoker(t)) cls += ' joker';
    }
    return `<div class="${cls} ${extra}" data-id="${t.id}">${inner}</div>`;
  }

  const teaHTML = (n) => (n ? `<span class="tea" title="Çay ×${n}"><i class="steam"></i><i class="glass"></i><i class="plate"></i>${n > 1 ? `<b>×${n}</b>` : ''}</span>` : '');

  // ---------- Render ----------
  let freshTimer = null;
  function render() {
    if (!G.players.length) return;
    const before = snapshotRects();
    const p = GM.me();
    const ids = new Set(GM.available().map((t) => t.id));
    for (const id of [...G.ui.selected]) if (!ids.has(id)) G.ui.selected.delete(id);

    renderTop(p); renderOpps(); renderTable(); renderCenter(); renderPiles(); renderSlot(p);
    renderStatus(); renderCards(p); renderActions(p); renderRack(p);

    flip(before);
    clearTimeout(freshTimer);
    freshTimer = setTimeout(() => G.ui.fresh.clear(), 700);
  }

  // ---------- Taş hareket animasyonu (FLIP) ----------
  // Render öncesi taşların yerini kaydeder, sonra yeni yerine kayarak gitmesini sağlar.
  function snapshotRects() {
    const m = new Map();
    document.querySelectorAll('#rack .tile[data-id], #melds .tile[data-id], .dpile .tile[data-id]').forEach((el) => {
      if (!m.has(el.dataset.id)) m.set(el.dataset.id, el.getBoundingClientRect());
    });
    return m;
  }
  function flip(before) {
    const skip = dragState && dragState.active ? new Set(dragState.ids.map(String)) : null;
    document.querySelectorAll('#rack .tile[data-id], #melds .tile[data-id], .dpile .tile[data-id]').forEach((el) => {
      if (skip && skip.has(el.dataset.id)) return;
      const old = before.get(el.dataset.id);
      if (!old) return;
      const now = el.getBoundingClientRect();
      const dx = old.left - now.left, dy = old.top - now.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
        { duration: 260, easing: 'cubic-bezier(.2,.8,.3,1.1)' });
    });
  }

  function renderTop(p) {
    $('#roundInfo').innerHTML =
      `<span class="chip">El <b>${G.round}</b></span>` +
      `<span class="chip" title="Oyun yönü">${G.dir === 1 ? '↺' : '↻'}</span>` +
      `<span class="chip" title="Puan">⚑ <b>${p.total}</b></span>` +
      `<span class="chip coin" id="coinChip">🪙 <b>${p.coins}</b></span>`;
  }

  function bubbleHTML(p) {
    return p.say && p.say.until > Date.now() ? `<div class="bubble">${esc(p.say.text)}</div>` : '';
  }

  function renderOpps() {
    const nextIdx = G.players.indexOf(GM.nextOf(G.players[G.turn]));
    for (const i of SEATS) {
      const p = G.players[i];
      const el = $(SEAT_EL[i]);
      const tag = p.opened ? `<span class="tag ${p.openMode === 'pairs' ? 'pairs' : ''}">${p.openMode === 'pairs' ? 'ÇİFT' : 'AÇTI'}</span>` : '';
      const st = [p.locked ? '🔒' : '', p.skipNext ? '⦸ pas' : '', !p.opened ? `baraj ${p.threshold}` : ''].filter(Boolean).join(' ');
      const backs = `<div class="backs">${'<i></i>'.repeat(Math.min(p.hand.length, 12))}</div>`;
      const next = !G.over && nextIdx === i && G.turn !== i ? '<span class="next">sıradaki</span>' : '';
      const charms = p.charms.map((k) => GM.CHARMS[k].icon).join('');
      el.classList.toggle('active', G.turn === i && !G.over);
      if (i === 2) {
        el.innerHTML = `${next}${bubbleHTML(p)}<span class="slabel">▲ KARŞI</span><div class="ava">${p.avatar}${teaHTML(p.tea)}</div>
          <div><div class="sname">${p.name} ${tag} <span class="charms">${charms}</span></div><div class="smeta">▮${p.hand.length} · ✦${p.cards.length} · 🪙${p.coins} · ⚑${p.total} <span class="sstat">${st}</span></div></div>`;
      } else {
        el.innerHTML = `${next}${bubbleHTML(p)}<span class="slabel">${i === 3 ? '◀ SOL' : 'SAĞ ▶'}</span><div class="ava">${p.avatar}${teaHTML(p.tea)}</div>
          <div class="sname">${p.name}</div>${tag}
          <div class="smeta"><span>▮${p.hand.length}</span><span>✦${p.cards.length}</span><span>🪙${p.coins}</span><span>⚑${p.total}</span></div>
          <div class="charms">${charms}</div><div class="sstat">${st}</div>${backs}`;
      }
    }
    const me = GM.me();
    $('#myTea').innerHTML = teaHTML(me.tea);
    $('#myBubble').innerHTML = bubbleHTML(me);
    const pb = $('#peekBar');
    if (G.peek != null && !G.over) {
      const p = G.players[G.peek];
      pb.innerHTML = `<b>👁 ${p.name} (${SEAT_NAME[G.peek]}):</b>${R.sortTiles(p.hand).map((t) => tileHTML(t)).join('')}`;
      pb.classList.add('show');
    } else { pb.classList.remove('show'); pb.innerHTML = ''; }
  }

  // ---------- Köşelerdeki atılan taş yığınları ----------
  function renderPiles() {
    const mine = GM.canAct() && G.phase === 'draw' && !GM.me().locked;
    for (let i = 0; i < 4; i++) {
      const el = $('#pile' + i);
      const list = ((G.discards || [])[i] || []).filter((e) => !e.takenBy);
      const top = list[list.length - 1];
      const takeable = top && G.takeable === top.tile;
      const p = G.players[i];
      const under = list.slice(-3, -1).map(() => '<i class="under"></i>').join('');
      el.className = 'dpile' + (takeable ? ' takeable' : '') + (takeable && mine ? ' can' : '') + (i === 0 ? ' mine' : '');
      el.innerHTML = `<div class="dstack">${under}${top ? tileHTML(top.tile) : '<div class="dempty"></div>'}</div>
        <div class="dlabel">${i === 0 ? 'Sen' : p.name}${list.length ? ` ×${list.length}` : ''}</div>
        ${takeable && mine ? '<div class="dtake">AL</div>' : ''}`;
    }
  }

  function discardsHTML(only) {
    const idx = only != null ? [only] : [0, 3, 2, 1];
    return idx.map((i) => {
      const p = G.players[i], list = (G.discards || [])[i] || [];
      return `<div class="dh-row"><div class="dh-name">${p.avatar} ${p.name} <small>${SEAT_NAME[i].toUpperCase()}</small></div>
        <div class="dh-tiles">${list.length ? list.map((e) => `<div class="dh-t ${e.takenBy ? 'taken' : ''}">${tileHTML(e.tile)}${e.takenBy ? `<small>↗${e.takenBy.human ? 'sen' : e.takenBy.name}</small>` : ''}</div>`).join('') : '<small>Henüz taş atmadı</small>'}</div></div>`;
    }).join('');
  }

  function showDiscards(only) {
    choose(only != null ? `${G.players[only].name}: atılan taşlar` : '📜 Atılan taşlar',
      `<div class="dh">${discardsHTML(only)}</div><small>Atılış sırası. ↗ = o taşı yerden alan oyuncu.</small>`,
      [{ label: 'Kapat', value: null }]);
  }

  function renderTable() {
    const sel = GM.selectedTiles();
    const me = GM.me();
    const canAdd = sel.length && GM.canWorkTable(me) && GM.canAct() && G.phase === 'play';
    const jk = takeableJokers();
    $('#melds').innerHTML = G.table.length
      ? G.table.map((m) => {
          const ok = canAdd && m.kind !== 'pair' &&
            (R.analyze([...m.tiles, ...sel]) || (sel.length === 1 && R.jokerSwap(m.tiles, sel[0])));
          return `<div class="meld o${m.owner} ${m.kind === 'pair' ? 'pair' : ''} ${ok ? 'can' : ''}" data-mi="${m.id}">${m.tiles.map((t) => tileHTML(t, jk.has(t.id) ? 'okey-take' : '')).join('')}</div>`;
        }).join('')
      : '<div class="empty">Masada henüz per yok</div>';
  }

  function renderCenter() {
    const mine = GM.canAct() && G.phase === 'draw';
    const dp = $('#deckPile');
    dp.textContent = G.deck.length;
    dp.classList.toggle('can', mine);
    const okeyTile = { id: 0, color: R.okey.color, num: R.okey.num, kind: 'normal' };
    $('#indicatorBox').innerHTML =
      `<div>${tileHTML(G.indicator)}<span>Gösterge</span></div><div>${tileHTML(okeyTile)}<span>Okey</span></div>`;
  }

  function renderSlot(p) {
    const b = $('#btnSpin');
    const free = p.spins > 0;
    const paid = GM.canBuySpin(p);
    const can = GM.canAct() && (free || paid);
    b.disabled = !can;
    b.classList.toggle('ready', GM.canAct() && free);
    b.classList.toggle('paid', !free && paid);
    if (!GM.isMyTurn()) b.textContent = 'ÇEVİR';
    else if (p.locked && !free) b.textContent = '🔒 KİLİTLİ';
    else if (free) b.textContent = `ÇEVİR ×${p.spins}`;
    else b.textContent = `ÇEVİR ${GM.ECON.extraSpin}🪙`;
    if (!G.busy) $('#slotWho').textContent = 'SLOT';
  }

  function renderStatus() {
    const sl = $('#statusLine');
    const p = GM.me();
    let msg, hv = [];
    if (G.over) msg = 'El bitti.';
    else if (G.ui.mode && G.ui.mode.type === 'return') msg = `↩ ${G.ui.mode.msg} (${G.ui.mode.count})`;
    else if (!GM.isMyTurn()) { const c = GM.cur(); msg = `${c.avatar} ${c.name} oynuyor…`; }
    else if (G.phase === 'draw') msg = '👉 Sıra sende: desteden çek ya da soldaki AL yığınından al';
    else if ((hv = [...tileHints(p).values()]) && false) msg = '';
    else if (G.mustUse && p.hand.includes(G.mustUse)) msg = `⚠ Yerden aldığın ${R.tileName(G.mustUse)} taşını bu tur kullan`;
    else if (p.opened && hv.some((h) => h.startsWith('can-okey'))) msg = '👉 ★ işaretli taşı okeyin olduğu pere sürükle: okeyi al! Sonra 1 taş at';
    else if (p.opened && hv.some((h) => h.startsWith('can-add'))) msg = '👉 + işaretli taşları masadaki pere sürükle (işle), sonra 1 taş at';
    else if (p.opened) msg = '👉 Grupları Koy ya da 1 taş at';
    else msg = '👉 Perleri ıstakada boşlukla ayırarak diz, Aç. Sonra 1 taş at';
    $('#statusMain').textContent = msg;
    $('#statusLog').textContent = G.log.slice(-2).join('  •  ');
    sl.classList.toggle('return', !!(G.ui.mode && G.ui.mode.type === 'return'));
  }

  function renderCards(p) {
    const n = p.cards.length;
    $('#cardsRow').innerHTML = (n
      ? p.cards.map((k, i) => {
          const d = CARD_DEFS[k];
          return `<div class="card k-${k}" data-ci="${i}" style="--rot:${(i - (n - 1) / 2) * 5}deg;--d:${i * 0.4}s"><div class="ci">${d.icon}</div><div class="cn">${d.name}</div></div>`;
        }).join('')
      : '<div class="nocards">Sürpriz kartın yok — slottan 🃏 yakala</div>') +
      `<div class="cards-hint">${p.charms.map((k) => `<span title="${GM.CHARMS[k].name}: ${GM.CHARMS[k].desc}">${GM.CHARMS[k].icon}</span>`).join('') || '<small>tılsım yok</small>'}<br>kart ${n}/4</div>`;
  }

  function renderActions(p) {
    const sel = GM.selectedTiles();
    const act = GM.canAct();
    const st = GM.rackStatus();
    const set = (a, dis, label) => {
      const b = document.querySelector(`#actions [data-act="${a}"]`);
      b.disabled = dis;
      if (label) b.querySelector('span').textContent = label;
    };
    set('sortRun', !!G.ui.mode);
    set('sortSet', !!G.ui.mode);
    set('suggest', !!G.ui.mode);
    let label;
    if (!p.opened) label = st.total >= p.threshold ? `Aç ${st.total}` : st.pairs.length >= GM.PAIRS_TO_OPEN ? `Çift Aç ${st.pairs.length}` : 'Aç';
    else label = 'Koy';
    set('commit', !act || G.phase !== 'play', label);
    const c = document.querySelector('#actions [data-act="commit"]');
    c.classList.toggle('ready', act && G.phase === 'play' && !p.opened && (st.total >= p.threshold || st.pairs.length >= GM.PAIRS_TO_OPEN));
    set('discard', !act || G.phase !== 'play' || sel.length !== 1);
  }

  // ---------- Istaka ----------
  function renderRack(p) {
    GM.syncSlots();
    const rack = $('#rack');
    rack.style.setProperty('--cols', GM.rackCols());
    const byId = new Map(GM.available().map((t) => [t.id, t]));
    const groups = GM.rackGroups();
    const hints = tileHints(p);
    const gAt = new Map(groups.map((g) => [g.start, g]));
    const inGroup = new Map();
    groups.forEach((g) => g.ids.forEach((id) => inGroup.set(id, g)));
    rack.innerHTML = G.ui.slots.map((id, i) => {
      const t = id != null ? byId.get(id) : null;
      if (!t) return `<div class="rslot empty" data-slot="${i}"></div>`;
      const g = inGroup.get(id);
      const badge = gAt.has(i) && g.kind
        ? `<div class="gbadge gb-${g.kind}" data-gstart="${i}" style="--n:${g.ids.length}">${g.kind === 'meld' ? g.value : 'çift'}</div>` : '';
      const gcls = g && g.kind ? ' g-' + g.kind : '';
      const hint = (hints.get(t.id) || '') + (dragState && dragState.active && dragState.ids.includes(t.id) ? ' placeholder' : '');
      return `<div class="rslot${gcls}" data-slot="${i}">${tileHTML(t, (G.ui.selected.has(t.id) ? 'sel ' : '') + (G.ui.fresh.has(t.id) ? 'fresh ' : '') + hint)}${badge}</div>`;
    }).join('');
    $('#rackWrap').classList.toggle('myturn', GM.isMyTurn());
    rack.classList.toggle('returnmode', !!G.ui.mode);
    rack.classList.toggle('movemode', G.ui.selected.size >= 1 && !G.ui.mode);

    // Köşe sayaç: ıstakadaki perlerin toplamı ve çift sayısı
    const st = GM.rackStatus();
    const info = $('#rackInfo');
    if (!p.opened) {
      const ok = st.total >= p.threshold;
      info.innerHTML = `<span class="ri ${ok ? 'ok' : ''}">Per <b>${st.total}</b>/${p.threshold}</span><span class="ri ${st.pairs.length >= GM.PAIRS_TO_OPEN ? 'ok' : ''}">Çift <b>${st.pairs.length}</b>/${GM.PAIRS_TO_OPEN}</span>`;
    } else {
      info.innerHTML = `<span class="ri">Elde <b>${p.hand.length}</b> taş</span><span class="ri">Ceza <b>${R.handValue(p.hand) * (p.openMode === 'pairs' ? 2 : 1)}</b></span>`;
    }
  }

  // Istakadaki taşlar için ipucu: masaya işlenebilir (+) ya da masadaki okeyi alabilir (★).
  // Elini açmadıysan işaretler soluk görünür.
  function tileHints(p) {
    const m = new Map();
    if (!G.table.length) return m;
    const later = p.opened ? '' : ' later';
    for (const t of GM.available()) {
      if (R.isJoker(t)) continue;
      if (G.table.some((x) => x.kind !== 'pair' && R.jokerSwap(x.tiles, t))) m.set(t.id, 'can-okey' + later);
      else if (R.fitsTable(t, G.table) >= 0) m.set(t.id, 'can-add' + later);
    }
    return m;
  }

  // Masadaki okeylerden hangisini alabileceğini işaretler.
  function takeableJokers() {
    const ids = new Set();
    const p = GM.me();
    if (!p) return ids;
    for (const m of G.table) {
      if (m.kind === 'pair') continue;
      for (const t of GM.available()) { const j = R.jokerSwap(m.tiles, t); if (j) ids.add(j.id); }
    }
    return ids;
  }

  // ---------- Sürükle-bırak ----------
  // Tek taş, seçili taşlar ya da grup rozeti (perin altındaki sayı) sürüklenebilir.
  // Istaka içinde: taşlar arasına bırakılınca diğer taşlar kayar. Sürüklerken canlı önizleme görünür.
  // Istaka dışında: masadaki per (işle) ya da kendi köşen (at).
  let dragState = null;
  let suppressClick = false;

  // Istaka yuva ızgarasının ölçüleri. Sürükleme başında bir kez ölçülür.
  function rackGeom() {
    const slots = document.querySelectorAll('#rack .rslot');
    const c = GM.rackCols();
    const r0 = slots[0].getBoundingClientRect(), r1 = slots[1].getBoundingClientRect(), rr = slots[c].getBoundingClientRect();
    return { x0: r0.left, y0: r0.top, px: r1.left - r0.left, py: rr.top - r0.top, w: r0.width, c, box: $('#rack').getBoundingClientRect() };
  }

  // İmlecin ıstakadaki hedefi: sıra ve gap (iki sütun arası). Taşın sağ yarısı = sonrasına ekle.
  function rackTarget(x, y, d) {
    const g = d.geom, b = g.box;
    if (x < b.left - 6 || x > b.right + 6 || y < b.top - 16 || y > b.bottom + 10) return null;
    const col = Math.max(0, Math.min(g.c - 1, Math.floor((x - g.x0) / g.px)));
    const row = Math.max(0, Math.min(1, Math.floor((y - g.y0) / g.py)));
    const id = d.base[row * g.c + col];
    let gap = col;
    if (id != null && (x - (g.x0 + col * g.px)) / g.w > 0.5) gap = col + 1;
    return { row, gap, key: row + ':' + gap };
  }

  // Önizlemeyi geçici olarak ıstakaya koyup çizer. Gerçek ıstaka değişmez.
  function renderPreview(slots) {
    const orig = G.ui.slots;
    if (slots) G.ui.slots = slots;
    render();
    G.ui.slots = orig;
  }

  function bindDrag() {
    const rack = $('#rack');
    rack.addEventListener('pointerdown', (e) => {
      if (G.ui.mode) return;
      const badge = e.target.closest('.gbadge');
      const tile = e.target.closest('.tile');
      let ids;
      if (badge) {
        const g = GM.rackGroups().find((x) => x.start === +badge.dataset.gstart);
        if (!g) return;
        ids = g.ids;
      } else if (tile) {
        const id = +tile.dataset.id;
        ids = G.ui.selected.has(id) && G.ui.selected.size > 1 ? orderedSelection() : [id];
      } else return;
      dragState = { ids, x: e.clientX, y: e.clientY, active: false, ghost: null, preview: null, key: null };
    });
    window.addEventListener('pointermove', (e) => {
      const d = dragState;
      if (!d) return;
      if (!d.active) {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) return;
        d.active = true;
        d.geom = rackGeom();
        d.base = G.ui.slots.map((id) => (id != null && d.ids.includes(id) ? null : id));
        const tw = getComputedStyle($('#rack')).getPropertyValue('--tw');
        d.ghost = document.createElement('div');
        d.ghost.className = 'drag-ghost';
        d.ghost.style.setProperty('--tw', tw);
        const byId = new Map(GM.available().map((t) => [t.id, t]));
        d.ghost.innerHTML = d.ids.map((id) => tileHTML(byId.get(id))).join('');
        document.body.appendChild(d.ghost);
        render();
      }
      d.ghost.style.left = e.clientX + 'px';
      d.ghost.style.top = e.clientY + 'px';
      document.querySelectorAll('.target').forEach((x) => x.classList.remove('target'));
      const rt = rackTarget(e.clientX, e.clientY, d);
      if (rt) {
        if (rt.key !== d.key) {
          d.key = rt.key;
          d.preview = GM.previewMove(d.ids, rt.row, rt.gap);
          renderPreview(d.preview);
        }
        return;
      }
      if (d.key) { d.key = null; d.preview = null; render(); }
      const tgt = dropTarget(e.clientX, e.clientY);
      if (tgt) tgt.el.classList.add('target');
    });
    window.addEventListener('pointerup', async (e) => {
      const d = dragState;
      if (!d) return;
      if (!d.active) { dragState = null; return; }
      d.ghost.remove();
      document.querySelectorAll('.target').forEach((x) => x.classList.remove('target'));
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 60);
      const inRack = rackTarget(e.clientX, e.clientY, d);
      const tgt = inRack ? null : dropTarget(e.clientX, e.clientY);
      dragState = null;
      if (inRack) { A.applySlots(d.preview); return; }
      if (!tgt) { render(); return; }
      if (tgt.type === 'meld') await A.addIds(tgt.meld, d.ids);
      else if (tgt.type === 'discard') {
        if (d.ids.length !== 1) { toast('Yere sadece 1 taş atılır'); render(); return; }
        await A.discardId(d.ids[0]);
      } else render();
    });
  }
  function dropTarget(x, y) {
    const over = document.elementFromPoint(x, y);
    if (!over) return null;
    const meld = over.closest('#melds .meld');
    if (meld) return { type: 'meld', meld: +meld.dataset.mi, el: meld };
    const pile = over.closest('#pile0');
    if (pile) return { type: 'discard', el: pile };
    return null;
  }
  // Seçili taşları ıstakadaki sırasıyla döndürür.
  function orderedSelection() {
    return G.ui.slots.filter((id) => id != null && G.ui.selected.has(id));
  }

  // ---------- Slot animasyonu ve efektleri ----------
  function spinAnim(res, p) {
    $('#slotWho').textContent = p.human ? 'ŞANSINI DENE!' : `${p.name} çeviriyor`;
    const slot = $('#slot');
    slot.classList.remove('win', 'tease', 'bust');
    slot.classList.add('spinning');
    const tease = res[0] === res[1];
    const strips = [...document.querySelectorAll('#slot .strip')];
    const H = strips[0].parentElement.clientHeight;
    const proms = strips.map((s, i) => new Promise((done) => {
      const seq = [];
      const extra = i === 2 && tease ? 10 : 0;
      for (let k = 0; k < 12 + i * 5 + extra; k++) seq.push(SYM_KEYS[Math.floor(Math.random() * SYM_KEYS.length)]);
      seq.push(res[i]);
      s.style.transition = 'none';
      s.style.transform = 'translateY(0)';
      s.innerHTML = [s.dataset.cur || 'seven', ...seq].map((k) => `<div class="cell">${SYM_HTML[k]}</div>`).join('');
      void s.offsetHeight;
      // İlk iki makara aynıysa son makara gerilim için yavaşlar.
      const dur = (0.8 + i * 0.3 + (i === 2 && tease ? 0.9 : 0)) / G.speed;
      s.parentElement.classList.add('blur');
      s.style.transition = `transform ${dur}s cubic-bezier(.15,.75,.25,1.06)`;
      s.style.transform = `translateY(${-seq.length * H}px)`;
      if (i === 1 && tease) setTimeout(() => slot.classList.add('tease'), (0.8 + 0.3) * 1000 / G.speed);
      setTimeout(() => {
        s.dataset.cur = res[i];
        s.style.transition = 'none';
        s.style.transform = 'translateY(0)';
        s.innerHTML = `<div class="cell land">${SYM_HTML[res[i]]}</div>`;
        s.parentElement.classList.remove('blur');
        done();
      }, dur * 1000 + 40);
    }));
    return Promise.all(proms).then(() => {
      slot.classList.remove('spinning', 'tease');
      const [a, b, c] = res;
      if (a === b || b === c || a === c) slot.classList.add('win'); else slot.classList.add('bust');
      return new Promise((r) => setTimeout(r, 250 / G.speed));
    });
  }

  // Parçacık patlaması: bir noktadan rastgele yönlere uçan emoji ya da renkli kareler.
  function burst(x, y, n, chars, spread = 160) {
    const layer = $('#fxLayer');
    for (let i = 0; i < n; i++) {
      const el = document.createElement('span');
      el.className = 'pt';
      const ch = chars[Math.floor(Math.random() * chars.length)];
      if (ch.startsWith('#')) { el.classList.add('sq'); el.style.background = ch; } else el.textContent = ch;
      const ang = Math.random() * Math.PI * 2, dist = spread * (0.4 + Math.random());
      el.style.left = x + 'px'; el.style.top = y + 'px';
      el.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
      el.style.setProperty('--dy', Math.sin(ang) * dist - 60 + 'px');
      el.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
      el.style.animationDuration = (0.9 + Math.random() * 0.7) / G.speed + 's';
      layer.appendChild(el);
      setTimeout(() => el.remove(), 1700 / G.speed);
    }
  }
  function centerOf(sel) {
    const r = $(sel).getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }
  function slotFx(kind, sym) {
    const [x, y] = centerOf('#slot');
    if (kind === 'triple') {
      const app = $('#app');
      app.classList.remove('shake'); void app.offsetWidth; app.classList.add('shake');
      const fl = document.createElement('div'); fl.className = 'flash'; $('#fxLayer').appendChild(fl);
      setTimeout(() => fl.remove(), 700);
      const icon = { seven: '7️⃣', star: '⭐', cherry: '🍒', bell: '🔔', skull: '💀', card: '🃏' }[sym];
      burst(x, y, 34, ['#ffcc3d', '#ff5fa2', '#4ee0b5', '#5b8cff', '#ffffff', '🪙', icon], 220);
      setTimeout(() => burst(innerWidth / 2, innerHeight * 0.4, 26, ['🪙', '✨', icon, '#ffcc3d'], 260), 250 / G.speed);
    } else if (kind === 'pair') {
      burst(x, y, 14, ['✨', '🪙', '#ffcc3d', '#ffffff'], 110);
    } else {
      burst(x, y - 10, 5, ['💨'], 50);
    }
  }

  // ---------- Banner, toast, diyalog ----------
  function banner(title, sub, tone = 'big') {
    return new Promise((res) => {
      const b = $('#banner');
      b.className = '';
      void b.offsetWidth;
      b.innerHTML = `${tone === 'big' ? '<div class="rays"></div>' : ''}<div class="bt">${title}</div>${sub ? `<div class="bs">${sub}</div>` : ''}`;
      b.className = 'show tone-' + tone;
      const d = (tone === 'big' ? 1700 : 1100) / G.speed;
      setTimeout(() => { b.className = ''; res(); }, d);
    });
  }

  let toastTimer = null;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  function choose(title, desc, options) {
    return new Promise((res) => {
      const ov = $('#overlay');
      ov.innerHTML = `<div class="dialog"><h3>${title}</h3><div class="ddesc">${desc}</div><div class="opts">${options.map((o, i) =>
        `<button data-i="${i}" class="${o.cls || ''}">${o.label}</button>`).join('')}</div></div>`;
      ov.classList.add('show');
      ov.onclick = (e) => {
        const b = e.target.closest('button[data-i]');
        if (!b) return;
        ov.classList.remove('show');
        ov.onclick = null;
        res(options[+b.dataset.i].value);
      };
    });
  }

  function roundEnd(w, rows, notes = []) {
    const ov = $('#overlay');
    const sorted = G.players.slice().sort((a, b) => a.total - b.total);
    ov.innerHTML = `<div class="dialog">
      <h3>${w ? (w.human ? '🎉 Eli bitirdin!' : `${w.avatar} ${w.name} eli bitirdi`) : '🀫 Deste bitti'}</h3>
      ${notes.length ? `<p><b style="color:var(--gold)">${notes.join(' • ')}</b></p>` : ''}
      <p>En düşük puan kazanır. Bitiren −101 (elden −202), açamayan +202, açan elinde kalanların toplamını yazar (çiftle açan 2 kat).</p>
      <table><tr><th>Oyuncu</th><th>Durum</th><th>Kalan</th><th>Ceza</th><th>El</th><th>Toplam</th><th>🪙</th></tr>
      ${rows.map((r) => `<tr class="${r.p === w ? 'win' : ''}"><td>${r.p.avatar} ${r.p.name}</td>
        <td>${r.p === w ? 'Bitirdi' : r.opened ? (r.openMode === 'pairs' ? 'Çift' : 'Açtı') : 'Açamadı'}</td><td>${r.left}</td><td>${r.penalty || '-'}</td>
        <td>${r.s > 0 ? '+' : ''}${r.s}</td><td><b>${r.p.total}</b></td><td>+${r.coins}</td></tr>`).join('')}
      </table>
      <p style="margin-top:10px">Lider: <b>${sorted[0].avatar} ${sorted[0].name}</b> (${sorted[0].total})</p>
      <div class="opts"><button class="primary" data-a="next">Dükkân 🛒</button><button data-a="new">Yeni Oyun</button></div>
    </div>`;
    ov.classList.add('show');
    ov.onclick = (e) => {
      const b = e.target.closest('button[data-a]');
      if (!b) return;
      ov.classList.remove('show'); ov.onclick = null;
      if (b.dataset.a === 'next') showShop(); else GM.newGame();
    };
  }

  // ---------- Dükkân (el arası) ----------
  function showShop() {
    const p = GM.me();
    const offers = GM.shopOffers(p);
    const ov = $('#overlay');
    const draw = () => {
      ov.innerHTML = `<div class="dialog shop">
        <h3>🛒 Dükkân</h3>
        <p>Jetonun: <b class="gold">🪙 ${p.coins}</b> · Kart ${p.cards.length}/4 · Tılsım ${p.charms.length}/${GM.ECON.maxCharms}</p>
        <div class="offers">${offers.map((o, i) => {
          const d = o.type === 'card' ? CARD_DEFS[o.key] : GM.CHARMS[o.key];
          const full = o.type === 'card' ? p.cards.length >= 4 : p.charms.length >= GM.ECON.maxCharms;
          const dis = o.sold || full || p.coins < o.price;
          return `<div class="offer t-${o.type} ${o.sold ? 'sold' : ''}">
            <div class="oi">${d.icon}</div><div class="on">${d.name}</div>
            <div class="ot">${o.type === 'card' ? 'Sürpriz kart' : 'Tılsım (kalıcı)'}</div>
            <div class="od">${d.desc}</div>
            <button data-buy="${i}" ${dis ? 'disabled' : ''}>${o.sold ? 'Alındı' : `🪙 ${o.price}`}</button></div>`;
        }).join('')}</div>
        ${p.charms.length ? `<p>Tılsımların: ${p.charms.map((k) => `${GM.CHARMS[k].icon} ${GM.CHARMS[k].name}`).join(' · ')}</p>` : ''}
        <div class="opts"><button class="primary" data-a="go">Sonraki El ▶</button></div></div>`;
    };
    draw();
    ov.classList.add('show');
    ov.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.dataset.buy != null) { if (GM.buy(p, offers[+b.dataset.buy])) { draw(); render(); } return; }
      if (b.dataset.a === 'go') { ov.classList.remove('show'); ov.onclick = null; GM.newRound(); }
    };
  }

  // Jeton kazanınca üst bardaki jeton çipinden yukarı uçan yazı.
  function coin(n, why) {
    const chip = document.querySelector('#coinChip');
    const fx = document.createElement('div');
    fx.className = 'coinfx ' + (n < 0 ? 'neg' : '');
    fx.textContent = `${n > 0 ? '+' : ''}${n} 🪙${why ? ' ' + why : ''}`;
    const r = chip ? chip.getBoundingClientRect() : { left: innerWidth / 2, bottom: 40, width: 0 };
    fx.style.left = r.left + r.width / 2 + 'px';
    fx.style.top = r.bottom + 4 + 'px';
    document.body.appendChild(fx);
    setTimeout(() => fx.remove(), 1400);
    render();
  }

  // ---------- Sohbet ve çay ----------
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const QUICK = ['Hadi oyna 😅', 'Elin bol olsun', 'Okey bende 😎', 'Vay be!', 'Şansa bak 🎰', 'Ocakçı, çay!', 'Bu el benim', 'Pes etmem 💪'];
  const LINES = {
    open: ['Açtım bakalım!', 'Hadi bakalım, el açıldı', 'Bu el benim gibi 😎', 'Per per per!'],
    robbed: ['Hey! Taşlarım nerede?', 'Bu soygun! 😤', 'Polis çağırıyorum', 'Kardeşim yavaş ol!'],
    jackpot: ['JACKPOT! 🎰', 'Vay vay vay!', 'Şansıma bak!', 'Bugün günümdeyim'],
    win: ['Bitti! Kalanlar yazsın 😏', 'Ellerinize sağlık', 'Bir el daha?', 'Çayları ben ısmarlarım'],
    thanks: ['Sağ ol, eksik olma ☕', 'Çay iyi geldi', 'Eline sağlık!', 'Tavşan kanı, süper'],
    reply: ['Haha', 'Bakarız 😏', 'Sen önce elini aç', 'Hadi hadi', 'Tamam abi', 'Şansın bol olsun', 'Ocakçı bize de çay!'],
  };
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  let unread = 0;

  // Botların olaylara verdiği tepki. İnsan oyuncu için bir şey yazmaz.
  function chatEvent(p, type, other) {
    if (!p || p.human || !LINES[type]) return;
    if (type !== 'thanks' && Math.random() < 0.35) return;
    let text = pick(LINES[type]);
    if (type === 'thanks' && other) text = `${other.human ? '' : other.name + ', '}${text}`;
    GM.say(p, text);
  }

  function chatUpdate(p) {
    if (!$('#chatPanel').classList.contains('show') && p && !p.human) unread++;
    renderChat();
    render();
    setTimeout(render, 2700);
  }

  function renderChat() {
    $('#chatBadge').textContent = unread ? unread : '';
    $('#chatBadge').classList.toggle('on', unread > 0);
    const log = $('#chatLog');
    log.innerHTML = G.chat.map((m) => m.sys
      ? `<div class="cm sys">${esc(m.text)}</div>`
      : `<div class="cm ${m.from.human ? 'me' : ''}"><b>${m.from.avatar} ${m.from.human ? 'Sen' : m.from.name}</b> ${esc(m.text)}</div>`).join('') || '<div class="cm sys">Henüz mesaj yok. Bir çay ısmarla! ☕</div>';
    log.scrollTop = log.scrollHeight;
    const me = GM.me();
    if (!me) return;
    $('.chat-tea').innerHTML = `<span>☕ Çay ısmarla (🪙${GM.TEA.price}, alan +${GM.TEA.gift}🪙):</span>` +
      G.players.filter((o) => !o.human).map((o) => `<button data-tea="${G.players.indexOf(o)}" ${me.coins < GM.TEA.price ? 'disabled' : ''}>${o.avatar} ${o.name}</button>`).join('') +
      `<button data-tea="all" ${me.coins < GM.TEA.all ? 'disabled' : ''}>🫖 Masaya (🪙${GM.TEA.all})</button>`;
    $('.chat-quick').innerHTML = QUICK.map((q) => `<button data-q="${esc(q)}">${esc(q)}</button>`).join('');
  }

  function sendChat(text) {
    text = text.trim();
    if (!text) return;
    GM.say(GM.me(), text);
    // Botlardan biri bazen cevap verir.
    if (Math.random() < 0.7) {
      const bot = G.players[1 + Math.floor(Math.random() * 3)];
      setTimeout(() => GM.say(bot, pick(/çay/i.test(text) ? LINES.thanks : LINES.reply)), 900 + Math.random() * 1200);
    }
  }

  // Çay bardağı ısmarlayanın yanından alanın yanına uçar.
  function teaFx(from, toList) {
    const src = $(SEAT_EL[G.players.indexOf(from)]).getBoundingClientRect();
    for (const to of toList) {
      const dst = $(SEAT_EL[G.players.indexOf(to)]).getBoundingClientRect();
      const el = document.createElement('div');
      el.className = 'teafly';
      el.innerHTML = teaHTML(1);
      el.style.left = src.left + src.width / 2 + 'px';
      el.style.top = src.top + src.height / 2 + 'px';
      $('#fxLayer').appendChild(el);
      el.animate([
        { transform: 'translate(-50%,-50%) scale(.6)' },
        { transform: `translate(calc(-50% + ${(dst.left - src.left) / 2}px), calc(-50% + ${(dst.top - src.top) / 2 - 60}px)) scale(1.6)` },
        { transform: `translate(calc(-50% + ${dst.left + dst.width / 2 - src.left - src.width / 2}px), calc(-50% + ${dst.top + dst.height / 2 - src.top - src.height / 2}px)) scale(1)` },
      ], { duration: 900 / G.speed, easing: 'ease-in-out' }).onfinish = () => {
        el.remove();
        const [x, y] = [dst.left + dst.width / 2, dst.top + dst.height / 2];
        burst(x, y, 6, ['☕', '✨'], 50);
      };
    }
    if (toList.some((t) => t.human)) toast(`☕ ${from.name} sana çay ısmarladı! (+${GM.TEA.gift}🪙)`);
    renderChat();
    setTimeout(render, 900 / G.speed);
  }

  function openChat(show) {
    $('#chatPanel').classList.toggle('show', show);
    if (show) { unread = 0; renderChat(); }
  }

  // ---------- Yardım ----------
  function helpHTML() {
    const sym = (k) => SYM_HTML[k];
    const rows = (kind) => Object.entries(COMBOS[kind]).map(([k, c]) =>
      `<tr><td>${kind === 'triple' ? sym(k) + sym(k) + sym(k) : sym(k) + sym(k)}</td><td><b>${c.name}</b><br>${c.desc}</td></tr>`).join('');
    return `<div class="title-big">SLOT<b>101</b></div>
      <h4>Nasıl oynanır</h4>
      <ul>
        <li>Taşları ıstakada <b>boşlukla ayrılmış gruplar</b> halinde diz. Geçerli perin altında puanı, çiftin altında "çift" yazar.</li>
        <li>Sol alttaki sayaç ıstakadaki perlerin toplamını gösterir (ör. Per 87/101).</li>
        <li><b>Aç</b> düğmesi ıstakadaki geçerli grupları yere açar.</li>
        <li><b>Seri Diz</b> taşları renk ve sıraya göre, <b>Çift Diz</b> çiftlere göre dizer. <b>Öner</b> en yüksek puanlı perleri bulup dizer.</li>
        <li>Taşı iki taşın arasına sürükle: diğer taşlar kayar, taş araya girer (ör. 9 10 · 12 13 arasına 11). Sürüklerken yeni dizilişi görürsün.</li>
        <li>Perin altındaki sayıyı sürüklersen bütün per taşınır.</li>
        <li>Taşa iki kez dokun: bütün grubu seçer. Seçili taşları birlikte sürükleyebilirsin.</li>
        <li>Taşı masadaki pere sürükle = işle. Taşı kendi köşene (sağ alt) sürükle = at.</li>
      </ul>
      <h4>Temel 101 kuralları</h4>
      <ul>
        <li>4 oyuncu, 106 taş. Göstergenin bir üstü <b>okey</b> (her şeyin yerine geçer). Sahte okey ♣ okeyin değerini taşır.</li>
        <li>Sırada: desteden ya da solundaki köşeden (AL) 1 taş çek → per koy / işle → 1 taş at.</li>
        <li>Her oyuncu attığı taşı sağındaki köşeye koyar. Köşelerde herkesin attığı taşlar görünür.</li>
        <li>Per: aynı renk ardışık seri (3+) ya da aynı sayı farklı renk grup (3–4).</li>
        <li>İlk açılışta perlerin toplamı en az <b>101</b> olmalı. Ya da <b>5 çift</b> ile açarsın.</li>
        <li>Çiftten açan sadece çift koyar ve eli 2 kat ceza sayılır. Masada çiftten açan biri varsa, perden açanlar da çift koyabilir.</li>
        <li>Elini açtığın tur dahil, masadaki her pere taş işleyebilirsin. İşlenebilir taşlarda yeşil <b>+</b> işareti çıkar.</li>
        <li><b>Okey alma:</b> masadaki bir perde okey varsa (ör. 10 ★ 12), yerini tutan gerçek taşı (11) koyup okeyi alırsın. O taşta sarı <b>★</b> işareti çıkar. Okeyi kaptıran per sahibi <b>+101 ceza</b> yer.</li>
        <li><b>Yerden alma:</b> yerden aldığın taşı o tur kullanmalısın. Açmadıysan o tur açmalısın. Yoksa +101 ceza.</li>
        <li>İşlenebilecek bir taşı atarsan <b>+101 ceza</b>.</li>
        <li><b>Bitirme:</b> bitiren −101. Elden bitirme −202. Çiftten, elden ya da okey atarak bitirme rakiplerin puanını 2 kat yapar.</li>
      </ul>
      <h4>🎰 Slot (her tur 1 bedava çevirme)</h4>
      <table class="combo-tbl">${rows('triple')}${rows('pair')}</table>
      <h4>🪙 Jeton ekonomisi</h4>
      <ul>
        <li>Oyuna ${GM.ECON.start} jetonla başlarsın. Jeton, kart ve tılsımlar eller arasında kalır.</li>
        <li>Kazanç: slot ikilisi +${GM.ECON.pairWin}, üçlüsü +${GM.ECON.tripleWin}, el açma +${GM.ECON.open}, her işlenen taş +${GM.ECON.layTile}, okey alma +${GM.ECON.okeySwap}, el bitirme +${GM.ECON.roundWin}, her el sonu +${GM.ECON.roundBase}.</li>
        <li>Bedava hakkın bitince 1 çevirme ${GM.ECON.extraSpin} jeton (turda en çok ${GM.ECON.maxBought}).</li>
        <li>El arası <b>dükkân</b>: sürpriz kart (${GM.ECON.cardPrice}) ve kalıcı tılsım al (en çok ${GM.ECON.maxCharms}).</li>
        <li>💬 sohbetten <b>çay ısmarla</b>: 1 kişiye ${GM.TEA.price}, masaya ${GM.TEA.all} jeton. Çay alan +${GM.TEA.gift} jeton kazanır, yanında çay bardağı görünür.</li>
      </ul>
      <table class="combo-tbl">${Object.values(GM.CHARMS).map((c) => `<tr><td>${c.icon}</td><td><b>${c.name}</b> (🪙${c.price})<br>${c.desc}</td></tr>`).join('')}</table>
      <h4>🃏 Sürpriz kartlar (en çok 4, sadece kendi sıranda)</h4>
      <ul>${Object.values(CARD_DEFS).map((d) => `<li><b>${d.icon} ${d.name}</b> — ${d.desc}</li>`).join('')}</ul>
      <h4>Diğer</h4>
      <ul>
        <li>Taş isteyen kartlar için önce 1 taş seç, sonra karta dokun.</li>
        <li>Bir köşe yığınına, oyuncu paneline ya da 📜 düğmesine dokun: atılan bütün taşları görürsün.</li>
        <li>🛠 test paneli: slot sonucunu zorla, kart ver, jeton ekle, oyunu hızlandır.</li>
      </ul>`;
  }

  function showHelp(first) {
    const ov = $('#overlay');
    ov.innerHTML = `<div class="dialog">${helpHTML()}<div class="opts"><button class="primary" data-a="ok">${first ? 'Oyna ▶' : 'Tamam'}</button></div></div>`;
    ov.classList.add('show');
    ov.onclick = (e) => {
      if (!e.target.closest('button[data-a]')) return;
      ov.classList.remove('show'); ov.onclick = null;
      if (first) { GM.newGame(); renderChat(); }
    };
  }

  function buildDev() {
    const p = $('#devPanel');
    const combos = ['seven', 'star', 'card', 'cherry', 'bell', 'skull'];
    p.innerHTML = `<h5>Sonraki çevirme (üçlü)</h5><div class="row">${combos.map((k) => `<button data-f="${k}">${SYM_HTML[k]}</button>`).join('')}</div>
      <h5>Sonraki çevirme (ikili)</h5><div class="row">${combos.map((k) => `<button data-p="${k}">${SYM_HTML[k]}²</button>`).join('')}</div>
      <h5>Kart ver</h5><div class="row">${GM.CARD_KEYS.map((k) => `<button data-c="${k}">${CARD_DEFS[k].icon}</button>`).join('')}</div>
      <h5>Diğer</h5><div class="row"><button data-x="spin">+1 çevirme</button><button data-x="okey">+Bonus okey</button><button data-x="coin">+100 🪙</button></div>
      <h5>Bot hızı</h5><div class="row">${[1, 2, 4].map((s) => `<button data-s="${s}" class="${G.speed === s ? 'on' : ''}">×${s}</button>`).join('')}</div>`;
    p.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const me = GM.me();
      if (b.dataset.f) { G.forceSpin = [b.dataset.f, b.dataset.f, b.dataset.f]; toast('Sonraki çevirme ayarlandı'); }
      if (b.dataset.p) { const o = b.dataset.p === 'cherry' ? 'bell' : 'cherry'; G.forceSpin = [b.dataset.p, b.dataset.p, o]; toast('Sonraki çevirme ayarlandı'); }
      if (b.dataset.c) { GM.giveCard(me, 1, b.dataset.c); render(); }
      if (b.dataset.x === 'spin') { me.spins++; render(); }
      if (b.dataset.x === 'coin') { me.coins += 100; render(); renderChat(); }
      if (b.dataset.x === 'okey') { const t = R.makeTile(null, null, 'bonus'); me.hand.push(t); G.ui.fresh.add(t.id); render(); }
      if (b.dataset.s) { G.speed = +b.dataset.s; buildDev(); }
    };
  }

  // ---------- Olaylar ----------
  let lastTap = { id: null, t: 0 };
  function bind() {
    $('#rack').addEventListener('click', (e) => {
      if (suppressClick) return;
      const t = e.target.closest('.tile');
      if (t) {
        const id = +t.dataset.id, now = Date.now();
        if (lastTap.id === id && now - lastTap.t < 330) {
          // İkinci dokunma: ilk dokunmanın seçimini geri al, bütün grubu seç.
          A.tapTile(id);
          A.selectGroupOf(id);
          lastTap = { id: null, t: 0 };
          return;
        }
        lastTap = { id, t: now };
        A.tapTile(id);
        return;
      }
      const s = e.target.closest('.rslot.empty');
      if (s && G.ui.selected.size) { A.moveGroup(orderedSelection(), +s.dataset.slot); G.ui.selected.clear(); render(); }
    });
    bindDrag();
    $('#melds').addEventListener('click', (e) => { const m = e.target.closest('.meld'); if (m) A.addTo(+m.dataset.mi); });
    $('#deckPile').addEventListener('click', () => A.drawDeck());
    document.querySelectorAll('.dpile').forEach((el) => el.addEventListener('click', () => {
      if (el.classList.contains('can')) A.drawDiscard();
      else showDiscards(+el.dataset.pile);
    }));
    $('#btnSpin').addEventListener('click', () => A.spin());
    $('#cardsRow').addEventListener('click', (e) => { const c = e.target.closest('.card'); if (c) A.tapCard(+c.dataset.ci); });
    $('#actions').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      ({ sortRun: () => A.sort('series'), sortSet: () => A.sort('pairs'), suggest: A.suggest, commit: A.commit, discard: A.discard })[b.dataset.act]();
    });
    $('#btnHelp').addEventListener('click', () => showHelp(false));
    $('#btnDiscards').addEventListener('click', () => showDiscards(null));
    $('#btnChat').addEventListener('click', () => openChat(!$('#chatPanel').classList.contains('show')));
    $('#chatClose').addEventListener('click', () => openChat(false));
    $('#chatForm').addEventListener('submit', (e) => { e.preventDefault(); sendChat($('#chatInput').value); $('#chatInput').value = ''; });
    $('#chatPanel').addEventListener('click', (e) => {
      const q = e.target.closest('[data-q]');
      if (q) sendChat(q.dataset.q);
      const t = e.target.closest('[data-tea]');
      if (t && !t.disabled) {
        const me = GM.me();
        const to = t.dataset.tea === 'all' ? G.players.filter((o) => o !== me) : [G.players[+t.dataset.tea]];
        if (GM.buyTea(me, to)) { coin(-(to.length > 1 ? GM.TEA.all : GM.TEA.price), 'Çay'); }
      }
    });
    document.querySelectorAll('.seat').forEach((el) => el.addEventListener('click', () => showDiscards(+el.dataset.seat)));
    $('#btnDev').addEventListener('click', () => { buildDev(); $('#devPanel').classList.toggle('show'); });
    document.querySelectorAll('#slot .strip').forEach((s, i) => {
      const k = ['seven', 'star', 'cherry'][i]; s.dataset.cur = k; s.innerHTML = `<div class="cell">${SYM_HTML[k]}</div>`;
    });
  }

  window.UI = { render, toast, banner, choose, spinAnim, roundEnd, tileHTML, coin, showShop, slotFx, chatEvent, chatUpdate, teaFx };
  bind();
  showHelp(true);
})();
