// @file panel.js
"use strict";
// Khung bên phải: chú thích của bài, lọc theo dấu, câu hỏi ôn tập.
const MARKS = [['★', 'Trọng tâm thi'], ['†', 'Lời thầy giảng'], ['◆', 'Thực tế tại bệnh viện'], ['○', 'Bổ sung, chưa kiểm'], ['●', 'Bổ sung hoặc sửa theo sách'], ['⊕', 'Thêm mới'], ['⁇', 'Cần kiểm tra']];
const MKS = MARKS.map(m => m[0]).join('');
const KINDS = ['Thuật ngữ', 'Hội chứng', 'Dấu hiệu', 'Bệnh', 'Hiện tượng', 'Hiệu ứng', 'Phản xạ', 'Thuốc', 'Xét nghiệm', 'Khác'];
// Ô soạn nhỏ: đậm, nghiêng, gạch đầu dòng, hình.
function richBox(A, html, hint, extra) {
  const { el, clean } = A, b = el('div', { className: 'rb0', contentEditable: 'true', innerHTML: clean(html || '') }); b.dataset.hint = hint || ''; const ve = () => { A.vis(b); b.querySelectorAll('span.math').forEach(x => { x.contentEditable = 'false'; }); }; ve(); if (b.querySelector('.dg')) requestAnimationFrame(ve); const doc = () => { if (!b.querySelector('.dg,.math')) return b.innerHTML; const c = b.cloneNode(true); A.unvis(c); c.querySelectorAll('span.math').forEach(x => x.removeAttribute('contenteditable')); return c.innerHTML; }; b.setAttribute('role', 'textbox'); b.setAttribute('aria-label', hint || 'Nội dung');
  const k = (t, tip, f) => { const x = el('button', { type: 'button', innerHTML: t, title: tip, ariaLabel: tip }); x.onmousedown = e => e.preventDefault(); x.onclick = () => { b.focus(); f(); b.dispatchEvent(new Event('input')); }; return x; };
  const bar = el('div', { className: 'rbt' }, k('<b>B</b>', 'Đậm', () => document.execCommand('bold')), k('<i>I</i>', 'Nghiêng', () => document.execCommand('italic')), k('x₂', 'Chỉ số dưới', () => document.execCommand('subscript')), k('x²', 'Chỉ số trên', () => document.execCommand('superscript')), k('• –', 'Gạch đầu dòng', () => document.execCommand('insertUnorderedList')), k('Hình', 'Thêm hình', () => {
    const f = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif' }); f.onchange = A.guard(async () => { if (f.files[0]) { const u = await A.putImage(f.files[0]); b.append(el('img', { src: u, alt: '' })); b.dispatchEvent(new Event('input')); } }); f.click();
  }), ...(extra ? [k(extra[0], extra[1], () => extra[2](b))] : []));
  b.addEventListener('paste', e => { const d = e.clipboardData, im = [...d.files].find(f => /^image\//.test(f.type)); e.preventDefault(); if (im) { A.guard(async () => { b.append(el('img', { src: await A.putImage(im), alt: '' })); b.dispatchEvent(new Event('input')); })(); return; } document.execCommand('insertText', false, d.getData('text/plain')); });
  return { el: el('div', { className: 'rbx' }, bar, b), get html() { return clean(doc()).replace(/^(<br>|\s)+$/, ''); }, box: b };
}
const plainOf = h => { const d = new DOMParser().parseFromString(String(h || '').replace(/<\/(p|div|li|h\d)>|<br>/g, ' $&'), 'text/html'); return d.body.textContent.replace(/\s+/g, ' ').trim(); };

function makePanel(A) {
  const { el, $ } = A, box = $('side2'), S = () => A.S();
  let tab = 'notes', form = null, mk = null, wideM = false, find = '', on = false, terms = [];
  const L = () => A.cur() && A.cur().l;
  const notesOf = l => [...S().notes].filter(([, n]) => n.l === l && !n.del).map(([id, n]) => ({ id, ...n })).sort((a, b) => a.term.localeCompare(b.term, 'vi', { sensitivity: 'base' }));
  const show = (v, t) => { on = v; if (t) tab = t; A.mem('pan', v ? '1' : ''); $('bPan').classList.toggle('on', v); draw(); };
  $('bPan').onclick = () => { if (S()) show(!on); }; if (A.mem('pan') && innerWidth > 1100) on = true;
  // ---- chú thích
  function noteForm(n) {
    form = { n, draw() {
      const t = el('input', { value: n.term || '', placeholder: 'Tên, ví dụ: hội chứng Horner', id: 'ntT' }), hint = el('p', { className: 'hint' }), kb = el('div', { className: 'chips' }); let kind = n.kind || 'Thuật ngữ';
      const kd = () => kb.replaceChildren(...KINDS.map(k => el('button', { type: 'button', className: k === kind ? 'on' : '', textContent: k, onclick: () => { kind = n.kind = k; kd(); } }))); kd();
      const r = richBox(A, n.h, 'Bạn tự viết: là gì, vì sao, gặp khi nào'), save = () => { n.term = t.value; n.h = r.html; A.mem('form', JSON.stringify({ k: 'note', n })); };
      const dup = () => { const q = bare(t.value.trim()), o = q.length > 2 && [...S().notes].find(([id, x]) => id !== n.id && !x.del && bare(x.term) === q); hint.replaceChildren(...(o ? [`Đã có chú thích này ở bài "${(S().lessons.get(o[1].l) || {}).title || ''}". `, el('button', { className: 'lk', textContent: 'Chép lại nội dung', onclick: () => { r.box.innerHTML = A.clean(o[1].h || ''); save(); } })] : [])); };
      t.oninput = () => { save(); dup(); }; r.box.oninput = save; dup();
      return el('div', { className: 'fm' }, el('h3', { textContent: n.id ? 'Sửa chú thích' : 'Chú thích mới' }), t, hint, kb, r.el, el('div', { className: 'act' }, el('button', { className: 'main', textContent: 'Lưu', onclick: () => {
        save(); if (!n.term.trim()) { t.focus(); hint.textContent = 'Bạn chưa ghi tên.'; return; }
        const id = n.id || 'n' + rid(); S().put('notes/' + id, { l: n.l, pid: n.pid || '', term: n.term.trim().replace(/\s+/g, ' '), kind, h: n.h, made: n.made || Date.now(), del: false }); form = null; A.mem('form', ''); draw(); underline();
      } }), el('button', { textContent: 'Hủy', onclick: () => { form = null; A.mem('form', ''); draw(); } })));
    } };
    show(true, 'notes'); const f = $('side2').querySelector('#ntT'); if (f && !n.term) f.focus();
  }
  function drawNotes() {
    const l = L(), all = notesOf(l), q = bare(find), N = all.filter(n => !q || bare(n.term + ' ' + n.kind).includes(q)), txt = A.lessonText(l);
    const out = [el('button', { className: 'add', textContent: '+ Thêm chú thích', onclick: () => noteForm({ l, ...A.picked() && { term: A.picked().slice(0, 80), pid: A.pickedPid() } }) })];
    if (all.length > 7) { const i = el('input', { value: find, placeholder: 'Lọc chú thích', id: 'ntF' }); i.oninput = () => { find = i.value; draw(); const j = $('ntF'); j.focus(); j.setSelectionRange(find.length, find.length); }; out.push(i); }
    if (!all.length) out.push(el('p', { className: 'hint', textContent: 'Nơi ghi những điều phải tìm hiểu thêm mới học được bài: thuật ngữ, hội chứng, dấu hiệu, hiệu ứng… Bôi đen một từ trong bài rồi bấm Chú thích để thêm nhanh.' }));
    N.forEach(n => {
      const c = (txt.match(wordAt(bare(n.term))) || []).length, d = el('div', { className: 'bd' }); d.innerHTML = A.clean(n.h || '');
      out.push(el('div', { className: 'nt', id: 'nt-' + n.id }, el('div', { className: 'hd' }, el('b', { textContent: n.term }), el('small', { textContent: n.kind + (n.copy ? ', bản sửa ở máy kia' : '') })), d, el('div', { className: 'ft' }, ...(c ? [el('button', { className: 'lk', textContent: `${c} chỗ trong bài`, onclick: () => A.openAt(l, n.term) })] : []), el('button', { className: 'lk', textContent: 'Sửa', onclick: () => noteForm({ ...n }) }), el('button', { className: 'lk', textContent: 'Tạo câu hỏi', onclick: () => A.study.newCard({ l, t: 'short', q: `<b>${A.esc(n.term)}</b> là gì?`, a: n.h }) }), el('button', { className: 'lk', textContent: 'Xóa', onclick: A.guard(async () => { if (await A.dialog('Xóa chú thích?', el('p', { textContent: n.term }), [['Xóa', 1, 1], ['Hủy', null]])) { const { id, ...v } = n; S().put('notes/' + id, { ...v, del: true }); underline(); } }) }))));
    });
    return out;
  }
  // ---- lọc theo dấu
  function marked(rows) {
    const out = [];
    for (const r of rows) {
      if (!new RegExp('[' + MKS + ']').test(r.h)) continue;
      const b = new DOMParser().parseFromString(A.clean(r.h), 'text/html').body, seen = new Set();
      b.querySelectorAll('li,p,td,th,h1,h2,h3,h4,h5,h6,summary').forEach(e => {
        const own = [...e.childNodes].filter(n => !(n.nodeType === 1 && /^(UL|OL|P|TABLE)$/.test(n.tagName))).map(n => n.nodeType === 1 && n.tagName === 'BR' ? ' ' : n.textContent).join('').replace(/\s+/g, ' ').trim(), m = [...own].filter(c => MKS.includes(c)); if (!m.length) return;
        // Bỏ bảng chú giải ký hiệu ở đầu bài.
        const li = e.closest('li'), sib = li && [...li.parentNode.children].map(x => x.textContent.trim()[0]).filter(c => MKS.includes(c)); if (sib && new Set(sib).size >= 3) return;
        const co = e.closest('.co'), whole = co && /^★/.test(own) ? co : e; if (seen.has(whole)) return; seen.add(whole);
        const note = [...e.querySelectorAll('.mk')].map(x => x.dataset.d).filter(Boolean), t = whole === co ? [...co.querySelectorAll('p,li')].map(x => x.innerText || x.textContent).join('\n').replace(/^★[^\n]*(NỘI DUNG THƯỜNG RA THI)\s*/, '').trim() || own : own;
        out.push({ r, m: [...new Set(m)], t, own, note, th: e.tagName });
      });
    }
    return out;
  }
  function drawMarks() {
    const l = L(), all = marked(A.rows(wideM ? null : l)), cnt = c => all.filter(x => x.m.includes(c)).length, out = [];
    out.push(el('div', { className: 'chips' }, el('button', { className: wideM ? '' : 'on', textContent: 'Bài này', onclick: () => { wideM = false; draw(); } }), el('button', { className: wideM ? 'on' : '', textContent: 'Tất cả bài', onclick: () => { wideM = true; draw(); } })));
    out.push(el('div', { className: 'mks' }, ...MARKS.map(([c, t]) => el('button', { className: mk === c ? 'on' : '', disabled: !cnt(c), onclick: () => { mk = mk === c ? null : c; draw(); } }, el('b', { textContent: c }), t, el('span', { textContent: cnt(c) })))));
    if (mk) { let up = ''; all.filter(x => x.m.includes(mk)).forEach(x => {
      const h = (wideM ? S().lessons.get(x.r.l).title + ' › ' : '') + x.r.head; if (h !== up) { up = h; out.push(el('h4', { textContent: h })); }
      out.push(el('button', { className: 'mi2', onclick: () => A.openAt(x.r.l, x.own.slice(0, 60), x.r.pid) }, x.t.length > 420 ? x.t.slice(0, 420) + '…' : x.t, ...(x.note.length ? [el('small', { textContent: x.note.join('; ') })] : [])));
    }); } else out.push(el('p', { className: 'hint', textContent: 'Bấm một dấu để chỉ xem các ý mang dấu đó, bấm vào ý để tới đúng chỗ trong bài. Khi soạn, nút ★ Dấu trên thanh công cụ dùng để chèn.' }));
    return out;
  }
  // ---- vẽ khung
  function draw() {
    if (!S()) return; const l = L(), v = on && l && !A.full(); box.hidden = !v; $('mid').classList.toggle('two', !!v); if (!v) return;
    const nN = notesOf(l).length, nC = A.study.cardsOf(l).length, y = box.scrollTop;
    const tabs = el('div', { className: 'pt' }, ...[['notes', 'Chú thích', nN], ['marks', 'Dấu', 0], ['cards', 'Câu hỏi', nC]].map(([k, t, n]) => { const b = el('button', { textContent: t + (n ? ` ${n}` : ''), className: k === tab ? 'on' : '', onclick: () => { if (tab !== k) { form = tab === 'notes' && form ? form : null; } tab = k; draw(); box.scrollTop = 0; } }); b.setAttribute('aria-pressed', k === tab); return b; }), el('button', { className: 'cx', textContent: '×', ariaLabel: 'Đóng khung', onclick: () => show(false) }));
    const body = el('div', { className: 'pb' }, ...(tab === 'notes' ? (form && form.n.l === l ? [form.draw()] : drawNotes()) : tab === 'marks' ? drawMarks() : A.study.panel(l)));
    box.replaceChildren(tabs, body); box.scrollTop = y;
  }
  // ---- gạch chân thuật ngữ có chú thích, bấm để xem
  function underline() {
    terms = []; if (!('highlights' in CSS)) return; CSS.highlights.delete('term'); const l = L(); if (!l || A.ed()) return;
    const N = notesOf(l).filter(n => n.term.length > 1).sort((a, b) => b.term.length - a.term.length); if (!N.length) return;
    const w = document.createTreeWalker($('paper'), 4), P = N.map(n => [n, wordAt(bare(n.term))]); let t;
    while (t = w.nextNode()) { const s = bare(t.data); if (s.length !== t.data.length || t.parentElement.closest('.math')) continue; const used = []; for (const [n, re] of P) for (const m of s.matchAll(re)) { const a = m.index, z = a + m[0].length; if (/[\p{L}\p{N}]/u.test(s[z] || '') || used.some(u => a < u[1] && z > u[0])) continue; used.push([a, z]); const r = new Range(); r.setStart(t, a); r.setEnd(t, z); terms.push([r, n]); } }
    if (terms.length) CSS.highlights.set('term', new Highlight(...terms.map(x => x[0])));
  }
  const tip = $('tip'), hide = () => { tip.hidden = true; };
  const place = r => { tip.hidden = false; const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px'; tip.style.top = (r.bottom + h + 12 > innerHeight ? Math.max(8, r.top - h - 8) : r.bottom + 6) + 'px'; };
  $('paper').addEventListener('click', e => {
    hide(); const m = e.target.closest && e.target.closest('.mk');
    if (m) { const k = MARKS.find(x => x[0] === m.textContent.trim()); tip.replaceChildren(el('b', { textContent: m.textContent + ' ' + (k ? k[1] : '') }), el('div', { textContent: m.dataset.d || '' }), ...(A.ed() ? [el('button', { className: 'lk', textContent: 'Sửa ghi chú của dấu', onclick: () => { hide(); A.editMark(m); } })] : [])); place(m.getBoundingClientRect()); return; }
    if (A.ed() || !terms.length || String(getSelection())) return;
    const hit = terms.find(([r]) => [...r.getClientRects()].some(q => e.clientX >= q.left - 2 && e.clientX <= q.right + 2 && e.clientY >= q.top - 2 && e.clientY <= q.bottom + 2)); if (!hit) return;
    const n = hit[1], d = el('div'); d.innerHTML = A.clean(n.h || '<i>Chưa có nội dung.</i>'); tip.replaceChildren(el('b', { textContent: n.term }), el('small', { textContent: n.kind }), d, el('button', { className: 'lk', textContent: 'Sửa', onclick: () => { hide(); noteForm({ ...n }); } })); place(hit[0].getBoundingClientRect());
  });
  document.addEventListener('mousedown', e => { if (!tip.contains(e.target)) hide(); }); $('scroll').addEventListener('scroll', hide, { passive: true });
  // ---- thanh nhỏ khi bôi đen chữ trong bài
  const sb = $('selbar'); let st; sb.onmousedown = e => e.preventDefault();
  sb.append(el('button', { textContent: 'Chú thích', onclick: () => { const t = A.picked(), pid = A.pickedPid(); sb.hidden = true; noteForm({ l: L(), term: t.slice(0, 80), pid }); } }));
  document.addEventListener('selectionchange', () => { clearTimeout(st); st = setTimeout(() => {
    const t = S() && L() && !A.full() && A.picked(); if (!t) { sb.hidden = true; return; }
    const r = getSelection().getRangeAt(0).getBoundingClientRect(); sb.hidden = false; if (innerWidth > 820) { sb.style.left = Math.max(8, Math.min(r.left + r.width / 2 - sb.offsetWidth / 2, innerWidth - sb.offsetWidth - 8)) + 'px'; sb.style.top = (r.top > 190 ? r.top - sb.offsetHeight - 8 : r.bottom + 8) + 'px'; }
  }, 250); });
  const restore = () => { try { const f = JSON.parse(A.mem('form') || 'null'); if (f && f.k === 'note' && f.n.l === L() && !form) noteForm(f.n); } catch (e) {} };
  return { draw, show, underline, noteForm, notesOf, restore, get tab() { return tab; }, get busy() { return !!form && tab === 'notes'; } };
}
