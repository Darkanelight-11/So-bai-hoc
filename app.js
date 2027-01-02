// @file app.js
"use strict";
{
const $ = id => document.getElementById(id), paper = $('paper'), app = { S: null };
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const UA = navigator.userAgent, DEV = /iPhone/.test(UA) ? 'iPhone' : /iPad/.test(UA) ? 'iPad' : /Android/.test(UA) ? 'Android' : (navigator.maxTouchPoints > 1 && /Macintosh/.test(UA) ? 'iPad' : 'Máy tính');
const isH = e => e && /^H[1-6]$/.test(e.tagName);
const TINY = CDN + 'tinymce@6.8.5/';
let store = null; try { store = localStorage; } catch (e) {}
const mem = (k, v) => { try { if (v === undefined) return store.getItem('sbh:' + k); store.setItem('sbh:' + k, v); } catch (e) { return null; } };
let panel, study, bkup, tools, cases;
let S, db, assets, downloads, desktop, cur = null, ed = null, state = new Map(), tick = 0, hits = null, lateTimer;
const clean = h => DOMPurify.sanitize(h, { ADD_ATTR: ['contenteditable'], FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select', 'iframe'] });
const when = t => t ? new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '';

// ---------- công thức, sơ đồ
const drawMath = root => { root.querySelectorAll('span.math').forEach(s => {
  if (s.firstElementChild) return;
  const x = s.dataset.tex || s.textContent; s.dataset.tex = x;
  try { s.innerHTML = katex.renderToString(x, { throwOnError: false }); } catch (e) { s.textContent = x; }
}); DG.draw(root); };
const plainMath = root => { root.querySelectorAll('span.math').forEach(s => { s.textContent = s.dataset.tex || s.textContent; }); DG.plainOf(root); };

// ---------- hộp thoại
function dialog(title, body, acts) {
  const d = $('dlg');
  return new Promise(done => {
    const bar = el('div', { className: 'act' });
    acts.forEach(([txt, val, main]) => bar.append(el('button', { textContent: txt, className: main ? 'main' : '', onclick: () => { d.close(); done(typeof val === 'function' ? val() : val); } })));
    d.replaceChildren(el('h3', { textContent: title }), body, bar);
    d.oncancel = () => done(null);
    d.showModal();
    const f = body.querySelector && body.querySelector('input,textarea'); if (f) { f.focus(); f.onkeydown = e => { if (e.key === 'Enter' && f.tagName === 'INPUT') bar.querySelector('.main').click(); }; }
  });
}
const say = (t, m) => dialog(t, el('p', { textContent: m }), [['Đóng', null, 1]]);
function menu(title, items) {
  const box = el('div', { className: 'mn' }), d = $('dlg');
  items.filter(Boolean).forEach(([t, f]) => box.append(el('button', { textContent: t, onclick: () => { d.close(); f(); } })));
  dialog(title, box, [['Đóng', null]]);
}
// Danh sách thả xuống ngay dưới nút, chia nhóm, có biểu tượng.
const ICO = { check: '<path d="M9 4h6v3H9zM9 5H6v15h12V5h-3M9 13l2 2 4-4"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>', find: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.6-4.6"/>', hist: '<path d="M4 12a8 8 0 1 0 2.5-5.8L4 8.500M4 4v4.500h4.500M12 8v4.500l3 2"/>', word: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M12 11v6M9.500 14.500L12 17l2.500-2.500"/>', pen: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>', bin: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>', big: '<path d="M3 19l6-14 6 14M5 14h8M19 8v6M16 11h6"/>', small: '<path d="M4 18l5-12 5 12M6 14h6M16 11h6"/>', save: '<path d="M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6"/>', clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>', app: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M9 21h6M12 8v5M9.500 11L12 13.500l2.500-2.500"/>' };
let popOff = null;
function pop(b, groups) {
  if (popOff) { const same = popOff.b === b; popOff(); if (same) return; }
  const P = el('div', { className: 'dd', role: 'menu' }), off = () => { P.remove(); popOff = null; removeEventListener('pointerdown', away, true); removeEventListener('keydown', key, true); removeEventListener('resize', off); b.setAttribute('aria-expanded', false); };
  const away = e => { if (!P.contains(e.target) && !b.contains(e.target)) off(); }, key = e => { const L = [...P.querySelectorAll('button')], i = L.indexOf(document.activeElement); if (e.key === 'Escape') { off(); b.focus(); } else if (e.key === 'ArrowDown') L[(i + 1) % L.length].focus(); else if (e.key === 'ArrowUp') L[(i + L.length - 1) % L.length].focus(); else return; e.preventDefault(); e.stopPropagation(); };
  groups.map(g => g.filter(Boolean)).filter(g => g.length).forEach(g => P.append(el('div', {}, ...g.map(([i, t, f, red]) => { const x = el('button', { className: red ? 'red' : '', role: 'menuitem', onclick: () => { off(); f(); } }); x.innerHTML = `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[i]}</svg>`; x.append(t); return x; }))));
  document.body.append(P); const r = b.getBoundingClientRect(), w = P.offsetWidth; P.style.top = Math.max(8, Math.min(r.bottom + 6, innerHeight - P.offsetHeight - 8)) + 'px'; P.style.left = Math.max(8, Math.min(r.right - w > 8 ? r.right - w : r.left, innerWidth - w - 8)) + 'px';
  off.b = b; popOff = off; b.setAttribute('aria-expanded', true); addEventListener('pointerdown', away, true); addEventListener('keydown', key, true); addEventListener('resize', off);
}
const guard = f => async (...a) => { try { return await f(...a); } catch (e) { if (e && e.code === 'declined') return; console.error(e); say('Chưa làm được', (e && e.message) || 'Có lỗi, hãy thử lại.'); } };

// ---------- danh sách, mục lục, tìm kiếm
const lessons = () => [...S.lessons].filter(([, d]) => !d.del).map(([id, d]) => ({ id, ...d }));
const txt = new Map();
function textOf(p) {
  const k = txt.get(p.pid); if (k && k.h === p.h) return k;
  const b = new DOMParser().parseFromString(p.h.replace(/<\/(p|li|h[1-6]|td|th|tr|div|blockquote)>|<br\s*\/?>/g, ' $&'), 'text/html').body;
  b.querySelectorAll('.mk[data-d]').forEach(x => x.append(' ' + x.dataset.d + ' '));
  const h = b.firstElementChild, r = { h: p.h, lv: isH(h) ? +h.tagName[1] : 0, text: b.textContent.normalize('NFC').replace(/\s+/g, ' ').trim(), head: isH(h) ? h.textContent.normalize('NFC').replace(/\s+/g, ' ').trim() : '', bold: [...b.querySelectorAll('strong,b')].map(x => x.textContent.normalize('NFC')) };
  txt.set(p.pid, r); return r;
}
const allRows = ls => { const rows = []; for (const l of ls) { const st = []; for (const p of S.lessonParts(l.id)) { const t = textOf(p); while (st.length && st[st.length - 1].lv >= t.lv) st.pop(); rows.push({ pid: p.pid, l: l.id, ...t, head: (t.head || l.title).replace(/:$/, ''), up: st.filter(x => x.lv > 1).map(x => x.head.replace(/:$/, '')).pop() || '' }); if (t.lv) st.push(t); } } return rows; };
let folded = new Set(), tocOff = false, tagOn = null; try { folded = new Set(JSON.parse(mem('fold') || '[]')); } catch (e) {}
function drawList() {
  const box = $('list'), ls = lessons();
  if (mapOn) mapSoon();
  if (tagOn) {
    const R = ls.filter(l => (l.tags || []).includes(tagOn));
    box.replaceChildren(el('h2', { textContent: `${R.length} bài có nhãn #${tagOn}` }), ...R.map(l => el('button', { className: 'row', onclick: () => open(l.id) }, el('b', { textContent: l.title }))), el('button', { className: 'row', textContent: '‹ Tất cả bài', onclick: () => { tagOn = null; drawList(); } })); return;
  }
  const by = new Map(); ls.sort((a, b) => a.title.localeCompare(b.title, 'vi', { numeric: true })).forEach(l => { const k = l.subj || 'Chưa xếp môn'; by.set(k, [...(by.get(k) || []), l]); });
  const out = [], y = box.scrollTop;
  if (S.conflicts.size) out.push(el('button', { className: 'row', style: 'background:#ff8a76;color:#1d1210', onclick: showConflicts }, el('b', { textContent: `${S.conflicts.size} đề mục có hai bản khác nhau` }), el('small', { style: 'color:inherit', textContent: 'Bấm để xem và chọn' })));
  if (!ls.length) out.push(el('p', { textContent: S.live ? 'Kho chưa có bài nào.' : 'Đang mở kho bài…' }));
  [...by].sort((a, b) => a[0].localeCompare(b[0], 'vi')).forEach(([k, v]) => {
    const shut = folded.has(k), sub = el('div', { className: 'sub', hidden: shut }), hd = el('button', { className: 'sj', onclick: () => { shut ? folded.delete(k) : folded.add(k); mem('fold', JSON.stringify([...folded])); drawList(); } }, k, el('span', { textContent: v.length }));
    hd.setAttribute('aria-expanded', !shut); out.push(hd, sub);
    v.forEach(l => {
      const on = cur && cur.l === l.id && !full(), b = el('button', { className: 'row', title: l.title, onclick: () => { if (on && innerWidth > 820) { tocOff = !tocOff; drawList(); } else open(l.id); } }, el('b', { textContent: l.title }));
      if (on) b.setAttribute('aria-current', 'true');
      sub.append(b);
      if (on && !tocOff) {
        const t = el('div', { className: 'toc' });
        [...paper.children].filter(isH).forEach(h => { const n = +h.tagName[1]; if (n > 1 && h.textContent.trim()) t.append(el('button', { textContent: h.textContent.trim(), style: `padding-left:${8 + (n - 2) * 12}px`, onclick: () => { document.body.classList.add('open'); if (trail[ti]) trail[ti].y = $('scroll').scrollTop; jump(h); note(h.dataset.p); } })); });
        sub.append(t);
      }
    });
  });
  box.replaceChildren(...out); box.scrollTop = y;
}

// ---------- mở và vẽ bài
// ---------- sơ đồ liên quan
let mapOn = false, G = null, view = { t: 'all' }, back = [], pickFrom = null, mapT, openG = new Set(), lastQ = '', mapSig = '';
const mapSoon = () => { clearTimeout(mapT); mapT = setTimeout(drawMap, 200); };
const lkey = (a, b) => a < b ? a + '~' + b : b + '~' + a;
const full = () => mapOn || study.on || cases.on;
function views() { if (!$('fbar').hidden) fShut(); $('map').hidden = !mapOn; $('scroll').hidden = full(); $('bPan').hidden = full() || !cur; if (full()) { $('bEdit').hidden = $('bMore').hidden = $('warn').hidden = $('foot').hidden = true; mark(null); } panel.draw(); }
async function showMap(on, keep) {
  if (on && ed) await stopEdit();
  if (on && study.on) await study.show(false);
  if (on && cases.on) await cases.show(false);
  mapOn = on; views(); $('bMap').classList.toggle('on', on); $('mq').hidden = !on;
  if (on) {
    document.body.classList.add('open'); $('bEdit').hidden = $('bMore').hidden = true; $('warn').hidden = true; $('ttl').textContent = 'Sơ đồ liên quan'; $('foot').hidden = true; mark(null);
    drawTabs(); lastQ = $('mq').value.trim(); back = []; view = lastQ ? { t: 'q' } : { t: 'all' }; mapSig = ''; drawMap(); if (innerWidth > 820) $('mq').focus();
  } else if (!keep) { pickFrom = null; if (cur) open(cur.l); else { $('ttl').textContent = ''; document.body.classList.remove('open'); } }
}
const noteRows = () => [...S.notes].filter(([, n]) => !n.del && S.lessons.get(n.l) && !S.lessons.get(n.l).del).map(([id, n]) => ({ pid: 'n:' + id, l: n.l, head: n.term, text: (n.term + ' ' + n.kind + ' ' + plainOf(n.h)).normalize('NFC'), up: 'Chú thích của bài' }));
const go = v => { back.push({ v: view, y: $('map').scrollTop }); view = v; mapSig = ''; drawMap(); $('map').scrollTop = 0; };
function goBack() { const b = back.pop() || { v: { t: 'all' }, y: 0 }; view = b.v; mapSig = ''; drawMap(); $('map').scrollTop = b.y; }
const mainLevel = R => { const c = n => R.filter(r => r.lv === n).length; for (let n = 2; n < 6; n++) if (c(n) >= 3) return n; return 2; };
// Mỗi lần chỉ vẽ một gốc và các nhánh của nó: [{tên nhóm, mục: []}]
function tree() {
  const rows = G.rows, ls = lessons().sort((a, b) => a.title.localeCompare(b.title, 'vi', { numeric: true })), name = l => (S.lessons.get(l) || {}).title || '';
  const sec = (r, small, x) => ({ key: r.pid, text: r.head, small, r, x });
  if (view.t === 'q') {
    const q = $('mq').value.trim(), R = search([...rows, ...noteRows()], q), top = R.length ? R[0].score : 0, hit = R.filter(r => r.score >= 40 || r.score >= top * .4);
    const g = ls.map(l => ({ key: 'q' + l.id, text: l.title, items: hit.filter(r => r.l === l.id).map(r => sec(r, r.up)) })).filter(x => x.items.length).sort((a, b) => hit.findIndex(r => r.l === a.items[0].r.l) - hit.findIndex(r => r.l === b.items[0].r.l));
    return { text: '“' + q + '”', small: hit.length ? `${hit.length} đề mục, ${g.length} bài` : 'Không có đề mục nào chứa nội dung này', groups: g, max: 7 };
  }
  if (view.t === 'sec') {
    const me = rows.find(r => r.pid === view.pid); if (!me) return null;
    const E = G.edges.map(e => { const a = rows[e.i], b = rows[e.j]; return a.pid === me.pid ? [b, e] : b.pid === me.pid ? [a, e] : null; }).filter(Boolean).sort((a, b) => !!b[1].own - !!a[1].own || b[1].s - a[1].s);
    const by = new Map(); E.forEach(([r, e]) => by.set(r.l, [...(by.get(r.l) || []), sec(r, e.own ? 'Bạn tự nối' : 'Cùng có: ' + e.why.slice(0, 3).join(', '), true)]));
    return { text: me.head, small: name(me.l) + (me.up ? ' › ' + me.up : ''), me, groups: [...by].sort((a, b) => (b[0] === me.l) - (a[0] === me.l)).map(([l, items]) => ({ key: 's' + l, text: l === me.l ? 'Trong cùng bài' : name(l), items })), max: 6, none: 'Chưa thấy mục nào liên quan. Bạn có thể tự nối.' };
  }
  if (view.t === 'les') {
    const R = rows.filter(r => r.l === view.l), m = mainLevel(R), g = [];
    R.forEach(r => { if (r.lv <= 1) return; if (r.lv <= m || !g.length) g.push({ key: 'l' + r.pid, text: r.head, r, items: [] }); else g[g.length - 1].items.push(sec(r, '')); });
    return { text: name(view.l), small: `${g.length} phần chính`, les: view.l, groups: g, max: 99, fold: true };
  }
  const by = new Map(); ls.forEach(l => { const k = l.subj || 'Chưa xếp môn'; by.set(k, [...(by.get(k) || []), { key: l.id, text: l.title, small: rows.filter(r => r.l === l.id).length + ' đề mục', les: l.id }]); });
  return { text: 'Tất cả bài học', small: ls.length + ' bài', groups: [...by].sort((a, b) => a[0].localeCompare(b[0], 'vi')).map(([k, items]) => ({ key: 'a' + k, text: k, items })), max: 30 };
}
function drawMap() {
  if (!mapOn || !S.live) return;
  const q = $('mq').value.trim();
  if (q !== lastQ) { lastQ = q; back = []; view = q ? { t: 'q' } : { t: 'all' }; $('map').scrollTop = 0; }
  const rows = allRows(lessons()); G = buildGraph(rows, S.links);
  const T = tree(); if (!T) { goBack(); return; }
  const sig = JSON.stringify([view, pickFrom, [...openG], T.text, T.small, T.groups.map(g => [g.text, g.items.map(i => [i.key, i.text, i.small])])]);
  if (sig === mapSig) { wires(); return; } mapSig = sig;
  const out = [], bar = el('div', { className: 'mb' });
  if (back.length) bar.append(el('button', { textContent: '‹ Quay lại', onclick: goBack }));
  if (view.t !== 'all' && !q) bar.append(el('button', { textContent: 'Tất cả bài', onclick: () => { back = []; view = { t: 'all' }; mapSig = ''; drawMap(); } }));
  if (pickFrom) bar.append(el('span', { textContent: `Chọn đề mục muốn nối với "${(rows.find(r => r.pid === pickFrom) || {}).head}". Có thể gõ tên để tìm.` }), el('button', { textContent: 'Hủy nối', onclick: () => { pickFrom = null; mapSig = ''; drawMap(); } }));
  if (bar.childNodes.length) out.push(bar);
  const root = el('div', { className: 'mr' }, el('b', { textContent: T.text }), el('small', { textContent: T.small }));
  if (T.me && !pickFrom) root.append(el('button', { className: 'main', textContent: 'Mở để đọc', onclick: () => goTo(T.me) }), el('button', { textContent: 'Nối thêm', onclick: () => { pickFrom = T.me.pid; view = { t: 'all' }; back = []; $('mq').value = lastQ = ''; mapSig = ''; drawMap(); drawList(); } }));
  if (T.les) root.append(el('button', { className: 'main', textContent: 'Mở bài', onclick: () => open(T.les) }));
  const gs = el('div', { className: 'mg' });
  T.groups.forEach(g => {
    const many = openG.has(g.key), shown = T.fold ? (many ? g.items : []) : many ? g.items : g.items.slice(0, T.max), kids = el('div', { className: 'mi' });
    const head = el('div', { className: 'mh' }, el(T.fold ? 'button' : 'div', { className: 'gt', onclick: T.fold ? () => tap({ r: g.r }) : null }, el('b', { textContent: g.text })));
    if (T.fold && g.items.length) head.append(el('button', { className: 'ct', textContent: many ? 'Thu lại' : `+${g.items.length}`, title: many ? 'Thu lại' : `Mở ${g.items.length} đề mục con`, onclick: () => flip(g.key) }));
    shown.forEach(i => { const row = el('div', { className: 'it' }, el('button', { className: 'go', onclick: () => tap(i) }, el('b', { textContent: i.text }), ...(i.small ? [el('small', { textContent: i.small })] : []))); if (i.x) row.append(el('button', { className: 'x', textContent: 'Bỏ', title: 'Hai mục này không liên quan', onclick: guard(() => link(view.pid, i.key, false)) })); kids.append(row); });
    if (!T.fold && g.items.length > T.max) kids.append(el('button', { className: 'mo', textContent: many ? 'Thu gọn' : `Xem thêm ${g.items.length - T.max} mục`, onclick: () => flip(g.key) }));
    gs.append(el('div', { className: 'gr' }, head, kids));
  });
  if (!T.groups.length && T.none) gs.append(el('p', { textContent: T.none }));
  out.push(el('div', { className: 'tree' + (T.fold ? ' fold' : '') }, root, gs));
  $('mapBox').replaceChildren(...out); wires();
}
const flip = k => { openG.has(k) ? openG.delete(k) : openG.add(k); mapSig = ''; drawMap(); };
// Đường nối đi trong khoảng trống giữa các cột nên không cắt qua chữ.
function wires() {
  const t = $('mapBox').querySelector('.tree'); if (!t) return;
  t.querySelectorAll('svg').forEach(x => x.remove());
  const o = t.getBoundingClientRect(), NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), flat = getComputedStyle(t).flexDirection === 'column'; let d = '';
  const box = e => { const b = e.getBoundingClientRect(); return { l: b.left - o.left, r: b.right - o.left, y: b.top - o.top + b.height / 2, b: b.bottom - o.top }; };
  const link = (a, b) => { if (flat) { const x = a.l + 9; d += `M${x} ${a.b}V${b.y - 8}Q${x} ${b.y} ${x + 8} ${b.y}H${b.l}`; } else { const m = (a.r + b.l) / 2; d += `M${a.r} ${a.y}C${m} ${a.y} ${m} ${b.y} ${b.l} ${b.y}`; } };
  const r = box(t.querySelector('.mr'));
  t.querySelectorAll('.gr').forEach(g => { const h = box(g.querySelector('.mh')); link(r, h); g.querySelectorAll('.it,.mo').forEach(i => link(h, box(i))); });
  const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.append(p); t.prepend(s);
}
const link = async (a, b, on) => { const k = lkey(a, b), v = { a, b, on, at: Date.now() }; await db.doc('links/' + k).set(v); S.links.set(k, v); mapSig = ''; drawMap(); };
const tap = guard(async i => {
  if (i.les) return go({ t: 'les', l: i.les });
  if (i.r.pid.startsWith('n:')) { if (pickFrom) return; const t = i.r.head; await openAt(i.r.l, t); panel.show(true, 'notes'); const e = $('nt-' + i.r.pid.slice(2)); if (e) { e.scrollIntoView({ block: 'center' }); e.classList.add('df'); } return; }
  if (pickFrom) { if (pickFrom === i.r.pid) return; const a = pickFrom; pickFrom = null; back = []; view = { t: 'sec', pid: a }; $('mq').value = lastQ = ''; drawList(); return link(a, i.r.pid, true); }
  go({ t: 'sec', pid: i.r.pid });
});
const goTo = async r => { const q = $('mq').value.trim(), h = q && search(G.rows, q).find(x => x.pid === r.pid); await showMap(false, true); await open(r.l, r.pid, h ? h.terms : null); };

const jump = h => { h.scrollIntoView({ block: 'start' }); };
function nodesOf(pid) {
  const k = [...paper.childNodes];
  let i = pid === (cur && cur.intro) ? 0 : k.findIndex(e => isH(e) && e.dataset.p === pid);
  if (i < 0 || !k.length) return null;
  let j = i + 1; while (j < k.length && !(isH(k[j]) && k[j].dataset.p)) j++;
  if (i === 0 && pid === cur.intro && isH(k[0]) && k[0].dataset.p) return null;
  return k.slice(i, j);
}
function paint() {
  const ps = S.lessonParts(cur.l);
  cur.intro = ps[0] && !/^\s*<h[1-6][^>]*data-p/.test(ps[0].h) ? ps[0].pid : null;
  paper.innerHTML = clean(ps.map(p => p.h).join('\n')); drawMath(paper);
  paper.querySelectorAll('img').forEach(i => { i.loading = 'lazy'; });
}
// ---------- thẻ đang mở, trở lại, cỡ chữ
let tabs = [], trail = [], ti = -1; const pos = new Map(); try { tabs = JSON.parse(mem('tabs') || '[]'); } catch (e) {}
function drawTabs() {
  tabs = tabs.filter(l => S.lessons.get(l) && !S.lessons.get(l).del); mem('tabs', JSON.stringify(tabs));
  const t = $('tabs'); t.hidden = tabs.length < 2;
  t.replaceChildren(...tabs.map(l => { const n = S.lessons.get(l).title, b = el('button', { textContent: n, title: n, onclick: () => open(l) }), d = el('div', { className: cur && cur.l === l && !full() ? 'on' : '' }, b, el('button', { textContent: '×', ariaLabel: 'Đóng thẻ ' + n, onclick: guard(() => shut(l)) })); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', !!(cur && cur.l === l)); return d; }));
}
async function shut(l) {
  const i = tabs.indexOf(l); tabs = tabs.filter(x => x !== l); pos.delete(l);
  if (cur && cur.l === l) { if (tabs.length) await open(tabs[Math.min(i, tabs.length - 1)]); }
  drawTabs();
}
function note(pid) {
  if (!cur) return; const e = trail[ti]; if (e && e.l === cur.l && e.pid === pid) return;
  trail = trail.slice(Math.max(0, ti - 40), ti + 1); trail.push({ l: cur.l, pid }); ti = trail.length - 1; arrows();
}
const arrows = () => { $('bPrev').disabled = ti < 1; $('bNext').disabled = ti >= trail.length - 1; };
async function step(d) { const e = trail[ti + d]; if (!e) return; const y0 = $('scroll').scrollTop; trail[ti].y = y0; ti += d; await open(e.l, e.pid, null, true); if (e.y != null) $('scroll').scrollTop = e.y; arrows(); }
let fs = +mem('fs') || 1; const zoom = v => { fs = Math.round(Math.min(2, Math.max(.8, v)) * 10) / 10; const s = $('scroll'), r = s.scrollTop / s.scrollHeight; document.documentElement.style.setProperty('--fs', fs); document.documentElement.style.fontSize = 16 * fs + 'px'; $('zR').textContent = Math.round(fs * 100) + '%'; mem('fs', fs); s.scrollTop = r * s.scrollHeight; };
function facts() {
  $('foot').hidden = !cur || full(); if (!cur) return;
  const t = S.lessonParts(cur.l).map(p => textOf(p).text).join(' ').trim(), f = n => n.toLocaleString('vi-VN');
  $('cnt').textContent = `${f(t ? t.split(/\s+/).length : 0)} từ, ${f(t.length)} ký tự`;
}
function meta() {
  const m = $('meta'), l = cur && S.lessons.get(cur.l), g = l && l.tags || [], cs = l ? cases.cuaBai(cur.l) : []; m.hidden = !l || !(g.length || l.src || cs.length); if (m.hidden) return;
  m.replaceChildren(...g.map(x => el('button', { className: 'tg', textContent: '#' + x, title: 'Xem các bài cùng nhãn', onclick: () => { tagOn = x; wide(false); document.body.classList.remove('open'); drawList(); } })), ...cs.map(x => el('button', { className: 'tg cs', textContent: 'Ca: ' + x.ten, title: 'Mở bệnh án đã nối với bài này', onclick: guard(() => cases.show(true, x.id)) })), ...(l.src ? [el('details', {}, el('summary', { textContent: 'Nguồn' }), ...l.src.split(/;\s*/).map(x => el('p', { textContent: x })))] : []));
}
const crumb = () => { const l = S.lessons.get(cur.l); $('ttl').replaceChildren(...(l.subj && innerWidth > 820 ? [el('span', { textContent: l.subj + ' / ' })] : []), l.title); $('ttl').title = l.title; };
async function open(l, pid, terms, walk) {
  if (ed && cur.l !== l) await stopEdit();
  if (mapOn) await showMap(false, true);
  if (study.on) await study.show(false);
  if (cases.on) await cases.show(false);
  if (!S.lessons.get(l)) return;
  document.body.classList.add('open');
  if (cur && !walk && trail[ti]) trail[ti].y = $('scroll').scrollTop;
  if (!cur || cur.l !== l) { if (cur) pos.set(cur.l, $('scroll').scrollTop); cur = { l }; tocOff = false; paint(); meta(); $('scroll').scrollTop = pos.get(l) || 0; mem('last', l); if (!tabs.includes(l)) { tabs.push(l); if (tabs.length > 8) tabs.shift(); } }
  $('home').hidden = true; paper.hidden = false; $('bEdit').hidden = $('bMore').hidden = false;
  crumb(); mark(null); if (!walk) note(pid); drawTabs(); facts();
  if (pid) { const n = nodesOf(pid); if (n) { const h = n.find(x => x.nodeType === 1); n.forEach(x => x.querySelectorAll && [x, ...x.querySelectorAll('details')].forEach(d => { if (d.tagName === 'DETAILS' && terms && terms.some(t => bare(d.textContent).includes(bare(t)))) d.open = true; })); jump(h); mark(n, terms); if (hits) { const r = hits.getBoundingClientRect(), b = $('scroll').getBoundingClientRect(); if (r.top > b.bottom - 60) $('scroll').scrollTop += r.top - b.top - 120; } } }
  views(); panel.underline(); if (!cur.seen) { cur.seen = 1; panel.restore(); study.restore(); }
  warn(); drawList(); const at = $('list').querySelector('[aria-current]'); if (at) at.scrollIntoView({ block: 'nearest' });
}
function mark(nodes, terms) {
  hits = null; if (!('highlights' in CSS)) return;
  CSS.highlights.delete('hit'); if (!nodes || !terms) return;
  const R = [];
  nodes.forEach(n => { const w = document.createTreeWalker(n, 4); let t; while (t = w.nextNode()) for (const f of [low, bare]) { const s = f(t.data); if (s.length !== t.data.length) continue; let any = 0; terms.forEach(q => { for (const m of s.matchAll(wordAt(q))) { const r = new Range(); r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length); R.push(r); any = 1; } }); if (any) break; } });
  if (R.length) { hits = R[0]; CSS.highlights.set('hit', new Highlight(...R)); }
}
function warn() {
  if (full()) return;
  const w = $('warn'), n = cur ? [...S.conflicts.values()].filter(c => c.l === cur.l).length : 0;
  w.hidden = !n; if (n) w.replaceChildren(`Bài này có ${n} đề mục được sửa trên hai máy cùng lúc. Cả hai bản đều còn nguyên.`, el('button', { textContent: 'Xem và chọn', onclick: showConflicts }));
}

// ---------- tách bài thành từng mục
const nid = () => cur.l.slice(0, 8) + '-' + rid();
function setIds(root) {
  const seen = new Set();
  for (const e of root.children) if (isH(e)) {
    let p = e.dataset.p; const o = p && (S.parts.get(p) || S.pend.get(p));
    if (!p || seen.has(p) || (o && o.l !== cur.l)) e.dataset.p = p = nid();
    seen.add(p);
  }
}
function groups(html) {
  const b = new DOMParser().parseFromString(html, 'text/html').body, out = [];
  plainMath(b); b.querySelectorAll('details').forEach(d => d.removeAttribute('open'));
  for (const e of [...b.childNodes]) {
    if (e.nodeType === 3 && !e.data.trim()) continue;
    if (isH(e) && e.dataset.p) out.push({ pid: e.dataset.p, k: [] });
    else if (!out.length) out.push({ pid: cur.intro = cur.intro || nid(), k: [] });
    out[out.length - 1].k.push(e.nodeType === 1 ? e.outerHTML : el('p', { textContent: e.data }).outerHTML);
  }
  return out.map(g => ({ pid: g.pid, h: g.k.join('\n') }));
}
const grab = () => { setIds(paper); return groups(ed.getContent()); };
function collect() {
  clearTimeout(tick); if (!ed || !ed.initialized || !cur.ready) return;
  const G = grab();
  if (G.some(g => /<img[^>]+src="(data|blob):/.test(g.h))) { ed.uploadImages().then(() => { if (ed) soon(300); }); if (!cur.imgWait) cur.imgWait = 1; }
  G.forEach(g => { const o = S.pend.get(g.pid) || S.parts.get(g.pid); g.n = o && !o.del ? o.n : null; g.was = g.n; });
  orderParts(G);
  const here = new Set();
  for (const g of G) {
    here.add(g.pid);
    const st = state.get(g.pid);
    if (st && st.ser === g.h && g.n === g.was) continue;
    if (/<img[^>]+src="(data|blob):/.test(g.h)) continue;
    const base = (S.parts.get(g.pid) || {}).rev || '';
    S.stage(g.pid, { l: cur.l, n: g.n, h: g.h }, st ? st.rev || base : base);
    state.set(g.pid, { ser: g.h, rev: st ? st.rev : base });
  }
  for (const [pid, st] of state) if (!here.has(pid)) {
    const o = S.pend.get(pid) || S.parts.get(pid); state.delete(pid);
    if (o && !o.del) S.stage(pid, { l: cur.l, n: o.n, h: o.h, del: true }, st.rev);
  }
}
const soon = (ms = 700) => { clearTimeout(tick); tick = setTimeout(collect, ms); };

// ---------- soạn thảo
const putImage = async b => { if (!assets) throw new Error('Thiết bị này chưa thêm được hình.'); return '/_blob/' + (await assets.upload(b)).id; };
let unrib = null;
async function startEdit() {
  if (ed || !cur) return;
  const c = cur; $('bEdit').textContent = 'Đang mở…'; $('bEdit').disabled = true;
  try {
    await lib(TINY + 'tinymce.min.js');
    if (cur !== c) return;
    const top = $('scroll').getBoundingClientRect().top, y = $('scroll').scrollTop, vis = [...paper.children].find(e => e.getBoundingClientRect().bottom > top + 4);
    const vi = vis ? [...paper.children].indexOf(vis) : 0;
    mark(null); if (CSS.highlights) CSS.highlights.delete('term'); plainMath(paper);
    const dark = getComputedStyle(document.body).colorScheme.includes('dark') && matchMedia('(prefers-color-scheme:dark)').matches && document.documentElement.dataset.theme !== 'light' || document.documentElement.dataset.theme === 'dark';
    const small = innerWidth < 821;
    cur.ready = false;
    const list = await tinymce.init({
      target: paper, inline: true, base_url: TINY.slice(0, -1), suffix: '.min', skin: dark ? 'oxide-dark' : 'oxide', content_css: false,
      language: 'vi', language_url: CDN + 'tinymce-i18n@26.11.2/langs6/vi.js', promotion: false, branding: false, menubar: false, statusbar: false,
      plugins: 'table lists link image charmap searchreplace accordion', details_initial_state: 'expanded', details_serialized_state: 'collapsed', toolbar: false,
      block_formats: 'Đoạn văn=p;Đề mục 1=h1;Đề mục 2=h2;Đề mục 3=h3;Đề mục 4=h4;Đề mục 5=h5;Đề mục 6=h6',
      formats: { co: { block: 'blockquote', classes: 'co', wrapper: true }, ...Object.fromEntries(['do', 'cam', 'luc', 'lam', 'tim'].map(x => ['t-' + x, { inline: 'span', classes: 't-' + x }])), ...Object.fromEntries(['v', 'l', 'd', 'x'].map(x => ['m-' + x, { inline: 'mark', classes: 'm-' + x }])) },
      noneditable_class: 'math', entity_encoding: 'raw', convert_urls: false, browser_spellcheck: true, contextmenu: false, object_resizing: 'img,table',
      paste_data_images: true, automatic_uploads: true, images_reuse_filename: false, images_upload_handler: async b => putImage(b.blob()), file_picker_types: 'image',
      file_picker_callback: cb => { const f = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif' }); f.onchange = guard(async () => { if (f.files[0]) cb(await putImage(f.files[0]), { alt: '' }); }); f.click(); },
      text_patterns: [{ start: '- ', cmd: 'InsertUnorderedList' }, { start: '1. ', cmd: 'InsertOrderedList' }],
      table_toolbar: '', table_advtab: false,
      setup(e) {
        e.on('dblclick', v => { const m = v.target.closest && v.target.closest('.math'); if (m) formula(e, m); });
        e.on('input change undo redo ExecCommand ObjectResized', () => soon());
        e.on('SetContent', () => setTimeout(() => ed && drawMath(paper)));
      }
    });
    ed = list[0]; if (!ed) throw new Error('Không mở được phần soạn thảo.');
    if (cur !== c) { ed.remove(); ed = null; return; }
    setIds(paper);
    state = new Map(groups(ed.getContent()).map(g => [g.pid, { ser: g.h, rev: (S.parts.get(g.pid) || {}).rev || '' }]));
    unrib = makeRibbon(ed, $('tb'), { soon, formula, putImage, guard, marks: MARKS, mark: addMark, dg: newDg });
    drawMath(paper); cur.ready = true; ed.undoManager.clear(); ed.undoManager.add();
    const t = paper.children[vi]; if (t) ed.selection.setCursorLocation(t, 0);
    ed.focus(); $('scroll').scrollTop = y;
    $('bEdit').classList.add('on');
  } finally { $('bEdit').disabled = false; $('bEdit').textContent = ed ? 'Xong' : 'Sửa'; }
}
async function stopEdit() {
  if (!ed) return;
  await ed.uploadImages().catch(() => {});
  collect(); cur.ready = false; const e = ed, y = $('scroll').scrollTop; ed = null; if (unrib) unrib(); unrib = null; e.remove(); $('tb').replaceChildren(); paper.removeAttribute('contenteditable');
  state.clear(); paint(); $('scroll').scrollTop = y; $('bEdit').textContent = 'Sửa'; $('bEdit').classList.remove('on'); S.flush(); drawList(); panel.underline(); panel.draw();
}
const markHtml = (c, d) => d ? `<span class="mk" contenteditable="false" data-d="${el('i', { textContent: d }).innerHTML.replace(/"/g, '&quot;')}">${c}</span>` : c;
const askMark = (c, d) => { const i = el('input', { value: d || '', id: 'mkD', placeholder: c === '⁇' ? 'Ví dụ: ngưỡng này lệch với QĐ 162' : 'Ví dụ: QĐ 162 tr.20–21' }); return dialog(`Ghi chú cho dấu ${c}`, el('div', {}, el('p', { textContent: 'Trong bài chỉ hiện một ký tự, bấm vào dấu mới thấy ghi chú này. Có thể để trống.' }), i), [['Xong', () => i.value.trim(), 1], ['Hủy', null]]); };
async function addMark(e, c) {
  const bm = e.selection.getBookmark(2); let d = ''; if (c === '⊕' || c === '⁇') { d = await askMark(c); if (d === null || !ed) return; }
  e.focus(); e.selection.moveToBookmark(bm); e.selection.collapse(false); e.insertContent(' ' + markHtml(c, d) + (d ? '&nbsp;' : ' ')); soon();
}
async function editMark(m) { const c = m.textContent.trim(), d = await askMark(c, m.dataset.d); if (d === null || !ed) return; ed.undoManager.transact(() => { if (d) m.dataset.d = d; else m.replaceWith(c); }); soon(); }
// ---------- sơ đồ: mở phần soạn, lưu thẳng vào bài
let dgOn = null;
const dgAll = () => [...paper.querySelectorAll('div.dg')], dgAt = id => dgAll().find(d => (DG.dec(d.dataset.g || '') || {}).id === id);
async function editDg(node) {
  if (dgOn) return; let g = DG.dec(node.dataset.g || ''); if (!g) return; const read = !ed, i = dgAll().indexOf(node); dgOn = true;
  try {
    if (read) { await startEdit(); if (!ed) { dgOn = null; return; } node = dgAll()[i]; g = DG.dec(node.dataset.g || ''); }
    if (!g.id || dgAll().filter(d => (DG.dec(d.dataset.g || '') || {}).id === g.id).length > 1) { g.id = DG.nid(); node.dataset.g = DG.enc(g); }
    const id = g.id, y = $('scroll').scrollTop, end = async () => { dgOn = null; if (ed) { ed.undoManager.add(); collect(); } if (read) await stopEdit(); $('scroll').scrollTop = y; };
    dgOn = DG.edit(g, { el,
      save(v) { const d = dgAt(id); if (!d || !ed) return; const s = DG.enc(v); if (d.dataset.g === s) return; d.dataset.g = s; d.innerHTML = ''; DG.draw(paper); soon(); },
      done: guard(end), async origin(o) { const im = el('img', { src: o.src, alt: 'Ảnh gốc' }); im.style.cssText = 'max-width:100%;height:auto;background:#fff'; return await dialog('Ảnh gốc', el('div', {}, im), [['Đóng', false, 1], ['Dùng lại ảnh gốc thay cho sơ đồ', true]]); },
      back: guard(async o => { const d = dgAt(id); if (d) { const p = el('p'), im = el('img', { alt: o.alt || '' }); im.setAttribute('src', o.src); im.setAttribute('width', o.w); p.append(im); d.replaceWith(p); } await end(); }) });
  } catch (e) { dgOn = null; throw e; }
}
async function newDg(e, text) {
  const bm = e.selection.getBookmark(2); let g;
  if (text) { g = await tools.askDg(); if (!g || !ed) return; e.focus(); e.selection.moveToBookmark(bm); }
  else { const a = DG.nid(), b = DG.nid(), c = DG.nid(), q = DG.auto({ id: DG.nid(), t: '', n: [{ i: a, t: [['b', 'Ý chính']] }, { i: b, t: [['n', 'Nhánh 1']] }, { i: c, t: [['n', 'Nhánh 2']] }], e: [{ a, b }, { a, b: c }], f: [] }); g = q; }
  e.insertContent(DG.html(g) + '<p></p>'); setTimeout(guard(() => { const d = dgAt(g.id); if (d) return editDg(d); }), 60);
}
paper.addEventListener('click', guard(async e => { const b = e.target.closest('.dgb'), d = b ? b.closest('.dg') : ed && e.target.closest('.dg'); if (!d || !cur) return; e.preventDefault(); e.stopPropagation(); await editDg(d); }), true);
paper.addEventListener('keydown', guard(async e => { const b = e.target.closest && e.target.closest('.dgb'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); await editDg(b.closest('.dg')); } }));
new ResizeObserver(() => DG.refit()).observe(paper);
async function formula(e, node) {
  const bm = e.selection.getBookmark(2), box = el('div'), i = el('input', { value: node ? node.dataset.tex : '', autocapitalize: 'off', spellcheck: false, id: 'fx' }), pv = el('div', { id: 'pv' }), keys = el('div', { className: 'keys' });
  const show = () => { try { pv.innerHTML = i.value ? katex.renderToString(i.value, { throwOnError: false, displayMode: true }) : ''; } catch (x) {} };
  [['Phân số', '\\frac{a}{b}'], ['Mũ', '^{2}'], ['Chỉ số dưới', '_{2}'], ['Căn', '\\sqrt{x}'], ['×', '\\times '], ['Δ', '\\Delta '], ['α', '\\alpha '], ['β', '\\beta '], ['±', '\\pm '], ['≤', '\\le '], ['≥', '\\ge '], ['→', '\\rightarrow '], ['⇌', '\\rightleftharpoons '], ['Chữ thường', '\\text{ chữ }']].forEach(([t, v]) => keys.append(el('button', { textContent: t, onclick: () => { const a = i.selectionStart; i.setRangeText(v, a, i.selectionEnd, 'end'); i.focus(); show(); } })));
  i.oninput = show; box.append(el('p', { textContent: 'Bấm các nút để ghép công thức, xem kết quả ở khung dưới.' }), keys, i, el('label', { textContent: 'Xem trước' }), pv); show();
  const r = await dialog('Công thức', box, [['Đưa vào bài', () => i.value.trim(), 1], ['Hủy', null]]);
  if (r === null || !ed) return;
  e.focus(); e.selection.moveToBookmark(bm);
  if (node) { if (!r) node.remove(); else { node.dataset.tex = r; node.textContent = r; } } else if (r) { const s = el('span', { className: 'math', textContent: r }); s.dataset.tex = r; e.insertContent(s.outerHTML + '&nbsp;'); }
  drawMath(paper); e.undoManager.add(); soon();
}

// ---------- nhận thay đổi từ máy kia
function remote(changed) {
  if (!cur) return;
  const mine = changed.filter(([, d]) => !d || d.l === cur.l); if (!mine.length) return;
  if (!ed) { const y = $('scroll').scrollTop; paint(); $('scroll').scrollTop = y; return; }
  if (!cur.ready) return;
  collect(); let did = 0;
  for (const [pid, d] of mine) {
    if (!d || S.pend.has(pid)) continue;
    const st = state.get(pid), old = nodesOf(pid);
    if (d.del) { if (old) { old.forEach(n => n.remove()); state.delete(pid); did++; } continue; }
    const t = document.createElement('template'); t.innerHTML = clean(d.h); drawMath(t.content);
    if (old) { old[0].before(t.content); old.forEach(n => n.remove()); }
    else { const nx = S.lessonParts(cur.l).filter(p => p.n > d.n).map(p => nodesOf(p.pid)).find(Boolean); if (nx) nx[0].before(t.content); else paper.append(t.content); }
    state.set(pid, { ser: null, rev: d.rev, st }); did++;
  }
  if (!did) return;
  grab().forEach(g => { const s = state.get(g.pid); if (s && s.ser === null) s.ser = g.h; });
  ed.undoManager.clear(); ed.undoManager.add();
}

// ---------- hai bản, lịch sử
const leaf = b => [...b.querySelectorAll('p,li,td,th,h1,h2,h3,h4,h5,h6,summary')].map(e => [e, [...e.childNodes].filter(n => !(n.nodeType === 1 && /^(UL|OL|P)$/.test(n.tagName))).map(n => n.textContent).join('').trim()]).filter(x => x[1]);
const ver = (name, h, other) => { const b = el('div', { className: 'bx' }); b.innerHTML = clean(h); if (other != null) { const o = new Set(leaf(new DOMParser().parseFromString(other, 'text/html')).map(x => x[1])); let f; leaf(b).forEach(([e, t]) => { if (!o.has(t)) { e.classList.add('df'); f = f || e; } }); if (f) setTimeout(() => { b.scrollTop = f.offsetTop - b.offsetTop - 40; }, 60); } drawMath(b); return el('div', { className: 'ver' }, el('b', { textContent: name }), b); };
const showConflicts = guard(async () => {
  const c0 = [...S.conflicts].sort((a, b) => (cur && b[1].l === cur.l) - (cur && a[1].l === cur.l))[0];
  if (!c0) { warn(); return; }
  const [id, c] = c0, now = S.parts.get(c.pid), nowH = now && !now.del ? now.h : '';
  if (ed) await stopEdit();
  const box = el('div', {}, el('p', { textContent: `Bài: ${(S.lessons.get(c.l) || {}).title || ''}. Bạn chọn bản nào thì bản kia vẫn nằm trong Lịch sử. Chỗ khác nhau được tô màu.` }), el('div', { className: 'two' }, ver(`Bản đang dùng (${(now && now.dev) || '?'}, ${when(now && now.at)})`, nowH || '<p>Mục này đã bị xóa.</p>', c.h), ver(`Bản còn lại (${c.dev || '?'}, ${when(c.at)})`, c.h, nowH)));
  const r = await dialog('Chọn bản muốn giữ', box, [['Giữ bản đang dùng', 'a'], ['Dùng bản còn lại', 'b'], ['Giữ cả hai', 'c', 1], ['Để sau', null]]);
  if (!r) return;
  await db.doc('hist/' + id).set({ pid: c.pid, l: c.l, n: c.n || 0, h: c.h, dev: c.dev || '', at: c.at || 0, saved: Date.now() });
  if (r !== 'a') {
    S.histAt.delete(c.pid);
    if (r === 'c' && nowH) {
      // Bản thứ hai thành một mục riêng có mã riêng, để hai máy không cùng tự đặt mã cho nó.
      const p2 = c.l.slice(0, 8) + '-' + rid(), nx = S.lessonParts(c.l).find(p => p.n > now.n), hd = /^\s*<h[1-6]/.test(c.h) ? c.h : '<h3>Bản thứ hai</h3>\n' + c.h;
      S.stage(p2, { l: c.l, n: nx ? (now.n + nx.n) / 2 : now.n + 1, h: hd.replace(/ data-p="[^"]*"/, '').replace(/^\s*<(h[1-6])/, `<$1 data-p="${p2}"`) }, '');
    } else S.stage(c.pid, { l: c.l, n: (now && now.n) || c.n, h: c.h }, now && now.rev);
    await S.flush();
  }
  await db.doc('conflicts/' + id).delete();
  S.conflicts.delete(id); if (cur) paint(); warn(); drawList(); if (S.conflicts.size) showConflicts();
});
const showHist = guard(async () => {
  if (ed) await stopEdit();
  const s = await db.collection('hist').where('l', '==', cur.l).orderBy('saved', 'desc').limit(60).get(), box = el('div', { className: 'mn' });
  if (!s.docs.length) return say('Lịch sử', 'Chưa có bản cũ nào. App giữ lại bản cũ mỗi khi một đề mục bị sửa hoặc xóa.');
  s.docs.forEach(d => { const v = d.data(), t = textOf({ pid: 'h' + d.id, h: v.h }), n = S.parts.get(v.pid); box.append(el('button', { textContent: `${when(v.at || v.saved)} · ${v.dev || ''} · ${t.head || t.text.slice(0, 50)}${!n || n.del ? ' (đã xóa)' : ''}`, onclick: guard(async () => {
    $('dlg').close();
    const r = await dialog('Bản cũ', el('div', { className: 'two' }, ver('Bản cũ', v.h, n && !n.del ? n.h : ''), ver('Bản đang dùng', n && !n.del ? n.h : '<p>Mục này đã bị xóa.</p>', v.h)), [['Khôi phục bản cũ', 1, 1], ['Quay lại', 0]]);
    if (r) { S.histAt.delete(v.pid); S.stage(v.pid, { l: v.l, n: n ? n.n : v.n, h: v.h }, n && n.rev); await S.flush(); paint(); drawList(); } else if (r === 0) showHist();
  }) })); });
  dialog('Lịch sử của bài', box, [['Đóng', null]]);
});

// ---------- việc với bài
async function askName(t, a = '', b = '', more) {
  const g = more && el('input', { value: (more.tags || []).join(', '), id: 'nG' }), sr = more && el('textarea', { value: more.src || '', id: 'nR', rows: 3 });
  const x = el('input', { value: a, id: 'nT' }), y = el('input', { value: b, id: 'nS' }), dl = el('datalist', { id: 'dS' });
  new Set(lessons().map(l => l.subj).filter(Boolean)).forEach(s => dl.append(el('option', { value: s }))); y.setAttribute('list', 'dS');
  return dialog(t, el('div', {}, el('label', { textContent: 'Tên bài', htmlFor: 'nT' }), x, el('label', { textContent: 'Môn học', htmlFor: 'nS' }), y, dl, ...(more ? [el('label', { textContent: 'Nhãn, cách nhau bằng dấu phẩy', htmlFor: 'nG' }), g, el('label', { textContent: 'Nguồn, cách nhau bằng dấu chấm phẩy', htmlFor: 'nR' }), sr] : [])), [['Lưu', () => ({ title: x.value.trim() || 'Bài chưa đặt tên', subj: y.value.trim(), ...(more && { tags: g.value.split(',').map(s => s.replace(/^\s*#/, '').trim()).filter(Boolean), src: sr.value.trim() }) }), 1], ['Hủy', null]]);
}
async function addLesson(v, html) {
  const l = 'b' + rid(), was = cur; cur = { l };
  const b = new DOMParser().parseFromString(clean(html), 'text/html').body; setIds(b); const G = groups(b.innerHTML); orderParts(G); cur = was;
  await db.doc('lessons/' + l).set({ ...v, at: Date.now(), del: false }); S.lessons.set(l, { ...v, del: false });
  G.forEach(g => S.stage(g.pid, { l, n: g.n, h: g.h }, '')); await S.flush(); return l;
}
const newLesson = guard(async () => { const v = await askName('Bài mới'); if (!v) return; const l = await addLesson(v, `<h1>${el('i', { textContent: v.title }).innerHTML}</h1><p><br></p>`); await open(l); await startEdit(); ed.selection.setCursorLocation(paper.children[1], 0); });
const wordOf = l => { const N = panel.notesOf(l); return makeWord(S.lessons.get(l).title, S.lessonParts(l).map(p => p.h).join('\n') + (N.length ? '<h2>Chú thích</h2>' + N.map(n => `<p><b>${esc2(n.term)}</b> (${esc2(n.kind.toLowerCase())})</p><div>${n.h || ''}</div>`).join('') : '')); };
const esc2 = s => el('i', { textContent: s }).innerHTML;
const fname = s => s.replace(/[^\p{L}\p{N} ._-]/gu, ' ').replace(/\s+/g, ' ').trim();
const getWord = guard(async () => { if (ed) collect(); $('stat').textContent = 'Đang tạo file Word…'; const b = await wordOf(cur.l); status(); await downloads.save({ filename: fname(S.lessons.get(cur.l).title) + '.docx', data: b }); });
const backup = guard(async () => {
  if (ed) collect(); await lib(CDN + 'jszip@3.10.1/dist/jszip.min.js'); const z = new JSZip(), ls = lessons();
  for (const l of ls) { $('stat').textContent = `Đang sao lưu ${l.title}…`; z.file(fname(l.subj || 'Chưa xếp môn') + '/' + fname(l.title) + '.docx', await wordOf(l.id)); }
  z.file('du-lieu-goc.json', JSON.stringify({ lessons: Object.fromEntries(S.lessons), parts: Object.fromEntries(S.parts), notes: Object.fromEntries(S.notes), cards: Object.fromEntries(S.cards), srs: Object.fromEntries(S.srs), links: Object.fromEntries(S.links) }));
  const d = new Date(), p = x => String(x).padStart(2, '0'); status();
  await downloads.save({ filename: `Sao luu So Bai Hoc ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.zip`, data: await z.generateAsync({ type: 'blob' }) });
});
const setLesson = async (l, v) => { await db.doc('lessons/' + l).update(v); S.lessons.set(l, { ...S.lessons.get(l), ...v }); drawList(); };
const drop = guard(async () => {
  const t = S.lessons.get(cur.l).title; if (!await dialog('Bỏ bài vào thùng rác?', el('p', { textContent: `"${t}" sẽ không hiện trong danh sách. Bạn lấy lại được từ Thùng rác.` }), [['Bỏ vào thùng rác', 1, 1], ['Hủy', null]])) return;
  if (ed) await stopEdit(); const l = cur.l; cur = null; $('meta').hidden = $('foot').hidden = true; tabs = tabs.filter(x => x !== l); paper.hidden = true; $('home').hidden = false; $('bEdit').hidden = $('bMore').hidden = true; $('ttl').textContent = ''; document.body.classList.remove('open'); warn(); await setLesson(l, { del: true });
});
const trash = () => { const g = [...S.lessons].filter(([, d]) => d.del); if (!g.length) return say('Thùng rác', 'Thùng rác đang trống.'); menu('Lấy lại bài', g.map(([id, d]) => [d.title, guard(() => setLesson(id, { del: false }))])); };
$('bNew').onclick = $('hNew').onclick = () => S && newLesson();
$('bImp').onclick = $('hImp').onclick = guard(async () => { if (!S) return; if (ed) await stopEdit(); await tools.importAsk(); });
$('bMenu').onclick = guard(async () => {
  if (!S) return; const st = desktop && desktop.install ? await desktop.install.state().catch(() => '') : '';
  pop($('bMenu'), [[['check', 'Kiểm tra các bài', guard(tools.checkUi)], ['copy', 'Chép lời nhắc cho AI', guard(() => tools.prompts())]], [downloads && ['word', 'Xuất tất cả ra file Word', backup], ['save', 'Lưu bản sao', () => LOCAL.backup()], ['hist', 'Mở bản sao', () => LOCAL.openCopy()], ['app', 'Dữ liệu nằm ở đâu', () => LOCAL.about()]], [st === 'available' && ['app', 'Cài thành app trên máy tính này', guard(() => desktop.install.request())]], [['bin', 'Thùng rác', trash]]]);
});
// Tìm trong bài đang mở (tìm giữa các bài nằm ở Sơ đồ liên quan).
let fi = 0;
const fHits = () => $('fq').value.trim() && CSS.highlights && CSS.highlights.get('hit') ? [...CSS.highlights.get('hit')] : [];
function fGo(d) { const H = fHits(); $('fn').textContent = $('fq').value.trim() ? H.length ? `${(fi = (fi + d + H.length) % H.length) + 1}/${H.length}` : 'không có' : ''; if (!H.length) return; const e = H[fi].startContainer.parentElement; for (let x = e.closest('details'); x; x = x.parentElement.closest('details')) x.open = true; e.scrollIntoView({ block: 'center' }); CSS.highlights.set('now', new Highlight(H[fi])); }
function fShut() { $('fbar').hidden = true; $('fq').value = ''; mark(null); if (CSS.highlights) CSS.highlights.delete('now'); }
function find() { if (ed) return ed.execCommand('SearchReplace'); $('fbar').hidden = false; $('fn').textContent = ''; $('fq').focus(); }
$('fq').oninput = () => { const q = bare($('fq').value.trim()); mark(null); CSS.highlights && CSS.highlights.delete('now'); if (q) mark([...paper.children], [q]); fi = 0; fGo(0); };
$('fq').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); fGo(e.shiftKey ? -1 : 1); } else if (e.key === 'Escape') fShut(); };
$('fP').onclick = () => fGo(-1); $('fN').onclick = () => fGo(1); $('fX').onclick = fShut;
$('bMore').onclick = () => pop($('bMore'), [[['find', 'Tìm trong bài', find]], [['hist', 'Lịch sử phiên bản', showHist], downloads && ['word', 'Tải về file Word', getWord]], [['pen', 'Đổi tên, môn, nhãn, nguồn', guard(async () => { const o = S.lessons.get(cur.l), v = await askName('Thông tin bài', o.title, o.subj, o); if (v) { await setLesson(cur.l, v); crumb(); meta(); drawTabs(); } })]], [innerWidth < 821 && ['big', 'Chữ to hơn', () => zoom(fs + .1)], innerWidth < 821 && ['small', 'Chữ nhỏ hơn', () => zoom(fs - .1)]], [['bin', 'Bỏ vào thùng rác', drop, 1]]]);
$('bEdit').onclick = guard(() => ed ? stopEdit() : startEdit());
$('bFold').onclick = () => { if (!S) return; const k = new Set(lessons().map(l => l.subj || 'Chưa xếp môn')); if (folded.size) folded.clear(); else k.forEach(x => folded.add(x)); mem('fold', JSON.stringify([...folded])); drawList(); };
// Cột trái: kéo mép để đổi độ rộng, hẹp hết cỡ thì chỉ còn dải biểu tượng.
const SW = 280, shell = $('app'), grip = $('grip'), swMax = () => Math.min(560, innerWidth * .5);
const wide = v => { shell.classList.toggle('rail', !!v); mem('wide', v ? 1 : ''); if (mapOn) mapSoon(); };
const setSw = (x, keep) => { const w = Math.round(Math.max(200, Math.min(swMax(), x))); shell.style.setProperty('--sw', w + 'px'); if (keep) mem('sw', w); return w; };
const pull = x => { const r = x < 130; if (r !== shell.classList.contains('rail')) shell.classList.toggle('rail', r); if (!r) setSw(x); };
const sideW = () => shell.classList.contains('rail') ? 48 : parseInt(shell.style.getPropertyValue('--sw')) || SW;
const pulled = () => { const r = shell.classList.contains('rail'); if (!r) mem('sw', sideW()); wide(r); };
grip.onpointerdown = e => { if (e.button) return; e.preventDefault(); grip.setPointerCapture(e.pointerId); document.body.classList.add('drag'); };
grip.onpointermove = e => { if (grip.hasPointerCapture(e.pointerId)) pull(e.clientX); };
grip.onlostpointercapture = () => { document.body.classList.remove('drag'); pulled(); };
grip.ondblclick = () => { setSw(SW, true); wide(false); };
grip.onkeydown = e => { const d = { ArrowLeft: -20, ArrowRight: 20 }[e.key]; if (!d) return; e.preventDefault(); const w = sideW(); if (w === 48) { if (d > 0) { setSw(200); wide(false); } } else if (w + d < 200) wide(true); else setSw(w + d); pulled(); };
setSw(+mem('sw') || SW);
$('bSide').onclick = () => { if (shell.classList.contains('rail')) setSw(+mem('sw') || SW); wide(!shell.classList.contains('rail')); }; if (mem('wide')) wide(true);
$('bPrev').onclick = guard(() => step(-1)); $('bNext').onclick = guard(() => step(1));
$('zO').onclick = () => zoom(fs - .1); $('zI').onclick = () => zoom(fs + .1); $('zR').onclick = () => zoom(1); zoom(fs);
$('bMap').onclick = guard(() => S && showMap(!mapOn));
$('bStudy').onclick = guard(async () => { if (!S) return; if (!study.on) return study.show(true); await study.show(false); if (cur) open(cur.l); else { views(); $('ttl').textContent = ''; document.body.classList.remove('open'); } });
$('bCase').onclick = guard(async () => { if (!S) return; if (!cases.on) return cases.show(true); await cases.show(false); if (cur) open(cur.l); else { views(); $('ttl').textContent = ''; document.body.classList.remove('open'); } });
$('mq').oninput = () => { if (S) mapSoon(); };
addEventListener('resize', () => mapOn && mapSoon());
$('bBack').onclick = async () => { if (ed) collect(); if (study.on || cases.on) { await (study.on ? study : cases).show(false); views(); if (cur) { crumb(); $('bEdit').hidden = $('bMore').hidden = false; } } document.body.classList.remove('open'); drawList(); };
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (ed) collect(); if (S) S.flush(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && S) { collect(); S.flush(); if (cases.flush) cases.flush(); } });
addEventListener('pagehide', () => { if (S) collect(); });
addEventListener('online', () => { if (S) S.flush(); if (cases.flush) cases.flush(); });

// Mở bài và đưa tới đúng câu, đúng từ.
const block = t => t.replace(/\s+/g, ' ').trim();
let nth = 0, lastT = '';
async function openAt(l, text, pid) {
  if (!cur || cur.l !== l || full()) await open(l, pid);
  if (innerWidth < 821) panel.show(false);
  const k = l + text; nth = k === lastT ? nth + 1 : 0; lastT = k; const root = pid ? (nodesOf(pid) || []).filter(n => n.nodeType === 1) : [...paper.children];
  const B = root.flatMap(n => [n, ...n.querySelectorAll('li,p,td,th,h1,h2,h3,h4,h5,h6,summary')]).filter(e => /^(LI|P|TD|TH|H\d|SUMMARY)$/.test(e.tagName) && !e.querySelector('li,p')), q = bare(block(text)), hit = B.filter(e => pid ? bare(block(e.textContent)).startsWith(q) : wordAt(q).test(bare(block(e.textContent)))) ;
  const e = hit[nth % hit.length] || B.concat(root).find(x => bare(block(x.textContent)).includes(q)); if (!e) { if (pid) { const n = nodesOf(pid); if (n) jump(n.find(x => x.nodeType === 1)); } return; }
  for (let d = e.closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
  e.scrollIntoView({ block: 'center' }); if (CSS.highlights) { if (pid) { const r = new Range(); r.selectNodeContents(e); CSS.highlights.set('hit', new Highlight(r)); } else mark([e], [q]); }
}
const picked = () => { const s = getSelection(); return s && !s.isCollapsed && s.rangeCount && paper.contains(s.anchorNode) && paper.contains(s.focusNode) ? String(s).trim() : ''; };
// Phần đang bôi đen, giữ nguyên bảng, hình, sơ đồ, công thức, chỉ số, màu. Bôi một phần bảng thì kèm hàng đầu và cột đầu, để không số nào mất chủ
const pickedHtml = () => {
  if (!picked()) return ''; const R = getSelection().getRangeAt(0).cloneRange(), up = n => n.nodeType === 1 ? n : n.parentElement, TB = x => { let t = x.closest('table'), k; while (t && paper.contains(k = t.parentElement.closest('table'))) t = k; return t && paper.contains(t) ? t : null; };
  const a = up(R.startContainer).closest('div.dg,span.math'), z = up(R.endContainer).closest('div.dg,span.math'); if (a && paper.contains(a)) R.setStartBefore(a); if (z && paper.contains(z)) R.setEndAfter(z);
  const hit = x => { if (!R.intersectsNode(x)) return false; const q = document.createRange(); q.selectNodeContents(x); if (q.compareBoundaryPoints(Range.START_TO_START, R) < 0) q.setStart(R.startContainer, R.startOffset); if (q.compareBoundaryPoints(Range.END_TO_END, R) > 0) q.setEnd(R.endContainer, R.endOffset); return !!String(q).trim() || !!q.cloneContents().querySelector('img,.dg'); };
  const cut = t => { const c = t.cloneNode(true); if ([...t.querySelectorAll('td,th')].some(x => x.rowSpan > 1 || x.colSpan > 1)) return c; const H = [...t.rows].map(r => [...r.cells].map(hit)), rs = H.flatMap((r, i) => r.some(Boolean) ? [i] : []); if (!rs.length) return null; const r0 = rs[0], r1 = rs[rs.length - 1], cs = H[r0].flatMap((v, i) => v ? [i] : []);
    [...c.rows].forEach((r, i) => { if (i && (i < r0 || i > r1)) r.remove(); else if (r0 === r1 && r0) [...r.cells].forEach((x, j) => { if (j && (j < cs[0] || j > cs[cs.length - 1])) x.remove(); }); }); if (r0 === r1 && r0 && cs[cs.length - 1] === 0) return t.rows.length ? (() => { const w = t.cloneNode(true); [...w.rows].forEach((r, i) => { if (i && i !== r0) r.remove(); }); return w; })() : c; return c; };
  const box = el('div'), C = up(R.commonAncestorContainer), T = TB(C);
  if (T) { const c = cut(T); if (c) box.append(c); } else {
    const L = [...paper.querySelectorAll('table')].filter(t => TB(t) === t && R.intersectsNode(t)); L.forEach((t, i) => t.dataset.kt = i); let f = R.cloneContents(); L.forEach(t => t.removeAttribute('data-kt'));
    f.querySelectorAll('table[data-kt]').forEach(t => { const c = cut(L[t.dataset.kt]); c ? t.replaceWith(c) : t.remove(); });
    let n = C; while (n !== paper && /^(B|STRONG|I|EM|U|S|MARK|SPAN|SUB|SUP|CODE)$/.test(n.tagName)) { const w = n.cloneNode(false); w.append(f); f = w; n = n.parentElement; } if (/^[UO]L$/.test(n.tagName)) { const w = n.cloneNode(false); w.append(f); f = w; } box.append(f);
  }
  plainMath(box); box.querySelectorAll('.dgb,summary:empty').forEach(x => x.remove()); box.querySelectorAll('h1,h2,h3,h4,h5,h6,summary').forEach(h => { const p = el('p'), s = el('b'); s.append(...h.childNodes); p.append(s); h.replaceWith(p); }); box.querySelectorAll('details').forEach(d => d.replaceWith(...d.childNodes)); box.querySelectorAll('[data-p],[id]').forEach(x => { x.removeAttribute('data-p'); x.removeAttribute('id'); });
  box.querySelectorAll('p,li,ul,ol').forEach(x => { if (!x.textContent.trim() && !x.querySelector('img,.dg,table')) x.remove(); }); return clean(box.innerHTML).trim();
};
const pickedPid = () => { const s = getSelection(); if (!s || !s.anchorNode || !paper.contains(s.anchorNode)) return ''; let n = s.anchorNode; while (n.parentNode !== paper) n = n.parentNode; while (n && !(isH(n) && n.dataset.p)) n = n.previousSibling; return n ? n.dataset.p : cur.intro || ''; };
const api = { views, el, $, dialog, guard, clean, mem, say, esc: esc2, S: () => S, cur: () => cur, ed: () => ed, full: () => full(), open, openAt, picked, pickedHtml, pickedPid, vis: drawMath, unvis: plainMath, putImage: b => putImage(b), editMark, wordOf: l => wordOf(l), fname, rows: l => allRows(lessons().filter(x => !l || x.id === l)), lessonText: l => bare(S.lessonParts(l).map(p => textOf(p).text).join(' ')), panel: () => panel,
  async leave() { if (ed) await stopEdit(); if (mapOn) await showMap(false, true); if (cases.on) await cases.show(false); if (cur) pos.set(cur.l, $('scroll').scrollTop); $('foot').hidden = true; queueMicrotask(views); drawTabs(); drawList(); } };
cases = { on: false, due: () => 0, cuaBai: () => [], khoiOn: () => null }; study = makeStudy(api); api.study = study; api.meta = () => { if (S && cur && !full()) meta(); }; panel = makePanel(api); bkup = makeBackup(api);
Object.assign(api, { lessons, addLesson, drawList, status: () => status(), stopEdit: async () => { if (ed) await stopEdit(); }, repaint() { if (cur && !ed && !full()) { const y = $('scroll').scrollTop; paint(); $('scroll').scrollTop = y; } drawList(); }, topPid() { const y = $('scroll').getBoundingClientRect().top + 60; let r = cur && cur.intro || ''; for (const e of paper.children) { if (isH(e) && e.dataset.p) { if (e.getBoundingClientRect().top > y) return r || e.dataset.p; r = e.dataset.p; } } return r; } });
cases = api.cases = makeCases(api); tools = makeTools(api); api.tools = tools; api.gen = makeGen(api);

function status() {
  const s = $('stat'), n = S.pend.size + S.out.size; s.className = '';
  if (S.dead || n && S.err) { s.className = 'bad'; s.textContent = S.draftBad ? 'Chưa lưu được, đừng đóng app' : S.err === 'quota_exceeded' ? 'iPad hết chỗ trống, bài chưa lưu được' : S.err === 'invalid_argument' ? 'Có đề mục quá dài, hãy tách nhỏ' : S.dead ? 'Mất kết nối kho, hãy mở lại app' : 'Chưa ghi được, đang thử lại'; }
  else s.textContent = n || S.busy ? 'Đang lưu…' : S.live ? (cur ? 'Đã lưu' : '') : 'Đang tải…';
}
function icon() { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#0b4a5a'; x.beginPath(); x.roundRect(8, 8, 240, 240, 54); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(128, 78); x.quadraticCurveTo(86, 52, 44, 66); x.lineTo(44, 186); x.quadraticCurveTo(86, 172, 128, 198); x.quadraticCurveTo(170, 172, 212, 186); x.lineTo(212, 66); x.quadraticCurveTo(170, 52, 128, 78); x.fill(); x.fillStyle = '#ff8a76'; x.fillRect(122, 80, 12, 116); return c.toDataURL('image/png'); }
(async () => {
  const use = n => window.claude ? claude.use(n).catch(() => null) : null;
  db = await use('db');
  if (!db) { $('list').replaceChildren(el('p', { textContent: 'Chưa mở được kho bài trên máy này.' })); return; }
  S = app.S = new Store({ db, ls: store || { length: 0, key() {}, getItem() {}, setItem() { throw 0; }, removeItem() {} }, dev: DEV, emit(t, v) {
    if (t === 'parts') { clearTimeout(v.first && lateTimer); remote(v.changed); if (v.changed.length || v.first) drawList(); if (v.changed.length) { panel.underline(); if (panel.tab === 'marks') panel.draw(); } if (v.first) study.badge(); restore(); }
    else if (t === 'lessons') { drawList(); restore(); if (cur && !full() && S.lessons.get(cur.l)) { crumb(); meta(); } if (S.live) drawTabs(); }
    else if (t === 'links') { if (mapOn) mapSoon(); }
    else if (t === 'notes') { if (!panel.busy) panel.draw(); panel.underline(); }
    else if (t === 'cards' || t === 'srs') { study.badge(); if (study.on && !study.running) study.draw(); if (panel.tab === 'cards' && !study.busy) panel.draw(); }
    else if (t === 'conflicts') { warn(); drawList(); }
    else if (t === 'saved') { facts(); const s = state.get(v.pid); if (s) s.rev = v.rev; }
    status();
  } });
  let tried = false; const restore = () => { const l = mem('last'); if (!tried && S.live && S.lessons.size) { tried = true; if (l && S.lessons.get(l) && !S.lessons.get(l).del && innerWidth > 820 && !cur) open(l); } };
  lateTimer = setTimeout(() => { if (!S.live) { $('stat').className = 'bad'; $('stat').textContent = 'Chưa tới được kho, bài có thể chưa mới nhất'; } }, 10000);
  S.start(); status(); drawList(); cases.mo(db);
  assets = await use('assets'); downloads = await use('downloads'); desktop = await use('desktop'); cases.kho = { assets, downloads };
  bkup.init(desktop);
  if (desktop && desktop.app) desktop.app.dock.setIcon(icon()).catch(() => {});
})();
window.__sbh = { pickedHtml, cases, tools, panel, study, bkup, openAt, app, startEdit, stopEdit, collect, showMap, get G() { return G; }, tap, go, get ed() { return ed; }, get cur() { return cur; }, open, wordOf, addLesson };
}
