// Slot101 — kural motoru: taşlar, per doğrulama, en iyi per bölümleme.
// Saf mantık: DOM yok. Oyun motoruna geçişte doğrudan port edilebilir.
(function () {
  const COLORS = ['red', 'blue', 'yellow', 'black'];
  const COLOR_TR = { red: 'Kırmızı', blue: 'Mavi', yellow: 'Sarı', black: 'Siyah' };
  const JOKER_PENALTY = 25; // elde kalan okey ceza puanı

  let _uid = 0;
  const R = { COLORS, COLOR_TR, JOKER_PENALTY, okey: null };

  // kind: 'normal' | 'fake' (sahte okey) | 'bonus' (slot okeyi)
  R.makeTile = (color, num, kind = 'normal') => ({ id: ++_uid, color, num, kind });

  R.makeDeck = () => {
    const d = [];
    for (let k = 0; k < 2; k++)
      for (const c of COLORS)
        for (let n = 1; n <= 13; n++) d.push(R.makeTile(c, n));
    d.push(R.makeTile(null, null, 'fake'));
    d.push(R.makeTile(null, null, 'fake'));
    return d;
  };

  R.shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  R.isJoker = (t) =>
    t.kind === 'bonus' ||
    (t.kind === 'normal' && R.okey && t.color === R.okey.color && t.num === R.okey.num);

  // Sahte okey, okeyin gerçek değerini taşır.
  R.eff = (t) => (t.kind === 'fake' ? { color: R.okey.color, num: R.okey.num } : { color: t.color, num: t.num });

  const sumRange = (a, b) => { let s = 0; for (let i = a; i <= b; i++) s += i; return s; };

  // Bir taş grubunun geçerli per olup olmadığını kontrol eder.
  // Dönüş: { type:'set'|'run', value, ... } ya da null
  R.analyze = function (tiles) {
    if (!tiles || tiles.length < 3) return null;
    const J = tiles.filter(R.isJoker);
    const reals = tiles.filter((t) => !R.isJoker(t)).map((t) => ({ t, ...R.eff(t) }));
    const opts = [];
    if (reals.length === 0) {
      if (tiles.length <= 4) opts.push({ type: 'set', num: 13, value: 13 * tiles.length });
    } else {
      const n = reals[0].num;
      if (tiles.length <= 4 && reals.every((r) => r.num === n) &&
          new Set(reals.map((r) => r.color)).size === reals.length) {
        opts.push({ type: 'set', num: n, value: n * tiles.length });
      }
      const c = reals[0].color;
      if (reals.every((r) => r.color === c)) {
        const nums = reals.map((r) => r.num).sort((a, b) => a - b);
        let distinct = true;
        for (let i = 1; i < nums.length; i++) if (nums[i] === nums[i - 1]) distinct = false;
        if (distinct) {
          const lo = nums[0], hi = nums[nums.length - 1];
          const gaps = hi - lo + 1 - nums.length;
          if (gaps <= J.length && tiles.length <= 13) {
            const extra = J.length - gaps;
            const up = Math.min(extra, 13 - hi);
            const start = lo - (extra - up), end = hi + up;
            if (start >= 1) opts.push({ type: 'run', color: c, start, end, value: sumRange(start, end) });
          }
        }
      }
    }
    if (!opts.length) return null;
    opts.sort((a, b) => b.value - a.value);
    return opts[0];
  };

  // Peri ekranda doğru sırayla göstermek için dizer.
  R.arrange = function (tiles) {
    const a = R.analyze(tiles);
    if (!a) return tiles.slice();
    const J = tiles.filter(R.isJoker), reals = tiles.filter((t) => !R.isJoker(t));
    if (a.type === 'set') return [...reals, ...J];
    const out = [], js = J.slice();
    for (let n = a.start; n <= a.end; n++) {
      const r = reals.find((t) => R.eff(t).num === n);
      out.push(r || js.shift());
    }
    return out;
  };

  R.sortTiles = (hand, mode = 'run') => {
    const key = (t) => {
      if (R.isJoker(t)) return [9, 99];
      const e = R.eff(t), ci = COLORS.indexOf(e.color);
      return mode === 'run' ? [ci, e.num] : [e.num, ci];
    };
    return hand.slice().sort((a, b) => { const x = key(a), y = key(b); return x[0] - y[0] || x[1] - y[1]; });
  };

  R.handValue = (hand) => hand.reduce((s, t) => s + (R.isJoker(t) ? JOKER_PENALTY : R.eff(t).num), 0);

  R.fitsTable = (tile, table) => {
    for (let i = 0; i < table.length; i++) {
      if (table[i].kind === 'pair') continue;
      if (R.analyze([...table[i].tiles, tile])) return i;
    }
    return -1;
  };

  // Çift: iki aynı taş (aynı renk, aynı sayı) ya da okey + herhangi bir taş.
  R.isPair = (tiles) => {
    if (!tiles || tiles.length !== 2) return false;
    const [a, b] = tiles;
    if (R.isJoker(a) || R.isJoker(b)) return true;
    const x = R.eff(a), y = R.eff(b);
    return x.color === y.color && x.num === y.num;
  };

  // Eldeki en fazla sayıda çifti bulur. Okeyler önce en yüksek tek taşlarla eşleşir.
  R.bestPairs = (hand) => {
    const jokers = hand.filter(R.isJoker);
    const groups = new Map();
    for (const t of hand) {
      if (R.isJoker(t)) continue;
      const e = R.eff(t), k = e.color + e.num;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(t);
    }
    const pairs = [], singles = [];
    for (const g of groups.values()) {
      for (let i = 0; i + 1 < g.length; i += 2) pairs.push([g[i], g[i + 1]]);
      if (g.length % 2) singles.push(g[g.length - 1]);
    }
    singles.sort((a, b) => R.eff(b).num - R.eff(a).num);
    const js = jokers.slice();
    while (js.length && singles.length) pairs.push([singles.shift(), js.shift()]);
    while (js.length >= 2) pairs.push([js.shift(), js.shift()]);
    return pairs;
  };

  // Masadaki perde bu taşla değiştirilebilecek okeyi döndürür (yoksa null).
  // Taş, okeyin temsil ettiği yerin aynısını almalı: seri aralığı ya da grup sayısı değişmez.
  R.jokerSwap = (meldTiles, tile) => {
    if (R.isJoker(tile)) return null;
    const a0 = R.analyze(meldTiles);
    if (!a0) return null;
    for (const j of meldTiles.filter(R.isJoker)) {
      const test = meldTiles.filter((t) => t !== j).concat(tile);
      const a1 = R.analyze(test);
      if (!a1 || a1.type !== a0.type) continue;
      if (a0.type === 'run' && a1.start === a0.start && a1.end === a0.end) return j;
      if (a0.type === 'set' && a1.num === a0.num) return j;
    }
    return null;
  };

  // Taşın bir el için ne kadar işe yaradığını tahmin eder (bot ve "soygun" için).
  R.tileUseScore = function (t, hand) {
    if (R.isJoker(t)) return 100;
    const e = R.eff(t);
    const others = hand.filter((o) => o !== t && !R.isJoker(o)).map(R.eff);
    const same = new Set(others.filter((o) => o.color === e.color).map((o) => o.num));
    let s = 0;
    if (same.has(e.num - 1)) s += 3;
    if (same.has(e.num + 1)) s += 3;
    if (same.has(e.num - 2)) s += 1.2;
    if (same.has(e.num + 2)) s += 1.2;
    const setCols = new Set(others.filter((o) => o.num === e.num && o.color !== e.color).map((o) => o.color));
    s += setCols.size * 2.5;
    s += e.num * 0.04;
    return s;
  };

  // Eldeki taşlardan toplam puanı en yüksek ayrık per kümesini bulur (DFS + budama).
  R.bestPartition = function (hand, limit = 40000) {
    const jokers = hand.filter(R.isJoker);
    const reals = hand.filter((t) => !R.isJoker(t)).map((t) => ({ t, ...R.eff(t) }));
    reals.sort((a, b) => (a.color === b.color ? a.num - b.num : COLORS.indexOf(a.color) - COLORS.indexOf(b.color)));
    const N = reals.length, used = new Array(N).fill(false);
    let best = { value: 0, melds: [] }, nodes = 0;

    const findIdx = (c, n, from) => {
      for (let k = from; k < N; k++) if (!used[k] && reals[k].color === c && reals[k].num === n) return k;
      return -1;
    };

    function cands(i, jl) {
      const a = reals[i], res = [];
      // Seriler: a en küçük gerçek taş
      let parts = [i], j = 0;
      for (let m = a.num + 1; m <= 13; m++) {
        const k = findIdx(a.color, m, i + 1);
        if (k >= 0) parts = parts.concat(k);
        else if (j < jl) { j++; parts = parts.concat(-1); }
        else break;
        if (parts.length >= 3) res.push({ idx: parts.filter((x) => x >= 0), j, value: sumRange(a.num, m) });
      }
      // Altında okey olan seriler
      if (jl >= 1 && a.num > 1) {
        let p2 = [i], j2 = 1;
        for (let m = a.num + 1; m <= 13; m++) {
          const k = findIdx(a.color, m, i + 1);
          if (k >= 0) p2.push(k);
          else if (j2 < jl) { j2++; p2.push(-1); }
          else break;
          if (p2.length + 1 >= 3) res.push({ idx: p2.filter((x) => x >= 0), j: j2, value: sumRange(a.num - 1, m) });
        }
        if (jl >= 2 && a.num >= 3) res.push({ idx: [i], j: 2, value: sumRange(a.num - 2, a.num) });
      }
      // Gruplar: aynı sayı, farklı renk
      const others = COLORS.filter((c) => c !== a.color);
      const choices = others.map((c) => findIdx(c, a.num, i + 1));
      for (let mask = 0; mask < 27; mask++) {
        let mm = mask, idx = [i], jj = 0, ok = true;
        for (let q = 0; q < 3; q++) {
          const o = mm % 3; mm = Math.floor(mm / 3);
          if (o === 1) { if (choices[q] < 0) { ok = false; break; } idx.push(choices[q]); }
          else if (o === 2) jj++;
        }
        if (!ok) continue;
        const size = idx.length + jj;
        if (size < 3 || size > 4 || jj > jl) continue;
        res.push({ idx, j: jj, value: a.num * size });
      }
      return res;
    }

    function ub(i) { let s = 0; for (let k = i; k < N; k++) if (!used[k]) s += reals[k].num; return s; }

    function rec(i, jl, val, melds) {
      if (nodes++ > limit) return;
      while (i < N && used[i]) i++;
      if (val > best.value) best = { value: val, melds: melds.slice() };
      if (i >= N) return;
      if (val + ub(i) + jl * 13 <= best.value) return;
      used[i] = true;
      const cs = cands(i, jl).sort((x, y) => y.value - x.value);
      for (const c of cs) {
        for (const k of c.idx) if (k !== i) used[k] = true;
        melds.push(c);
        rec(i + 1, jl - c.j, val + c.value, melds);
        melds.pop();
        for (const k of c.idx) if (k !== i) used[k] = false;
      }
      rec(i + 1, jl, val, melds); // bu taşı kullanma
      used[i] = false;
    }
    rec(0, jokers.length, 0, []);

    const js = jokers.slice();
    const melds = best.melds.map((c) => {
      const ts = c.idx.map((k) => reals[k].t);
      for (let q = 0; q < c.j; q++) ts.push(js.shift());
      return ts;
    });
    // Artan okeyleri en çok puan katan pere ekle
    while (js.length) {
      let bi = -1, bg = 0;
      melds.forEach((m, mi) => {
        const a0 = R.analyze(m), a1 = R.analyze([...m, js[0]]);
        if (a0 && a1 && a1.value - a0.value > bg) { bg = a1.value - a0.value; bi = mi; }
      });
      if (bi < 0) break;
      melds[bi].push(js.shift());
    }
    const value = melds.reduce((s, m) => s + ((R.analyze(m) || {}).value || 0), 0);
    return { value, melds };
  };

  R.tileName = (t) => {
    if (t.kind === 'fake') return 'Sahte Okey';
    if (t.kind === 'bonus') return 'Bonus Okey';
    return `${COLOR_TR[t.color]} ${t.num}${R.isJoker(t) ? ' (okey)' : ''}`;
  };

  window.R = R;
})();
