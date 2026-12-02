// Slot101 — arayüz: render, animasyonlar, diyaloglar, olay bağlama.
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
  const SEAT_NAME = { 1: 'Sağ', 2: 'Karşı', 3: 'Sol' };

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

  // ---------- Render ----------
  let freshTimer = null;
  function render() {
    if (!G.players.length) return;
    const p = GM.me();
    // seçimi temizle
    const ids = new Set(GM.available().map((t) => t.id));
    for (const id of [...G.ui.selected]) if (!ids.has(id)) G.ui.selected.delete(id);

    renderTop(p); renderOpps(); renderTable(); renderCenter(); renderSlot(p);
    renderStatus(); renderCards(p); renderStage(p); renderActions(p); renderRack();

    clearTimeout(freshTimer);
    freshTimer = setTimeout(() => G.ui.fresh.clear(), 700);
  }

  function renderTop(p) {
    $('#roundInfo').innerHTML =
      `<span class="chip">El <b>${G.round}</b></span>` +
      `<span class="chip" title="Oyun yönü">${G.dir === 1 ? '↺' : '↻'}</span>` +
      `<span class="chip" title="Puan">⚑ <b>${p.total}</b></span>` +
      `<span class="chip coin" id="coinChip">🪙 <b>${p.coins}</b></span>`;
  }

  function renderOpps() {
    const nextIdx = G.players.indexOf(GM.nextOf(G.players[G.turn]));
    const ids = { 1: '#seatRight', 2: '#seatTop', 3: '#seatLeft' };
    for (const i of SEATS) {
      const p = G.players[i];
      const el = $(ids[i]);
      const tag = p.opened ? `<span class="tag ${p.openMode === 'pairs' ? 'pairs' : ''}">${p.openMode === 'pairs' ? 'ÇİFT' : 'AÇTI'}</span>` : '';
      const st = [p.locked ? '🔒' : '', p.skipNext ? '⦸ pas' : '', !p.opened ? `baraj ${p.threshold}` : ''].filter(Boolean).join(' ');
      const backs = `<div class="backs">${'<i></i>'.repeat(Math.min(p.hand.length, i === 2 ? 22 : 12))}</div>`;
      const next = !G.over && nextIdx === i && G.turn !== i ? '<span class="next">sıradaki</span>' : '';
      const charms = p.charms.map((k) => GM.CHARMS[k].icon).join('');
      const last = lastDiscardHTML(i);
      el.classList.toggle('active', G.turn === i && !G.over);
      if (i === 2) {
        el.innerHTML = `${next}<span class="slabel">▲ ${SEAT_NAME[i].toUpperCase()}</span><div class="ava">${p.avatar}</div>
          <div><div class="sname">${p.name} ${tag} <span class="charms">${charms}</span></div><div class="smeta">▮${p.hand.length} · ✦${p.cards.length} · 🪙${p.coins} · ⚑${p.total} <span class="sstat">${st}</span></div></div>${last}`;
      } else {
        el.innerHTML = `${next}<span class="slabel">${i === 3 ? '◀ SOL' : 'SAĞ ▶'}</span><div class="ava">${p.avatar}</div>
          <div class="sname">${p.name}</div>${tag}
          <div class="smeta"><span>▮${p.hand.length}</span><span>✦${p.cards.length}</span><span>🪙${p.coins}</span><span>⚑${p.total}</span></div>
          <div class="charms">${charms}</div><div class="sstat">${st}</div>${last}${backs}`;
      }
    }
    const pb = $('#peekBar');
    if (G.peek != null && !G.over) {
      const p = G.players[G.peek];
      pb.innerHTML = `<b>👁 ${p.name} (${SEAT_NAME[G.peek]}):</b>${R.sortTiles(p.hand).map((t) => tileHTML(t)).join('')}`;
      pb.classList.add('show');
    } else { pb.classList.remove('show'); pb.innerHTML = ''; }
  }

  // Oyuncunun son attığı taş. Dokununca tüm geçmiş açılır.
  function lastDiscardHTML(i) {
    const list = (G.discards || [])[i] || [];
    const e = list[list.length - 1];
    if (!e) return '<div class="lastd empty">atmadı</div>';
    const taken = e.takenBy ? `<span class="tk">↗${e.takenBy.human ? 'sen' : e.takenBy.name}</span>` : '';
    return `<div class="lastd" title="Atılan taşlar">${tileHTML(e.tile)}<span>attı ×${list.length}</span>${taken}</div>`;
  }

  function discardsHTML(only) {
    const idx = only != null ? [only] : [0, 3, 2, 1];
    return idx.map((i) => {
      const p = G.players[i], list = (G.discards || [])[i] || [];
      const seat = i === 0 ? 'SEN' : SEAT_NAME[i].toUpperCase();
      return `<div class="dh-row"><div class="dh-name">${p.avatar} ${p.name} <small>${seat}</small></div>
        <div class="dh-tiles">${list.length ? list.map((e) => `<div class="dh-t ${e.takenBy ? 'taken' : ''}">${tileHTML(e.tile)}${e.takenBy ? `<small>↗${e.takenBy.human ? 'sen' : e.takenBy.name}</small>` : ''}</div>`).join('') : '<small>Henüz taş atmadı</small>'}</div></div>`;
    }).join('');
  }

  function showDiscards(only) {
    choose(only != null ? `${G.players[only].name}: atılan taşlar` : '📜 Atılan taşlar',
      `<div class="dh">${discardsHTML(only)}</div><small>Sıra: atılış sırası. ↗ = o taşı yerden alan oyuncu.</small>`,
      [{ label: 'Kapat', value: null }]);
  }

  function renderTable() {
    const sel = GM.selectedTiles();
    const canAdd = sel.length && GM.canWorkTable(GM.me()) && GM.canAct() && G.phase === 'play';
    $('#melds').innerHTML = G.table.length
      ? G.table.map((m) => {
          const ok = canAdd && m.kind !== 'pair' &&
            (R.analyze([...m.tiles, ...sel]) || (sel.length === 1 && R.jokerSwap(m.tiles, sel[0])));
          return `<div class="meld o${m.owner} ${m.kind === 'pair' ? 'pair' : ''} ${ok ? 'can' : ''}" data-mi="${m.id}">${m.tiles.map((t) => tileHTML(t)).join('')}</div>`;
        }).join('')
      : '<div class="empty">Masada henüz per yok</div>';
  }

  function renderCenter() {
    const mine = GM.canAct() && G.phase === 'draw';
    const dp = $('#deckPile');
    dp.textContent = G.deck.length;
    dp.classList.toggle('can', mine);
    const top = G.discard[G.discard.length - 1];
    const disc = $('#discardPile');
    const by = top && top.by != null ? G.players[top.by] : null;
    const who = by ? ` • ${by.human ? 'sen' : by.name}` : '';
    disc.innerHTML = (top ? tileHTML(top) : '') + `<span class="lbl">YER${who}</span>`;
    disc.classList.toggle('can', mine && !!top && !GM.me().locked);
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
    let msg;
    if (G.over) msg = 'El bitti.';
    else if (G.ui.mode && G.ui.mode.type === 'return') msg = `↩ ${G.ui.mode.msg} (${G.ui.mode.count})`;
    else if (!GM.isMyTurn()) { const c = GM.cur(); msg = `${c.avatar} ${c.name} oynuyor…`; }
    else if (G.phase === 'draw') msg = '👉 Sıra sende: ortadan ya da yerden taş çek (önce slotu çevirebilirsin)';
    else if (G.mustUse && p.hand.includes(G.mustUse)) msg = `⚠ Yerden aldığın ${R.tileName(G.mustUse)} taşını bu tur kullan`;
    else if (p.opened && !GM.canWorkTable(p)) msg = '👉 Açtığın tur işleyemezsin. 1 taş at';
    else if (p.opened) msg = `👉 ${p.openMode === 'pairs' ? 'Çift' : 'Per'} koy, masaya işle ya da okey al, sonra 1 taş at`;
    else msg = `👉 Aç: per ${GM.stagedTotal()}/${p.threshold} ya da çift ${GM.stagedPairs()}/${GM.PAIRS_TO_OPEN}. Sonra 1 taş at`;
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

  function renderStage(p) {
    const bar = $('#stageBar');
    if (!G.ui.staged.length) { bar.classList.remove('show'); bar.innerHTML = ''; return; }
    const tot = GM.stagedTotal(), np = GM.stagedPairs(), nm = G.ui.staged.length - np;
    let label, ok;
    if (np && nm) { label = 'karışık!'; ok = false; }
    else if (np) { label = p.opened ? `${np} çift` : `${np} / ${GM.PAIRS_TO_OPEN} çift`; ok = p.opened ? p.openMode === 'pairs' : np >= GM.PAIRS_TO_OPEN; }
    else { label = p.opened ? `${tot}` : `${tot} / ${p.threshold}`; ok = p.opened ? p.openMode === 'melds' : tot >= p.threshold; }
    bar.classList.add('show');
    bar.innerHTML = `<div class="stg-list">${G.ui.staged.map((m, i) =>
      `<div class="stg" data-si="${i}">${m.map((t) => tileHTML(t)).join('')}<span class="pv">${m.length === 2 ? 'çift' : (R.analyze(m) || {}).value || 0}</span></div>`).join('')}</div>
      <div class="stg-total ${ok ? 'ok' : ''}">${label}</div>`;
  }

  function renderActions(p) {
    const sel = GM.selectedTiles();
    const act = GM.canAct();
    const set = (a, dis, label) => {
      const b = document.querySelector(`#actions [data-act="${a}"]`);
      b.disabled = dis;
      if (label) b.querySelector('span').textContent = label;
    };
    set('suggest', !!G.ui.mode);
    set('stage', sel.length < 2 || !!G.ui.mode);
    set('commit', !act || G.phase !== 'play' || !G.ui.staged.length, p.opened ? 'Koy' : 'Aç');
    set('discard', !act || G.phase !== 'play' || sel.length !== 1);
  }

  function renderRack() {
    GM.syncSlots();
    const rack = $('#rack');
    rack.style.setProperty('--cols', GM.RACK_COLS);
    const byId = new Map(GM.available().map((t) => [t.id, t]));
    rack.innerHTML = G.ui.slots.map((id, i) => {
      const t = id != null ? byId.get(id) : null;
      if (!t) return `<div class="rslot empty" data-slot="${i}"></div>`;
      return `<div class="rslot" data-slot="${i}">${tileHTML(t, (G.ui.selected.has(t.id) ? 'sel ' : '') + (G.ui.fresh.has(t.id) ? 'fresh' : ''))}</div>`;
    }).join('');
    $('#rackWrap').classList.toggle('myturn', GM.isMyTurn());
    rack.classList.toggle('returnmode', !!G.ui.mode);
    rack.classList.toggle('movemode', G.ui.selected.size === 1 && !G.ui.mode);
  }

  // ---------- Istakada sürükle-bırak ----------
  function bindRackDrag() {
    const rack = $('#rack');
    let drag = null;
    rack.addEventListener('pointerdown', (e) => {
      const tile = e.target.closest('.tile');
      if (!tile || G.ui.mode) return;
      drag = { id: +tile.dataset.id, el: tile, x: e.clientX, y: e.clientY, active: false, ghost: null };
    });
    window.addEventListener('pointermove', (e) => {
      if (!drag) return;
      if (!drag.active) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
        drag.active = true;
        drag.ghost = drag.el.cloneNode(true);
        drag.ghost.classList.remove('sel', 'fresh');
        drag.ghost.classList.add('drag-ghost');
        drag.ghost.style.setProperty('--tw', getComputedStyle(drag.el).getPropertyValue('--tw'));
        document.body.appendChild(drag.ghost);
        drag.el.classList.add('dragging');
      }
      drag.ghost.style.left = e.clientX + 'px';
      drag.ghost.style.top = e.clientY + 'px';
      rack.querySelectorAll('.target').forEach((x) => x.classList.remove('target'));
      const over = document.elementFromPoint(e.clientX, e.clientY);
      const slot = over && over.closest('#rack .rslot');
      if (slot) slot.classList.add('target');
    });
    window.addEventListener('pointerup', (e) => {
      if (!drag) return;
      const d = drag; drag = null;
      if (!d.active) return; // normal dokunma: click olayı seçer
      d.ghost.remove();
      const over = document.elementFromPoint(e.clientX, e.clientY);
      const slot = over && over.closest('#rack .rslot');
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 50);
      if (slot) A.moveTile(d.id, +slot.dataset.slot); else render();
    });
  }
  let suppressClick = false;

  // ---------- Animasyonlar ----------
  function spinAnim(res, p) {
    $('#slotWho').textContent = p.human ? 'ŞANSINI DENE!' : `${p.name} çeviriyor`;
    const slot = $('#slot');
    slot.classList.remove('win');
    const strips = [...document.querySelectorAll('#slot .strip')];
    const H = strips[0].parentElement.clientHeight;
    const proms = strips.map((s, i) => new Promise((done) => {
      const seq = [];
      for (let k = 0; k < 12 + i * 5; k++) seq.push(SYM_KEYS[Math.floor(Math.random() * SYM_KEYS.length)]);
      seq.push(res[i]);
      s.style.transition = 'none';
      s.style.transform = 'translateY(0)';
      s.innerHTML = [s.dataset.cur || 'seven', ...seq].map((k) => `<div class="cell">${SYM_HTML[k]}</div>`).join('');
      void s.offsetHeight;
      const dur = (0.8 + i * 0.3) / G.speed;
      s.style.transition = `transform ${dur}s cubic-bezier(.15,.75,.25,1.06)`;
      s.style.transform = `translateY(${-seq.length * H}px)`;
      setTimeout(() => {
        s.dataset.cur = res[i];
        s.style.transition = 'none';
        s.style.transform = 'translateY(0)';
        s.innerHTML = `<div class="cell">${SYM_HTML[res[i]]}</div>`;
        done();
      }, dur * 1000 + 40);
    }));
    return Promise.all(proms).then(() => {
      const [a, b, c] = res;
      if (a === b || b === c || a === c) slot.classList.add('win');
      return new Promise((r) => setTimeout(r, 250 / G.speed));
    });
  }

  function banner(title, sub, tone = 'big') {
    return new Promise((res) => {
      const b = $('#banner');
      b.className = '';
      void b.offsetWidth;
      b.innerHTML = `<div class="bt">${title}</div>${sub ? `<div class="bs">${sub}</div>` : ''}`;
      b.className = 'show tone-' + tone;
      const d = (tone === 'big' ? 1600 : 1100) / G.speed;
      setTimeout(() => { b.className = ''; res(); }, d);
    });
  }

  let toastTimer = null;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2000);
  }

  function choose(title, desc, options) {
    return new Promise((res) => {
      const ov = $('#overlay');
      ov.innerHTML = `<div class="dialog"><h3>${title}</h3><p>${desc}</p><div class="opts">${options.map((o, i) =>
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

  function helpHTML() {
    const sym = (k) => SYM_HTML[k];
    const rows = (kind) => Object.entries(COMBOS[kind]).map(([k, c]) =>
      `<tr><td>${kind === 'triple' ? sym(k) + sym(k) + sym(k) : sym(k) + sym(k)}</td><td><b>${c.name}</b><br>${c.desc}</td></tr>`).join('');
    return `<div class="title-big">SLOT<b>101</b></div>
      <h4>Temel 101 kuralları</h4>
      <ul>
        <li>4 oyuncu, 106 taş. Göstergenin bir üstü <b>okey</b> (her şeyin yerine geçer). Sahte okey ♣ okeyin değerini taşır.</li>
        <li>Sırada: ortadan ya da yerden 1 taş çek → per koy / işle → 1 taş at.</li>
        <li>Per: aynı renk ardışık seri (3+) ya da aynı sayı farklı renk grup (3–4).</li>
        <li>İlk açılışta perlerinin toplamı en az <b>101</b> olmalı. Ya da <b>5 çift</b> ile açarsın (çift = iki aynı taş ya da taş + okey).</li>
        <li>Çiftten açan sadece çift koyar ve eli 2 kat ceza sayılır. Perden açan çift koyamaz.</li>
        <li>Açtığın tur masaya işleyemezsin. Sonraki turlardan itibaren her pere işleyebilirsin.</li>
        <li><b>Okey alma:</b> masadaki bir perde okey varsa, onun yerini tutan gerçek taşı koyup okeyi alırsın.</li>
        <li><b>Yerden alma:</b> yerden aldığın taşı o tur kullanmalısın. Açmadıysan o tur açmalısın. Yoksa +101 ceza.</li>
        <li>İşlenebilecek bir taşı atarsan <b>+101 ceza</b>.</li>
        <li><b>Bitirme:</b> bitiren −101. Elden bitirme (açtığı tur bitirme) −202. Çiftten, elden ya da okey atarak bitirme rakiplerin puanını 2 kat yapar.</li>
      </ul>
      <h4>🎰 Slot (her tur 1 bedava çevirme)</h4>
      <table class="combo-tbl">${rows('triple')}${rows('pair')}</table>
      <h4>🪙 Jeton ekonomisi</h4>
      <ul>
        <li>Oyuna ${GM.ECON.start} jetonla başlarsın. Jeton, kart ve tılsımlar eller arasında kalır.</li>
        <li>Kazanç: slot ikilisi +${GM.ECON.pairWin}, üçlüsü +${GM.ECON.tripleWin}, el açma +${GM.ECON.open}, her işlenen taş +${GM.ECON.layTile}, okey alma +${GM.ECON.okeySwap}, el bitirme +${GM.ECON.roundWin}, her el sonu +${GM.ECON.roundBase}.</li>
        <li>Bedava hakkın bitince 1 çevirme ${GM.ECON.extraSpin} jeton (turda en çok ${GM.ECON.maxBought}).</li>
        <li>El arası <b>dükkân</b>: sürpriz kart (${GM.ECON.cardPrice}) ve kalıcı tılsım al (en çok ${GM.ECON.maxCharms}).</li>
      </ul>
      <table class="combo-tbl">${Object.values(GM.CHARMS).map((c) => `<tr><td>${c.icon}</td><td><b>${c.name}</b> (🪙${c.price})<br>${c.desc}</td></tr>`).join('')}</table>
      <h4>🃏 Sürpriz kartlar (en çok 4, sadece kendi sıranda)</h4>
      <ul>${Object.values(CARD_DEFS).map((d) => `<li><b>${d.icon} ${d.name}</b> — ${d.desc}</li>`).join('')}</ul>
      <h4>Kontroller</h4>
      <ul>
        <li>Istakada taşı sürükle-bırak ile taşı. Ya da 1 taş seç, sonra boş yuvaya dokun.</li>
        <li><b>Seri</b> ve <b>Çift</b> düğmeleri ıstakayı gruplar halinde, aralarında boşlukla dizer.</li>
        <li>Taşa dokun = seç. 3+ taş seç → <b>＋Per</b>, 2 taş → çift. Ya da <b>✨Öner</b> en iyisini hazırlar.</li>
        <li><b>Aç</b> hazırlanan perleri yere koyar. Seçili taşla parlayan masadaki pere dokun = işle.</li>
        <li>Taş isteyen kartlar için önce 1 taş seç, sonra karta dokun.</li>
        <li>Bir oyuncunun panelindeki taşa ya da 📜 düğmesine dokun: atılan bütün taşları görürsün.</li>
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
      if (first) GM.newGame();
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
      if (b.dataset.x === 'coin') { me.coins += 100; render(); }
      if (b.dataset.x === 'okey') { const t = R.makeTile(null, null, 'bonus'); me.hand.push(t); G.ui.fresh.add(t.id); render(); }
      if (b.dataset.s) { G.speed = +b.dataset.s; buildDev(); }
    };
  }

  // ---------- Olaylar ----------
  function bind() {
    $('#rack').addEventListener('click', (e) => {
      if (suppressClick) return;
      const t = e.target.closest('.tile');
      if (t) { A.tapTile(+t.dataset.id); return; }
      const s = e.target.closest('.rslot.empty');
      if (s) A.tapSlot(+s.dataset.slot);
    });
    bindRackDrag();
    $('#melds').addEventListener('click', (e) => { const m = e.target.closest('.meld'); if (m) A.addTo(+m.dataset.mi); });
    $('#deckPile').addEventListener('click', () => A.drawDeck());
    $('#discardPile').addEventListener('click', () => A.drawDiscard());
    $('#btnSpin').addEventListener('click', () => A.spin());
    $('#cardsRow').addEventListener('click', (e) => { const c = e.target.closest('.card'); if (c) A.tapCard(+c.dataset.ci); });
    $('#stageBar').addEventListener('click', (e) => { const s = e.target.closest('.stg'); if (s) A.unstage(+s.dataset.si); });
    $('#actions').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      ({ sortRun: () => A.sort('run'), sortSet: () => A.sort('pairs'), suggest: A.suggest, stage: A.stage, commit: A.commit, discard: A.discard })[b.dataset.act]();
    });
    $('#btnHelp').addEventListener('click', () => showHelp(false));
    $('#btnDiscards').addEventListener('click', () => showDiscards(null));
    document.querySelectorAll('.seat').forEach((el) => el.addEventListener('click', () => showDiscards(+el.dataset.seat)));
    $('#btnDev').addEventListener('click', () => { buildDev(); $('#devPanel').classList.toggle('show'); });
    document.querySelectorAll('#slot .strip').forEach((s, i) => {
      const k = ['seven', 'star', 'cherry'][i]; s.dataset.cur = k; s.innerHTML = `<div class="cell">${SYM_HTML[k]}</div>`;
    });
  }

  window.UI = { render, toast, banner, choose, spinAnim, roundEnd, tileHTML, coin, showShop };
  bind();
  showHelp(true);
})();
