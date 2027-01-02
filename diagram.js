// @file diagram.js
'use strict';
// Sơ đồ ô và mũi tên: chữ thật, sửa được. Dữ liệu nằm ở data-g của div.dg, bên trong div chỉ có chữ để tìm kiếm.
// g = { id, t: tiêu đề, n: [{ i, t: [[kiểu, chữ]], k: màu, f: tô đậm, s: hình thoi, x: bỏ khung, c: số tròn, a: 'l', w, p: [cx, y] }], e: [{ a, b, l, h: 0 = không mũi tên, 2 = hai chiều, d: nét đứt, s: 'l' hoặc 'r' = đi vòng bên trái hoặc phải, o: khoảng vòng, q: chỗ gấp cách ô đích, u: 1 = vào từ trên/dưới, 2 = vòng bên dưới }], f: [ghi chú], d: 'r' = ngang, m: 1 = tự đặt chỗ, o: ảnh gốc, cg: 1 = chú giải màu sơ đồ bệnh học, 2 = chú giải màu lưu đồ xử trí }
const DG = (() => {
  const PX = 14, PY = 10, ST = { b: ['600 15px', 21], n: ['400 15px', 21], s: ['400 13.5px', 19] }, FF = ' "Be Vietnam Pro",system-ui,sans-serif';
  const KN = ['Không màu', 'Xanh', 'Đỏ', 'Cam', 'Lục', 'Tím', 'Vàng', 'Xám'], KF = ['#ffffff', '#e4eefa', '#f9e6e6', '#fde9da', '#e5f4e8', '#f0e6fa', '#fff6c4', '#e9ecee'], KL = ['#b9bdb6', '#2a75d2', '#cf3a3a', '#c55a11', '#2f8f55', '#8344b5', '#b58900', '#7b858b'];
  const cx = document.createElement('canvas').getContext('2d'), M = new Map();
  if (document.fonts) document.fonts.addEventListener('loadingdone', () => { M.clear(); redraw(); });
  const tw = (s, f) => { const k = f + s; let v = M.get(k); if (v === undefined) { cx.font = f + FF; M.set(k, v = cx.measureText(s).width); } return v; };
  const wrap = (s, f, max) => { const out = []; let c = ''; for (const w of s.split(' ')) { const n = c ? c + ' ' + w : w; if (c && tw(n, f) > max) { out.push(c); c = w; } else c = n; } out.push(c); return out; };
  const nid = () => Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 5);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const enc = g => JSON.stringify(g).replace(/</g, '\\u003c').replace(/>/g, '\\u003e'), dec = s => { try { const g = JSON.parse(s); return g && Array.isArray(g.n) ? { t: '', e: [], f: [], ...g } : null; } catch (e) { return null; } };
  const plain = g => [g.t, ...g.n.map(n => n.t.map(x => x[1]).join(' ')), ...g.e.map(e => e.l), ...g.f].map(s => (s || '').trim()).filter(Boolean).map(s => `<p>${esc(s)}</p>`).join('\n');
  const html = g => `<div class="dg" contenteditable="false" data-g="${esc(enc(g))}">${plain(g)}</div>`;

  function size(n) {
    const T = n.t.length ? n.t : [['n', '']], full = Math.max(...T.map(([s, x]) => tw(x, ST[s][0]))), max = Math.max(60, (n.w ? n.w : 300) - 2 * PX) + .5;
    const L = T.map(([s, x]) => [s, wrap(x, ST[s][0], n.s ? Math.max(90, Math.min(max, 170)) : max)]), h = L.reduce((a, [s, v]) => a + v.length * ST[s][1], 0);
    const mw = Math.max(...L.flatMap(([s, v]) => v.map(x => tw(x, ST[s][0]))));
    if (n.s) return { L, w: Math.max(mw * 1.8 + 44, 150), h: h * 2 + 24, th: h, mw };
    return { L, w: n.w ? Math.max(n.w, mw + 2 * PX) : Math.max(90, Math.min(full, mw) + 2 * PX + 4), h: h + 2 * PY, th: h };
  }
  // ---- mũi tên: e.v = đi qua khối, e.ea / e.eb = [cạnh, tỉ lệ] của hai đầu, e.p = điểm gấp tự chỉnh (so với tâm ô đầu), e.lp = dời chữ
  const MEAN = { 1: 'Sinh lý, giải phẫu bình thường', 2: 'Bước mấu chốt: thiếu thì bệnh không diễn tiến', 3: 'Diễn tiến theo sau bước mấu chốt', 4: 'Kết cục: biểu hiện, biến chứng' }, MEAN2 = { 1: 'Tình huống, kết quả', 2: 'Điểm quyết định rẽ nhánh', 3: 'Việc làm tiếp', 4: 'Kết luận, điều trị' }, LS = { '-1': 12, 0: 13.5, 1: 16, 2: 19 };
  const used = g => [1, 2, 3, 4].filter(k => g.n.some(n => n.k === k));
  const mid = b => [b.x + b.w / 2, b.y + b.h / 2], vert = s => s === 't' || s === 'b';
  const port = (b, [s, f]) => s === 't' ? [b.x + f * b.w, b.y] : s === 'b' ? [b.x + f * b.w, b.y + b.h] : s === 'l' ? [b.x, b.y + f * b.h] : [b.x + b.w, b.y + f * b.h];
  const portOf = (b, [x, y]) => { const s = [['t', Math.abs(y - b.y)], ['b', Math.abs(y - b.y - b.h)], ['l', Math.abs(x - b.x)], ['r', Math.abs(x - b.x - b.w)]].sort((p, q) => p[1] - q[1])[0][0]; let f = vert(s) ? (x - b.x) / b.w : (y - b.y) / b.h; f = Math.min(.92, Math.max(.08, f)); if (Math.abs(f - .5) < .06) f = .5; return [s, Math.round(f * 1000) / 1000]; };
  const slim = P => P.filter((p, k) => { const a = P[k - 1], c = P[k + 1]; if (a && Math.abs(a[0] - p[0]) < .5 && Math.abs(a[1] - p[1]) < .5) return false; return !(a && c && ((Math.abs(a[0] - p[0]) < .5 && Math.abs(p[0] - c[0]) < .5 && (p[1] - a[1]) * (c[1] - p[1]) >= 0) || (Math.abs(a[1] - p[1]) < .5 && Math.abs(p[1] - c[1]) < .5 && (p[0] - a[0]) * (c[0] - p[0]) >= 0))); });
  function join2(S, sa, T, sb) {
    const out = (p, s, d) => s === 't' ? [p[0], p[1] - d] : s === 'b' ? [p[0], p[1] + d] : s === 'l' ? [p[0] - d, p[1]] : [p[0] + d, p[1]];
    if (vert(sa) && vert(sb)) { const y = sa === sb ? (sa === 't' ? Math.min(S[1], T[1]) - 24 : Math.max(S[1], T[1]) + 24) : (S[1] + T[1]) / 2; return [S, [S[0], y], [T[0], y], T]; }
    if (!vert(sa) && !vert(sb)) { const x = sa === sb ? (sa === 'l' ? Math.min(S[0], T[0]) - 24 : Math.max(S[0], T[0]) + 24) : (S[0] + T[0]) / 2; return [S, [x, S[1]], [x, T[1]], T]; }
    const c = vert(sa) ? [S[0], T[1]] : [T[0], S[1]]; return [S, c, T];
  }
  function through(a, b, x) {
    const [ax, ay] = mid(a), [bx, by] = mid(b), [xx, xy] = mid(x), inX = v => v > x.x + 8 && v < x.x + x.w - 8, inY = v => v > x.y + 4 && v < x.y + x.h - 4;
    if ((a.y + a.h <= x.y && x.y + x.h <= b.y) || (b.y + b.h <= x.y && x.y + x.h <= a.y)) {
      const dn = ay < by, sy = dn ? a.y + a.h : a.y, ty = dn ? b.y : b.y + b.h, x1 = dn ? x.y : x.y + x.h, x2 = dn ? x.y + x.h : x.y, vx = inX(ax) ? ax : inX(bx) ? bx : xx, m1 = (sy + x1) / 2, m2 = (x2 + ty) / 2;
      return [[ax, sy], [ax, m1], [vx, m1], [vx, m2], [bx, m2], [bx, ty]];
    }
    if ((a.x + a.w <= x.x && x.x + x.w <= b.x) || (b.x + b.w <= x.x && x.x + x.w <= a.x)) {
      const rt = ax < bx, sx = rt ? a.x + a.w : a.x, tx = rt ? b.x : b.x + b.w, x1 = rt ? x.x : x.x + x.w, x2 = rt ? x.x + x.w : x.x, vy = inY(ay) ? ay : inY(by) ? by : xy, m1 = (sx + x1) / 2, m2 = (x2 + tx) / 2;
      return [[sx, ay], [m1, ay], [m1, vy], [m2, vy], [m2, by], [tx, by]];
    }
    const s = [ax, xy > ay ? a.y + a.h : a.y], t = [bx > xx ? b.x : b.x + b.w, by];
    return [s, [ax, xy], [xx, xy], [xx, by], t];
  }
  function custom(e, a, b, P) {
    const [ax, ay] = mid(a), S = e.ea ? port(a, e.ea) : P[0], T = e.eb ? port(b, e.eb) : P[P.length - 1], sa = e.ea ? e.ea[0] : portOf(a, S)[0], sb = e.eb ? e.eb[0] : portOf(b, T)[0];
    if (!e.p) return slim(join2(S, sa, T, sb));
    const Q = e.p.map(([x, y]) => [ax + x, ay + y]); if (!Q.length) return [S, T];
    const first = Q[0], last = Q[Q.length - 1];
    if (vert(sa)) first[0] = S[0]; else first[1] = S[1];
    if (vert(sb)) last[0] = T[0]; else last[1] = T[1];
    const R = [S]; for (const q of [...Q, T]) { const a = R[R.length - 1]; if (Math.abs(a[0] - q[0]) >= .5 && Math.abs(a[1] - q[1]) >= .5) R.push(q === T && !vert(sb) ? [a[0], q[1]] : [q[0], a[1]]); R.push(q); } return slim(R);
  }
  const midLab = P => { let k = 0, best = -1; for (let i = 0; i < P.length - 1; i++) { const d = Math.abs(P[i + 1][0] - P[i][0]) + Math.abs(P[i + 1][1] - P[i][1]); if (d > best) { best = d; k = i; } } const a = P[k], b = P[k + 1]; return Math.abs(a[1] - b[1]) < 1 ? [(a[0] + b[0]) / 2, a[1] - 3, 1, Math.max(70, Math.abs(a[0] - b[0]) - 12)] : [a[0] + 9, (a[1] + b[1]) / 2 - 10, 0]; };
  function label(e, r) {
    const fs = LS[e.ls || 0], lh = Math.round(fs + 5.5), font = `${e.lb ? 600 : 400} ${fs}px`, [lx, ly, md, wd, up1] = r, max = e.lw || (md ? Math.max(50, wd) : 240);
    const v = e.l.split('\n').flatMap(q => wrap(q, font, max)), w = Math.max(...v.map(q => tw(q, font))), d = e.lp || [0, 0];
    return { v, w, h: v.length * lh, lh, fs, font, x: (md ? lx - w / 2 : lx) + d[0], y: (md ? ly - v.length * lh : ly - (up1 ? (v.length - 1) * lh : 0)) + d[1] };
  }
  // ---- tự xếp chỗ: theo tầng, cây con căn giữa dưới ô mẹ
  function auto(g) {
    const R = g.d === 'r', Z = new Map(g.n.map(n => { const s = size(n); return [n.i, { i: n.i, a: R ? s.h : s.w, b: R ? s.w : s.h, ch: [], pa: [], r: 0 }]; }));
    const E = g.e.filter(e => Z.has(e.a) && Z.has(e.b) && e.a !== e.b), seen = new Map(), back = new Set();
    const dfs = i => { seen.set(i, 1); for (const e of E) if (e.a === i) { const s = seen.get(e.b); if (s === 1) back.add(e); else if (!s) dfs(e.b); } seen.set(i, 2); };
    g.n.filter(n => !E.some(e => e.b === n.i)).concat(g.n).forEach(n => seen.has(n.i) || dfs(n.i));
    const F = E.filter(e => !back.has(e)); F.forEach(e => Z.get(e.b).pa.push(Z.get(e.a)));
    for (let k = 0; k < g.n.length; k++) F.forEach(e => { const b = Z.get(e.b), r = Z.get(e.a).r + 1; if (b.r < r) b.r = r; });
    const roots = []; for (const z of Z.values()) { const p = z.pa.filter(p => p.r === z.r - 1)[0]; if (p) p.ch.push(z); else roots.push(z); }
    const GX = R ? 18 : 26, right = [];
    const move = (z, d) => { z.x += d; z.ch.forEach(c => move(c, d)); };
    const put = z => { z.ch.forEach(put); z.x = z.ch.length ? (z.ch[0].x + z.ch[z.ch.length - 1].x) / 2 : (right[z.r] === undefined ? 0 : right[z.r] + GX) + z.a / 2; const lack = right[z.r] === undefined ? 0 : right[z.r] + GX - (z.x - z.a / 2); if (lack > 0) { move(z, lack); const up = c => { right[c.r] = Math.max(right[c.r] ?? -1e9, c.x + c.a / 2); c.ch.forEach(up); }; z.ch.forEach(up); } right[z.r] = z.x + z.a / 2; };
    roots.forEach(put);
    const rows = []; Z.forEach(z => (rows[z.r] = rows[z.r] || []).push(z));
    Z.forEach(z => { if (z.pa.length > 1) { const m = z.pa.reduce((s, p) => s + p.x, 0) / z.pa.length, o = rows[z.r].filter(q => q !== z); if (o.every(q => Math.abs(q.x - m) > (q.a + z.a) / 2 + GX)) move(z, m - z.x); } });
    let y = 0; rows.forEach((row, r) => { const h = Math.max(...row.map(z => z.b)), lab = F.filter(e => Z.get(e.b).r === r + 1 && e.l), gap = R ? Math.max(44, ...lab.map(e => Math.min(170, tw(e.l, ST.s[0])) + 34)) : lab.length ? 58 : 42; row.forEach(z => { z.y = R ? y : y; z.h = h; }); y += h + gap; });
    g.n.forEach(n => { const z = Z.get(n.i); n.p = R ? [Math.round(z.y + z.b / 2), Math.round(z.x - z.a / 2)] : [Math.round(z.x), Math.round(z.y)]; }); delete g.m; return g;
  }
  // ---- tính ô, đường nối
  function lay(g, still) {
    if (g.n.some(n => !n.p)) auto(g);
    const B = g.n.map(n => { const s = size(n); return { n, ...s, x: n.p[0] - s.w / 2, y: n.p[1] }; });
    const hit = (p, q, m) => p.x < q.x + q.w + m && q.x < p.x + p.w + m && p.y < q.y + q.h + m && q.y < p.y + p.h + m;
    if (!still) for (let k = 0, on = true; on && k < 60; k++) { on = false; for (const p of B) for (const q of B) { if (p === q || !hit(p, q, 8)) continue; const pc = p.x + p.w / 2, qc = q.x + q.w / 2; if (Math.abs(p.y - q.y) < 12 && Math.abs(pc - qc) > 30) { if (pc < qc) { q.x = p.x + p.w + 14; on = true; } } else if (p.y < q.y || p.y === q.y && B.indexOf(p) < B.indexOf(q)) { q.y = p.y + p.h + 22; on = true; } } }
    const I = new Map(B.map(b => [b.n.i, b])), C = b => [b.x + b.w / 2, b.y + b.h / 2];
    const E = g.e.filter(e => I.has(e.a) && I.has(e.b) && e.a !== e.b).map(e => {
      const a = I.get(e.a), b = I.get(e.b), [ax, ay] = C(a), [bx, by] = C(b), ab = a.y + a.h, outs = g.e.filter(q => q.a === e.a).length, ins = g.e.filter(q => q.b === e.b).length, o = [];
      const down = b.y >= ab + 10, up = b.y + b.h <= a.y - 10, rt = b.x >= a.x + a.w + 10, lt = b.x + b.w <= a.x - 10;
      const lw = e.l ? Math.min(tw(e.l, ST.s[0]), 240) : 0;
      if (e.u === 2) { const Y = Math.max(ab, b.y + b.h) + 24; o.push([[[ax, ab], [ax, Y], [bx, Y], [bx, b.y + b.h]], [(ax + bx) / 2, Y - 3, 1, 240]]); }
      else if (e.u) { const s = bx > ax ? a.x + a.w : a.x; o.push([[[s, ay], [bx, ay], [bx, by < ay ? b.y + b.h : b.y]], [(s + bx) / 2, ay - 3, 1, Math.max(60, Math.abs(bx - s) - 14)]]); }
      else if (e.s) {
        const R = e.s === 'r', off = (R ? ax - (b.x + b.w) : b.x - ax) > 12, X = off ? ax : R ? Math.max(a.x + a.w, b.x + b.w) + (e.o || 26) : Math.min(a.x, b.x) - (e.o || 26), tx = R ? b.x + b.w : b.x;
        o.push([off ? [[ax, by < ay ? a.y : ab], [ax, by], [tx, by]] : [[R ? a.x + a.w : a.x, ay], [X, ay], [X, by], [tx, by]], [(X + tx) / 2, by - 3, 1, Math.max(60, Math.abs(X - tx) - 14)]]);
      } else if (down && !(g.d === 'r' && (rt || lt))) {
        let tx = bx; if (ins > 1 && ax > b.x + 16 && ax < b.x + b.w - 16 && !b.n.s) tx = ax;
        const gap = b.y - ab, el = my => [[[ax, ab], [ax, my], [tx, my], [tx, b.y]], tx > ax ? [ax + 8, my - 21, 0, 0, 1] : [ax - 8 - lw, my - 21, 0, 0, 1]];
        if (Math.abs(ax - tx) < 4) { const sib = g.e.filter(q => q.a === e.a && q !== e && q.l && I.has(q.b)).map(q => C(I.get(q.b))[0] - ax), left = sib.some(v => v > 4) && !sib.some(v => v < -4); o.push([[[tx, ab], [tx, b.y]], [left ? tx - 9 - lw : tx + 9, ab + gap / 2 - 10, 0]]); }
        else {
          if (a.n.s && Math.abs(tx - ax) > a.w / 2 + 12) o.push([[[tx > ax ? a.x + a.w : a.x, ay], [tx, ay], [tx, b.y]], [tx > ax ? a.x + a.w + 8 : a.x - 8 - lw, ay - 21, 0]]);
          const near = ab + Math.min(26, gap / 2), far = b.y - Math.min(24, gap / 2); o.push(...(ins > 1 && outs < 2 ? [el(far), el(near)] : [el(near), el(far)]));
        }
      } else if (rt || lt) {
        const s = rt ? a.x + a.w : a.x, t = rt ? b.x : b.x + b.w, y0 = Math.max(a.y, b.y) + 4, y1 = Math.min(ab, b.y + b.h) - 4, mx = e.q ? t + (rt ? -e.q : e.q) : (s + t) / 2, wd = Math.abs(t - s) - 12;
        if (y1 - y0 > 6 && !e.q && !(g.d === 'r' && outs > 1 && Math.abs(ay - by) > 3)) { const y = a.n.s ? ay : by > y0 && by < y1 && b.n.s ? by : (y0 + y1) / 2; o.push([[[s, y], [t, y]], [mx, y - 3, 1, wd]]); }
        else o.push([[[s, ay], [mx, ay], [mx, by], [t, by]], [mx + 7, (ay + by) / 2 - 10, 0]]);
      } else if (up) { if (Math.abs(ax - bx) < 5 && !g.e.some(q => q.a === e.b && q.b === e.a)) o.push([[[ax, a.y], [ax, b.y + b.h]], [ax + 9, (a.y + b.y + b.h) / 2 - 10, 0]]); const X = Math.max(a.x + a.w, b.x + b.w) + 20; o.push([[[a.x + a.w, ay], [X, ay], [X, by], [b.x + b.w, by]], [X + 7, (ay + by) / 2 - 10, 0]]); }
      const bad = P => B.some(q => q !== a && q !== b && P.slice(1).some((p, k) => { const r = P[k]; return Math.min(p[0], r[0]) < q.x + q.w - 1 && Math.max(p[0], r[0]) > q.x + 1 && Math.min(p[1], r[1]) < q.y + q.h - 1 && Math.max(p[1], r[1]) > q.y + 1; }));
      let r = e.s || e.u ? o[0] : o.find(q => !bad(q[0]));
      if (!r && down) { const mid = B.filter(q => q !== a && q !== b && q.y > a.y && q.y < b.y + b.h && q.x < Math.max(ax, bx) && q.x + q.w > Math.min(b.x, ax)), X = Math.min(b.x, ...mid.map(q => q.x)) - 18, p = [[ax, ab], [ax, ab + 11], [X, ab + 11], [X, by], [b.x, by]]; r = [p, [X + 6, b.y - 20, 0]]; if (bad(p) && o[0]) r = o[0]; }
      r = r || o[0] || [[[ax, ay], [bx, by]], [(ax + bx) / 2, (ay + by) / 2, 0]];
      const via = e.v && e.v !== e.a && e.v !== e.b && I.get(e.v); if (via) { const P = slim(through(a, b, via)); r = [P, midLab(P)]; }
      if (e.ea || e.eb || e.p) { const P = custom(e, a, b, r[0]); r = [P, midLab(P)]; }
      const lab = e.l ? label(e, r[1]) : null;
      return { e, P: r[0], lab };
    });
    const xs = [...B.flatMap(b => [b.x, b.x + b.w]), ...E.flatMap(e => [...e.P.map(p => p[0]), ...(e.lab ? [e.lab.x, e.lab.x + e.lab.w] : [])])], ys = [...B.flatMap(b => [b.y, b.y + b.h]), ...E.flatMap(e => [...e.P.map(p => p[1]), ...(e.lab ? [e.lab.y, e.lab.y + e.lab.h] : [])])], l = Math.min(...xs) - 4, t = Math.min(...ys) - 4;
    return { B, E, l, t, w: Math.ceil(Math.max(...xs) + 4 - l) || 10, h: Math.ceil(Math.max(...ys) + 6 - t) || 10 };
  }
  const head = P => { const [x, y] = P[P.length - 1], q = [...P].reverse().find(p => Math.hypot(p[0] - x, p[1] - y) > 1) || [x, y - 1], a = Math.atan2(y - q[1], x - q[0]); return [[x, y], [x - 9 * Math.cos(a - .42), y - 9 * Math.sin(a - .42)], [x - 9 * Math.cos(a + .42), y - 9 * Math.sin(a + .42)]]; };
  const lines = (L, pick) => L.E.map(({ e, P }, k) => { const d = 'M' + P.map(p => p.map(v => Math.round(v * 10) / 10).join(' ')).join('L'); return `<g data-e="${k}"${pick === e ? ' class="on"' : ''}><path class="hit" d="${d}"/><path class="ln" d="${d}"${e.d ? ' stroke-dasharray="6 5"' : ''}/>${e.h === 0 ? '' : `<path class="hd2" d="M${head(P).map(p => p.map(v => Math.round(v * 10) / 10).join(' ')).join('L')}Z"/>`}${e.h === 2 ? `<path class="hd2" d="M${head([...P].reverse()).map(p => p.map(v => Math.round(v * 10) / 10).join(' ')).join('L')}Z"/>` : ''}</g>`; }).join('');
  const nodeCss = b => `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px`;
  const nodeCls = n => `dn k${n.k || 0}${n.f ? ' so' : ''}${n.s ? ' th' : ''}${n.a === 'l' ? ' al' : ''}${n.x ? ' xx' : ''}`;
  const nodeTx = b => b.L.map(([s], k) => `<p class="${s}">${esc((b.n.t[k] || [, ''])[1])}</p>`).join('');
  const board = (L, pick) => `<div class="dgv" style="width:${L.w}px;height:${L.h}px"><div class="dgo" style="left:${-L.l}px;top:${-L.t}px"><svg>${lines(L, pick)}</svg>${L.B.map(b => `<div class="${nodeCls(b.n)}${pick === b.n ? ' on' : ''}" data-n="${esc(b.n.i)}" style="${nodeCss(b)}">${b.n.s ? '<svg class="ds" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M50 .5L99.500 50L50 99.500L.5 50Z"/></svg>' : ''}<div class="dt"${b.n.s ? ` style="flex:none;width:${Math.ceil(b.mw) + 4}px"` : ''}>${nodeTx(b)}</div>${b.n.c ? `<span class="nc" aria-label="số ${esc(b.n.c)}">${esc(b.n.c)}</span>` : ''}</div>`).join('')}${L.E.map(({ lab }, k) => lab ? `<p class="dl${L.E[k].e.lk ? ` c k${L.E[k].e.lk}` : ''}" data-l="${k}" style="left:${lab.x}px;top:${lab.y}px;width:${lab.w + 3}px;font-size:${lab.fs}px;line-height:${lab.lh}px${L.E[k].e.lb ? ';font-weight:600' : ''}">${esc(lab.v.join('\n'))}</p>` : '').join('')}</div></div>`;
  const PEN = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/></svg>';
  const legend = g => g.cg && used(g).length ? `<p class="dcg">${used(g).map(k => `<span class="k${k}"><i></i>${(g.cg === 2 ? MEAN2 : MEAN)[k]}</span>`).join('')}</p>` : '';
  function draw(root) {
    root.querySelectorAll('div.dg').forEach(d => {
      if (d.querySelector(':scope>.dgs')) return; const g = dec(d.dataset.g || ''); if (!g || !g.n.length) return;
      d.innerHTML = `${g.t ? `<p class="dh">${esc(g.t)}</p>` : ''}<div class="dgs">${board(lay(g))}</div>${legend(g)}${g.f.map(x => `<p class="df2">${esc(x)}</p>`).join('')}<span class="dgb" role="button" tabindex="0" aria-label="Sửa sơ đồ" title="Sửa sơ đồ">${PEN}</span>`; fit(d);
    });
  }
  function fit(d) { const v = d.querySelector('.dgv'); if (!v) return; const w = v.parentElement.clientWidth - 1; if (w > 40) { const fs = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fs')) || 1; v.style.zoom = Math.max(innerWidth < 821 ? .72 : .6, Math.min(fs, w / parseFloat(v.style.width))); } }
  const plainOf = root => root.querySelectorAll('div.dg').forEach(d => { const g = dec(d.dataset.g || ''); if (g) { d.innerHTML = plain(g); d.removeAttribute('style'); } });
  const redraw = () => { const P = document.getElementById('paper'); if (!P) return; P.querySelectorAll('div.dg>.dgs').forEach(x => x.remove()); draw(P); };
  const refit = () => { const P = document.getElementById('paper'); if (P) P.querySelectorAll('div.dg').forEach(fit); };
  // ---- ảnh cho file Word
  function canvas(g) {
    const L = lay(g), W = Math.max(L.w, 480) + 24, tl = g.t ? wrap(g.t, '600 17px', W - 24) : [], fl = g.f.flatMap(x => wrap(x, ST.s[0], W - 24)), top = 12 + tl.length * 24 + (tl.length ? 10 : 0), cg = g.cg ? used(g) : [], H = top + L.h + (fl.length || cg.length ? 12 : 0) + (fl.length + cg.length) * 21 + 12, c = document.createElement('canvas'), z = 2;
    c.width = W * z; c.height = H * z; const x = c.getContext('2d'); x.scale(z, z); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.textBaseline = 'middle';
    x.fillStyle = '#1d2124'; x.font = '600 17px' + FF; tl.forEach((s, k) => x.fillText(s, 12, 24 + k * 24));
    x.save(); x.translate((W - L.w) / 2 - L.l, top - L.t);
    for (const { e, P, lab } of L.E) { x.strokeStyle = x.fillStyle = '#8b918c'; x.lineWidth = 1.5; x.setLineDash(e.d ? [6, 5] : []); x.beginPath(); P.forEach((p, k) => k ? x.lineTo(...p) : x.moveTo(...p)); x.stroke(); x.setLineDash([]); for (const Q of e.h === 0 ? [] : e.h === 2 ? [P, [...P].reverse()] : [P]) { x.beginPath(); head(Q).forEach((p, k) => k ? x.lineTo(...p) : x.moveTo(...p)); x.fill(); } }
    for (const b of L.B) { const n = b.n, k = n.k || 0; x.fillStyle = n.f ? k ? KL[k] : '#4a5156' : KF[k]; x.strokeStyle = KL[k]; x.lineWidth = k ? 2 : 1.4; x.beginPath(); if (n.s) { x.moveTo(b.x + b.w / 2, b.y); x.lineTo(b.x + b.w, b.y + b.h / 2); x.lineTo(b.x + b.w / 2, b.y + b.h); x.lineTo(b.x, b.y + b.h / 2); x.closePath(); } else x.roundRect(b.x, b.y, b.w, b.h, 9); if (!n.x) { x.fill(); x.stroke(); }
      if (n.c) { const X = b.x + b.w - 15, Y = b.y + 15; x.fillStyle = '#fde9c8'; x.strokeStyle = '#d08a1a'; x.lineWidth = 1.4; x.beginPath(); x.arc(X, Y, 10, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#1d2124'; x.font = '600 12px' + FF; x.textAlign = 'center'; x.fillText(n.c, X, Y + .5); }
      let y = b.y + (b.h - b.th) / 2; for (const [s, v] of b.L) for (const q of v) { x.font = ST[s][0] + FF; x.fillStyle = n.f ? '#fff' : s === 's' ? '#565e63' : '#1d2124'; x.textAlign = n.a === 'l' && s !== 'b' ? 'left' : 'center'; x.fillText(q, x.textAlign === 'left' ? b.x + PX : b.x + b.w / 2, y + ST[s][1] / 2); y += ST[s][1]; } }
    x.textAlign = 'left'; for (const { e, lab } of L.E) if (lab) { x.font = lab.font + FF; lab.v.forEach((s, k) => { x.fillStyle = '#fffc'; x.fillRect(lab.x - 2, lab.y + k * lab.lh, tw(s, lab.font) + 4, lab.lh); x.fillStyle = e.lk ? KL[e.lk] : '#565e63'; x.fillText(s, lab.x, lab.y + k * lab.lh + lab.lh / 2 + .5); }); }
    x.restore(); x.font = ST.s[0] + FF; cg.forEach((k, j) => { const y = top + L.h + 22 + j * 21; x.fillStyle = KF[k]; x.strokeStyle = KL[k]; x.lineWidth = 2; x.fillRect(12, y - 7, 14, 14); x.strokeRect(12, y - 7, 14, 14); x.fillStyle = '#565e63'; x.fillText((g.cg === 2 ? MEAN2 : MEAN)[k], 34, y); }); x.fillStyle = '#565e63'; fl.forEach((s, k) => x.fillText(s, 12, top + L.h + 22 + (cg.length + k) * 21)); return { c, w: W, h: H };
  }

  // ---- soạn sơ đồ: phủ toàn màn hình, lưu liên tục vào bài
  function edit(g0, A) {
    const { el } = A; let g = JSON.parse(JSON.stringify(g0)), sel = null, L, typing = null, link = null, via = null, multi = [], many = false, U = [enc(g)], ui = 0, tm = 0, done = false;
    const box = el('div', { id: 'dgE', role: 'dialog', ariaLabel: 'Soạn sơ đồ' }), bar = el('div', { className: 'gb' }), cv = el('div', { className: 'gc' }), ti = el('input', { className: 'gt2', value: g.t || '', placeholder: 'Tiêu đề sơ đồ' }), ft = el('textarea', { className: 'gf', value: g.f.join('\n'), placeholder: 'Ghi chú dưới sơ đồ', rows: Math.max(2, g.f.length) }), tipE = el('p', { className: 'hint' });
    const isN = () => sel && g.n.includes(sel), isE = () => sel && g.e.includes(sel), N = i => g.n.find(n => n.i === i);
    const send = () => { clearTimeout(tm); tm = 0; if (!done) A.save(g); }, push = () => { const s = enc(g), same = typing && typing.on; if (typing) typing.on = 1; if (s !== U[ui] && same) { U = U.slice(0, ui + 1); U[ui] = s; } else if (s !== U[ui]) { U = U.slice(0, ui + 1); U.push(s); if (U.length > 120) U.shift(); ui = U.length - 1; } clearTimeout(tm); tm = setTimeout(send, 700); };
    const go = d => { stop(); if (!U[ui + d]) return; ui += d; const id = isN() && sel.i; multi = []; via = null; g = dec(U[ui]); sel = id ? N(id) || null : null; ti.value = g.t; ft.value = g.f.join('\n'); show(); clearTimeout(tm); tm = setTimeout(send, 300); };
    const settle = () => { L = lay(g); if (g.m) L.B.forEach(b => { b.n.p = [Math.round(b.x + b.w / 2 - L.l), Math.round(b.y - L.t)]; }); };
    const change = f => { stop(); f(); if (!g.m) auto(g); settle(); push(); show(); };
    const B = (txt, tip, f, on, dis) => { const b = el('button', { textContent: txt, title: tip, className: on ? 'on' : '', disabled: !!dis, onclick: f }); b.setAttribute('aria-pressed', !!on); b.onpointerdown = e => e.preventDefault(); return b; }, sep = () => el('i');
    const free = (cxv, y, w) => { let x = cxv; for (let k = 0; k < 40 && L.B.some(b => Math.abs(b.x + b.w / 2 - x) < (b.w + w) / 2 + 14 && b.y < y + 50 && b.y + b.h > y - 8); k++) x += 40; return x; };
    const add = (from, lab) => { const n = { i: nid(), t: [['n', '']], k: 0 }; stop(); if (g.m) { const b = from && L.B.find(b => b.n === from), kid = b && L.B.filter(q => q.y >= b.y + b.h && g.e.some(e => e.a === from.i && e.b === q.n.i)), y = b ? kid.length ? Math.min(...kid.map(q => q.y)) : b.y + b.h + 44 : L.t + L.h + 24, c = b ? b.x + b.w / 2 : L.l + L.w / 2; n.p = [Math.round(free(c, y, 100)), Math.round(y)]; } g.n.push(n); if (from) g.e.push({ a: from.i, b: n.i }); sel = n; if (!g.m) auto(g); settle(); push(); show(); type(n); };
    const kill = () => { if (!sel) return; const s = sel; if (isN() && g.n.length === 1) return; sel = null; change(() => { if (g.n.includes(s)) { g.n = g.n.filter(n => n !== s); g.e = g.e.filter(e => e.a !== s.i && e.b !== s.i); g.e.forEach(e => { if (e.v === s.i) delete e.v; }); } else g.e = g.e.filter(e => e !== s); }); };
    const join = (a, b) => { if (a === b || g.e.some(e => e.a === a.i && e.b === b.i)) return; const e = { a: a.i, b: b.i }; change(() => g.e.push(e)); sel = e; show(); };
    const lineSt = s => { if (typing && typing.n) { const q = getSelection(); let any = 0; [...typing.d.children].forEach(p => { if (q.rangeCount && q.getRangeAt(0).intersectsNode(p)) { p.className = s; any = 1; } }); if (!any) [...typing.d.children].forEach(p => { p.className = s; }); typing.read(); push(); tools(); } else change(() => { sel.t.forEach(t => { t[0] = s; }); }); };
    const manual = e => e.p || e.ea || e.eb || e.lp, free2 = e => { delete e.p; delete e.ea; delete e.eb; delete e.lp; };
    const picked = () => g.n.filter(n => multi.includes(n.i));
    const toggle = n => { if (sel && isN() && !multi.length && sel !== n) multi = [sel.i]; multi = multi.includes(n.i) ? multi.filter(i => i !== n.i) : [...multi, n.i]; sel = null; if (multi.length === 1 && !many) { sel = N(multi[0]); multi = []; } show(); };
    const each = f => change(() => picked().forEach(f)), flip = key => { const on = picked().every(n => n[key]); each(n => { n[key] = on ? undefined : 1; }); };
    // căn và giãn đều: tính theo khung ô đang vẽ; p = [tâm ngang, cạnh trên]
    const align = how => change(() => {
      const S = L.B.filter(b => multi.includes(b.n.i)); if (S.length < 2) return; g.m = 1;
      const x0 = Math.min(...S.map(b => b.x)), x1 = Math.max(...S.map(b => b.x + b.w)), y0 = Math.min(...S.map(b => b.y)), y1 = Math.max(...S.map(b => b.y + b.h)), avg = f => S.reduce((a, b) => a + f(b), 0) / S.length;
      if (how === 'gx' || how === 'gy') { const H = how === 'gx', Q = [...S].sort((p, q) => H ? p.x + p.w / 2 - q.x - q.w / 2 : p.y - q.y), gap = ((H ? x1 - x0 : y1 - y0) - Q.reduce((a, b) => a + (H ? b.w : b.h), 0)) / (Q.length - 1); let at = H ? x0 : y0; Q.forEach(b => { if (H) b.n.p = [Math.round(at + b.w / 2), b.n.p[1]]; else b.n.p = [b.n.p[0], Math.round(at)]; at += (H ? b.w : b.h) + gap; }); return; }
      const cx0 = avg(b => b.x + b.w / 2), cy0 = avg(b => b.y + b.h / 2);
      S.forEach(b => { const [px, py] = b.n.p; b.n.p = [Math.round(how === 'l' ? x0 + b.w / 2 : how === 'r' ? x1 - b.w / 2 : how === 'c' ? cx0 : px), Math.round(how === 't' ? y0 : how === 'b' ? y1 - b.h : how === 'm' ? cy0 - b.h / 2 : py)]; });
    });
    const clone = () => change(() => { const map = new Map(), copy = picked().map(n => { const c = JSON.parse(JSON.stringify(n)); c.i = nid(); delete c.c; if (c.p) c.p = [c.p[0] + 30, c.p[1] + 30]; map.set(n.i, c.i); return c; }); const E = g.e.filter(e => map.has(e.a) && map.has(e.b)).map(e => ({ ...JSON.parse(JSON.stringify(e)), a: map.get(e.a), b: map.get(e.b), v: map.get(e.v) || e.v })); g.m = 1; g.n.push(...copy); g.e.push(...E); multi = copy.map(n => n.i); });
    const killMany = () => { if (!multi.length || picked().length >= g.n.length) return; const gone = new Set(multi); multi = []; change(() => { g.n = g.n.filter(n => !gone.has(n.i)); g.e = g.e.filter(e => !gone.has(e.a) && !gone.has(e.b)); g.e.forEach(e => { if (gone.has(e.v)) delete e.v; }); }); };
    function tools() {
      const r = [B('↶', 'Hoàn tác (Ctrl+Z)', () => go(-1), 0, !U[ui - 1]), B('↷', 'Làm lại (Ctrl+Y)', () => go(1), 0, !U[ui + 1]), sep(), B('+ Ô', 'Thêm một ô rời', () => add(null)), B('Chọn nhiều', 'Bấm lần lượt các ô muốn chọn (máy tính: kéo khung trên nền, hoặc Shift + bấm)', () => { stop(); many = !many; if (many && isN()) { multi = [sel.i]; sel = null; } if (!many) multi = []; show(); }, many)];
      if (multi.length) {
        const S = picked(); r.push(sep()); KN.forEach((t, k) => { const b = B('', MEAN[k] ? `${t}: ${MEAN[k]}` : t, () => each(n => { n.k = k; }), S.every(n => (n.k || 0) === k)); b.className += ' dot k' + k; b.setAttribute('aria-label', t); r.push(b); });
        const st = k => () => each(n => n.t.forEach(t => { t[0] = k; })), two = multi.length < 2, three = multi.length < 3;
        r.push(B('Bỏ khung', 'Chỉ còn chữ', () => flip('x'), S.every(n => n.x)), B('Tô đậm', 'Tô kín ô', () => flip('f'), S.every(n => n.f)), B('Hình thoi', 'Đổi hình ô', () => flip('s'), S.every(n => n.s)), B('Chữ đậm', 'Dòng chữ đậm', st('b')), B('Thường', 'Dòng chữ thường', st('n')), B('Chữ nhỏ', 'Dòng chữ nhỏ', st('s')), sep(),
          B('⇤ Trái', 'Căn thẳng cạnh trái', () => align('l'), 0, two), B('↔ Giữa dọc', 'Thẳng một cột', () => align('c'), 0, two), B('Phải ⇥', 'Căn thẳng cạnh phải', () => align('r'), 0, two), B('⤒ Trên', 'Căn thẳng cạnh trên', () => align('t'), 0, two), B('↕ Giữa ngang', 'Thẳng một hàng', () => align('m'), 0, two), B('Dưới ⤓', 'Căn thẳng cạnh dưới', () => align('b'), 0, two), B('Giãn đều ngang', 'Cách đều theo chiều ngang', () => align('gx'), 0, three), B('Giãn đều dọc', 'Cách đều theo chiều dọc', () => align('gy'), 0, three), sep(), B('Nhân bản', 'Chép các ô đã chọn', clone), B('Xóa ô', 'Xóa các ô đã chọn (Delete)', killMany, 0, S.length >= g.n.length));
      } else if (isN()) {
        const n = sel; r.push(B('+ Ô con', 'Thêm ô nối từ ô này (Tab)', () => add(n)), B('Nối tới…', 'Bấm rồi chọn ô muốn nối tới', () => { stop(); link = link ? null : n; show(); }, link), sep());
        KN.forEach((t, k) => { const b = B('', MEAN[k] ? `${t}: ${MEAN[k]}` : t, () => change(() => { n.k = k; }), (n.k || 0) === k); b.className += ' dot k' + k; b.setAttribute('aria-label', t); r.push(b); });
        const cur = typing && typing.n ? ((getSelection().anchorNode || {}).parentElement || typing.d).closest('p') : null, st = cur ? cur.className : n.t.every(t => t[0] === n.t[0][0]) ? n.t[0][0] : '';
        r.push(B('Bỏ khung', 'Chỉ còn chữ, không có khung', () => change(() => { n.x = n.x ? undefined : 1; }), n.x), B('Tô đậm', 'Tô kín ô, chữ trắng', () => change(() => { n.f = n.f ? undefined : 1; }), n.f), B('Hình thoi', 'Ô câu hỏi rẽ nhánh', () => change(() => { n.s = n.s ? undefined : 1; }), n.s), sep(), B('Chữ đậm', 'Dòng chữ đậm', () => lineSt('b'), st === 'b'), B('Thường', 'Dòng chữ thường', () => lineSt('n'), st === 'n'), B('Chữ nhỏ', 'Dòng chữ nhỏ, nhạt', () => lineSt('s'), st === 's'), B('Căn trái', 'Căn trái chữ trong ô', () => change(() => { n.a = n.a ? undefined : 'l'; }), n.a), B('Đánh số', 'Thêm hoặc bỏ số tròn ở góc ô', () => change(() => { n.c = n.c ? undefined : String(Math.max(0, ...g.n.map(q => +q.c || 0)) + 1); }), n.c), sep(), B('Xóa ô', 'Xóa ô này (Delete)', kill, 0, g.n.length === 1));
      } else if (isE()) { const e = sel; r.push(sep(), B('Ghi chữ', 'Ghi chữ trên mũi tên', () => editLabel(e)), B('Đi qua khối', 'Bấm rồi chọn khối mà mũi tên đi xuyên qua. Bấm lần nữa để bỏ', () => { stop(); if (e.v) return change(() => { delete e.v; free2(e); }); via = via ? null : e; show(); }, e.v || via === e), B('Đường tự động', 'Bỏ các chỗ đã kéo, để app tự đi đường', () => change(() => free2(e)), 0, !manual(e)), B('Đổi chiều', 'Đảo chiều mũi tên', () => change(() => { [e.a, e.b] = [e.b, e.a]; free2(e); })), B('Nét đứt', 'Đường nét đứt', () => change(() => { e.d = e.d ? undefined : 1; }), e.d), B('Bỏ mũi tên', 'Chỉ còn đường nối', () => change(() => { e.h = e.h === 0 ? undefined : 0; }), e.h === 0), B('Hai chiều', 'Mũi tên ở cả hai đầu', () => change(() => { e.h = e.h === 2 ? undefined : 2; }), e.h === 2), B(e.s === 'l' ? 'Đi vòng: trái' : e.s === 'r' ? 'Đi vòng: phải' : 'Đi vòng', 'Đưa đường nối vòng sang phải, sang trái, hoặc để tự động', () => change(() => { e.s = e.s === 'r' ? 'l' : e.s === 'l' ? undefined : 'r'; free2(e); delete e.v; delete e.u; delete e.q; if (!e.s) delete e.o; }), e.s), B('Xóa nối', 'Xóa đường nối (Delete)', kill));
        if (e.l) { const set = f => () => change(() => f()); r.push(sep()); KN.forEach((t, k) => { const b = B('', 'Màu chữ: ' + t, set(() => { e.lk = k || undefined; }), (e.lk || 0) === k); b.className += ' dot k' + k; b.setAttribute('aria-label', 'Màu chữ ' + t); r.push(b); });
          r.push(B('In đậm', 'Chữ trên mũi tên in đậm', set(() => { e.lb = e.lb ? undefined : 1; }), e.lb), B('A−', 'Chữ nhỏ hơn', set(() => { e.ls = Math.max(-1, (e.ls || 0) - 1) || undefined; }), 0, e.ls === -1), B('A+', 'Chữ to hơn', set(() => { e.ls = Math.min(2, (e.ls || 0) + 1) || undefined; }), 0, e.ls === 2), B('Hẹp chữ', 'Thu hẹp khung chữ, xuống nhiều dòng', set(() => { const q = L.E.find(q => q.e === e); e.lw = Math.max(50, Math.round((e.lw || q.lab.w) - 30)); })), B('Rộng chữ', 'Nới rộng khung chữ', set(() => { e.lw = Math.min(420, Math.round((e.lw || 240) + 40)); }))); } }
      r.push(sep(), B(g.d === 'r' ? 'Xếp dọc' : 'Xếp ngang', 'Đổi hướng sơ đồ', () => change(() => { g.d = g.d === 'r' ? undefined : 'r'; g.e.forEach(free2); auto(g); })), B('Tự xếp lại', 'Xếp lại các ô cho gọn, không đè nhau', () => change(() => { g.e.forEach(free2); auto(g); })), B('Chú giải màu', 'Bấm một lần: màu sơ đồ bệnh học. Hai lần: màu lưu đồ xử trí. Ba lần: tắt', () => change(() => { g.cg = !g.cg ? 1 : g.cg === 1 ? 2 : undefined; }), g.cg, !used(g).length));
      if (g.o) r.push(B('Ảnh gốc', 'Xem hoặc dùng lại ảnh gốc', async () => { stop(); send(); if (await A.origin(g.o)) { done = true; clearTimeout(tm); shut(); A.back(g.o); } }));
      const x = B('Xong', 'Đóng phần soạn sơ đồ (Esc)', close); x.className = 'main'; r.push(x); bar.replaceChildren(...r);
      tipE.textContent = via ? 'Bấm vào khối mà mũi tên đi xuyên qua.' : multi.length ? `Đã chọn ${multi.length} ô. Kéo một ô đã chọn để dời cả nhóm.` : many ? 'Bấm lần lượt vào các ô muốn chọn.' : link ? 'Bấm vào ô muốn nối tới.' : isN() ? typing ? 'Enter xuống dòng. Bấm ra ngoài khi gõ xong.' : 'Bấm lần nữa để sửa chữ. Kéo để dời ô. Kéo dấu + sang ô khác để nối. Tab thêm ô con.' : isE() ? 'Kéo chấm tròn để dời đầu, kéo ô vuông để dời đoạn. Kéo chữ để dời chữ.' : 'Bấm vào một ô hoặc một mũi tên để sửa.';
    }
    function show() { const y = cv.scrollTop, x = cv.scrollLeft; settle(); cv.replaceChildren(el('div', { className: 'gw' })); const w = cv.firstChild; w.innerHTML = board(L, sel); const v = w.firstChild; v.style.zoom = Math.max(innerWidth < 821 ? .8 : .75, Math.min(1.1, (cv.clientWidth - 60) / L.w)); if (link) v.classList.add('lk2');
      if (isN()) { const b = L.B.find(b => b.n === sel), h = el('span', { className: 'gp', textContent: '+', title: 'Bấm để thêm ô con, kéo sang ô khác để nối' }), z = el('span', { className: 'gr2', title: 'Kéo để đổi độ rộng ô' }); h.style.cssText = `left:${b.x + b.w / 2 - 13}px;top:${b.y + b.h + 3}px`; z.style.cssText = `left:${b.x + b.w - 5}px;top:${b.y}px;height:${b.h}px`; v.firstChild.append(h, ...(sel.s ? [] : [z])); }
      marks(); cv.scrollTop = y; cv.scrollLeft = x; tools(); }
    // tay cầm của mũi tên đang chọn: chấm tròn ở hai đầu, ô vuông giữa mỗi đoạn
    function marks() {
      const o = cv.querySelector('.dgo'); if (!o) return; o.querySelectorAll('.geh,.gsh').forEach(x => x.remove());
      o.querySelectorAll('.dn').forEach(d => { if (multi.includes(d.dataset.n)) d.classList.add('on'); if (isE() && sel.v === d.dataset.n) d.classList.add('to'); });
      const q = isE() && L.E.find(q => q.e === sel); if (!q) return; const P = q.P;
      const dot = (cls, x, y, k) => { const h = el('span', { className: cls }); h.dataset.k = k; h.style.left = x + 'px'; h.style.top = y + 'px'; o.append(h); };
      P.slice(1).forEach((p, k) => { if (Math.hypot(p[0] - P[k][0], p[1] - P[k][1]) > 26) dot('gsh', (p[0] + P[k][0]) / 2, (p[1] + P[k][1]) / 2, k); });
      dot('geh', ...P[0], 'ea'); dot('geh', ...P[P.length - 1], 'eb');
    }
    const keep = (e, P) => { const a = L.B.find(b => b.n.i === e.a), [ax, ay] = [a.x + a.w / 2, a.y + a.h / 2]; e.p = P.slice(1, -1).map(([x, y]) => [Math.round(x - ax), Math.round(y - ay)]); };
    // bắt đầu kéo đoạn k: đoạn chạm ô thì chèn thêm một khúc để hai đầu vẫn dính vào ô
    function segment(e, k) {
      const q = L.E.find(q => q.e === e), a = L.B.find(b => b.n.i === e.a), b = L.B.find(b => b.n.i === e.b), P = q.P.map(p => [...p]);
      e.ea = e.ea || portOf(a, P[0]); e.eb = e.eb || portOf(b, P[P.length - 1]);
      if (k === 0) { P.splice(1, 0, [...P[0]], [...P[0]]); k = 2; }
      if (k === P.length - 2) P.splice(P.length - 1, 0, [...P[P.length - 1]], [...P[P.length - 1]]);
      const hz = Math.abs(P[k][1] - P[k + 1][1]) < Math.abs(P[k][0] - P[k + 1][0]);
      return (X, Y) => { const R = P.map(p => [...p]); if (hz) R[k][1] = R[k + 1][1] = Y; else R[k][0] = R[k + 1][0] = X;
        if (k >= 2) { const s = R[1]; if (Math.hypot(s[0] - R[0][0], s[1] - R[0][1]) < 1) { const d = vert(e.ea[0]) ? [R[0][0], R[0][1] + (e.ea[0] === 't' ? -14 : 14)] : [R[0][0] + (e.ea[0] === 'l' ? -14 : 14), R[0][1]]; R[1] = d; R[2] = hz ? [d[0], R[k][1]] : [R[k][0], d[1]]; } }
        const n = R.length - 1; if (k <= n - 3) { const s = R[n - 1]; if (Math.hypot(s[0] - R[n][0], s[1] - R[n][1]) < 1) { const d = vert(e.eb[0]) ? [R[n][0], R[n][1] + (e.eb[0] === 't' ? -14 : 14)] : [R[n][0] + (e.eb[0] === 'l' ? -14 : 14), R[n][1]]; R[n - 1] = d; R[n - 2] = hz ? [d[0], R[k + 1][1]] : [R[k + 1][0], d[1]]; } }
        keep(e, R); };
    }
    const at = e => { const o = cv.querySelector('.dgv'), r = o.getBoundingClientRect(), z = r.width / L.w; return [(e.clientX - r.left) / z + L.l, (e.clientY - r.top) / z + L.t]; };
    const nodeAt = (x, y) => (L.B.find(b => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) || {}).n;
    const live = () => { const l0 = L.l, t0 = L.t; const q = lay(g, true); L.B = q.B; L.E = q.E; const s = cv.querySelector('.dgo>svg'); s.innerHTML = lines(q, sel); q.B.forEach(b => { const d = cv.querySelector(`[data-n="${b.n.i}"]`); if (d) d.style.cssText = nodeCss(b); }); q.E.forEach(({ lab }, k) => { const d = cv.querySelector(`[data-l="${k}"]`); if (d && lab) { d.style.left = lab.x + 'px'; d.style.top = lab.y + 'px'; } }); marks(); L.l = l0; L.t = t0; };
    cv.addEventListener('pointerdown', e => {
      if (e.button || typing && typing.d.contains(e.target)) return; const was = typing; stop();
      const [x, y] = at(e), H = e.target.closest('.gp'), Z = e.target.closest('.gr2'), n = N((e.target.closest('.dn') || { dataset: {} }).dataset.n), k = e.target.closest('[data-e]'), lb = e.target.closest('.dl');
      const add1 = e.shiftKey || e.ctrlKey || e.metaKey, eh = e.target.closest('.geh'), sh = e.target.closest('.gsh');
      const drag = (move, tap) => { e.preventDefault(); let mv = false; cv.setPointerCapture(e.pointerId);
        const mm = v => { const [X, Y] = at(v); if (!mv && Math.hypot(X - x, Y - y) < 5) return; mv = true; move(X, Y); };
        const uu = () => { cv.removeEventListener('pointermove', mm); cv.removeEventListener('pointerup', uu); cv.removeEventListener('pointercancel', uu); if (mv) { settle(); push(); show(); } else if (tap) tap(); };
        cv.addEventListener('pointermove', mm); cv.addEventListener('pointerup', uu); cv.addEventListener('pointercancel', uu); };
      if (via) { const a = via; via = null; if (n && n.i !== a.a && n.i !== a.b) { sel = a; change(() => { a.v = n.i; free2(a); delete a.s; delete a.u; delete a.q; delete a.o; }); } else show(); e.preventDefault(); return; }
      if (eh && isE()) { const s = sel, end = eh.dataset.k, b = L.B.find(b => b.n.i === (end === 'ea' ? s.a : s.b)); return drag((X, Y) => { const p = portOf(b, [X, Y]), q = L.E.find(q => q.e === s), old = s[end] ? s[end][0] : portOf(b, q.P[end === 'ea' ? 0 : q.P.length - 1])[0]; if (vert(old) !== vert(p[0])) delete s.p; s[end] = p; live(); }); }
      if (sh && isE()) { const s = sel, f = segment(s, +sh.dataset.k); return drag((X, Y) => { f(Math.round(X), Math.round(Y)); live(); }); }
      if (lb) { const q = L.E[+lb.dataset.l], s = q.e; if (sel !== s) { sel = s; multi = []; show(); if (e.pointerType === 'touch') return e.preventDefault(); return drag(moveLab(s, q), null); } return drag(moveLab(s, q), () => editLabel(s)); }
      if (n && (add1 || many)) { e.preventDefault(); if (multi.includes(n.i) && !add1) { const S = picked(), P0 = S.map(q => [...q.p]); return drag((X, Y) => { g.m = 1; S.forEach((q, j) => { q.p = [Math.round(P0[j][0] + X - x), Math.round(P0[j][1] + Y - y)]; }); live(); }, () => toggle(n)); } return toggle(n); }
      if (n && multi.length && multi.includes(n.i)) { const S = picked(), P0 = S.map(q => [...q.p]); return drag((X, Y) => { g.m = 1; S.forEach((q, j) => { q.p = [Math.round(P0[j][0] + X - x), Math.round(P0[j][1] + Y - y)]; }); live(); }, () => { multi = []; sel = n; show(); }); }
      // kéo khung trên nền để chọn nhiều ô (chỉ chuột; cảm ứng giữ thao tác cuộn)
      if (!n && !H && !Z && !k && !lb && !link && e.pointerType === 'mouse' && !(e.target === cv && (e.offsetX > cv.clientWidth || e.offsetY > cv.clientHeight))) { const box = el('div', { className: 'gmq' }); let end = null; return drag((X, Y) => { end = [X, Y]; if (!box.parentElement) cv.querySelector('.dgo').append(box); box.style.cssText = `left:${Math.min(x, X)}px;top:${Math.min(y, Y)}px;width:${Math.abs(X - x)}px;height:${Math.abs(Y - y)}px`; multi = L.B.filter(b => b.x < Math.max(x, X) && b.x + b.w > Math.min(x, X) && b.y < Math.max(y, Y) && b.y + b.h > Math.min(y, Y)).map(b => b.n.i); cv.querySelectorAll('.dn').forEach(d => d.classList.toggle('on', multi.includes(d.dataset.n))); sel = null; }, () => { if (sel || was || multi.length) { sel = null; multi = []; show(); } }); }
      if (link) { const a = link; link = null; if (n && n !== a) join(a, n); else show(); e.preventDefault(); return; }
      if (k) { const j = +k.dataset.e, s = L.E[j].e; multi = []; if (sel === s) { const P = L.E[j].P; let seg = 0, best = 1e9; P.slice(1).forEach((p, i) => { const a = P[i], d = Math.hypot(x - Math.max(Math.min(a[0], p[0]), Math.min(x, Math.max(a[0], p[0]))), y - Math.max(Math.min(a[1], p[1]), Math.min(y, Math.max(a[1], p[1])))); if (d < best) { best = d; seg = i; } }); let f = null; return drag((X, Y) => { f = f || segment(s, seg); f(Math.round(X), Math.round(Y)); live(); }, () => editLabel(s)); } e.preventDefault(); sel = s; return show(); }
      if (!n && !H && !Z) { if (sel || was || multi.length) { sel = null; multi = []; show(); } return; }
      if (multi.length) { multi = []; }
      const again = n && sel === n && !was, touch = e.pointerType === 'touch'; if (n && sel !== n) { sel = n; show(); if (touch) return; }
      e.preventDefault(); const p0 = n && [...n.p], w0 = Z && L.B.find(b => b.n === sel).w; let mv = false, ghost = null; cv.setPointerCapture(e.pointerId);
      const mm = v => { const [X, Y] = at(v); if (!mv && Math.hypot(X - x, Y - y) < 5) return; mv = true;
        if (H) { const b = L.B.find(b => b.n === sel); ghost = ghost || (() => { const q = document.createElementNS('http://www.w3.org/2000/svg', 'path'); q.setAttribute('class', 'gh'); cv.querySelector('.dgo>svg').append(q); return q; })(); ghost.setAttribute('d', `M${b.x + b.w / 2} ${b.y + b.h}L${X} ${Y}`); const t = nodeAt(X, Y); cv.querySelectorAll('.dn').forEach(d => d.classList.toggle('to', !!t && t !== sel && d.dataset.n === t.i)); }
        else if (Z) { if (!g.m) { g.m = 1; } sel.w = Math.round(Math.max(80, w0 + (X - x) * 2)); live(); }
        else { if (!g.m) g.m = 1; n.p = [Math.round(p0[0] + X - x), Math.round(p0[1] + Y - y)]; for (const b of L.B) if (b.n !== n && Math.abs(b.n.p[0] - n.p[0]) < 7) { n.p[0] = b.n.p[0]; break; } for (const b of L.B) if (b.n !== n && Math.abs(b.n.p[1] - n.p[1]) < 6) { n.p[1] = b.n.p[1]; break; } live(); } };
      const uu = v => { cv.removeEventListener('pointermove', mm); cv.removeEventListener('pointerup', uu); cv.removeEventListener('pointercancel', uu); const [X, Y] = at(v);
        if (H) { const t = mv && nodeAt(X, Y); if (t && t !== sel) join(sel, t); else if (!mv) add(sel); else show(); } else if (mv) { settle(); push(); show(); } else if (again) type(n); };
      cv.addEventListener('pointermove', mm); cv.addEventListener('pointerup', uu); cv.addEventListener('pointercancel', uu);
    });
    const moveLab = (s, q) => { const d0 = s.lp || [0, 0], x0 = { v: null }; return (X, Y) => { if (!x0.v) x0.v = [X, Y]; s.lp = [Math.round(d0[0] + X - x0.v[0]), Math.round(d0[1] + Y - x0.v[1])]; live(); }; };
    cv.addEventListener('dblclick', e => { const n = N((e.target.closest('.dn') || { dataset: {} }).dataset.n); if (n && !typing) { sel = n; show(); type(n); } });
    function type(n) {
      const box = cv.querySelector(`[data-n="${n.i}"]`), d = box.querySelector('.dt'); box.classList.add('ty2'); d.removeAttribute('style'); d.contentEditable = true; d.spellcheck = false; if (!n.t.some(t => t[1])) d.innerHTML = `<p class="${n.t[0] ? n.t[0][0] : 'n'}"><br></p>`;
      const read = () => { const T = []; const walk = (x, s) => { let c = ''; x.childNodes.forEach(k => { if (k.nodeType === 3) c += k.data; else if (k.tagName === 'BR') { T.push([s, c]); c = ''; } else if (/^(P|DIV)$/.test(k.tagName)) { if (c) T.push([s, c]); c = ''; walk(k, ST[k.className] ? k.className : s); } else c += k.textContent; }); if (c || !x.childNodes.length) T.push([s, c]); }; walk(d, 'n'); n.t = T.map(([s, c]) => [s, c.replace(/[\s\u00a0]+/g, ' ').trim()]).filter(t => t[1]); if (!n.t.length) n.t = [['n', '']]; };
      typing = { n, d, read }; d.oninput = () => { read(); push(); }; d.onpaste = e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); };
      d.focus(); const r = document.createRange(); r.selectNodeContents(d); const s = getSelection(); s.removeAllRanges(); s.addRange(r); if (n.t.some(t => t[1])) s.collapseToEnd(); tools();
    }
    function editLabel(e) {
      stop(); const k = L.E.findIndex(q => q.e === e), q = L.E[k], P = q.P, m = P[Math.floor((P.length - 1) / 2)], m2 = P[Math.floor((P.length - 1) / 2) + 1], i = el('textarea', { className: 'gl', value: e.l || '', rows: Math.max(1, (e.l || '').split('\n').length), placeholder: 'Chữ trên mũi tên (Shift+Enter xuống dòng)' }); i.style.cssText = `left:${q.lab ? q.lab.x - 6 : (m[0] + m2[0]) / 2 - 85}px;top:${q.lab ? q.lab.y - 5 : (m[1] + m2[1]) / 2 - 15}px`; cv.querySelector('.dgo').append(i);
      typing = { d: i, read() { const v = i.value.trim(); if (v) e.l = v; else delete e.l; } }; i.oninput = () => { typing && typing.read(); push(); }; i.onkeydown = v => { if (v.key === 'Enter' && !v.shiftKey) { v.preventDefault(); stop(true); } }; i.focus(); i.select(); tools();
    }
    function stop(draw) { if (!typing) return; const t = typing, o = t.n && L.B.find(b => b.n === t.n); t.read(); if (!g.m) auto(g); else if (o) { const d = size(t.n).h - o.h, k = o.y + o.h; if (Math.abs(d) > 1) g.n.forEach(n => { if (n !== t.n && n.p[1] >= k - 2) n.p[1] += Math.round(d); }); } settle(); push(); typing = null; show(); }
    function close() { stop(); g.n.length > 1 && g.n.filter(n => !n.t.some(t => t[1]) && !g.e.some(e => e.a === n.i)).forEach(n => { g.n = g.n.filter(x => x !== n); g.e = g.e.filter(e => e.b !== n.i); }); if (!g.n.length) g.n.push({ i: nid(), t: [['n', '']] }); send(); done = true; shut(); A.done(); }
    function shut() { removeEventListener('keydown', key, true); removeEventListener('resize', show); removeEventListener('pagehide', send); box.remove(); }
    function key(e) {
      if (document.getElementById('dlg').open) return; const k = e.key, c = e.ctrlKey || e.metaKey, inT = e.target === ti || e.target === ft;
      if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); if (typing) stop(); else if (link || via) { link = via = null; show(); } else if (multi.length || many) { multi = []; many = false; show(); } else if (inT) e.target.blur(); else close(); return; }
      if (inT) return; if (typing) { if (k === 'Tab' && typing.n) { e.preventDefault(); const n = typing.n; add(n); } return; }
      if (c && /^[zy]$/i.test(k)) { e.preventDefault(); return go(k.toLowerCase() === 'y' || e.shiftKey ? 1 : -1); }
      if ((k === 'Delete' || k === 'Backspace') && multi.length) { e.preventDefault(); killMany(); }
      else if (k === 'Tab' && isN()) { e.preventDefault(); add(sel); } else if ((k === 'Delete' || k === 'Backspace') && sel) { e.preventDefault(); kill(); } else if ((k === 'Enter' || k === 'F2') && sel) { e.preventDefault(); isN() ? type(sel) : editLabel(sel); }
      else if (/^Arrow/.test(k) && isN() && !e.target.closest('.gb')) { e.preventDefault(); const h = L.B.find(b => b.n === sel), v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k], c0 = [h.x + h.w / 2, h.y + h.h / 2], best = L.B.filter(b => b !== h).map(b => { const dx = b.x + b.w / 2 - c0[0], dy = b.y + b.h / 2 - c0[1], f = dx * v[0] + dy * v[1]; return [f > 5 ? f + 2 * Math.abs(dx * v[1] + dy * v[0]) : 1e9, b.n]; }).sort((a, b) => a[0] - b[0])[0]; if (best && best[0] < 1e9) { sel = best[1]; show(); } }
    }
    ti.oninput = () => { g.t = ti.value; push(); }; ft.oninput = () => { g.f = ft.value.split('\n').map(s => s.trim()).filter(Boolean); push(); };
    addEventListener('keydown', key, true); addEventListener('resize', show); addEventListener('pagehide', send);
    box.append(bar, ti, cv, tipE, ft); document.body.append(box); show(); if (g.n.length === 1 && !g.n[0].t[0][1]) { sel = g.n[0]; show(); type(sel); }
    return { get g() { return g; }, close };
  }
  return { html, plain, plainOf, draw, refit, redraw, enc, dec, nid, auto, lay, size, canvas, edit };
})();
