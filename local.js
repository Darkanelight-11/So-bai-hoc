// @file local.js
"use strict";
// Lớp lưu trữ cho bản iPad: mọi bài, hình nằm trong IndexedDB của máy. Thay cho kho trên mạng của bản gốc.
(() => {
const NAME = 'so-bai-hoc-ipad', VER = 1, day = 864e5;
const $e = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const memo = (k, v) => { try { if (v === undefined) return localStorage.getItem('sbl:' + k); localStorage.setItem('sbl:' + k, v); } catch (e) { return null; } };
const ios = typeof navigator.standalone === 'boolean' && navigator.maxTouchPoints > 0, inApp = !ios || navigator.standalone || matchMedia('(display-mode:standalone)').matches;

// ---------- kho
let DB; const all = new Map(), subs = [], ch = 'BroadcastChannel' in window ? new BroadcastChannel(NAME) : null;
const fail = e => { const n = (e && e.name) || ''; return { code: /Quota/i.test(n) ? 'quota_exceeded' : 'unavailable', message: /Quota/i.test(n) ? 'iPad hết chỗ trống. Hãy xóa bớt ảnh hoặc app khác rồi thử lại.' : 'Chưa ghi được vào bộ nhớ iPad, hãy thử lại.' }; };
const openDb = () => new Promise((ok, no) => { const r = indexedDB.open(NAME, VER); r.onupgradeneeded = () => { for (const s of ['docs', 'assets']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); }; r.onsuccess = () => { DB = r.result; DB.onclose = () => { DB = null; }; DB.onversionchange = () => { DB.close(); DB = null; }; ok(DB); }; r.onerror = () => no(fail(r.error)); r.onblocked = () => no(fail()); });
const tx = async (stores, mode, f) => {
  for (let k = 0; ; k++) { if (!DB) await openDb(); try { return await new Promise((ok, no) => { const t = DB.transaction(stores, mode, mode === 'readwrite' ? { durability: 'strict' } : undefined); let v; t.oncomplete = () => ok(v && 'result' in v ? v.result : v); t.onerror = () => {}; t.onabort = () => no(fail(t.error)); v = f(t); }); } catch (e) { if (k || (e && e.code)) throw e.code ? e : fail(e); DB = null; } }
};
const mk = (id, v) => ({ id, exists: !!v, data: () => v || undefined, metadata: { fromCache: false, hasPendingWrites: false } });
const idOf = p => p.slice(p.indexOf('/') + 1), colOf = p => p.slice(0, p.indexOf('/'));
function tell(changes) {
  for (const s of subs) { const c = changes.filter(x => colOf(x.p) === s.c); if (c.length) queueMicrotask(() => fire(s, c)); }
}
function fire(s, c) { const docs = [...all].filter(([p]) => colOf(p) === s.c).map(([p, v]) => mk(idOf(p), v)); s.cb({ docs, size: docs.length, metadata: { fromCache: false }, docChanges: () => c.map(x => ({ type: x.type, doc: mk(idOf(x.p), x.v) })) }); }
function apply(list, far) {
  const c = list.map(([p, v]) => { const had = all.has(p); if (v) all.set(p, v); else all.delete(p); return { p, v, type: v ? had ? 'modified' : 'added' : 'removed' }; });
  if (!far) { memo('w', Date.now()); if (ch) ch.postMessage(list); } tell(c);
}
if (ch) ch.onmessage = e => apply(e.data, true);
const copy = v => JSON.parse(JSON.stringify(v));
const write = async (p, v) => { v = v && copy(v); await tx(['docs'], 'readwrite', t => { v ? t.objectStore('docs').put(v, p) : t.objectStore('docs').delete(p); }); apply([[p, v]]); };
const OPS = { '==': (a, b) => a === b, '!=': (a, b) => a !== b, '<': (a, b) => a < b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '>=': (a, b) => a >= b };
const db = {
  doc: p => ({ get: async () => mk(idOf(p), await tx(['docs'], 'readonly', t => t.objectStore('docs').get(p))), set: v => write(p, v), delete: () => write(p, null),
    update: async v => { const o = await tx(['docs'], 'readonly', t => t.objectStore('docs').get(p)); if (!o) throw { code: 'not_found', message: 'Không tìm thấy mục cần sửa.' }; return write(p, { ...o, ...v }); } }),
  collection: c => { const W = []; let o = null, n = Infinity; const q = { where(f, op, v) { W.push([f, OPS[op], v]); return q; }, orderBy(f, d) { o = [f, d === 'desc' ? -1 : 1]; return q; }, limit(x) { n = x; return q; },
    get: async () => { let r = [...all].filter(([p, v]) => colOf(p) === c && W.every(([f, g, x]) => g(v[f], x))); if (o) r.sort((a, b) => ((a[1][o[0]] || 0) - (b[1][o[0]] || 0)) * o[1]); r = r.slice(0, n).map(([p, v]) => mk(idOf(p), v)); return { docs: r, size: r.length }; },
    onSnapshot(cb) { const s = { c, cb }; subs.push(s); setTimeout(() => fire(s, [...all].filter(([p]) => colOf(p) === c).map(([p, v]) => ({ p, v, type: 'added' }))), 0); return () => subs.splice(subs.indexOf(s), 1); } }; return q; }
};
const load = () => tx(['docs'], 'readonly', t => { const s = t.objectStore('docs'), out = { result: null }, k = s.getAllKeys(), v = s.getAll(); v.onsuccess = () => { k.result.forEach((p, i) => all.set(p, v.result[i])); }; return out; });
const assets = { upload: async b => { const id = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''), d = await b.arrayBuffer(); await tx(['assets'], 'readwrite', t => { t.objectStore('assets').put({ d, t: b.type || 'image/png' }, id); }); memo('w', Date.now()); return { id, url: '/_blob/' + id }; }, delete: id => tx(['assets'], 'readwrite', t => { t.objectStore('assets').delete(id); }) };

// ---------- hộp thoại riêng của lớp này
let box; const ask = (title, body, acts, must) => new Promise(done => {
  if (!box) document.body.append(box = $e('dialog', { id: 'ldlg' })); if (box.open) box.close();
  const bar = $e('div', { className: 'act' }), end = v => { box.close(); done(v); };
  for (const [t, v, main] of acts) { const b = $e('button', { textContent: t, className: main ? 'main' : '' }); b.onclick = async () => { if (typeof v !== 'function') return end(v); b.disabled = true; try { const r = await v(); if (r !== undefined) return end(r); } catch (e) { note.textContent = (e && e.message) || 'Chưa làm được, hãy thử lại.'; } b.disabled = false; }; bar.append(b); }
  const note = $e('p', { className: 'lnote' }); note.setAttribute('role', 'status');
  box.replaceChildren($e('h3', { textContent: title }), ...body.map(x => typeof x === 'string' ? $e('p', { textContent: x }) : x), note, bar);
  box.oncancel = e => { if (must) e.preventDefault(); else done(null); }; box.showModal();
});
// iPad chỉ mở bảng lưu ngay sau một cú chạm, nên chuẩn bị file xong mới hiện nút.
const share = async f => {
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e && e.name === 'AbortError') return undefined; if (!e || e.name !== 'NotAllowedError') throw new Error('iPad chưa mở được bảng lưu, hãy bấm lại.'); throw new Error('Hãy bấm lại một lần nữa.'); } }
  const a = $e('a', { href: URL.createObjectURL(f), download: f.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); return true;
};
const HOW = 'Trong bảng hiện ra, chọn Lưu vào Tệp, chọn thư mục, rồi bấm Lưu.';
const downloads = { save: async ({ filename, data }) => { const f = new File([data], filename, { type: data.type || 'application/octet-stream' }), r = await ask('File đã sẵn sàng', [filename, HOW], [['Chọn chỗ lưu', () => share(f), 1], ['Hủy', null]]); if (!r) throw { code: 'declined' }; return { status: 'saved' }; } };

// ---------- bản sao
const COLS = ['lessons', 'parts', 'hist', 'conflicts', 'links', 'notes', 'cards', 'srs', 'cases', 'mau', 'cai'], zipLib = () => lib(CDN + 'jszip@3.10.1/dist/jszip.min.js'), live = () => [...all].filter(([p, v]) => p.startsWith('lessons/') && !v.del).length, liveC = () => [...all].filter(([p, v]) => p.startsWith('cases/') && !v.xoa).length;
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg' };
async function pack() {
  if (window.__sbh) { __sbh.collect(); const S = __sbh.app.S; if (__sbh.cases.flush) await __sbh.cases.flush(); if (__sbh.cases.pend) throw new Error('Còn bệnh án chưa lưu xong. Hãy đợi vài giây rồi thử lại.'); for (let k = 0; k < 40 && S && (S.pend.size || S.out.size || S.busy); k++) { S.flush(); await new Promise(r => setTimeout(r, 100)); } if (S && (S.pend.size || S.out.size)) throw new Error('Còn chữ chưa lưu xong trong app. Hãy đợi vài giây rồi thử lại.'); }
  const t = Date.now(); await zipLib(); const z = new JSZip(), A = {}; let keys, vals;
  await tx(['assets'], 'readonly', x => { const s = x.objectStore('assets'), k = s.getAllKeys(), v = s.getAll(); v.onsuccess = () => { keys = k.result; vals = v.result; }; });
  keys.forEach((k, i) => { const f = 'hinh/' + k + '.' + (EXT[vals[i].t] || 'bin'); A[k] = { f, t: vals[i].t, n: vals[i].d.byteLength }; z.file(f, vals[i].d, { compression: 'STORE' }); });
  z.file('du-lieu.json', JSON.stringify({ app: NAME, v: 1, at: t, docs: Object.fromEntries(all), assets: A }), { compression: 'DEFLATE' });
  const d = new Date(t), p = x => String(x).padStart(2, '0'), b = await z.generateAsync({ type: 'blob', mimeType: 'application/zip' });
  return { t, n: live(), c: liveC(), file: new File([b], `So Bai Hoc - ban sao ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}h${p(d.getMinutes())}.zip`, { type: 'application/zip' }) };
}
const saved = t => { memo('b', t); memo('later', ''); bar(false); };
async function backup() {
  let P; try { const w = ask('Đang chuẩn bị bản sao…', ['Giữ app mở trong lúc này.'], []); P = await pack(); box.close(); void w; } catch (e) { box.close(); return ask('Chưa tạo được bản sao', [(e && e.message) || 'Có lỗi, hãy thử lại.'], [['Đóng', null, 1]]); }
  const mb = P.file.size / 1048576, ok = await ask('Lưu bản sao', [`${P.n} bài${P.c ? `, ${P.c} bệnh án` : ''}, ${mb < 1 ? 'dưới 1' : mb.toFixed(0)} MB. ${HOW}`, 'Nên chọn iCloud Drive: mất iPad vẫn còn bản sao.'], [['Chọn thư mục để lưu', () => share(P.file), 1], ['Hủy', null]]);
  if (ok) { saved(P.t); await ask('Kiểm tra lại', ['Mở app Tệp, xem thư mục vừa chọn đã có file "' + P.file.name + '" chưa. App không tự xem được thư mục đó.'], [['Đã có file', true, 1], ['Không thấy, lưu lại', () => { memo('b', memo('b0') || ''); setTimeout(backup, 50); return true; }]]); if (memo('b') === String(P.t)) memo('b0', P.t); }
  return ok;
}
async function read(file) {
  await zipLib(); let z, j; try { z = await JSZip.loadAsync(await file.arrayBuffer()); j = JSON.parse(await z.file('du-lieu.json').async('string')); } catch (e) { throw new Error('File này không phải bản sao của Sổ Bài Học, hoặc file bị hỏng.'); }
  if (j.app !== NAME || !j.docs) throw new Error('File này không phải bản sao của Sổ Bài Học.'); if (j.v > 1) throw new Error('Bản sao này do bản app mới hơn tạo ra. Hãy mở app khi có mạng để nhận bản mới rồi thử lại.');
  const A = []; for (const [id, a] of Object.entries(j.assets || {})) { const f = /^[0-9a-f]{32}$/.test(id) && z.file(a.f), d = f && await f.async('arraybuffer'); if (!d || d.byteLength !== a.n) throw new Error('Bản sao thiếu hoặc hỏng hình. Hãy thử một bản sao khác.'); A.push([id, { d, t: a.t }]); }
  return { at: j.at, docs: Object.entries(j.docs).filter(([p, v]) => COLS.includes(colOf(p)) && v && typeof v === 'object'), A };
}
// Ghép: mục nào mới hơn thì giữ, phần chữ bị thay vẫn nằm trong Lịch sử phiên bản. Không xóa gì. Tất cả vào cùng một lượt hoặc không gì cả.
async function restore(R) {
  const D = []; let add = 0, up = 0, keep = 0;
  for (const [p, v] of R.docs) { const o = all.get(p); if (!o) { D.push([p, v]); add++; continue; } if (JSON.stringify(o) === JSON.stringify(v)) continue; if (colOf(p) === 'cases') { const nw = (v.sua || 0) > (o.sua || 0), x = nw ? o : v; D.push([p + '-' + (x.sua || 0), { ...x, xoa: true, ten: (x.ten || 'Chưa đặt tên') + ' (bản cũ khi mở bản sao)' }]); if (nw) { D.push([p, v]); up++; } else keep++; continue; } if ((v.at || v.sua || 0) <= (o.at || o.sua || 0)) { keep++; if (colOf(p) === 'parts' && v.h !== o.h) D.push(['hist/' + idOf(p) + '-' + v.rev, { pid: idOf(p), l: v.l, n: v.n, h: v.h, dev: v.dev || '', at: v.at || 0, saved: Date.now() }]); continue; }
    if (colOf(p) === 'parts' && v.h !== o.h) D.push(['hist/' + idOf(p) + '-' + o.rev, { pid: idOf(p), l: o.l, n: o.n, h: o.h, dev: o.dev || '', at: o.at || 0, saved: Date.now() }]); D.push([p, v]); up++; }
  await tx(['docs', 'assets'], 'readwrite', t => { const d = t.objectStore('docs'), a = t.objectStore('assets'); D.forEach(([p, v]) => d.put(v, p)); R.A.forEach(([k, v]) => a.put(v, k)); });
  D.forEach(([p, v]) => all.set(p, v)); memo('w', Date.now()); return { add, up, keep };
}
function openCopy() {
  const f = $e('input', { type: 'file' }); f.style.display = 'none'; document.body.append(f);
  return new Promise(done => { f.oncancel = () => { f.remove(); done(false); }; f.onchange = async () => { const x = f.files[0]; f.remove(); if (!x) return done(false);
    try { ask('Đang đọc bản sao…', [x.name], []); const R = await read(x), L = R.docs.filter(([p, v]) => p.startsWith('lessons/') && !v.del); box.close();
      const go = await ask('Mở bản sao này?', [`Lưu lúc ${new Date(R.at).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })}, có ${L.length} bài, ${R.docs.filter(([p, v]) => p.startsWith('cases/') && !v.xoa).length} bệnh án, ${R.A.length} hình.`, 'Bài và bệnh án đang có trong app không bị xóa. Chỗ nào hai bên khác nhau, app giữ bản sửa sau; bản kia nằm trong Lịch sử phiên bản của bài, hoặc Thùng rác của phần Bệnh án.'], [['Mở bản sao', () => restore(R), 1], ['Hủy', null]]);
      if (!go) return done(false); memo('set', 1); await ask('Đã mở bản sao', [`Thêm ${go.add} mục, cập nhật ${go.up} mục, giữ nguyên ${go.keep} mục vì bản trong app mới hơn.`], [['Xem bài', true, 1]]); location.reload(); done(true);
    } catch (e) { if (box) box.close(); await ask('Chưa mở được', [(e && e.message) || 'Có lỗi, hãy thử lại.'], [['Đóng', null, 1]]); done(false); } }; f.click(); });
}

// ---------- lần đầu, nhắc, bản mới
const WIPE = 'Xóa app khỏi Màn hình chính là mất hết bài chưa có trong bản sao.';
async function first() {
  for (;;) {
    const r = await ask('Bạn muốn giữ bản sao dữ liệu ở thư mục nào?', ['Bài tự lưu trong app khi bạn gõ, không cần mạng. Bản sao là một file để lấy lại bài khi hỏng máy, đổi iPad hoặc lỡ xóa app.', 'App không tự ghi vào thư mục đó. Mỗi tuần, nếu có bài thay đổi, app nhắc bạn lưu bản sao mới.', WIPE], [['Chọn thư mục', 'pick', 1], ['Tôi đã có bản sao, mở lại', 'open'], ['Để sau', 'later']], true);
    if (r === 'open') { if (await openCopy()) return; continue; } if (r === 'pick' && !await backup()) continue;
    if (r === 'later') memo('later', Date.now() + day); memo('set', 1); return;
  }
}
let B; function bar(on) { if (!on) { if (B) B.remove(); B = null; return; } if (B) return; const t = +memo('b'); B = $e('div', { id: 'lbar' }, $e('span', { textContent: t ? `Bản sao gần nhất từ ${new Date(t).toLocaleDateString('vi-VN')}, từ đó bài đã thay đổi.` : 'Chưa có bản sao nào của bài.' }), $e('button', { className: 'main', textContent: 'Lưu bản sao', onclick: backup }), $e('button', { textContent: 'Nhắc lại ngày mai', onclick: () => { memo('later', Date.now() + day); bar(false); } })); B.setAttribute('role', 'status'); document.body.append(B); }
const busy = () => !!(window.__sbh && (__sbh.ed || (__sbh.app.S && (__sbh.app.S.pend.size || __sbh.app.S.out.size)) || __sbh.study.running || __sbh.cases.pend || (__sbh.cases.on && document.querySelector('#chinh :focus')))) || !!document.querySelector('dialog[open],#dgE');
function remind() { const b = +memo('b') || 0, w = +memo('w') || 0, f = +memo('f') || 0; if (!memo('set') || !(live() + liveC()) || w <= b || Date.now() < (+memo('later') || 0) || Date.now() - (b || f) < 7 * day || busy()) return; bar(true); }
async function sw() {
  if (!('serviceWorker' in navigator)) return false; const N = navigator.serviceWorker, had = !!N.controller;
  const reg = await N.register('sw.js'); let gone = false; N.addEventListener('controllerchange', () => { if (had && !gone) { gone = true; location.reload(); } });
  const swap = () => { if (reg.waiting && had && !busy()) reg.waiting.postMessage('go'); }; // chỉ đổi sang bản mới khi không gõ dở
  if (had) swap(); addEventListener('visibilitychange', () => { if (document.hidden) swap(); else { reg.update().catch(() => {}); remind(); } }); reg.addEventListener('updatefound', () => { const w = reg.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && performance.now() < 6000) swap(); }); });
  if (!N.controller) await Promise.race([new Promise(r => N.addEventListener('controllerchange', r, { once: true })), new Promise(r => setTimeout(r, 20000))]); return !!N.controller;
}
const guide = () => { const s = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 6.500L12 3l4 3.500M7 10H5v11h14V10h-2"/></svg>', G = $e('div', { id: 'lgd' }); G.innerHTML = `<div><img src="icon-180.png" width="84" height="84" alt=""><h1>Cài Sổ Bài Học vào iPad</h1><ol><li>Bấm nút Chia sẻ ${s} trên thanh của Safari.</li><li>Chọn <b>Thêm vào Màn hình chính</b>. Nếu chưa thấy, kéo danh sách xuống hoặc bấm Xem thêm.</li><li>Nếu có công tắc <b>Mở dưới dạng ứng dụng web</b>, hãy để bật. Bấm <b>Thêm</b>.</li><li>Mở app từ biểu tượng Sổ Bài Học trên Màn hình chính.</li></ol><p>Phải mở từ biểu tượng, không dùng trong Safari: Safari tự xóa dữ liệu của trang lâu ngày không mở.</p></div>`; document.body.append(G); };

const ready = (async () => {
  if (!inApp) { guide(); return null; }
  const s = await sw().catch(() => false); await openDb(); await load(); if (!memo('f')) memo('f', Date.now());
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  setTimeout(async () => { if (!memo('set')) await first(); remind(); if (!s) await ask('Chưa cài xong', ['App chưa tải đủ để chạy khi mất mạng và hiện hình. Hãy kiểm tra mạng, đóng hẳn app rồi mở lại.'], [['Đóng', null, 1]]); }, 400); setInterval(remind, 36e5);
  return db;
})().catch(e => { console.error(e); document.addEventListener('DOMContentLoaded', () => {}); setTimeout(() => ask('Chưa mở được kho bài', ['Hãy đóng hẳn app rồi mở lại. Đừng xóa app khỏi Màn hình chính, vì xóa là mất bài.'], [['Mở lại', () => location.reload(), 1]]), 300); return null; });
window.claude = { use: async n => { const d = await ready; return !d ? null : n === 'db' ? db : n === 'assets' ? assets : n === 'downloads' ? downloads : null; } };
window.LOCAL = { backup: () => backup(), openCopy, remind, pack, read, about: () => { const b = +memo('b'); return ask('Dữ liệu nằm ở đâu', [`${live()} bài và ${liveC()} bệnh án đang nằm trong bộ nhớ của app trên iPad này. Không có gì trên mạng.`, b ? 'Bản sao gần nhất: ' + new Date(b).toLocaleString('vi-VN') + '.' : 'Chưa có bản sao nào.', WIPE, 'Bản app: ' + (window.APPVER || '')], [['Lưu bản sao', () => { setTimeout(backup, 50); return true; }, 1], ['Đóng', null]]); } };
})();
