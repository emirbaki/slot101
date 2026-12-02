// Slot101 — oyun durumu, tur akışı, slot, sürpriz kartlar, botlar.
(function () {
  const R = window.R;
  const UI = () => window.UI;

  // ---------- Slot ----------
  const SYMS = [
    { k: 'seven', w: 2 }, { k: 'star', w: 2 }, { k: 'cherry', w: 3 },
    { k: 'bell', w: 3 }, { k: 'skull', w: 2 }, { k: 'card', w: 3 },
  ];
  const SYM_TOTAL = SYMS.reduce((s, x) => s + x.w, 0);
  // Yonca tılsımı 7 ve ★ ağırlığını artırır.
  const roll = (p) => {
    const luck = p && p.charms && p.charms.includes('clover') ? 2 : 0;
    const ws = SYMS.map((s) => ({ k: s.k, w: s.w + (s.k === 'seven' || s.k === 'star' ? luck : 0) }));
    let r = Math.random() * ws.reduce((a, s) => a + s.w, 0);
    for (const s of ws) if ((r -= s.w) < 0) return s.k;
    return 'seven';
  };

  // ---------- Jeton ekonomisi ----------
  const ECON = {
    start: 100,        // oyun başı jeton
    extraSpin: 15,     // bedava hak bitince 1 çevirme
    maxBought: 2,      // turda en çok satın alınan çevirme
    tripleWin: 30, pairWin: 5,
    open: 25, layTile: 3, okeySwap: 10, roundWin: 100, roundBase: 10,
    cardPrice: 25, maxCharms: 3,
  };
  const CHARMS = {
    clover: { name: 'Yonca', icon: '🍀', price: 60, desc: 'Slotta 7 ve ★ daha sık gelir.' },
    piggy: { name: 'Kumbara', icon: '🐷', price: 40, desc: 'Her turun başında +4 jeton.' },
    gear: { name: 'Çift Çark', icon: '⚙️', price: 90, desc: 'Her tur +1 bedava çevirme.' },
    shield: { name: 'Kalkan', icon: '🛡️', price: 70, desc: 'Her el, sana yapılan ilk saldırıyı engeller.' },
    magnet: { name: 'Mıknatıs', icon: '🧲', price: 50, desc: 'Soygun ve Yankesici 1 taş fazla çalar.' },
  };

  const COMBOS = {
    triple: {
      seven: { name: 'SOYGUN!', desc: 'Sonraki oyuncudan işine yarayan 3 taş çalarsın.' },
      star: { name: 'BONUS OKEY!', desc: 'Istakana bonus okey gelir. 1 taşını desteye iade edersin, deste karışır.' },
      card: { name: 'KART YAĞMURU', desc: '2 sürpriz kart kazanırsın.' },
      cherry: { name: 'KİRAZ İNDİRİMİ', desc: 'Bu el açma barajın 20 düşer (en az 61). Açtıysan 1 kart.' },
      bell: { name: 'ALARM!', desc: 'Tüm rakipler ortadan 1 taş çeker.' },
      skull: { name: 'LANET', desc: 'Ortadan 2 ceza taşı çekersin.' },
    },
    pair: {
      seven: { name: 'Yankesici', desc: 'Sonraki oyuncudan 1 taş çalarsın.' },
      star: { name: 'Taş Değiş', desc: '1 taşını iade edip ortadan yenisini çekersin.' },
      card: { name: 'Kart', desc: '1 sürpriz kart kazanırsın.' },
      cherry: { name: 'Bedava Tur', desc: '+1 çevirme hakkı.' },
      bell: { name: 'Zil', desc: 'Sonraki oyuncu ortadan 1 taş çeker.' },
      skull: { name: 'Kıl Payı', desc: 'Rastgele 1 sürpriz kartını kaybedersin.' },
    },
  };

  // ---------- Sürpriz kartlar ----------
  const CARD_DEFS = {
    plus2: { name: '+2', icon: '+2', w: 3, desc: 'Sonraki oyuncu ortadan 2 taş çeker.' },
    skip: { name: 'Pas', icon: '⦸', w: 3, desc: 'Sonraki oyuncunun sırası atlanır.' },
    reverse: { name: 'Ters', icon: '⇄', w: 2, desc: 'Oyunun yönü tersine döner.' },
    peek: { name: 'Göz', icon: '👁', w: 2, desc: 'Sonraki oyuncunun ıstakasını bu tur görürsün.' },
    swap: { name: 'Takas', icon: '⇆', w: 3, needTile: true, desc: 'Seçili taşını sonraki oyuncuya ver, ondan rastgele 1 taş al.' },
    paint: { name: 'Boya', icon: '🎨', w: 2, needTile: true, desc: 'Seçili taşın rengini değiştir.' },
    tweak: { name: '±1', icon: '±', w: 3, needTile: true, desc: 'Seçili taşın sayısını 1 artır ya da azalt.' },
    respin: { name: 'Tekrar', icon: '↻', w: 3, desc: '+1 slot çevirme hakkı (kilidi de aşar).' },
    lock: { name: 'Kilit', icon: '🔒', w: 2, desc: 'Sonraki oyuncu 1 tur slot çeviremez ve yerden taş alamaz.' },
  };
  const CARD_KEYS = Object.keys(CARD_DEFS);
  const CARD_TOTAL = CARD_KEYS.reduce((s, k) => s + CARD_DEFS[k].w, 0);
  const randomCard = () => { let r = Math.random() * CARD_TOTAL; for (const k of CARD_KEYS) if ((r -= CARD_DEFS[k].w) < 0) return k; return 'plus2'; };
  const MAX_CARDS = 4;

  // ---------- Durum ----------
  const G = {
    players: [], deck: [], discard: [], table: [], indicator: null,
    turn: 0, dir: 1, phase: 'idle', round: 0, starter: 0, log: [],
    busy: false, over: false, forceSpin: null, peek: null, speed: 1,
    firstTurn: false, meldSeq: 0,
    ui: { selected: new Set(), staged: [], mode: null, fresh: new Set(), slots: [] },
    lastDiscarder: null, takeable: null, chat: [],
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms / G.speed));
  const me = () => G.players[0];
  const cur = () => G.players[G.turn];
  const idxOf = (p) => G.players.indexOf(p);
  const nextOf = (p) => G.players[(idxOf(p) + G.dir + 4) % 4];
  const isMyTurn = () => !G.over && G.turn === 0;
  const log = (m) => { G.log.push(m); if (G.log.length > 40) G.log.shift(); };
  const toast = (m) => UI().toast(m);

  const stagedIds = () => new Set(G.ui.staged.flat().map((t) => t.id));
  const available = () => { const s = stagedIds(); return me().hand.filter((t) => !s.has(t.id)); };
  const selectedTiles = () => available().filter((t) => G.ui.selected.has(t.id));
  const stagedTotal = () => G.ui.staged.reduce((s, m) => s + ((R.analyze(m) || {}).value || 0), 0);
  const stagedPairs = () => G.ui.staged.filter((m) => m.length === 2).length;
  const PAIRS_TO_OPEN = 5;
  const removeFromHand = (p, t) => { const i = p.hand.indexOf(t); if (i >= 0) p.hand.splice(i, 1); };

  function sortHand(p, mode) { p.hand = R.sortTiles(p.hand, mode); }

  // ---------- Istaka yuvaları ----------
  // Istaka her zaman 2 sıradır. Her yuvada bir taş id'si ya da boşluk (null) olur.
  // Taşlar sığmazsa sütun sayısı artar ve taşlar biraz küçülür.
  const RACK_ROWS = 2, BASE_COLS = 15;
  const cols = () => G.ui.cols || BASE_COLS;

  function ensureRows(s) { while (s.length < cols() * RACK_ROWS) s.push(null); }

  // Her sıranın sonuna 1 boş yuva ekler.
  function widen() {
    const c = cols(), s = G.ui.slots, ns = [];
    for (let r = 0; r < RACK_ROWS; r++) {
      ns.push(...s.slice(r * c, r * c + c));
      while (ns.length < (r + 1) * (c + 1)) ns.push(null);
    }
    G.ui.cols = c + 1;
    G.ui.slots = ns;
  }

  function placeNew(id) {
    ensureRows(G.ui.slots);
    let s = G.ui.slots, last = -1;
    s.forEach((x, i) => { if (x != null) last = i; });
    let i = s.indexOf(null, last + 1);
    if (i < 0) i = s.indexOf(null);
    if (i < 0) { widen(); s = G.ui.slots; i = s.lastIndexOf(null); }
    s[i] = id;
  }

  function syncSlots() {
    const s = G.ui.slots;
    ensureRows(s);
    const ids = new Set(available().map((t) => t.id));
    for (let i = 0; i < s.length; i++) if (s[i] != null && !ids.has(s[i])) s[i] = null;
    const placed = new Set(s.filter((x) => x != null));
    for (const t of available()) if (!placed.has(t.id)) placeNew(t.id);
  }

  // Grupları 2 sıraya yerleştirmeyi dener. gaps=2: her grup arası boşluk, gaps=1: sadece per arası.
  function tryLayout(groups, c, gaps) {
    const max = c * RACK_ROWS, s = new Array(max).fill(null);
    let pos = 0;
    for (const g of groups) {
      if (g.loose) {
        for (const t of g) { if (pos >= max) return null; s[pos++] = t.id; }
        if (gaps >= 2 && pos % c !== 0) pos++;
        continue;
      }
      const col = pos % c;
      if (col !== 0 && col + g.length > c) pos += c - col; // per sıra sonunda bölünmez
      for (const t of g) { if (pos >= max) return null; s[pos++] = t.id; }
      if (gaps >= 1 && pos % c !== 0) pos++;
    }
    return s;
  }

  function layoutGroups(groups) {
    for (let c = BASE_COLS; c < 40; c++) {
      for (const gaps of [2, 1]) {
        const s = tryLayout(groups, c, gaps);
        if (s) { G.ui.cols = c; G.ui.slots = s; return; }
      }
    }
  }

  function arrangeRack(mode) {
    const av = available();
    const groups = [];
    let rest;
    if (mode === 'series') {
      // Aynı renkte ardışık sayılar bir grup olur. Okeyler en sonda ayrı grup.
      const sorted = R.sortTiles(av, 'run');
      let g = [];
      for (const t of sorted) {
        const prev = g[g.length - 1];
        const cont = prev && !R.isJoker(t) && !R.isJoker(prev) &&
          R.eff(t).color === R.eff(prev).color && R.eff(t).num === R.eff(prev).num + 1;
        const bothJ = prev && R.isJoker(t) && R.isJoker(prev);
        if (g.length && !cont && !bothJ) { g.loose = g.length < 3; groups.push(g); g = []; }
        g.push(t);
      }
      if (g.length) { g.loose = g.length < 3; groups.push(g); }
    } else if (mode === 'pairs') {
      const pairs = R.bestPairs(av);
      pairs.forEach((m) => groups.push(m));
      const used = new Set(pairs.flat());
      rest = R.sortTiles(av.filter((t) => !used.has(t)), 'set');
      // kalanları sayıya göre grupla
      let g = [];
      for (const t of rest) {
        if (g.length && (R.isJoker(t) || R.isJoker(g[0]) || R.eff(t).num !== R.eff(g[0]).num)) { g.loose = true; groups.push(g); g = []; }
        g.push(t);
      }
      if (g.length) { g.loose = true; groups.push(g); }
    } else {
      const bp = R.bestPartition(av);
      bp.melds.forEach((m) => groups.push(R.arrange(m)));
      const used = new Set(bp.melds.flat());
      rest = R.sortTiles(av.filter((t) => !used.has(t)), 'run');
      // kalanları renge göre grupla
      let g = [];
      for (const t of rest) {
        const key = R.isJoker(t) ? 'J' : R.eff(t).color;
        if (g.length && g.key !== key) { g.loose = true; groups.push(g); g = []; }
        g.key = key; g.push(t);
      }
      if (g.length) { g.loose = true; groups.push(g); }
    }
    layoutGroups(groups);
  }

  function moveTile(id, to) { moveGroup([id], to); }

  // Yuvaya taş koyar. Yuva doluysa aynı sıradaki taşları boş yuvaya doğru kaydırır (araya ekleme).
  function insertAt(s, idx, id) {
    ensureRows(s);
    if (idx >= s.length) { placeNew(id); return; }
    if (s[idx] == null) { s[idx] = id; return; }
    const c = cols(), row = Math.floor(idx / c), lo = row * c, hi = lo + c - 1;
    let k = idx;
    while (k <= hi && s[k] != null) k++;
    if (k <= hi) { for (let j = k; j > idx; j--) s[j] = s[j - 1]; s[idx] = id; return; }
    k = idx;
    while (k >= lo && s[k] != null) k--;
    if (k >= lo) { for (let j = k; j < idx; j++) s[j] = s[j + 1]; s[idx] = id; return; }
    placeNew(id); // sıra tamamen dolu
  }

  // Taş grubunu hedef yuvadan başlayarak sırasıyla yerleştirir.
  // Taşı bir sıranın "gap" konumuna ekler: gap b, b-1 ile b numaralı sütunlar arasıdır.
  // Sağda boş yuva varsa sağdaki taşlar kayar, yoksa soldaki taşlar sola kayar.
  // Dönüş: taşın konduğu indeks ya da yer yoksa -1.
  function insertGap(s, row, b, id) {
    const c = cols(), lo = row * c;
    if (b < c && s[lo + b] == null) { s[lo + b] = id; return lo + b; }
    for (let k = b; k < c; k++) {
      if (s[lo + k] == null) {
        for (let j = k; j > b; j--) s[lo + j] = s[lo + j - 1];
        s[lo + b] = id; return lo + b;
      }
    }
    for (let k = b - 1; k >= 0; k--) {
      if (s[lo + k] == null) {
        for (let j = k; j < b - 1; j++) s[lo + j] = s[lo + j + 1];
        s[lo + b - 1] = id; return lo + b - 1;
      }
    }
    return -1;
  }

  // Sürüklenen taşların bırakılınca nereye gideceğini hesaplar. Istakayı değiştirmez.
  // row: sıra, b: gap konumu. Yer yoksa null döner.
  function previewMove(ids, row, b) {
    const s = G.ui.slots.slice(), c = cols();
    for (const id of ids) { const i = s.indexOf(id); if (i >= 0) s[i] = null; }
    let gap = b;
    for (const id of ids) {
      const at = insertGap(s, row, Math.min(gap, c), id);
      if (at < 0) return null;
      gap = (at % c) + 1;
    }
    return s;
  }

  function moveGroup(ids, to) {
    const s = G.ui.slots;
    if (to < 0) return;
    for (const id of ids) { const i = s.indexOf(id); if (i >= 0) s[i] = null; }
    ids.forEach((id, k) => insertAt(s, to + k, id));
  }

  // Istakadaki bitişik taş grupları. Boş yuva grubu böler.
  function rackGroups() {
    syncSlots();
    const s = G.ui.slots, byId = new Map(available().map((t) => [t.id, t]));
    const out = [];
    const nc = cols();
    for (let row = 0; row * nc < s.length; row++) {
      let cur = null;
      for (let c = 0; c < nc; c++) {
        const i = row * nc + c, id = s[i];
        if (id == null) { cur = null; continue; }
        if (!cur) { cur = { start: i, ids: [], tiles: [] }; out.push(cur); }
        cur.ids.push(id); cur.tiles.push(byId.get(id));
      }
    }
    for (const g of out) {
      const a = g.tiles.length >= 3 ? R.analyze(g.tiles) : null;
      if (a) { g.kind = 'meld'; g.value = a.value; }
      else if (R.isPair(g.tiles)) { g.kind = 'pair'; g.value = 0; }
      else g.kind = null;
    }
    return out;
  }

  // Masada çiftten açan varsa, perden açan da çift koyabilir (açtığı tur hariç).
  const pairsAllowed = (p) => p.openMode === 'pairs' ||
    (p.openMode === 'melds' && canWorkTable(p) && G.players.some((o) => o.openMode === 'pairs'));

  function rackStatus() {
    const gs = rackGroups();
    const melds = gs.filter((g) => g.kind === 'meld'), pairs = gs.filter((g) => g.kind === 'pair');
    return { melds, pairs, total: melds.reduce((a, g) => a + g.value, 0) };
  }

  function giveCard(p, n = 1, key = null) {
    for (let i = 0; i < n; i++) {
      if (p.cards.length >= MAX_CARDS) break;
      p.cards.push(key || randomCard());
    }
  }

  function earn(p, n, why) {
    if (!n) return;
    p.coins = Math.max(0, p.coins + n);
    if (p.human) UI().coin(n, why);
  }

  // Kalkan tılsımı: bu el sana yapılan ilk saldırıyı engeller. true = saldırı geçer.
  function hits(target, attacker) {
    if (target.charms.includes('shield') && !target.shieldUsed) {
      target.shieldUsed = true;
      log(`${target.name} kalkanı ${attacker.name} saldırısını engelledi`);
      toast(`🛡️ ${target.human ? 'Kalkanın' : target.name + ' kalkanı'} saldırıyı engelledi!`);
      return false;
    }
    return true;
  }

  const canBuySpin = (p) => !p.locked && p.spins <= 0 && p.bought < ECON.maxBought && p.coins >= ECON.extraSpin;

  // El arası dükkân teklifleri: 2 kart + 2 tılsım (sahip olunmayan).
  function shopOffers(p) {
    const offers = [];
    for (let i = 0; i < 2; i++) offers.push({ type: 'card', key: randomCard(), price: ECON.cardPrice });
    const free = Object.keys(CHARMS).filter((k) => !p.charms.includes(k));
    R.shuffle(free).slice(0, 2).forEach((k) => offers.push({ type: 'charm', key: k, price: CHARMS[k].price }));
    return offers;
  }

  function buy(p, offer) {
    if (offer.sold || p.coins < offer.price) return false;
    if (offer.type === 'card' && p.cards.length >= MAX_CARDS) return false;
    if (offer.type === 'charm' && (p.charms.length >= ECON.maxCharms || p.charms.includes(offer.key))) return false;
    p.coins -= offer.price;
    if (offer.type === 'card') p.cards.push(offer.key); else p.charms.push(offer.key);
    offer.sold = true;
    log(`${p.name} satın aldı: ${offer.type === 'card' ? CARD_DEFS[offer.key].name : CHARMS[offer.key].name}`);
    return true;
  }

  function botShop(p) {
    const offers = shopOffers(p);
    for (const o of offers) {
      if (o.type === 'charm' && p.coins >= o.price + 20 && Math.random() < 0.6) buy(p, o);
      if (o.type === 'card' && p.cards.length < 2 && p.coins >= o.price + 30 && Math.random() < 0.5) buy(p, o);
    }
  }

  // ---------- Sohbet ve çay ----------
  const TEA = { price: 10, all: 30, gift: 3 };
  function say(p, text) {
    G.chat.push({ from: p, text, at: Date.now() });
    if (G.chat.length > 80) G.chat.shift();
    p.say = { text, until: Date.now() + 2600 };
    UI().chatUpdate(p);
  }
  // Çay ısmarla: alan oyuncunun yanında çay bardağı çıkar, alan +3 jeton (keyif) kazanır.
  function buyTea(from, toList) {
    const price = toList.length > 1 ? TEA.all : TEA.price;
    if (from.coins < price) return false;
    from.coins -= price;
    for (const to of toList) { to.tea = (to.tea || 0) + 1; to.coins += TEA.gift; }
    const names = toList.length > 1 ? 'masaya' : (toList[0].human ? 'sana' : toList[0].name + ' için');
    G.chat.push({ sys: true, text: `☕ ${from.human ? 'Sen' : from.name} ${names} çay ısmarladı`, at: Date.now() });
    UI().teaFx(from, toList);
    for (const to of toList) if (!to.human && Math.random() < 0.8) setTimeout(() => UI().chatEvent(to, 'thanks', from), 700 + Math.random() * 900);
    return true;
  }

  function drawFromDeck(p, n = 1) {
    const got = [];
    for (let i = 0; i < n && G.deck.length; i++) { const t = G.deck.pop(); p.hand.push(t); got.push(t); }
    if (p.human) got.forEach((t) => G.ui.fresh.add(t.id));
    return got;
  }

  // ---------- Oyun / el ----------
  function newGame() {
    const P = (name, avatar, human = false) => ({ name, avatar, human, total: 0, coins: ECON.start, charms: [], cards: [] });
    G.players = [P('Sen', '🙂', true), P('Kemal', '🧔'), P('Nermin', '👵'), P('Burak', '😎')];
    G.round = 0; G.starter = 0;
    newRound();
  }

  function newRound() {
    G.round++;
    G.over = false; G.busy = false;
    G.deck = R.shuffle(R.makeDeck());
    const k = G.deck.findIndex((t) => t.kind === 'normal');
    G.indicator = G.deck.splice(k, 1)[0];
    R.okey = { color: G.indicator.color, num: (G.indicator.num % 13) + 1 };
    // Kartlar, jetonlar ve tılsımlar eller arasında kalır.
    for (const p of G.players) {
      if (!p.human && G.round > 1) botShop(p);
      Object.assign(p, { hand: [], opened: false, openMode: null, openTurn: -1, threshold: 101, penalty: 0,
        skipNext: false, locked: false, spins: 0, extraSpins: 0, bought: 0, shieldUsed: false });
    }
    for (let r = 0; r < 21; r++) for (const p of G.players) p.hand.push(G.deck.pop());
    G.players[G.starter].hand.push(G.deck.pop());
    for (const p of G.players) giveCard(p, 1);
    G.table = []; G.discard = []; G.dir = 1;
    G.discards = G.players.map(() => []); G.lastDiscarder = null; G.takeable = null;
    for (const p of G.players) p.tea = 0;
    G.turn = G.starter; G.starter = (G.starter + 1) % 4;
    G.firstTurn = true; G.peek = null; G.turnNo = 0; G.mustUse = null;
    G.ui.selected.clear(); G.ui.staged = []; G.ui.mode = null;
    G.ui.slots = []; G.ui.cols = BASE_COLS;
    arrangeRack('run');
    log(`— ${G.round}. el. Okey: ${R.COLOR_TR[R.okey.color]} ${R.okey.num}`);
    startTurn();
  }

  function startTurn() {
    if (G.over) return;
    G.busy = false;
    const p = cur();
    if (p.skipNext) {
      p.skipNext = false;
      log(`${p.name} pas geçildi`);
      toast(p.human ? 'Sıran atlandı! (Pas kartı)' : `${p.name} sırasını kaybetti!`);
      // Pas bekleme süresinde kimse hamle yapamasın.
      G.busy = true; G.phase = 'skip';
      UI().render();
      setTimeout(() => { G.busy = false; endTurn(); }, 900 / G.speed);
      return;
    }
    if (!G.firstTurn && G.deck.length === 0) { log('Deste bitti!'); endRound(null); return; }
    G.turnNo++;
    G.mustUse = null;
    p.spins = p.locked ? 0 : 1 + p.extraSpins + (p.charms.includes('gear') ? 1 : 0);
    p.extraSpins = 0; p.bought = 0;
    if (p.charms.includes('piggy')) earn(p, 4, 'Kumbara');
    G.phase = G.firstTurn ? 'play' : 'draw';
    G.firstTurn = false;
    G.peek = null;
    UI().render();
    if (!p.human) botTurn(p);
  }

  function endTurn() {
    const p = cur();
    p.locked = false;
    // Sonraki tur başlayana kadar kimse hamle yapamasın.
    G.phase = 'wait'; G.busy = true;
    if (p.human) { G.ui.staged = []; G.ui.selected.clear(); G.peek = null; }
    G.turn = (G.turn + G.dir + 4) % 4;
    setTimeout(startTurn, 0);
  }

  function layMelds(p, melds) {
    for (const m of melds) {
      for (const t of m) removeFromHand(p, t);
      const pair = m.length === 2 && R.isPair(m);
      G.table.push({ id: ++G.meldSeq, owner: idxOf(p), kind: pair ? 'pair' : 'meld', tiles: pair ? m.slice() : R.arrange(m) });
    }
  }

  const OKEY_TAKEN_PENALTY = 101;

  function openHand(p, mode) {
    p.opened = true; p.openMode = mode; p.openTurn = G.turnNo;
    earn(p, ECON.open, 'El açtın');
  }

  // Elini açan oyuncu masadaki perlere işleyebilir ve okey alabilir (açtığı tur dahil).
  const canWorkTable = (p) => p.opened;

  // Masadaki okeyi gerçek taşla değiştirir. Okey oyuncunun eline geçer.
  function swapJoker(p, meld, tile, joker) {
    const i = meld.tiles.indexOf(joker);
    meld.tiles.splice(i, 1, tile);
    meld.tiles = R.arrange(meld.tiles);
    removeFromHand(p, tile);
    p.hand.push(joker);
    if (p.human) { G.ui.fresh.add(joker.id); G.ui.selected.delete(tile.id); }
    log(`${p.name} masadan okey aldı (${R.tileName(tile)} koydu)`);
    earn(p, ECON.okeySwap, 'Okey aldın');
    // Okeyi masada açık bırakan per sahibi ceza yer.
    const owner = G.players[meld.owner];
    if (owner && owner !== p) {
      owner.penalty += OKEY_TAKEN_PENALTY;
      log(`${owner.name} okeyini kaptırdı: +${OKEY_TAKEN_PENALTY} ceza`);
      toast(`${p.human ? 'Sen' : p.name}, ${owner.human ? 'senin' : owner.name + ' oyuncusunun'} perinden okeyi aldı! ${owner.human ? 'Sen' : owner.name} +${OKEY_TAKEN_PENALTY} ceza`);
    }
  }

  function doDiscard(p, t) {
    removeFromHand(p, t);
    if (!R.isJoker(t) && R.fitsTable(t, G.table) >= 0) {
      p.penalty += 101;
      log(`${p.name} işlek taş attı: +101 ceza`);
      toast(`${p.name} işlek taş attı! +101 ceza`);
    }
    if (G.mustUse && p.hand.includes(G.mustUse)) {
      p.penalty += 101;
      log(`${p.name} yerden aldığı taşı kullanmadı: +101 ceza`);
      toast(`${p.name} yerden aldığı taşı kullanmadı! +101 ceza`);
    }
    G.mustUse = null;
    t.by = idxOf(p);
    G.discard.push(t);
    G.takeable = t;
    G.lastDiscarder = p;
    G.discards[idxOf(p)].push({ tile: t, takenBy: null, turnNo: G.turnNo });
    log(`${p.name} attı: ${R.tileName(t)}`);
    UI().render();
    if (p.hand.length === 0) { endRound(p, { okeyFinish: R.isJoker(t) }); return; }
    endTurn();
  }

  // Puanlama:
  //  - Bitiren −101. Elden bitirirse (açtığı tur biterse) −202.
  //  - Açamayan +202. Açan elinde kalan taşların toplamını yazar.
  //  - Çiftle açan oyuncunun eli 2 kat sayılır.
  //  - Bitiren çiftle açtıysa, elden bitirdiyse ya da son taşı okeyse rakiplerin puanı her biri için 2 kat.
  function endRound(w, opts = {}) {
    if (G.over) return;
    G.over = true; G.phase = 'over'; G.busy = false; G.ui.mode = null;
    const notes = [];
    let mult = 1;
    const elden = !!w && w.openTurn === G.turnNo;
    if (w) {
      if (w.openMode === 'pairs') { mult *= 2; notes.push('Çiftten bitti ×2'); }
      if (elden) { mult *= 2; notes.push('Elden bitti ×2'); }
      if (opts.okeyFinish) { mult *= 2; notes.push('Okey atarak bitti ×2'); }
    }
    const rows = G.players.map((p) => {
      let base;
      if (p === w) base = elden ? -202 : -101;
      else {
        if (!p.opened) base = 202;
        else base = R.handValue(p.hand) * (p.openMode === 'pairs' ? 2 : 1);
        base *= mult;
      }
      const s = base + p.penalty;
      p.total += s;
      // Jeton: herkese el başı taban, bitirene büyük ödül.
      const coins = ECON.roundBase + (p === w ? ECON.roundWin : 0);
      p.coins += coins;
      return { p, base, s, coins, penalty: p.penalty, left: p.hand.length, opened: p.opened, openMode: p.openMode };
    });
    log(w ? `${w.name} eli bitirdi!` : 'Deste bitti, kimse bitiremedi.');
    if (w) UI().chatEvent(w, 'win');
    UI().render();
    setTimeout(() => UI().roundEnd(w, rows, notes), 700);
  }

  // ---------- Slot uygulama ----------
  function evalCombo(r) {
    const [a, b, c] = r;
    if (a === b && b === c) return { kind: 'triple', sym: a };
    if (a === b || a === c) return { kind: 'pair', sym: a };
    if (b === c) return { kind: 'pair', sym: b };
    return { kind: 'none' };
  }

  async function doSpin(p) {
    const prev = G.busy;
    G.busy = true; UI().render();
    let res;
    if (p.human && G.forceSpin) { res = G.forceSpin.slice(); G.forceSpin = null; }
    else res = [roll(p), roll(p), roll(p)];
    await UI().spinAnim(res, p);
    await applyCombo(p, evalCombo(res));
    G.busy = prev; UI().render();
  }

  function steal(from, to, k) {
    const pool = from.hand.filter((t) => !R.isJoker(t));
    const n = Math.min(k, from.hand.length - 1, pool.length);
    if (n <= 0) return [];
    pool.sort((a, b) => R.tileUseScore(b, to.hand) - R.tileUseScore(a, to.hand));
    const got = pool.slice(0, n);
    for (const t of got) {
      removeFromHand(from, t); to.hand.push(t);
      if (to.human) G.ui.fresh.add(t.id);
      if (from.human) G.ui.selected.delete(t.id);
    }
    if (from.human) G.ui.staged = G.ui.staged.filter((m) => !m.some((t) => got.includes(t)));
    return got;
  }

  function chooseReturn(count, msg) {
    return new Promise((resolve) => { G.ui.mode = { type: 'return', count, msg, resolve }; UI().render(); });
  }

  function botReturn(p, n) {
    for (let i = 0; i < n; i++) { const t = worstTile(p); if (!t) break; removeFromHand(p, t); G.deck.push(t); }
  }

  async function applyCombo(p, c) {
    if (c.kind === 'none') {
      if (p.human) toast('Boş... bir dahakine!');
      log(`${p.name}: slot boş`);
      return;
    }
    const info = COMBOS[c.kind][c.sym];
    const nx = nextOf(p);
    log(`${p.name}: ${info.name}`);
    UI().slotFx(c.kind, c.sym);
    if (c.kind === 'triple') UI().chatEvent(p, 'jackpot');
    await UI().banner(info.name, (p.human ? '' : `${p.name} • `) + info.desc, c.kind === 'triple' ? 'big' : 'small');
    if (p.human && c.kind === 'triple' && navigator.vibrate) navigator.vibrate([60, 40, 120]);
    earn(p, c.kind === 'triple' ? ECON.tripleWin : ECON.pairWin, 'Slot');
    const extra = p.charms.includes('magnet') ? 1 : 0;

    if (c.kind === 'triple') {
      switch (c.sym) {
        case 'seven': {
          if (!hits(nx, p)) break;
          const got = steal(nx, p, 3 + extra);
          log(`${p.name}, ${nx.name} oyuncusundan ${got.length} taş çaldı`);
          if (nx.human) toast(`${p.name} senden ${got.length} taş çaldı!`);
          UI().chatEvent(nx, 'robbed', p);
          break;
        }
        case 'star': {
          const b = R.makeTile(null, null, 'bonus');
          p.hand.push(b);
          if (p.human) { G.ui.fresh.add(b.id); await chooseReturn(1, 'Bonus okey geldi! Desteye iade edeceğin 1 taşı seç'); }
          else botReturn(p, 1);
          R.shuffle(G.deck);
          break;
        }
        case 'card': giveCard(p, 2); break;
        case 'cherry':
          if (!p.opened) { p.threshold = Math.max(61, p.threshold - 20); if (p.human) toast(`Açma barajın artık ${p.threshold}`); }
          else giveCard(p, 1);
          break;
        case 'bell':
          for (const o of G.players) if (o !== p && hits(o, p)) drawFromDeck(o, 1);
          if (!p.human) toast(`${p.name} alarm çaldı: +1 taş çektin`);
          break;
        case 'skull': drawFromDeck(p, 2); break;
      }
    } else {
      switch (c.sym) {
        case 'seven': {
          if (!hits(nx, p)) break;
          const got = steal(nx, p, 1 + extra);
          if (nx.human && got.length) toast(`${p.name} senden 1 taş çaldı!`);
          break;
        }
        case 'star':
          if (p.human) await chooseReturn(1, 'Değiştirmek istediğin taşı seç');
          else botReturn(p, 1);
          R.shuffle(G.deck);
          drawFromDeck(p, 1);
          break;
        case 'card': giveCard(p, 1); break;
        case 'cherry': p.spins++; break;
        case 'bell':
          if (!hits(nx, p)) break;
          drawFromDeck(nx, 1);
          if (nx.human) toast(`${p.name} zil çaldı: +1 taş çektin`);
          break;
        case 'skull':
          if (p.cards.length) p.cards.splice(Math.floor(Math.random() * p.cards.length), 1);
          break;
      }
    }
    UI().render();
  }

  // ---------- Kart oynama ----------
  async function playCard(p, ci, tile) {
    const key = p.cards[ci], def = CARD_DEFS[key], nx = nextOf(p);
    if (p.human && key === 'paint') {
      const cols = R.COLORS.filter((c) => c !== tile.color);
      const c = await UI().choose('Boya', `${R.tileName(tile)} → yeni renk:`,
        [...cols.map((c) => ({ label: R.COLOR_TR[c], value: c, cls: 'col-' + c })), { label: 'Vazgeç', value: null }]);
      if (!c) return;
      tile.color = c; G.ui.fresh.add(tile.id);
    }
    if (p.human && key === 'tweak') {
      const dn = tile.num === 1 ? 13 : tile.num - 1, up = tile.num === 13 ? 1 : tile.num + 1;
      const d = await UI().choose('±1', `${R.tileName(tile)} kaç olsun?`,
        [{ label: String(dn), value: -1 }, { label: String(up), value: 1 }, { label: 'Vazgeç', value: null }]);
      if (!d) return;
      tile.num = ((tile.num - 1 + d + 13) % 13) + 1; G.ui.fresh.add(tile.id);
    }
    p.cards.splice(ci, 1);
    log(`${p.name} kart oynadı: ${def.name}`);
    const attack = ['plus2', 'skip', 'lock', 'swap'].includes(key);
    if (attack && !hits(nx, p)) { UI().render(); return; }
    switch (key) {
      case 'plus2': drawFromDeck(nx, 2); if (nx.human) toast(`${p.name} sana +2 oynadı!`); break;
      case 'skip': nx.skipNext = true; if (nx.human) toast(`${p.name} seni pas geçirecek!`); break;
      case 'reverse': G.dir *= -1; break;
      case 'peek': G.peek = idxOf(nx); break;
      case 'swap': {
        removeFromHand(p, tile);
        const r = nx.hand[Math.floor(Math.random() * nx.hand.length)];
        removeFromHand(nx, r);
        nx.hand.push(tile); p.hand.push(r);
        if (p.human) { G.ui.fresh.add(r.id); G.ui.selected.delete(tile.id); }
        if (nx.human) { G.ui.fresh.add(tile.id); toast(`${p.name} seninle taş takası yaptı`); }
        break;
      }
      case 'respin': p.spins++; break;
      case 'lock': nx.locked = true; if (nx.human) toast(`${p.name} seni kilitledi 🔒`); break;
    }
    UI().render();
    await UI().banner(def.name, (p.human ? '' : `${p.name} • `) + def.desc, 'card');
    UI().render();
  }

  // ---------- Bot ----------
  function worstTile(p) {
    const bp = R.bestPartition(p.hand, 15000);
    const inMeld = new Set(bp.melds.flat().map((t) => t.id));
    let best = null, bs = Infinity;
    for (const t of p.hand) {
      let s = R.tileUseScore(t, p.hand);
      if (R.isJoker(t)) s += 1000;
      if (inMeld.has(t.id)) s += 20;
      if (R.fitsTable(t, G.table) >= 0) s += 500;
      if (t === G.mustUse) s += 800;
      if (s < bs) { bs = s; best = t; }
    }
    return best;
  }

  // Botun bu elle ne koyabileceği: açılış ya da açtıktan sonra koyacakları.
  function botPlan(p, hand) {
    if (p.opened) {
      if (p.openMode === 'pairs') return { open: false, melds: R.bestPairs(hand) };
      return { open: false, melds: R.bestPartition(hand).melds };
    }
    const bp = R.bestPartition(hand);
    if (bp.melds.length && bp.value >= p.threshold) return { open: true, mode: 'melds', melds: bp.melds, value: bp.value };
    const pairs = R.bestPairs(hand);
    if (pairs.length >= PAIRS_TO_OPEN) return { open: true, mode: 'pairs', melds: pairs };
    return { open: false, melds: [] };
  }

  // Yerden alınan taş bu tur kullanılmalı: bot sadece kullanabileceği taşı alır.
  function botWantsDiscard(p, top) {
    if (p.opened) {
      if (canWorkTable(p) && p.openMode && R.fitsTable(top, G.table) >= 0) return !R.isJoker(top) || p.hand.length < 4;
      const plan = botPlan(p, [...p.hand, top]);
      return plan.melds.some((m) => m.includes(top));
    }
    const plan = botPlan(p, [...p.hand, top]);
    return plan.open && plan.melds.some((m) => m.includes(top));
  }

  async function botCards(p) {
    for (let i = p.cards.length - 1; i >= 0; i--) {
      if (G.over) return;
      const k = p.cards[i], nx = nextOf(p);
      let use = false, tile = null;
      switch (k) {
        case 'plus2': use = Math.random() < (nx.human ? 0.7 : 0.4); break;
        case 'skip': use = Math.random() < 0.45; break;
        case 'lock': use = Math.random() < 0.4; break;
        case 'reverse': use = Math.random() < 0.2; break;
        case 'respin': use = true; break;
        case 'swap': use = Math.random() < 0.5; if (use) tile = worstTile(p); break;
        default: use = false;
      }
      if (use && (k !== 'swap' || tile)) { await playCard(p, i, tile); await sleep(250); }
    }
  }

  async function botTurn(p) {
    G.busy = true; UI().render();
    try {
      await sleep(650);
      // Ara sıra çay ısmarlar.
      if (p.coins > 60 && Math.random() < 0.07) {
        const others = G.players.filter((o) => o !== p);
        if (Math.random() < 0.25 && p.coins > 90) buyTea(p, others); else buyTea(p, [others[Math.floor(Math.random() * others.length)]]);
        say(p, ['Çaylar benden!', 'Ocakçı, iki tavşan kanı!', 'Bir çay içelim ya', 'Çay koyun çay!'][Math.floor(Math.random() * 4)]);
        await sleep(400);
      }
      await botCards(p);
      let guard = 0;
      while (p.spins > 0 && guard++ < 4 && !G.over) { p.spins--; await doSpin(p); }
      // Jetonu boldur: bazen ek çevirme satın alır.
      if (!G.over && canBuySpin(p) && p.coins >= ECON.extraSpin + 50 && Math.random() < 0.35) {
        p.coins -= ECON.extraSpin; p.bought++;
        log(`${p.name} jetonla ek çevirme aldı`);
        await doSpin(p);
      }
      if (G.over) return;

      if (G.phase === 'draw') {
        const top = G.takeable;
        const take = top && !p.locked && botWantsDiscard(p, top);
        if (take) { takeDiscard(top); markTaken(p, top); p.hand.push(top); G.mustUse = top; log(`${p.name} yerden aldı: ${R.tileName(top)}`); }
        else {
          if (!G.deck.length) { G.busy = false; endRound(null); return; }
          drawFromDeck(p, 1); log(`${p.name} ortadan çekti`);
        }
        G.phase = 'play'; UI().render();
        await sleep(450);
      }

      // Önce masadaki okeyleri al (açtığı tur değilse).
      if (canWorkTable(p)) {
        for (const m of G.table) {
          if (m.kind === 'pair') continue;
          for (const t of [...p.hand]) {
            const j = R.jokerSwap(m.tiles, t);
            if (j) { swapJoker(p, m, t, j); break; }
          }
        }
      }

      const plan = botPlan(p, p.hand);
      if (!p.opened && plan.open) {
        layMelds(p, plan.melds); openHand(p, plan.mode); UI().chatEvent(p, 'open');
        const sub = plan.mode === 'pairs' ? `${plan.melds.length} çift` : `${plan.value} puan`;
        log(`${p.name} elini açtı (${sub})`);
        UI().render();
        await UI().banner(`${p.name.toUpperCase()} ${plan.mode === 'pairs' ? 'ÇİFTTEN ' : ''}AÇTI`, sub, 'small');
      } else if (p.opened && plan.melds.length) {
        layMelds(p, plan.melds); log(`${p.name} ${p.openMode === 'pairs' ? 'çift' : 'per'} koydu`);
        UI().render(); await sleep(350);
      }
      if (p.openMode === 'melds' && pairsAllowed(p)) {
        const prs = R.bestPairs(p.hand).filter((m) => !m.some(R.isJoker));
        if (prs.length && p.hand.length > prs.length * 2) { layMelds(p, prs); log(`${p.name} ${prs.length} çift ekledi`); UI().render(); }
      }
      if (canWorkTable(p)) {
        let ch = true;
        while (ch) {
          ch = false;
          for (const t of [...p.hand]) {
            if (R.isJoker(t) && p.hand.length > 1) continue;
            const mi = R.fitsTable(t, G.table);
            if (mi >= 0) {
              const m = G.table[mi];
              m.tiles = R.arrange([...m.tiles, t]); removeFromHand(p, t);
              ch = true; earn(p, ECON.layTile); log(`${p.name} işledi: ${R.tileName(t)}`);
            }
          }
        }
        UI().render();
      }
      if (p.hand.length === 0) { G.busy = false; endRound(p); return; }
      await sleep(450);
      if (G.over || cur() !== p) { console.warn('stale bot turn', p.name, G.over, cur().name); return; }
      const t = worstTile(p);
      if (!t) { console.error('worstTile null', p.name, G.over, cur().name, G.log.slice(-6).join(' | ')); G.busy = false; endRound(p); return; }
      G.busy = false;
      doDiscard(p, t);
    } catch (e) {
      console.error(e); G.busy = false;
    }
  }

  // ---------- İnsan aksiyonları ----------
  const canAct = () => isMyTurn() && !G.busy && !G.ui.mode;

  const A = {
    drawDeck() {
      if (!canAct() || G.phase !== 'draw') return;
      if (!G.deck.length) { endRound(null); return; }
      drawFromDeck(me(), 1); G.phase = 'play';
      log('Ortadan taş çektin'); UI().render();
    },
    async drawDiscard() {
      if (!canAct() || G.phase !== 'draw') return;
      const p = me();
      if (p.locked) { toast('🔒 Kilitlisin: yerden taş alamazsın'); return; }
      const top = G.takeable; if (!top) return;
      const msg = p.opened
        ? 'Yerden aldığın taşı bu tur kullanmalısın (per koy ya da işle). Kullanmazsan +101 ceza.'
        : 'Yerden aldığın taşla bu tur elini açmalısın. Açamazsan +101 ceza.';
      const ok = await UI().choose(`Yerden al: ${R.tileName(top)}`, msg,
        [{ label: 'Al', value: true, cls: 'primary' }, { label: 'Vazgeç', value: false }]);
      if (!ok || !canAct() || G.phase !== 'draw') return;
      const t = top; takeDiscard(t);
      markTaken(p, t);
      p.hand.push(t); G.ui.fresh.add(t.id); G.phase = 'play';
      G.mustUse = t;
      log(`Yerden aldın: ${R.tileName(t)}`); UI().render();
    },
    async spin() {
      if (!canAct()) return;
      const p = me();
      if (p.locked && p.spins <= 0) { toast('🔒 Slot kilitli'); return; }
      if (p.spins > 0) p.spins--;
      else if (canBuySpin(p)) { p.coins -= ECON.extraSpin; p.bought++; UI().coin(-ECON.extraSpin, 'Ek çevirme'); }
      else {
        toast(p.bought >= ECON.maxBought ? 'Bu tur en çok 2 ek çevirme alabilirsin' : `Ek çevirme için ${ECON.extraSpin} jeton gerekir`);
        return;
      }
      await doSpin(p);
    },
    tapTile(id) {
      const p = me();
      const t = available().find((x) => x.id === id);
      if (!t) return;
      const m = G.ui.mode;
      if (m && m.type === 'return') {
        removeFromHand(p, t); G.deck.push(t); G.ui.selected.delete(t.id);
        log(`İade ettin: ${R.tileName(t)}`);
        m.count--;
        if (m.count <= 0) { G.ui.mode = null; m.resolve(); }
        UI().render();
        return;
      }
      if (G.ui.selected.has(id)) G.ui.selected.delete(id); else G.ui.selected.add(id);
      UI().render();
    },
    clearSel() { G.ui.selected.clear(); UI().render(); },
    stage() {
      const sel = selectedTiles();
      if (sel.length === 2) {
        if (!R.isPair(sel)) { toast('Çift için iki aynı taş seç (ya da taş + okey)'); return; }
        G.ui.staged.push(sel); G.ui.selected.clear(); UI().render();
        return;
      }
      if (sel.length < 3) { toast('Per için en az 3 taş, çift için 2 taş seç'); return; }
      if (!R.analyze(sel)) { toast('Geçerli per değil (seri ya da aynı sayı farklı renk)'); return; }
      G.ui.staged.push(R.arrange(sel)); G.ui.selected.clear(); UI().render();
    },
    unstage(i) { G.ui.staged.splice(i, 1); UI().render(); },
    // Öner: en iyi perleri (ya da çiftleri) ıstakada sıralı ve boşluklu dizer.
    suggest() {
      const p = me(), av = available();
      const bp = R.bestPartition(av);
      const pairs = R.bestPairs(av);
      const usePairs = p.opened ? p.openMode === 'pairs' : bp.value < p.threshold && pairs.length >= PAIRS_TO_OPEN;
      arrangeRack(usePairs ? 'pairs' : 'run');
      G.ui.selected.clear();
      toast(usePairs ? `Öneri: ${pairs.length} çift dizildi` : `Öneri: ${bp.melds.length} per, ${bp.value} puan dizildi`);
      UI().render();
    },
    // Istakadaki geçerli gruplar (boşlukla ayrılmış perler ve çiftler) yere açılır.
    commit() {
      if (!canAct()) return;
      if (G.phase !== 'play') { toast('Önce taş çek'); return; }
      const p = me();
      const { melds, pairs, total } = rackStatus();
      let lay;
      if (!p.opened) {
        if (melds.length && total >= p.threshold) {
          openHand(p, 'melds'); lay = melds;
          log(`El açtın: ${total} puan`);
          UI().banner('EL AÇILDI!', `${total} puan`, 'big');
        } else if (pairs.length >= PAIRS_TO_OPEN) {
          openHand(p, 'pairs'); lay = pairs;
          log(`Çiftten açtın: ${pairs.length} çift`);
          UI().banner('ÇİFTTEN AÇTIN!', `${pairs.length} çift • kalan elin 2 kat sayılır`, 'big');
        } else {
          toast(`Istakadaki perler ${total}/${p.threshold}, çiftler ${pairs.length}/${PAIRS_TO_OPEN}. Perleri boşlukla ayırarak diz.`);
          return;
        }
        UI().chatEvent(p, 'open');
      } else {
        lay = p.openMode === 'pairs' ? pairs : melds.concat(pairsAllowed(p) ? pairs : []);
        if (!lay.length) {
          toast(p.openMode === 'melds' && pairs.length && !pairsAllowed(p)
            ? 'Çift koymak için masada çiftten açan biri olmalı' : 'Istakada koyulacak geçerli grup yok');
          return;
        }
      }
      layMelds(p, lay.map((g) => g.tiles));
      G.ui.selected.clear();
      if (p.hand.length === 0) { endRound(p); return; }
      UI().render();
    },
    // Sürükle-bırak: taşları masadaki pere işle.
    async addIds(meldId, ids) { G.ui.selected = new Set(ids); await A.addTo(meldId); },
    // Sürükle-bırak: taşı yere at.
    async discardId(id) { G.ui.selected = new Set([id]); await A.discard(); },
    moveGroup(ids, to) { moveGroup(ids, to); UI().render(); },
    // Sürükleme önizlemesini ıstakaya uygular.
    applySlots(slots) { if (slots) G.ui.slots = slots; UI().render(); },
    // Çift dokunma: taşın bulunduğu grubu seç ya da bırak.
    selectGroupOf(id) {
      const g = rackGroups().find((x) => x.ids.includes(id));
      if (!g) return;
      const all = g.ids.every((x) => G.ui.selected.has(x));
      g.ids.forEach((x) => (all ? G.ui.selected.delete(x) : G.ui.selected.add(x)));
      UI().render();
    },
    async addTo(meldId) {
      const sel = selectedTiles();
      if (!sel.length || !canAct()) return;
      const p = me();
      if (!p.opened) { toast('İşlemek için önce elini açmalısın'); return; }
      if (G.phase !== 'play') { toast('Önce taş çek'); return; }
      if (!canWorkTable(p)) { toast('Açtığın tur işleyemezsin. Sonraki turu bekle'); return; }
      const m = G.table.find((x) => x.id === meldId);
      if (m.kind === 'pair') { toast('Çiftlere taş işlenmez'); return; }
      const combo = [...m.tiles, ...sel];
      const canAdd = !!R.analyze(combo);
      const joker = sel.length === 1 ? R.jokerSwap(m.tiles, sel[0]) : null;
      if (!canAdd && !joker) { toast('Bu taşlar o pere uymuyor'); return; }
      let action = canAdd ? 'add' : 'swap';
      if (canAdd && joker) {
        action = await UI().choose('Ne yapalım?', `${R.tileName(sel[0])} ile masadaki okeyi alabilir ya da taşı pere ekleyebilirsin.`,
          [{ label: 'Okeyi al', value: 'swap', cls: 'primary' }, { label: 'Pere ekle', value: 'add' }, { label: 'Vazgeç', value: null }]);
        if (!action) return;
      }
      if (action === 'swap') {
        swapJoker(p, m, sel[0], joker);
        UI().banner('OKEY SENİN!', 'Masadaki okeyi aldın', 'small');
      } else {
        m.tiles = R.arrange(combo);
        for (const t of sel) removeFromHand(p, t);
        log(`${sel.length} taş işledin`);
        earn(p, ECON.layTile * sel.length, 'İşledin');
      }
      G.ui.selected.clear();
      if (p.hand.length === 0) { endRound(p); return; }
      UI().render();
    },
    async discard() {
      if (!canAct()) return;
      if (G.phase !== 'play') { toast('Önce ortadan ya da yerden taş çek'); return; }
      const sel = selectedTiles();
      if (sel.length !== 1) { toast('Atmak için 1 taş seç'); return; }
      const t = sel[0];
      if (t === G.mustUse) { toast('Yerden aldığın taşı geri atamazsın'); return; }
      if (G.mustUse && me().hand.includes(G.mustUse)) {
        const ok = await UI().choose('Yerden aldığın taş!', `${R.tileName(G.mustUse)} taşını kullanmadın. Turu bitirirsen +101 ceza yersin.`,
          [{ label: 'Yine de at', value: true, cls: 'danger' }, { label: 'Vazgeç', value: false }]);
        if (!ok) return;
      } else if (!R.isJoker(t) && R.fitsTable(t, G.table) >= 0) {
        const ok = await UI().choose('İşlek taş!', 'Bu taş yerdeki bir pere işlenebilir. Atarsan +101 ceza yersin.',
          [{ label: 'Yine de at', value: true, cls: 'danger' }, { label: 'Vazgeç', value: false }]);
        if (!ok) return;
      } else if (R.isJoker(t)) {
        const ok = await UI().choose('Okey atıyorsun!', 'Okey taşını atmak istediğine emin misin?',
          [{ label: 'At', value: true, cls: 'danger' }, { label: 'Vazgeç', value: false }]);
        if (!ok) return;
      }
      G.ui.staged = []; G.ui.selected.clear();
      doDiscard(me(), t);
    },
    sort(mode) { arrangeRack(mode); UI().render(); },
    moveTile(id, to) { moveTile(id, to); UI().render(); },
    tapSlot(to) {
      const sel = [...G.ui.selected];
      if (sel.length !== 1) return;
      moveTile(sel[0], to); G.ui.selected.clear(); UI().render();
    },
    async tapCard(ci) {
      const p = me(), key = p.cards[ci], def = CARD_DEFS[key];
      if (!def) return;
      const playable = canAct();
      const v = await UI().choose(`${def.icon}  ${def.name}`, def.desc + (playable ? '' : '<br><small>Sadece kendi sıranda oynanır.</small>'),
        playable ? [{ label: 'Oyna', value: 'play', cls: 'primary' }, { label: 'Vazgeç', value: null }] : [{ label: 'Tamam', value: null }]);
      if (v !== 'play' || !canAct()) return;
      let tile = null;
      if (def.needTile) {
        const sel = selectedTiles();
        if (sel.length !== 1) { toast('Önce ıstakandan 1 taş seç, sonra kartı oyna'); return; }
        tile = sel[0];
        if (key !== 'swap' && tile.kind !== 'normal') { toast('Bu kart okeye uygulanamaz'); return; }
      }
      G.busy = true;
      try { await playCard(p, ci, tile); } finally { G.busy = false; UI().render(); }
    },
  };

  function takeDiscard(t) {
    const i = G.discard.indexOf(t);
    if (i >= 0) G.discard.splice(i, 1);
    G.takeable = null;
  }

  // Yerdeki en üst taşı kim aldı: atanın geçmişine işaretle.
  function markTaken(p, t) {
    if (t.by == null) return;
    const e = G.discards[t.by].find((x) => x.tile === t);
    if (e) e.takenBy = p;
    delete t.by;
  }

  window.GAME = {
    G, A, SYMS, COMBOS, CARD_DEFS, CARD_KEYS,
    newGame, newRound, giveCard, me, cur, isMyTurn, available, selectedTiles, stagedTotal, canAct,
    stagedPairs, PAIRS_TO_OPEN, canWorkTable, syncSlots, nextOf, rackCols: cols, OKEY_TAKEN_PENALTY, previewMove,
    ECON, CHARMS, shopOffers, buy, canBuySpin, rackGroups, rackStatus, pairsAllowed, TEA, buyTea, say,
  };
})();
