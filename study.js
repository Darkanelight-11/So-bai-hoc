// @file study.js
"use strict";
// Câu hỏi ôn tập. Bốn cấp gộp từ thang Bloom sửa đổi; mỗi dạng câu có một vai trò. Lịch ôn: FSRS, thuật toán Anki đang dùng.
const LV = [['Nhớ', 'Gọi lại đúng dữ kiện: tên, số, ngưỡng'], ['Hiểu', 'Giải thích được vì sao, phân biệt được'], ['Áp dụng', 'Dùng kiến thức cho một người bệnh cụ thể'], ['Phân tích', 'Biện luận, cân nhắc ủng hộ và chống lại, tìm chỗ sai']];
const QT = {
  cloze: { t: 'Điền khuyết', v: 0, d: 'Che số liệu, tên gọi trong một câu', h: 'Viết hoặc dán câu, bôi đen chỗ cần che rồi bấm Che' },
  short: { t: 'Hỏi đáp ngắn', v: 0, d: 'Một câu hỏi, một đáp án ngắn', q: 'Ví dụ: Bao myelin ở ngoại biên do tế bào nào tạo?', a: 'Đáp án ngắn' },
  why: { t: 'Giải thích cơ chế', v: 1, d: 'Vì sao lại như vậy?', q: 'Ví dụ: Vì sao synapse hóa học chỉ dẫn một chiều?', a: 'Chuỗi nguyên nhân dẫn tới kết quả' },
  cmp: { t: 'Phân biệt', v: 1, d: 'So hai khái niệm dễ nhầm', q: 'Ví dụ: Lao tiềm ẩn và lao hoạt động khác nhau ở điểm nào, vì sao?', a: 'Các điểm khác, điểm giúp phân biệt nhanh nhất' },
  order: { t: 'Sắp thứ tự', v: 1, d: 'Xếp lại các bước của quy trình, cơ chế', q: 'Ví dụ: Sắp xếp các bước dẫn truyền qua synapse' },
  mcq: { t: 'Trắc nghiệm', v: 2, d: 'Chọn một đáp án, nên hỏi trên tình huống', q: 'Tình huống và câu hỏi', a: 'Vì sao đúng, vì sao các ý kia sai' },
  multi: { t: 'Chọn nhiều ý', v: 2, x: 1, d: 'Chọn tất cả ý đúng, số ý đúng thay đổi mỗi lần' },
  case: { t: 'Tình huống lâm sàng', v: 2, d: 'Một ca ngắn, hỏi việc cần làm', q: 'Tuổi, giới, lý do khám, triệu chứng chính' },
  ddx: { t: 'Ca cho từng phần', v: 3, d: 'Thêm dữ kiện dần, biện luận lại sau mỗi phần', q: 'Dữ kiện ban đầu' },
  err: { t: 'Tìm chỗ sai', v: 3, d: 'Một lập luận có lỗi, chỉ ra và sửa', q: 'Viết một nhận định hoặc cách xử trí có chỗ sai', a: 'Sai ở đâu, sửa thế nào, vì sao' }
};
// Câu từ Bảng ý còn số dạng {40-60}, {phải|trái}, {g}: điền lại mỗi lần ôn nên không học vẹt được con số. d = true: lấy số đầu, để hiện trong danh sách
function dienMau(c, d) {
  if (!c.by && !String(c.id).startsWith('y:')) return c; const R = d ? () => 0 : Math.random, g = R() < .5 ? ['Nam', 'trai'] : ['Nữ', 'gái'], one = L => L[Math.floor(R() * L.length)], mix = L => L.map(x => [R(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const f = s => String(s || '').replace(/\{([^{}]+)\}/g, (z, k) => k === 'g' ? g[0] : k === 'g2' ? g[1] : k.includes('|') ? one(k.split('|')) : /^\d+-\d+$/.test(k) ? (([a, b]) => a + Math.floor(R() * (b - a + 1)))(k.split('-').map(Number)) : z), o = { ...c, q: f(c.q), a: f(c.a) };
  if (c.parts) o.parts = c.parts.map(p => ({ q: f(p.q), a: f(p.a) }));
  if (c.dung) { const n = 1 + Math.floor(R() * Math.min(4, c.dung.length)); o.o = mix([...mix(c.dung).slice(0, n).map(x => [x, 1]), ...mix(c.sai).slice(0, 5 - n).map(x => [x, 0])]).map(([x, k]) => ({ x: f(x[0]), w: x[1], k })); }
  return o;
}
const giaiMulti = c => c.o.map(o => `<b>${o.k ? 'Đúng' : 'Sai'}</b>: ${escM(o.x)} (${escM(o.w)})`).join('<br>') + (c.a ? '<br>' + c.a : ''), escM = s => String(s).replace(/[&<>]/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[x]));
// Câu do luật tạo ra → bản ghi câu hỏi
function cardOf(q, l, at) { const d = { l, pid: q.pid || '', t: q.t, v: q.v, q: q.q, a: q.a || '', made: at, del: false }; if (q.steps) d.steps = q.steps; if (q.opts) { d.opts = q.opts; d.ok = q.ok; } if (q.parts) d.parts = q.parts; if (q.dung) { d.dung = q.dung; d.sai = q.sai; } if (String(q.id).startsWith('y:')) d.by = q.id; return d; }
function makeStudy(A) {
  const { el, $ } = A, S = () => A.S(), box = $('study'), DAY = 864e5;
  let F = null, on = false, run = null, form = null, lvF = null;
  const fsrs = async () => { if (!F) { await lib(CDN + 'ts-fsrs@5.4.2/dist/index.umd.js'); F = FSRS.fsrs({ request_retention: .9, enable_fuzz: true, enable_short_term: true }); } return F; };
  const cards = () => [...S().cards].filter(([, c]) => !c.del && S().lessons.get(c.l) && !S().lessons.get(c.l).del).map(([id, c]) => ({ id, ...c })), cardsOf = l => cards().filter(c => c.l === l).sort((a, b) => (a.made || 0) - (b.made || 0));
  const dueAt = c => { const s = S().srs.get(c.id); return s ? s.due : 0; }, isDue = c => dueAt(c) <= Date.now(), due = l => (l ? cardsOf(l) : cards()).filter(isDue);
  const badge = () => { const n = S() ? due().length + (A.cases ? A.cases.due() : 0) : 0, b = $('bStudy'); b.dataset.n = n > 99 ? '99+' : n || ''; };
  const when = c => { const d = dueAt(c); if (!d) return 'mới'; const n = Math.ceil((d - Date.now()) / DAY); return n <= 0 ? 'đến hạn' : n === 1 ? 'mai' : `${n} ngày nữa`; };
  const face = c0 => { const c = dienMau(c0, true); return plainOf(c.t === 'cloze' ? String(c.q).replace(/<mark class="cz">[\s\S]*?<\/mark>/g, '…') : c.q); };
  // ---- soạn câu hỏi
  function newCard(c) { form = { c: { v: null, ...c } }; A.panel().show(true, 'cards'); }
  const save0 = () => A.mem('form', JSON.stringify({ k: 'card', c: form.c }));
  // Gợi ý câu từ phần bôi đen: cùng luật với Tạo từ bài; cả bài chỉ dùng để loại ý sai không chắc chắn sai
  function goiY(c) {
    if (!c.html) return []; const P = S().lessonParts(c.l), p = P.find(x => x.pid === c.pid), h = p && /^\s*<h[1-6][\s\S]*?<\/h[1-6]>/.exec(p.h), L = GEN.pick(GEN.make([{ pid: c.pid || '', h: (h ? h[0] : '') + c.html }], P), 60, new Set()); if (!L.length) return [el('p', { className: 'hint', textContent: 'Đoạn này chưa đủ rõ để app tự gợi ý câu. Hãy chọn dạng bên dưới rồi tự viết.' })];
    const box = el('div'), row = q => { const qd = el('div', { className: 'gq', innerHTML: A.clean(q.q) }), ad = el('div', { className: 'gq ga', hidden: true }), b = el('button', { textContent: 'Giữ', onclick: () => { S().put('cards/c' + rid(), cardOf(q, c.l, Date.now())); b.textContent = 'Đã giữ'; b.disabled = true; e.hidden = true; badge(); } }), e = el('button', { className: 'lk', textContent: 'Sửa rồi lưu', onclick: () => { form = { c: { ...cardOf(q, c.l, 0), src: c.src, html: c.html } }; save0(); A.panel().draw(); } });
      if (q.opts) qd.append(el('ul', {}, ...[...q.opts].sort((x, y) => x.localeCompare(y, 'vi')).map(o => el('li', { textContent: o })))); if (q.steps) ad.append(el('ol', {}, ...q.steps.map(s => el('li', { textContent: s })))); else if (q.t === 'cloze') ad.textContent = 'Chỗ che: ' + [...qd.querySelectorAll('mark.cz')].map(m => m.textContent).join('; '); else ad.innerHTML = A.clean(q.a);
      return el('div', { className: 'gy' }, el('small', { textContent: QT[q.t].t + (q.chk ? '. Có liều, ngưỡng hoặc xử trí: cần đối chiếu' : '') }), qd, ad, el('div', { className: 'ft' }, b, e, el('button', { className: 'lk', textContent: 'Xem đáp án', onclick: x => { ad.hidden = !ad.hidden; x.target.textContent = ad.hidden ? 'Xem đáp án' : 'Ẩn đáp án'; } }))); };
    let n = 0; const more = el('button', { className: 'lk', onclick: () => them() }), them = () => { L.slice(n, n + 5).forEach(q => box.append(row(q))); n += 5; more.hidden = n >= L.length; more.textContent = `Xem thêm (còn ${L.length - n})`; }; them();
    return [el('h4', { textContent: 'Câu app gợi ý từ đoạn này' }), box, more, el('h4', { textContent: 'Hoặc tự viết' })];
  }
  function pickType() {
    const c = form.c, out = [el('h3', { textContent: 'Chọn dạng câu hỏi' })]; if (c.src) out.push(el('p', { className: 'hint', textContent: 'Từ đoạn: “' + c.src.slice(0, 140) + (c.src.length > 140 ? '…”' : '”') }), ...goiY(c));
    LV.forEach(([t, d], i) => out.push(el('h4', {}, el('i', { className: 'lv v' + i }), t, el('small', { textContent: d })), ...Object.entries(QT).filter(([, q]) => q.v === i && !q.x).map(([k, q]) => el('button', { className: 'ty', onclick: () => { c.t = k; c.v = q.v; if (c.src) { if (k === 'cloze') c.q = c.q || c.html || A.esc(c.src); else if (k === 'order') c.steps = c.steps || c.src.split(/→/.test(c.src) && !/\n/.test(c.src) ? /→/ : /\n+/).map(s => s.trim()).filter(Boolean); else c.a = c.a || c.html || A.esc(c.src).replace(/\n+/g, '<br>'); } save0(); A.panel().draw(); } }, el('b', { textContent: q.t }), el('small', { textContent: q.d })))));
    out.push(el('button', { textContent: 'Hủy', onclick: () => { form = null; A.mem('form', ''); A.panel().draw(); } })); return out;
  }
  function editor() {
    const c = form.c, q = QT[c.t], out = [el('h3', { textContent: q.t }), el('p', { className: 'hint', textContent: q.d })], err = el('p', { className: 'hint bad' });
    const field = (lab, k, hint, extra) => { const r = richBox(A, c[k], hint, extra); r.box.oninput = () => { c[k] = r.html; save0(); }; out.push(el('label', { textContent: lab }), r.el); return r; };
    if (c.t === 'cloze') field('Câu điền khuyết', 'q', q.h, ['Che', 'Che chữ đang bôi đen; bấm lại để bỏ che', b => { const s = getSelection(); if (!s.rangeCount || !b.contains(s.anchorNode)) return; const m = (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement).closest('mark.cz'); if (m) { m.replaceWith(...m.childNodes); b.normalize(); return; } if (s.isCollapsed) { err.textContent = 'Hãy bôi đen chỗ cần che trước.'; return; } const r = s.getRangeAt(0), e = el('mark', { className: 'cz' }); e.append(r.extractContents()); e.querySelectorAll('mark').forEach(x => x.replaceWith(...x.childNodes)); r.insertNode(e); s.collapse(e.nextSibling || b, 0); err.textContent = ''; }]);
    else field(c.t === 'err' ? 'Nhận định có chỗ sai' : c.t === 'case' ? 'Tình huống' : c.t === 'ddx' ? 'Dữ kiện ban đầu' : 'Câu hỏi', 'q', q.q);
    if (c.t === 'order') { const t = el('textarea', { rows: 6, value: (c.steps || []).join('\n'), placeholder: 'Mỗi dòng một bước, theo đúng thứ tự', id: 'cdS' }); t.oninput = () => { c.steps = t.value.split('\n').map(s => s.trim()).filter(Boolean); save0(); }; out.push(el('label', { textContent: 'Các bước đúng thứ tự', htmlFor: 'cdS' }), t); }
    if (c.t === 'mcq') { c.opts = c.opts || ['', '', '', '']; c.ok = c.ok || 0; const w = el('div', { className: 'ops' }), dr = () => w.replaceChildren(...c.opts.map((o, i) => { const r = el('input', { type: 'radio', name: 'ok', checked: i === c.ok, ariaLabel: 'Đáp án đúng ' + (i + 1), onchange: () => { c.ok = i; save0(); } }), t = el('input', { value: o, placeholder: 'Phương án ' + 'ABCDEFG'[i], oninput: () => { c.opts[i] = t.value; save0(); } }); return el('div', {}, r, t); }), ...(c.opts.length < 6 ? [el('button', { className: 'lk', textContent: 'Thêm phương án', onclick: () => { c.opts.push(''); dr(); } })] : [])); dr(); out.push(el('label', { textContent: 'Phương án, chọn ô tròn ở đáp án đúng' }), w); }
    if (c.t === 'case' || c.t === 'ddx') { c.parts = c.parts && c.parts.length ? c.parts : [{ q: '', a: c.a || '' }]; c.a = ''; const w = el('div'), dr = () => { w.replaceChildren(...c.parts.map((p, i) => { const a = richBox(A, p.q, c.t === 'ddx' ? (i ? 'Dữ kiện mới và câu hỏi' : 'Câu hỏi, ví dụ: Nghĩ tới những bệnh nào, vì sao?') : 'Câu hỏi, ví dụ: Xét nghiệm nào làm trước?'), b = richBox(A, p.a, 'Đáp án và lý do'); a.box.oninput = () => { p.q = a.html; save0(); }; b.box.oninput = () => { p.a = b.html; save0(); }; return el('div', { className: 'pt2' }, el('label', { textContent: 'Phần ' + (i + 1) }), a.el, b.el, ...(c.parts.length > 1 ? [el('button', { className: 'lk', textContent: 'Bỏ phần này', onclick: () => { c.parts.splice(i, 1); save0(); dr(); } })] : [])); }), el('button', { className: 'lk', textContent: '+ Thêm phần', onclick: () => { c.parts.push({ q: '', a: '' }); dr(); } })); }; dr(); out.push(w); }
    if (['short', 'why', 'cmp', 'err', 'mcq'].includes(c.t)) field(c.t === 'mcq' ? 'Giải thích' : 'Đáp án', 'a', q.a);
    const lv = el('div', { className: 'chips' }), dl = () => lv.replaceChildren(...LV.map(([t, d], i) => el('button', { className: c.v === i ? 'on' : '', title: d, textContent: t, onclick: () => { c.v = i; save0(); dl(); } }))); dl();
    const bad = () => c.t === 'cloze' ? !/class="cz"/.test(c.q || '') && 'Chưa che chỗ nào trong câu.' : !plainOf(c.q) && !/<img/.test(c.q || '') ? 'Chưa có câu hỏi.' : c.t === 'order' ? (c.steps || []).length < 3 && 'Cần ít nhất 3 bước.' : c.t === 'mcq' ? (c.opts.filter(o => o.trim()).length < 2 || !(c.opts[c.ok] || '').trim()) && 'Cần ít nhất 2 phương án và chọn đáp án đúng.' : c.parts && (c.t === 'case' || c.t === 'ddx') ? c.parts.some(p => !plainOf(p.q) || !plainOf(p.a)) && 'Mỗi phần cần đủ câu hỏi và đáp án.' : !plainOf(c.a) && !/<img/.test(c.a || '') && 'Chưa có đáp án.';
    const keep = again => { const b = bad(); if (b) { err.textContent = b; return; } const d = { l: c.l, pid: c.pid || '', t: c.t, v: c.v, q: c.q, a: c.a || '', made: c.made || Date.now(), del: false }; if (c.t === 'order') d.steps = c.steps; if (c.t === 'mcq') { d.opts = c.opts.map(o => o.trim()).filter(Boolean); d.ok = d.opts.indexOf(c.opts[c.ok].trim()); } if (c.t === 'case' || c.t === 'ddx') d.parts = c.parts; S().put('cards/' + (c.id || 'c' + rid()), d); A.mem('form', ''); form = again ? { c: { l: c.l, pid: c.pid, src: c.src, html: c.html } } : null; A.panel().draw(); badge(); };
    out.push(el('label', { textContent: 'Cấp độ' }), lv, err, el('div', { className: 'act' }, el('button', { className: 'main', textContent: 'Lưu', onclick: () => keep(false) }), ...(c.id ? [] : [el('button', { textContent: 'Lưu, tạo tiếp', onclick: () => keep(true) }), el('button', { textContent: 'Đổi dạng', onclick: () => { c.t = null; if (c.html) { c.a = c.q = ''; delete c.opts; delete c.steps; delete c.parts; } A.panel().draw(); } })]), el('button', { textContent: 'Hủy', onclick: () => { form = null; A.mem('form', ''); A.panel().draw(); } })));
    return [el('div', { className: 'fm' }, ...out)];
  }
  const cover = C => el('div', { className: 'cov' }, ...LV.map(([t], i) => { const n = C.filter(c => c.v === i).length; return el('span', { className: n ? '' : 'zero' }, el('i', { className: 'lv v' + i }), t + ' ', el('b', { textContent: n })); }));
  function panel(l) {
    if (form && form.c.l === l) return form.c.t ? editor() : pickType();
    const C = cardsOf(l), D = C.filter(isDue), out = [el('button', { className: 'add', id: 'bGen', textContent: 'Tạo từ bài', title: 'App tự ra câu hỏi từ bảng, chuỗi mũi tên và chữ đậm trong bài', onclick: A.guard(() => A.gen.open(l)) }), el('div', { className: 'ft' }, el('button', { className: 'lk', textContent: 'Dán nhiều câu', onclick: A.guard(() => A.tools.pasteCards(l)) }), el('button', { className: 'lk', textContent: 'Chép lời nhắc', onclick: A.guard(() => A.tools.prompts('cards')) }))];
    if (D.length) out.push(el('button', { className: 'add go2', textContent: `Ôn ${D.length} câu của bài này`, onclick: () => start(D) }));
    if (!C.length) { out.push(el('p', { className: 'hint', textContent: 'Chưa có câu nào. Bấm Tạo từ bài để app gợi ý câu.' })); return out; }
    out.push(cover(C)); const miss = LV.map((x, i) => i).filter(i => !C.some(c => c.v === i)); if (miss.length && C.length > 2) out.push(el('p', { className: 'hint', textContent: `Bài này chưa có câu cấp ${miss.map(i => LV[i][0]).join(', ')}.` }));
    C.forEach(c => out.push(el('div', { className: 'nt' }, el('div', { className: 'hd' }, el('i', { className: 'lv v' + c.v }), el('small', { textContent: `${QT[c.t].t}, ${when(c)}` })), el('div', { className: 'bd', textContent: face(c).slice(0, 170) }), el('div', { className: 'ft' }, el('button', { className: 'lk', textContent: 'Xem thử', onclick: () => start([c], true) }), c.t === 'multi' ? '' : el('button', { className: 'lk', textContent: 'Sửa', onclick: () => { const { by, ...x } = dienMau(c); newCard(JSON.parse(JSON.stringify(x))); } }), el('button', { className: 'lk', textContent: 'Xóa', onclick: A.guard(async () => { if (await A.dialog('Xóa câu hỏi?', el('p', { textContent: face(c).slice(0, 120) }), [['Xóa', 1, 1], ['Hủy', null]])) { const { id, ...v } = c; S().put('cards/' + id, { ...v, del: true }); } }) })))));
    return out;
  }
  // ---- trang ôn tập
  async function show(v) {
    if (v) await A.leave(); on = v; box.hidden = !v; A.views(); $('bStudy').classList.toggle('on', v); if (v) { document.body.classList.add('open'); $('ttl').textContent = 'Ôn tập'; draw(); } else run = null;
  }
  function start(list, trial) { const L = [...list].sort((a, b) => dueAt(a) - dueAt(b) || a.v - b.v).slice(0, trial ? 1 : 20); run = { q: L.map(c => c.id), i: 0, trial, n: L.length, done: 0, ok: 0, from: A.cur() && A.cur().l }; show(true); }
  function draw() {
    if (!on || !S()) return; if (run) { A.guard(card)(); return; }
    const C = cards(), D = C.filter(isDue).filter(c => lvF == null || c.v === lvF), out = [], ls = [...S().lessons].filter(([, l]) => !l.del).map(([id, l]) => ({ id, ...l, C: cardsOf(id) })).filter(l => l.C.length);
    const kc = A.cases.khoiOn(), ca = kc ? [kc] : [];
    if (!C.length) { box.replaceChildren(el('div', { className: 'sw2' }, el('h2', { textContent: 'Chưa có câu hỏi nào' }), el('p', { textContent: 'Mở một bài, vào thẻ Câu hỏi rồi bấm Tạo từ bài. Câu hỏi sẽ được hỏi lại vào ngày bạn sắp quên.' }), ...LV.map(([t, d], i) => el('p', { className: 'rw2' }, el('i', { className: 'lv v' + i }), el('b', { textContent: t + ': ' }), Object.values(QT).filter(q => q.v === i).map(q => q.t.toLowerCase()).join(', ') + '. ' + d + '.')), ...ca)); return; }
    out.push(el('h2', { textContent: D.length ? `${D.length} câu đến hạn` : 'Hôm nay đã ôn hết' }), el('div', { className: 'chips' }, el('button', { className: lvF == null ? 'on' : '', textContent: 'Mọi cấp', onclick: () => { lvF = null; draw(); } }), ...LV.map(([t], i) => el('button', { className: lvF === i ? 'on' : '', textContent: t, onclick: () => { lvF = i; draw(); } }))));
    if (D.length) out.push(el('button', { className: 'bigb', textContent: D.length > 20 ? 'Ôn 20 câu đầu' : 'Bắt đầu ôn', onclick: () => start(D) }));
    // tỷ lệ nhớ lại 30 ngày theo cấp
    const R = LV.map(() => [0, 0]); C.forEach(c => ((S().srs.get(c.id) || {}).log || []).forEach(([t, r, was]) => { if (was && t > Date.now() - 30 * DAY) { R[c.v][1]++; if (r > 1) R[c.v][0]++; } }));
    if (R.some(r => r[1])) out.push(el('h3', { textContent: 'Nhớ lại được trong 30 ngày qua' }), ...R.map(([a, b], i) => el('div', { className: 'bar' }, el('span', { textContent: LV[i][0] }), el('div', {}, el('i', { className: 'v' + i, style: `width:${b ? a / b * 100 : 0}%` })), el('span', { textContent: b ? `${a}/${b}` : 'chưa có' }))));
    out.push(el('h3', { textContent: 'Theo bài' }), ...ls.map(l => { const d = l.C.filter(isDue); return el('div', { className: 'les' }, el('div', {}, el('b', { textContent: l.title }), cover(l.C)), el('button', { textContent: d.length ? `Ôn ${d.length}` : 'Đã ôn', disabled: !d.length, onclick: () => start(d) })); }), ...ca);
    box.replaceChildren(el('div', { className: 'sw2' }, ...out)); box.scrollTop = 0;
  }
  async function card() {
    const id = run.q[run.i], raw = S().cards.get(id);
    if (!raw) { box.replaceChildren(el('div', { className: 'sw2' }, el('h2', { textContent: 'Xong lượt ôn' }), el('p', { textContent: run.trial ? 'Đây là xem thử nên không tính vào lịch ôn.' : `Bạn đã ôn ${run.done} lượt, nhớ được ${run.ok} lượt. Câu quên sẽ được hỏi lại sớm.` }), el('div', { className: 'act' }, el('button', { className: 'main', textContent: 'Về trang ôn tập', onclick: () => { run = null; draw(); } }), ...(run.from ? [el('button', { textContent: 'Về bài học', onclick: () => { const l = run.from; run = null; A.open(l); } })] : [])))); badge(); return; }
    const c = dienMau({ id, ...raw }), f = await fsrs(), wrap = el('div', { className: 'sw2 cd' }), H = h => { const d = el('div', { className: 'qq' }); d.innerHTML = A.clean(h || ''); if (d.querySelector('.dg,.math')) requestAnimationFrame(() => A.vis(d)); return d; }, rate = el('div', { className: 'rate' });
    const reveal = good => {
      if (rate.childNodes.length) return; wrap.querySelectorAll('.try').forEach(x => { x.readOnly = true; });
      if (run.trial) { rate.append(el('button', { className: 'main', textContent: 'Đóng xem thử', onclick: () => { const l = run.from; run = null; A.open(l || c.l); } })); return; }
      const s = S().srs.get(id), now = new Date(), old = s ? { ...s.card, due: new Date(s.card.due), last_review: s.card.last_review ? new Date(s.card.last_review) : undefined } : FSRS.createEmptyCard(now), P = f.repeat(old, now);
      const span = d => { const m = (d - now) / 6e4; return m < 60 ? Math.max(1, Math.round(m)) + ' phút' : m < 1440 ? Math.round(m / 60) + ' giờ' : Math.round(m / 1440) + ' ngày'; };
      [['Quên', 1], ['Khó', 2], ['Nhớ được', 3], ['Dễ', 4]].forEach(([t, r]) => rate.append(el('button', { className: 'r' + r + (good === false && r === 1 || good && r === 3 ? ' sug' : ''), onclick: () => {
        const n = P[r].card; S().put('srs/' + id, { l: c.l, due: +n.due, last: +now, card: { ...n, due: +n.due, last_review: +now }, log: [...((s && s.log) || []), [+now, r, s ? 1 : 0]].slice(-60) });
        run.done++; if (r > 1) run.ok++; if (r === 1 || +n.due - now < 12e5) { if (run.q.length < run.n * 4) run.q.push(id); } run.i++; card();
      } }, el('b', { textContent: t }), el('small', { textContent: span(n0(P[r])) }))));
      rate.prepend(el('p', { className: 'hint', textContent: 'Bạn nhớ tới đâu? App dựa vào đó để hẹn ngày hỏi lại.' })); rate.scrollIntoView({ block: 'nearest' });
    }, n0 = p => p.card.due;
    const src = c.pid ? el('button', { className: 'lk', textContent: 'Xem trong bài', onclick: () => { run = null; A.open(c.l, c.pid); } }) : '';
    wrap.append(el('div', { className: 'top' }, el('span', {}, el('i', { className: 'lv v' + c.v }), LV[c.v][0] + ' · ' + QT[c.t].t), el('span', { textContent: (S().lessons.get(c.l) || {}).title || '' }), el('span', { textContent: `${Math.min(run.i + 1, run.q.length)}/${run.q.length}` })));
    const tryBox = (h = 'Viết câu trả lời của bạn trước khi xem đáp án') => el('textarea', { className: 'try', rows: 3, placeholder: h, ariaLabel: h }), ans = (h, t = 'Đáp án') => el('div', { className: 'aa' }, el('b', { textContent: t }), H(h));
    const showB = f2 => { const b = el('button', { className: 'bigb shw', textContent: 'Xem đáp án', onclick: () => { b.remove(); f2(); } }); return b; };
    if (c.t === 'cloze') {
      const q = H(c.q), z = [...q.querySelectorAll('mark.cz')]; let left = z.length;
      z.forEach(m => { const v = m.innerHTML; m.textContent = ' … '; m.classList.add('hid'); m.tabIndex = 0; const op = () => { if (!m.classList.contains('hid')) return; m.classList.remove('hid'); m.innerHTML = v; if (!--left) { b.remove(); reveal(); } }; m.onclick = op; m.onkeydown = e => { if (e.key === 'Enter') op(); }; });
      const b = showB(() => z.forEach(m => m.click())); wrap.append(q, el('p', { className: 'hint', textContent: z.length > 1 ? 'Nhớ lại rồi bấm từng ô để mở.' : 'Nhớ lại rồi bấm ô để mở.' }), b);
    } else if (c.t === 'mcq') {
      const o = c.opts.map((t, i) => [t, i]).sort(() => Math.random() - .5), w = el('div', { className: 'ch' }); o.forEach(([t, i], k) => { const b = el('button', { onclick: () => { if (rate.childNodes.length) return; [...w.children].forEach((x, j) => { if (o[j][1] === c.ok) x.classList.add('ok'); }); if (i !== c.ok) b.classList.add('no'); if (plainOf(c.a)) wrap.insertBefore(ans(c.a, i === c.ok ? 'Đúng' : 'Chưa đúng'), rate); reveal(i === c.ok); } }, el('b', { textContent: 'ABCDEFG'[k] }), t); w.append(b); }); wrap.append(H(c.q), w);
    } else if (c.t === 'multi') {
      const w = el('div', { className: 'ch' }), pick = new Set(); c.o.forEach((o, k) => { const b = el('button', { ariaPressed: 'false', onclick: () => { if (rate.childNodes.length) return; pick.has(k) ? pick.delete(k) : pick.add(k); b.setAttribute('aria-pressed', pick.has(k)); b.classList.toggle('pk', pick.has(k)); } }, el('b', { textContent: 'ABCDEFG'[k] }), o.x); w.append(b); });
      wrap.append(H(c.q), el('p', { className: 'hint', textContent: 'Chọn tất cả ý đúng. Có thể chỉ có một ý đúng.' }), w, showB(() => { const good = c.o.every((o, k) => !!o.k === pick.has(k)); [...w.children].forEach((x, k) => { if (c.o[k].k) x.classList.add('ok'); else if (pick.has(k)) x.classList.add('no'); }); wrap.insertBefore(ans(giaiMulti(c), good ? 'Đúng hết' : 'Chưa khớp hết, ý đúng có nền xanh'), rate); reveal(good); }));
    } else if (c.t === 'order') {
      const mix = c.steps.map((t, i) => [t, i]); do mix.sort(() => Math.random() - .5); while (mix.every((x, i) => x[1] === i)); const pool = el('div', { className: 'ch' }), put = el('ol', { className: 'ord' }), got = [];
      mix.forEach(x => { const b = el('button', { textContent: x[0], onclick: () => { got.push(x); const li = el('li', {}, el('button', { textContent: x[0], title: 'Bấm để lấy ra', onclick: () => { if (rate.childNodes.length) return; got.splice(got.indexOf(x), 1); li.remove(); b.hidden = false; } })); put.append(li); b.hidden = true; if (got.length === mix.length) { const good = got.every((y, i) => y[1] === i); [...put.children].forEach((l, i) => l.className = got[i][1] === i ? 'ok' : 'no'); if (!good) wrap.insertBefore(el('div', { className: 'aa' }, el('b', { textContent: 'Thứ tự đúng' }), el('ol', {}, ...c.steps.map(s => el('li', { textContent: s })))), rate); reveal(good); } } }); pool.append(b); });
      wrap.append(H(c.q), el('p', { className: 'hint', textContent: 'Bấm các bước theo đúng thứ tự.' }), put, pool);
    } else if (c.parts) {
      wrap.append(H(c.q)); const step = i => { const p = c.parts[i], t = tryBox(), g = el('div', { className: 'stp' }, el('h4', { textContent: `Phần ${i + 1}/${c.parts.length}` }), H(p.q), t), b = showB(() => { g.append(ans(p.a)); if (i + 1 < c.parts.length) step(i + 1); else reveal(); }); g.append(b); wrap.insertBefore(g, rate.parentNode ? rate : null); if (i) g.scrollIntoView({ block: 'start' }); }; wrap.append(rate); step(0);
    } else wrap.append(H(c.q), tryBox(c.t === 'err' ? 'Sai ở đâu, sửa thế nào?' : undefined), showB(() => { wrap.insertBefore(ans(c.a), rate); reveal(); }));
    wrap.append(rate, el('div', { className: 'ft' }, src, el('button', { className: 'lk', textContent: 'Dừng ôn', onclick: () => { run = null; draw(); } })));
    box.replaceChildren(wrap); box.scrollTop = 0;
  }
  addEventListener('keydown', e => { if (!on || !run || /TEXTAREA|INPUT/.test(e.target.tagName) || e.ctrlKey || e.metaKey) return; const r = box.querySelectorAll('.rate button'); if (/^[1-4]$/.test(e.key) && r.length === 4) r[e.key - 1].click(); else if (e.key === ' ') { const b = box.querySelector('.shw'); if (b) { e.preventDefault(); b.click(); } } });
  const restore = () => { try { const f = JSON.parse(A.mem('form') || 'null'); if (f && f.k === 'card' && A.cur() && f.c.l === A.cur().l && !form) newCard(f.c); } catch (e) {} };
  return { newCard, cardsOf, panel, show, start, draw, badge, restore, due, get on() { return on; }, get running() { return !!run; }, get busy() { return !!form && !!form.c.t; } };
}
