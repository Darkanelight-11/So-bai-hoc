// @file sua.js
"use strict";
// Sửa dấu tiếng Việt cho chữ máy đọc từ ảnh. Chỉ đổi DẤU, không đổi chữ cái, không đụng tới số và đơn vị.
// Căn cứ: hai lần đọc độc lập + cặp từ hay đi với nhau (bảng nền và các bài chữ thật trong app).
const SUA = (() => {
  const nf = s => s.normalize('NFC'), bare = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const TONE = { '\u0300': 'f', '\u0301': 's', '\u0309': 'r', '\u0303': 'x', '\u0323': 'j' };
  const cuts = w => { const o = []; for (const c of w.normalize('NFD')) { if (/[\u0300-\u036f]/.test(c)) { const x = o[o.length - 1]; if (TONE[c]) x.t = TONE[c]; else x.m = c; } else o.push({ c, t: '', m: '' }); } return o; };
  // Giá khi máy đọc a mà chữ thật là b: thanh trên đầu chữ dễ lẫn nhau; nặng nằm dưới nên ít lẫn
  const memo = new Map(), dist = (a, b) => { if (a === b) return 0; const k = a + '|' + b; let v = memo.get(k); if (v !== undefined) return v; const A = cuts(a), B = cuts(b); v = 0; if (A.length !== B.length) v = 99; else { let ta = '', tb = ''; for (let i = 0; i < A.length; i++) { const x = A[i], y = B[i]; if (x.c !== y.c) v += (x.c === 'd' || x.c === 'đ') && (y.c === 'd' || y.c === 'đ') ? 4.5 : 99; if (x.m !== y.m) v += x.m && y.m ? 3 : 3.2; ta += x.t; tb += y.t; } if (ta !== tb) v += ta === 'j' || tb === 'j' ? 4.2 : !ta || !tb ? 3 : 2; } memo.set(k, v); return v; };
  function Model() { const U = new Map(), B = new Map(), F = new Map(), G = new Map(); let N = 0;
    const add = (w, n) => { if (!U.has(w)) { const b = bare(w); if (!F.has(b)) F.set(b, []); F.get(b).push(w); } U.set(w, (U.get(w) || 0) + n); N += n; };
    const pair = (a, b, n) => { const k = a + ' ' + b; B.set(k, (B.get(k) || 0) + n); G.set(a, (G.get(a) || 0) + n); };
    const learn = (t, n = 1) => { for (const s of nf(t).toLowerCase().split(/[^\p{L}\p{N}\s]+|\n{2,}/u)) { let p = '^'; for (const w of s.match(/[\p{L}\p{N}]+/gu) || []) { if (!/^\p{L}+$/u.test(w)) { p = '#'; continue; } add(w, n); pair(p, w, n); p = w; } } };
    // P(w | p) nội suy với tần suất đơn
    const lp = (p, w) => { const u = ((U.get(w) || 0) + .02) / (N + 2000), g = G.get(p) || 0, c = g ? (B.get(p + ' ' + w) || 0) : 0, l = g / (g + 6); return Math.log(l * c / (g || 1) + (1 - l) * u + 1e-9 + .08 * u); };
    return { learn, add, pair, lp, U, B, F }; }
  const LET = /^\p{L}+$/u, up = (w, r) => r === r.toUpperCase() && r.length > 1 ? w.toUpperCase() : r[0] !== r[0].toLowerCase() ? w[0].toUpperCase() + w.slice(1) : w;
  // W: [{ r: chữ lần 1, r2: chữ lần 2 hoặc '', brk: có dấu câu ngay trước }] → [{ w, p: xác suất, r }]
  function fix(M, W, o = {}) {
    const LM = o.lm || 1, T = W.map(x => { const r = nf(x.r).toLowerCase(), r2 = nf(x.r2 || '').toLowerCase(); if (!LET.test(r) || r.length < 2 && !/[^a-z]/.test(r) || !(M.F.get(bare(r)) || []).length) return { C: [[r, 0]], fixd: 1, num: !LET.test(r) };
      const C = new Map([[r, r2 && r2 !== r ? .7 : 0]]), same = r2 === r; for (const v of M.F.get(bare(r))) { let d = dist(r, v) * (o.ch || 1); if (d > 90) continue; if (same && v !== r) d += o.same ?? 1.5; if (r2 && r2 !== r) d = Math.min(d, dist(r2, v) * (o.ch || 1) + .7); if (!C.has(v) || C.get(v) > d) C.set(v, d); } return { C: [...C] }; });
    const n = T.length, ps = i => i && !W[i].brk ? null : '^', A = [], sum = L => { const m = Math.max(...L); return m + Math.log(L.reduce((s, x) => s + Math.exp(x - m), 0)); }, tr = (i, a, b) => LM * M.lp(ps(i) || (T[i - 1].num ? '#' : a), b);
    for (let i = 0; i < n; i++) A.push(T[i].C.map(([b, d]) => -d + (i ? sum(T[i - 1].C.map(([a], k) => A[i - 1][k] + tr(i, a, b))) : tr(0, '^', b))));
    const Z = []; for (let i = n - 1; i >= 0; i--) Z[i] = i === n - 1 ? T[i].C.map(() => 0) : T[i].C.map(([a]) => sum(T[i + 1].C.map(([b, d], k) => -d + tr(i + 1, a, b) + Z[i + 1][k])));
    return T.map((t, i) => { const s = A[i].map((x, k) => x + Z[i][k]), z = sum(s), k = s.indexOf(Math.max(...s)); return { w: t.fixd ? W[i].r : up(t.C[k][0], W[i].r), p: Math.exp(s[k] - z), r: W[i].r, known: (M.U.get(t.C[k][0]) || 0) > 1 }; });
  }
  // Nạp bảng nền: mỗi dòng "từ trước, rồi các từ theo sau kèm số lần"
  const load = (M, t) => { for (const l of t.split('\n')) { const [a, ...R] = l.split(' '); for (const x of R) { const m = /^(\D+)(\d*)$/.exec(x); if (!m) continue; const n = +m[2] || 1; M.add(m[1], n); M.pair(a, m[1], n); } } };
  function lcs(a, b) { const n = a.length, m = b.length, d = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1)); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) d[i][j] = a[i] === b[j] ? d[i + 1][j + 1] + 1 : Math.max(d[i + 1][j], d[i][j + 1]); const r = new Array(n).fill(-1); let i = 0, j = 0; while (i < n && j < m) { if (a[i] === b[j]) r[i++] = j++; else if (d[i + 1][j] >= d[i][j + 1]) i++; else j++; } return r; }
  const split = t => [...t.matchAll(/[\p{L}\p{N}]+/gu)].map(m => ({ w: m[0], i: m.index })), lw = s => nf(s).toLowerCase();
  // L: các dòng [{ par, words: [{ t, c }] }] của hai lần đọc → { lines: [{ par, h: chữ có ⁇, words, bad }], n, bad, fixed }
  // Tiêu chuẩn một từ được coi là chắc: chữ thì xác suất ≥ .97 và có trong bảng từ; số thì hai lần đọc giống nhau và độ chắc > 60. Dấu so sánh luôn phải dò vì bộ chữ không có ≤ ≥.
  function merge(M, L1, L2, o = {}) {
    const flat = L => { const A = []; let end = ''; L.forEach((l, li) => l.words.forEach((q, wi) => { const S = split(nf(q.t)); S.forEach((x, k) => A.push({ r: x.w, c: q.c, li, wi, i: x.i, brk: k ? /\S/.test(nf(q.t).slice(S[k - 1].i + S[k - 1].w.length, x.i)) : /[^\p{L}\p{N}]/u.test(nf(q.t).slice(0, x.i)) || /[.,;:!?()\/–\-+%"”]$/.test(end) })); end = q.t; })); return A; };
    // Dòng chỉ lần đọc thứ hai thấy (hay gặp ở đầu đề chữ to): thêm vào đúng chỗ theo chiều dọc
    { const a0 = flat(L1), b0 = flat(L2), m0 = lcs(b0.map(x => bare(lw(x.r))), a0.map(x => bare(lw(x.r)))), use = L2.map(() => [0, 0, 0]); b0.forEach((x, i) => { const u = use[x.li]; u[0]++; if (m0[i] >= 0) u[1]++; if (x.r.length > 1 && x.c > 70 && M.U.get(lw(x.r)) > 0) u[2]++; }); L1 = [...L1]; L2.forEach((l, i) => { const u = use[i]; if (!u[0] || u[1] || u[2] < Math.max(1, u[0] * .75)) return; const k = L1.findIndex(z => z.y > l.y); L1.splice(k < 0 ? L1.length : k, 0, { ...l, par: 'b' + i + '.0', one: 1 }); }); }
    let A = flat(L1); const B = flat(L2), m = lcs(A.map(x => bare(lw(x.r))), B.map(x => bare(lw(x.r)))); A.forEach((x, i) => { x.r2 = m[i] >= 0 ? B[m[i]].r : ''; x.q2 = m[i] >= 0 ? nf(L2[B[m[i]].li].words[B[m[i]].wi].t) : ''; });
    const G = L1.map(() => [0, 0]); A.forEach(x => { G[x.li][1]++; if (x.r2 && x.c > 50) G[x.li][0]++; }); const gd = L1.map((l, i) => { const S = A.filter(x => x.li === i); return L1[i].one || S.some(x => /^\p{L}{4,}$/u.test(x.r) && x.c >= 70) || S.length && S.reduce((s, x) => s + x.c, 0) / S.length >= 70 && S.every(x => /\d/.test(x.r) || x.r.length > 1 && M.U.get(lw(x.r)) > 0 || /^[IVXA-Z]$/.test(x.r)); }); A = A.filter(x => gd[x.li] || G[x.li][0] / G[x.li][1] >= .5); // bỏ dòng rác từ nền hình, giữ dòng chỉ một lần đọc thấy nếu toàn từ thật
    const seen = new Map(); A.forEach(x => { if (x.r2 && lw(x.r2) === lw(x.r) && x.c >= 80) seen.set(lw(x.r), (seen.get(lw(x.r)) || 0) + 1); });
    const name = L1.map(l => /h[ọo]\s*(và|&)?\s*t[êe]n|bệnh nhân\s*:|người bệnh\s*:|bác s[ĩi]|\b(ths|bs|ts|pgs|gs)\b/i.test(l.words.map(w => w.t).join(' '))), X = fix(M, A, o), out = L1.map(l => ({ par: l.par, words: l.words.map(w => ({ t: nf(w.t), e: [] })), use: 0 })); let n = 0, bad = 0, fixed = 0;
    X.forEach((x, i) => { const a = A[i], raw = a.r, num = /\d/.test(raw) || raw.length < 2 && !/[^A-Za-z]/.test(raw); let w = x.w, p = x.p; if (w !== raw && (p < .9 || name[a.li] || raw.length < 3 && !(M.U.get(lw(raw)) > 0))) { w = raw; p = 0; }
      const sure = num ? !!a.r2 && lw(a.r2) === lw(raw) && a.c > 60 && a.q2.replace(/[.,;:)]+$/, '') === nf(L1[a.li].words[a.wi].t).replace(/[.,;:)]+$/, '') : p >= .97 && (x.known || raw.length > 1 && seen.get(lw(raw)) > 1 && lw(a.r2) === lw(raw)); n++; if (!sure) bad++; if (w !== raw) fixed++; const q = out[a.li].words[a.wi]; out[a.li].use = 1; q.e.push([a.i, raw.length, w, sure]); });
    // Số La Mã lặp lại liền nhau (VI, VI): thường là VII bị mất một nét
    { let pr = null; for (const l of out) for (const q of l.words) { const m = /^\(?([IVX]{1,4})[.,;)]*$/.exec(q.t); if (m && pr && pr[1] === m[1]) for (const z of [pr[0], q]) z.e.forEach(e => { if (e[3]) { e[3] = false; bad++; } }); pr = m && q.e.length ? [q, m[1]] : null; } }
    for (const l of out) { l.words = l.words.map(q => { let t = q.t, bad = 0; for (const [i, k, w, s] of q.e.reverse()) { t = t.slice(0, i) + w + t.slice(i + k); if (!s) bad = 1; } if (/[<>]/.test(t) || /(^|\D)([2-9]\d\d|1\d[1-9]|1[1-9]\d)([.,]\d+)?%/.test(t)) bad = 1; t = t.replace(/—/g, '–'); return t + (bad ? '⁇' : ''); }); l.h = l.words.join(' ').replace(/\s+/g, ' ').trim(); }
    // Ghép các dòng của cùng một đoạn thành câu trọn
    const P = []; let last = null; for (const l of out) { if (!l.use) { last = null; continue; } let h = l.h.replace(/^[^\p{L}\p{N}(“"+\-–•<>≤≥]+\s*/u, '').replace(/^[-–•]\s*[.,]\s+/, '- '); if (!h) continue; if (last && !/^([-–•+]|\(?\d+[.)]|[a-zđ][.)]|[IVX]+\.)\s?/.test(h) && (last.par === l.par && !/[:.;?!]⁇?$/.test(P[P.length - 1]) && last.w > .72 && !/^[(“"]?\p{Lu}\p{Ll}/u.test(h) || last.par.split('.')[0] === l.par.split('.')[0] && !/[:.;?!]⁇?$/.test(P[P.length - 1]) && /^\(?\p{Ll}/u.test(h) && P[P.length - 1].length > 25)) P[P.length - 1] += ' ' + h; else P.push(h); last = { par: l.par, w: l.w || 1 }; last.w = L1[out.indexOf(l)].wide || 1; }
    return { P, n, bad, fixed }; }
  return { Model, fix, bare, dist, load, merge };
})();
if (typeof module !== 'undefined') module.exports = SUA;
