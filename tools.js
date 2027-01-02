// @file tools.js
'use strict';
// Việc chạy bằng script, không cần Claude: nhập nhiều bài, đổi dấu, kiểm tra kho, dán câu hỏi, dựng sơ đồ từ dàn ý, chép lời nhắc.
const nfc = s => String(s).normalize('NFC'), letters = s => nfc(s).replace(/[^\p{L}\p{N}]/gu, ''), escH = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- dấu kiểu cũ → một ký tự
function convertMarks(html) {
  let n = 0; const doubt = [], sp = (c, d) => { n++; d = (d || '').replace(/<[^>]+>/g, '').trim(); return !d || d === '…' ? c : `<span class="mk" contenteditable="false" data-d="${d.replace(/"/g, '&quot;')}">${c}</span>`; };
  const legend = /\((-|\*)\)(<\/(strong|b)>)?[^<]{0,40}?(ý|bổ sung|bù|chưa kiểm)/.test(html);
  html = html.replace(/\[Thêm mới(?:\s*[:;]\s*([^\]]*?))?\\?\]/g, (_, d) => sp('⊕', d)).replace(/\[Cần kiểm tra(?:\s*[:;]\s*([^\]]*?))?\\?\]/g, (_, d) => sp('⁇', d));
  html = html.replace(/\(-\)/g, (m, i) => { const a = html.slice(Math.max(0, i - 24), i).replace(/<[^>]*>/g, ''); if (/(^|[\s(])([A-ZĐ]{2,}\d*|Rh|âm|dương|âm tính)\s*$/.test(a) && !/ý|bổ sung/.test(html.slice(i, i + 40))) { doubt.push(a.trim() + ' (-)'); return m; } n++; return '○'; });
  if (legend) html = html.replace(/\(\*\)/g, () => { n++; return '●'; }); else (html.match(/\(\*\)/g) || []).forEach(() => doubt.push('(*)'));
  return { html, n, doubt };
}

// ---------- Markdown (Obsidian hoặc chữ chép từ Claude) → bài
async function readMd(text, img) {
  await Promise.all([lib(CDN + 'marked@14.1.4/marked.min.js'), lib(CDN + 'js-yaml@4.1.0/dist/js-yaml.min.js')]);
  text = nfc(text).replace(/\r\n?/g, '\n'); const fm = /^---\n([\s\S]*?)\n---\n/.exec(text), miss = []; let meta = {}; if (fm) { try { meta = jsyaml.load(fm[1]) || {}; } catch (e) { let k = ''; fm[1].split('\n').forEach(l => { const m = /^([\w-]+):\s*(.*)$/.exec(l), i = /^\s*-\s+(.+)$/.exec(l); if (m) { k = m[1]; const v = m[2].trim(); meta[k] = /^\[.*\]$/.test(v) ? v.slice(1, -1).split(',').map(s => s.trim()) : v.replace(/^(["'])(.*)\1$/, '$2'); } else if (i && k) meta[k] = [].concat(meta[k] || []).concat(i[1].trim()); }); } text = text.slice(fm[0].length); }
  const keep = [], hold = h => `\u0001${keep.push(h) - 1}\u0002`, md = s => marked.parse(String(s ?? '').replace(/ +\n/g, '\n'), { gfm: true, breaks: true }), src = [];
  let t = text.replace(/^```rich-table\n([\s\S]*?)^```$/gm, (_, y) => {
    try {
      const d = jsyaml.load(y.replace(/^---$/gm, '')), at = new Map(), gone = new Set(), key = s => s.split('.'), ri = d.rows.map(r => r.id), ci = d.columns.map(c => c.id);
      (d.merges || []).forEach(m => { const [r0, c0] = key(m.anchor || m.start || ''), [r1, c1] = key(m.end || ''), a = ri.indexOf(r0), b = ri.indexOf(r1), c = ci.indexOf(c0), e = ci.indexOf(c1); if (a < 0 || b < a || c < 0 || e < c) return; at.set(r0 + '.' + c0, ` rowspan="${b - a + 1}" colspan="${e - c + 1}"`); for (let i = a; i <= b; i++) for (let j = c; j <= e; j++) if (i !== a || j !== c) gone.add(ri[i] + '.' + ci[j]); });
      const cell = v => hold(md(v).trim()); src.push('');
      return '\n\n' + hold('<table><thead><tr>' + d.columns.map(c => `<th>${escH(c.name)}</th>`).join('') + '</tr></thead><tbody>' + d.rows.map(r => '<tr>' + ci.filter(c => !gone.has(r.id + '.' + c)).map(c => `<td${at.get(r.id + '.' + c) || ''}>${cell(r.cells[c])}</td>`).join('') + '</tr>').join('') + '</tbody></table>') + '\n\n';
    } catch (e) { return _; }
  });
  t = t.replace(/^```mermaid\n([\s\S]*?)^```$/gm, (_, m) => { const g = DGT.parse(m); return g ? '\n\n' + hold(DG.html(g)) + '\n\n' : _; });
  const math = s => hold(`<span class="math">${escH(s.trim())}</span>`);
  t = t.replace(/\$\$([\s\S]+?)\$\$/g, (_, s) => math(s)).replace(/\$(?!\s)([^$\n]+?)(?<!\s)\$/g, (_, s) => math(s));
  t = t.replace(/!\[\[([^\]|]+)(?:\|(\d+)[^\]]*)?\]\]/g, (_, f, w) => hold(`<img data-f="${escH(f.trim())}" width="${w || 700}" alt="">`)).replace(/!\[([^\]]*)\]\(<?([^)>]+)>?\)/g, (_, a, f) => { const w = /\|?(\d{2,4})$/.exec(a); return hold(`<img data-f="${escH(decodeURIComponent(f.trim()))}" width="${w ? w[1] : 700}" alt="">`); });
  t = t.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, a, b) => `<b>${b || a}</b>`).replace(/^(\s*(?:> ?)+)\[!\w+\][-+]?[ \t]*(.*)$/gm, (_, q, x) => x ? `${q}**${x}**\n${q}` : q).replace(/==([^=\n]+)==/g, '<mark>$1</mark>');
  let h = md(t); for (let k = 0; k < 4 && /\u0001/.test(h); k++) h = h.replace(/\u0001(\d+)\u0002/g, (_, i) => keep[i]);
  h = h.replace(/\*\*(?!\s)([^*<\n]+?)\*\*/g, '<strong>$1</strong>').replace(/\*\*([^*<\n]+?)\*\*/g, '<strong>$1</strong>'); const b = new DOMParser().parseFromString(cleanH(h), 'text/html').body; b.querySelectorAll('[id]').forEach(e => e.removeAttribute('id')); b.querySelectorAll('blockquote').forEach(q => { if (!q.parentElement.closest('blockquote')) q.className = 'co'; });
  b.querySelectorAll('hr').forEach(x => { if (!x.nextElementSibling) x.remove(); }); b.querySelectorAll('p').forEach(p => { if (p.querySelector('table,div.dg')) p.replaceWith(...p.childNodes); });
  for (const i of [...b.querySelectorAll('img')]) { const f = i.dataset.f || i.getAttribute('src') || ''; i.removeAttribute('data-f'); const u = f && img ? await img(f) : ''; if (u) i.setAttribute('src', u); else { miss.push(f.split(/[\\/]/).pop()); i.replaceWith(Object.assign(document.createElement('p'), { textContent: `[Thiếu hình: ${f.split(/[\\/]/).pop()}]` })); } }
  const plainSrc = text.replace(/^```rich-table\n([\s\S]*?)^```$/gm, (_, y) => { try { const d = jsyaml.load(y.replace(/^---$/gm, '')); const g = new Set(); return d.columns.map(c => c.name).join(' ') + ' ' + d.rows.map(r => d.columns.map(c => r.cells[c.id] || '').join(' ')).join(' '); } catch (e) { return _; } }).replace(/!\[\[[^\]]*\]\]|!\[[^\]]*\]\([^)]*\)|\[!\w+\][-+]?/g, '').replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, '$1').replace(/<\/?[a-zA-Z][^>]*>/g, '');
  const mm = /```mermaid/.test(text); b.querySelectorAll('div.dg').forEach(() => 0);
  return { html: foldAnswers(b.innerHTML), title: meta.title ? String(meta.title) : '', tags: [].concat(meta.tags || []).flatMap(x => String(x).split(',')).map(s => s.trim()).filter(Boolean), src: meta.source ? [].concat(meta.source).join('; ') : '', miss, plain: mm ? null : ent(plainSrc) };
}
const ent = s => { const d = document.createElement('textarea'); d.innerHTML = s.replace(/</g, '&lt;'); return d.value; };
// So chữ với bản gốc: chỉ so chữ cái và chữ số, theo đúng thứ tự.
function sameText(a, html, md) {
  const b = new DOMParser().parseFromString(html, 'text/html').body; if (md) b.querySelectorAll('ol').forEach(o => [...o.children].forEach((li, i) => li.prepend((+o.getAttribute('start') || 1) + i + ' ')));
  const x = letters(a), y = letters(b.textContent.replace(/\[Thiếu hình:[^\]]*\]/g, '')); if (x === y) return { ok: true, n: x.length };
  let i = 0; while (i < x.length && x[i] === y[i]) i++; return { ok: false, n: x.length, m: y.length, at: x.slice(Math.max(0, i - 15), i + 40), got: y.slice(Math.max(0, i - 15), i + 40) };
}
async function docxPlain(file) {
  await lib(CDN + 'jszip@3.10.1/dist/jszip.min.js'); const z = await JSZip.loadAsync(await file.arrayBuffer()), d = new DOMParser().parseFromString(await z.file('word/document.xml').async('string'), 'text/xml'), W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  [...d.getElementsByTagName('mc:Fallback')].forEach(e => e.remove()); return { t: [...d.getElementsByTagNameNS(W, 't')].map(e => e.textContent).join(''), math: d.getElementsByTagName('m:oMath').length };
}

// ---------- chữ → sơ đồ
const DGT = {
  parse(t) { t = nfc(t).replace(/^```\w*\n|```\s*$/g, '').trim(); if (!t) return null; try { const g = /^(graph|flowchart)\b/m.test(t) ? this.mermaid(t) : this.outline(t); return g && g.n.length ? DG.auto(g) : null; } catch (e) { console.error(e); return null; } },
  lines: (s, first) => s.split(/\s*(?:\||<br\s*\/?>)\s*/i).map(x => x.trim()).filter(Boolean).map((x, i, a) => [i ? 's' : first && a.length > 1 ? 'b' : first || 'n', x]),
  KC: { xanh: 1, đỏ: 2, cam: 3, lục: 4, tím: 5, vàng: 6, xám: 7 },
  // Dòng thụt vào là ô con. "# " tiêu đề, "> " ghi chú, "[nhãn] " chữ trên mũi tên, " | " xuống dòng chữ nhỏ, "{đỏ}" màu, "?" cuối ý là hình thoi, "A => B: nhãn" nối thêm.
  outline(t) {
    const g = { id: DG.nid(), t: '', n: [], e: [], f: [] }, st = [], by = new Map();
    for (const raw of t.split('\n')) {
      const s = raw.trim(); if (!s) continue; if (/^#+ /.test(s)) { g.t = s.replace(/^#+ /, ''); continue; } if (/^> /.test(s)) { g.f.push(s.slice(2)); continue; }
      const j = /^(.+?) => (.+?)(?:: (.+))?$/.exec(s.replace(/^[-*+•] /, '')); if (j && by.has(j[1].toLowerCase()) && by.has(j[2].toLowerCase())) { g.e.push({ a: by.get(j[1].toLowerCase()), b: by.get(j[2].toLowerCase()), ...(j[3] && { l: j[3] }) }); continue; }
      const ind = /^\s*/.exec(raw)[0].replace(/\t/g, '    ').length; let x = s.replace(/^([-*+•]|\d+[.)]) /, ''), l = '', k = 0;
      x = x.replace(/^\[([^\]]+)\] */, (_, q) => { l = q; return ''; }).replace(/\{(\p{L}+)\}/u, (_, q) => { k = this.KC[q.toLowerCase()] || 0; return k ? '' : _; }).replace(/\*\*/g, '').trim(); if (!x) continue;
      while (st.length && st[st.length - 1][0] >= ind) st.pop(); const n = { i: DG.nid(), t: this.lines(x, st.length ? 'n' : 'b'), ...(k && { k }) }; if (/\?$/.test(n.t[0][1]) && n.t.length === 1) { n.s = 1; n.t[0][0] = 'b'; }
      g.n.push(n); by.set(n.t[0][1].toLowerCase(), n.i); if (st.length) g.e.push({ a: st[st.length - 1][1], b: n.i, ...(l && { l }) }); st.push([ind, n.i]);
    }
    return g;
  },
  mermaid(t) {
    const g = { id: DG.nid(), t: '', n: [], e: [], f: [] }, N = new Map(); if (/^(graph|flowchart)\s+(LR|RL)/m.test(t)) g.d = 'r';
    const node = s => { const m = /^\s*([\p{L}\p{N}_-]+?)\s*(?:(\{\{?|\[\[?|\(\(?|\[\(|\(\[|>)\s*"?([\s\S]*?)"?\s*(\}\}?|\]\]?|\)\)?|\)\]|\]\)))?\s*(?::::\w+)?\s*$/u.exec(s); if (!m) return null; let n = N.get(m[1]); if (!n) { n = { i: m[1], t: [['n', m[1]]] }; N.set(m[1], n); g.n.push(n); } if (m[3]) { n.t = this.lines(m[3].replace(/<\/?(b|i|strong|em)>|\*\*/g, ''), 'n'); if (n.t.length > 1) n.t[0][0] = 'b'; if (m[2][0] === '{') { n.s = 1; n.t.forEach(q => { q[0] = 'b'; }); } } return n; };
    for (const raw of t.split(/\n|;/)) { const s = raw.trim(); if (!s || /^(graph|flowchart|subgraph|end\b|classDef|class |style|linkStyle|%%|direction|click)/.test(s)) continue;
      const P = s.replace(/--\s+([^->|]+?)\s+-->/g, '-->|$1|').replace(/-\.\s+([^->|]+?)\s+\.->/g, '-.->|$1|').split(/\s*(-\.->|-->|---|==>|-\.-)\s*(?:\|"?([^|]*?)"?\|)?\s*/); let a = P[0].split(/\s*&\s*/).map(node);
      for (let i = 1; i + 2 < P.length + 0 || i + 2 === P.length; i += 3) { const b = (P[i + 2] || '').split(/\s*&\s*/).map(node); a.forEach(x => b.forEach(y => { if (x && y) g.e.push({ a: x.i, b: y.i, ...(P[i + 1] && { l: P[i + 1].replace(/<br\s*\/?>/g, ' ') }), ...(/^-\./.test(P[i]) && { d: 1 }), ...(!/>/.test(P[i]) && { h: 0 }) }); })); a = b; } }
    return g;
  }
};

// ---------- chữ → câu hỏi
const CARDK = Object.entries({ 'điền khuyết': 'cloze', 'hỏi đáp ngắn': 'short', 'hỏi đáp': 'short', 'giải thích cơ chế': 'why', 'giải thích': 'why', 'phân biệt': 'cmp', 'sắp thứ tự': 'order', 'trắc nghiệm': 'mcq', 'tình huống lâm sàng': 'case', 'tình huống': 'case', 'ca cho từng phần': 'ddx', 'tìm chỗ sai': 'err' });
function parseCards(text) {
  const out = [], B = nfc(text).replace(/\r/g, '').replace(/^```\w*$|\*\*/gm, '').split(/^\s*(?:#+ |\d+[.)] )?\[([^\]\n]+)\]\s*$/m);
  const H = s => s.split('\n').map(x => x.trim()).filter(Boolean).map(escH).join('<br>');
  for (let i = 1; i < B.length; i += 2) {
    const k = CARDK.find(([n]) => n === B[i].trim().toLowerCase()), body = B[i + 1].trim(), c = { raw: body, name: B[i].trim() }; out.push(c); if (!k) { c.bad = 'Không rõ dạng câu'; continue; } c.t = k[1]; c.v = QT[c.t].v;
    const F = []; let cur = null; for (const l of body.split('\n')) { const m = /^\s*(Mục|Câu|Ca|Hỏi|Đáp|Vì sao|Giải thích)\s*:\s*(.*)$/i.exec(l); if (m) F.push(cur = { k: m[1].toLowerCase(), v: m[2] }); else if (cur) cur.v += '\n' + l; else F.push(cur = { k: 'câu', v: l }); }
    const get = (...n) => (F.find(f => n.includes(f.k)) || { v: '' }).v.trim(); c.sec = get('mục'); c.q = H(get('ca', 'câu', 'hỏi')); c.a = '';
    if (c.t === 'cloze') { c.q = c.q.replace(/\{\{(.+?)\}\}/g, '<mark class="cz">$1</mark>'); if (!/class="cz"/.test(c.q)) c.bad = 'Chưa có chỗ che {{…}}'; }
    else if (c.t === 'order') { const L = get('hỏi', 'câu').split('\n'); c.steps = L.filter(l => /^\s*\d+[.)] /.test(l)).map(l => l.replace(/^\s*\d+[.)] /, '').trim()); c.q = H(L.filter(l => !/^\s*\d+[.)] /.test(l)).join('\n')) || 'Sắp xếp theo đúng thứ tự'; if (c.steps.length < 3) c.bad = 'Cần ít nhất 3 bước'; }
    else if (c.t === 'mcq') { const L = get('hỏi', 'câu', 'ca').split('\n'), O = L.filter(l => /^\s*\*?\s*[A-G][.)] /.test(l)); c.opts = O.map(l => l.replace(/^\s*\*?\s*[A-G][.)] /, '').trim()); c.ok = O.findIndex(l => /^\s*\*/.test(l)); c.q = H(L.filter(l => !O.includes(l)).join('\n')); c.a = H(get('vì sao', 'giải thích', 'đáp')); if (c.opts.length < 2) c.bad = 'Thiếu phương án'; else if (c.ok < 0) c.bad = 'Chưa đánh dấu * ở đáp án đúng'; else if (O.filter(l => /^\s*\*/.test(l)).length > 1) c.bad = 'Có nhiều hơn một đáp án đúng'; else if (new Set(c.opts).size < c.opts.length) c.bad = 'Có hai phương án giống nhau'; }
    else if (c.t === 'case' || c.t === 'ddx') { c.parts = []; let q = ''; F.forEach(f => { if (f.k === 'hỏi') q = f.v; else if (f.k === 'đáp') { c.parts.push({ q: H(q), a: H(f.v) }); q = ''; } }); if (!get('ca')) c.bad = 'Thiếu dòng Ca:'; else if (!c.parts.length || c.parts.some(p => !p.q || !p.a)) c.bad = 'Mỗi phần cần Hỏi: và Đáp:'; }
    else c.a = H(get('đáp', 'giải thích', 'vì sao')) , !c.a && (c.bad = 'Thiếu dòng Đáp:');
    if (!c.bad && !c.q) c.bad = 'Thiếu câu hỏi';
  }
  return out;
}
const numsOf = s => new Set((nfc(s).replace(/<[^>]+>/g, ' ').replace(/&\w+;/g, ' ').match(/\d+(?:[.,]\d+)*/g) || []).map(x => x.replace(/,/g, '.').replace(/^0+(?=\d)/, '')));

let cleanH = h => h;
function makeTools(A) {
  cleanH = A.clean;
  const { el, $, dialog, say, guard } = A, S = () => A.S(), T = s => $('stat').textContent = s, lessons = () => A.lessons();
  const area = (hint, rows = 12) => el('textarea', { rows, placeholder: hint, className: 'bigt', spellcheck: false }), low1 = s => nfc(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  async function copy(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { const x = el('textarea', { value: t }); ($('dlg').open ? $('dlg') : document.body).append(x); x.select(); const ok = document.execCommand('copy'); x.remove(); return ok; } }
  let upErr = '';
  const putAny = async b => { try { return await A.putImage(b); } catch (e) { console.warn(e); upErr = e.message || String(e); return ''; } };
  // ---- nhập nhiều bài
  const pickFiles = dir => new Promise(ok => { const f = el('input', { type: 'file', multiple: true }); if (dir) f.webkitdirectory = true; else f.accept = '.docx,.pptx,.pdf,.md,.ppt,.doc,image/*'; f.onchange = () => ok([...f.files]); f.oncancel = () => ok([]); f.click(); });
  async function importAsk() {
    const phone = innerWidth < 821, r = await dialog('Nhập bài', el('div', {}, el('p', { textContent: 'Nhận Word (.docx), PowerPoint (.pptx), PDF, ghi chú Obsidian (.md) và ảnh chụp, nhiều file một lần. File gốc không bị thay đổi.' }), el('p', { textContent: 'PDF không ghi đâu là bảng, nên app giữ ảnh ở chỗ có bảng, sơ đồ và trang scan. Hãy đọc phần Lưu ý sau khi nhập.' }), el('p', { textContent: 'Ghi chú Obsidian có hình: chọn cả thư mục, ví dụ thư mục Sinh lý, để app tự tìm hình.' })), [...(phone ? [] : [['Chọn thư mục', 'dir']]), ['Chọn file', 'file', 1], ['Dán chữ', 'text'], ['Hủy', null]]);
    if (r === 'text') return pasteLesson(); if (r) return importFiles(await pickFiles(r === 'dir'));
  }
  async function importFiles(all) {
    if (!all.length) return; const path = f => f.webkitRelativePath || f.name, docs = all.filter(f => /\.(docx|md|pptx|pdf)$/i.test(f.name) && !/^(~\$|\.)/.test(f.name) && !/\.excalidraw\.md$/i.test(f.name) && !/(^|\/)(\.obsidian|\.trash|_to_delete)\//.test(path(f))), pics = all.filter(f => /\.(png|jpe?g|webp|gif)$/i.test(f.name)).map(f => ({ f, p: '/' + nfc(path(f)).toLowerCase() }));
    const old = all.filter(f => /\.(ppt|doc)$/i.test(f.name) && !/^~\$/.test(f.name)); if (!docs.length && pics.length) docs.push({ name: 'Ảnh chụp ' + new Date().toLocaleDateString('vi-VN').replace(/\//g, '-'), pics: pics.map(q => q.f) });
    if (!docs.length) return say('Nhập bài', old.length ? 'File .ppt và .doc là kiểu cũ, app không đọc được. Hãy mở bằng PowerPoint hoặc Word, chọn Lưu thành (Save As) kiểu .pptx hoặc .docx, rồi nhập lại.' : 'Không thấy file .docx, .pptx, .pdf hoặc .md nào.');
    const L = docs.map(f => { const p = path(f).split('/'), t = nfc(f.name.replace(/\.(docx|md|pptx|pdf)$/i, '')), has = lessons().find(l => low1(l.title) === low1(t)); return { f, t, s: p.length > 1 ? nfc(p[p.length - 2]) : [...new Set(lessons().map(l => l.subj).filter(Boolean))].find(s => (' ' + low1(t) + ' ').includes(' ' + low1(s) + ' ')) || '', has, on: !has }; }).sort((a, b) => a.t.localeCompare(b.t, 'vi', { numeric: true }));
    const box = el('div', { className: 'imp' }), dl = el('datalist', { id: 'dI' }); new Set(lessons().map(l => l.subj).filter(Boolean)).forEach(s => dl.append(el('option', { value: s })));
    L.forEach(x => { const c = el('input', { type: 'checkbox', checked: x.on, ariaLabel: 'Nhập ' + x.t, onchange: () => { x.on = c.checked; } }), t = el('input', { value: x.t, ariaLabel: 'Tên bài', oninput: () => { x.t = t.value; } }), s = el('input', { value: x.s, placeholder: 'Môn', ariaLabel: 'Môn', oninput: () => { x.s = s.value; } }); s.setAttribute('list', 'dI'); const pg = /\.pdf$/i.test(x.f.name) && el('input', { value: '', placeholder: 'Mọi trang, hoặc ví dụ 12-30, 45', ariaLabel: 'Trang cần nhập của ' + x.t, className: 'pg', oninput: () => { x.pg = pg.value; } }); box.append(el('div', {}, c, t, s, ...(pg ? [pg] : []), x.has ? el('small', { textContent: 'Đã có bài cùng tên. Chọn thì tạo thêm bản mới, bài cũ giữ nguyên.' }) : '')); });
    const ocr = L.some(x => x.f.pics || /\.(pdf|pptx)$/i.test(x.f.name)) && el('input', { type: 'checkbox', id: 'iOcr' });
    if (!await dialog(`Nhập ${L.length} bài`, el('div', {}, ...(old.length ? [el('p', { textContent: `Bỏ qua ${old.length} file kiểu cũ: ${old.slice(0, 3).map(f => f.name).join(', ')}${old.length > 3 ? '…' : ''}. Hãy lưu lại thành .pptx hoặc .docx rồi nhập.` })] : []), box, dl, ...(ocr ? [el('label', { className: 'ocr' }, ocr, el('span', {}, 'Đọc cả chữ nằm trong ảnh', el('small', { textContent: 'Vài giây mỗi ảnh. App đọc hai lần rồi đối chiếu, chỗ chưa chắc có dấu ⁇. Chữ viết tay thường không đọc được.' })))] : [])), [['Nhập các bài đã chọn', 1, 1], ['Hủy', null]])) return; const rd = ocr && ocr.checked;
    const rep = [], up = new Map(), go = L.filter(x => x.on); let k = 0; if (!go.length) return say('Nhập bài', 'Chưa chọn bài nào. Bài trùng tên với bài đã có thì app bỏ chọn sẵn; muốn nhập thêm bản mới, hãy đánh dấu ô bên trái tên bài.');
    // Tên hình trùng nhau giữa các bài (image1.png…): ưu tiên đúng đường dẫn, rồi thư mục mà bài đang dùng.
    const find = (ref, x) => { const r = nfc(ref).toLowerCase().replace(/\\/g, '/').replace(/^(\.?\/)+/, ''), base = ('/' + nfc(path(x.f)).toLowerCase()).replace(/[^/]*$/, ''), up1 = q => { const o = []; q.split('/').forEach(s => { if (s === '..') o.pop(); else if (s !== '.') o.push(s); }); return o.join('/'); }, ex = pics.find(q => q.p === up1(base + r)); if (ex) return ex; const C = pics.filter(q => q.p.endsWith('/' + r.replace(/^(\.\.\/)+/, ''))); if (C.length < 2) return C[0]; const D = C.filter(q => x.dirs && x.dirs.has(q.p.replace(/[^/]*$/, ''))); return D.length === 1 ? D[0] : null; };
    const img = async (ref, x) => { const q = find(ref, x); if (!q) return ''; (x.dirs = x.dirs || new Set()).add(q.p.replace(/[^/]*$/, '')); if (!up.has(q.p)) up.set(q.p, await putAny(q.f)); return up.get(q.p); };
    for (const x of go) {
      k++; const r = { t: x.t, w: [] }; rep.push(r); upErr = ''; T(`Đang nhập ${k}/${go.length}: ${x.t}`);
      try {
        let h, plain = null, v = { title: x.t.trim() || 'Bài chưa đặt tên', subj: x.s.trim() }, n = 0;
        if (/\.md$/i.test(x.f.name)) { const m = await readMd(await x.f.text(), async f => { const u = await img(f, x); if (u) T(`Đang nhập ${k}/${go.length}: hình ${++n}`); return u; }); h = m.html; plain = m.plain; if (m.title && x.t === nfc(x.f.name.replace(/\.md$/i, ''))) v.title = m.title; v.tags = m.tags; v.src = m.src; if (m.miss.length) r.w.push(`thiếu ${m.miss.length} hình: ${m.miss.slice(0, 5).join(', ')}${m.miss.length > 5 ? '…' : ''}`); }
        else if (x.f.pics || /\.(pdf|pptx)$/i.test(x.f.name)) { let lost = 0; const put = async b => { const u = await putAny(b); if (!u) lost++; else n++; return u; }, st = (...a) => T(`Đang nhập ${k}/${go.length}: ${typeof a[0] === 'string' ? (a[0] === 'đọc' ? 'đọc trang ' : 'dựng trang ') + a[1] + '/' + a[2] : a[0] + '/' + a[1]}`), m = x.f.pics ? await readPics(x.f.pics, put, st) : /\.pdf$/i.test(x.f.name) ? await readPdf(x.f, put, st, x.pg) : await readPptx(x.f, put, st); h = m.html; r.info = m.info; r.w.push(...m.warn); if (lost) r.w.push(`${lost} hình không đưa lên được`); v.src = x.f.pics ? '' : nfc(x.f.name) + (x.pg ? ', trang ' + x.pg.trim() : ''); }
        else { let lost = 0; h = await readWord(x.f, async b => { T(`Đang nhập ${k}/${go.length}: hình ${++n}`); const u = await putAny(b); if (!u) lost++; return u; }); const p = await docxPlain(x.f); plain = p.t; if (lost) r.w.push(`${lost} hình không đưa lên được`); if (p.math) r.w.push(`${p.math} công thức Word cần gõ lại bằng nút Công thức`); }
        if (upErr) r.w.push('kho hình báo: ' + upErr);
        if (rd && r.info) { const q = await readShots(h, pid => T(`Đang nhập ${k}/${go.length}: đọc chữ trong ảnh ${pid}`)); h = q.h; if (q.n) { r.w = r.w.filter(x => x !== 'app chỉ giữ ảnh, không có chữ để tìm kiếm'); r.ocr = 1; } if (q.n) r.w.push(`đã đọc chữ trong ${q.n}/${q.all} ảnh${q.n < q.all ? ' (ảnh còn lại là hình vẽ, phim hoặc quá ít chữ)' : ''}, ${q.tot} từ, tự sửa dấu ${q.fx} từ, gắn ⁇ ở ${q.bad} từ chưa chắc; hãy dò các chỗ ⁇ và mọi số, liều với ảnh`); if (q.err) r.w.push(q.err); }
        h = await hideWho(h, v, x.t, r);
        const c = plain === null || r.hid ? null : sameText(plain, h, /\.md$/i.test(x.f.name)), m = r.info ? { html: h, n: 0, doubt: [] } : convertMarks(h); r.m = m.n; r.pic = n;
        if (c && !c.ok) r.w.push(`chữ lệch với bản gốc (${c.n} và ${c.m} ký tự), từ chỗ “…${c.at}…”`); r.same = c && c.ok; if (m.doubt.length) r.w.push(`${m.doubt.length} chỗ (-) hoặc (*) để nguyên vì có thể là kết quả xét nghiệm: ${m.doubt.slice(0, 4).join('; ')}`);
        r.l = await A.addLesson(v, m.html); r.t = v.title; r.h = S().lessonParts(r.l).length;
      } catch (e) { console.error(e); r.w.push('chưa nhập được: ' + (e.message || e)); }
    }
    A.status(); A.drawList(); const ok = rep.filter(r => r.l);
    const t = rep.map(r => `${r.t}: ${r.l ? `${r.info ? r.info + ', ' : ''}${r.h} đề mục, ${r.pic} hình${r.info ? '' : `, đổi ${r.m} dấu`}${r.same ? ', chữ khớp hoàn toàn với bản gốc' : ''}` : 'CHƯA NHẬP'}${r.w.length ? '. Lưu ý: ' + r.w.join('; ') : ''}`);
    if (ok.length) await A.open(ok[0].l); api.last = rep; await report(`Đã nhập ${ok.length}/${go.length} bài`, t);
  }
  // ---- đọc chữ trong ảnh (Tesseract), để dưới ảnh trong phần gập lại
  async function readShots(h, step) {
    const b = new DOMParser().parseFromString(h, 'text/html').body, I = [...b.querySelectorAll('img')].filter(i => { const p = i.closest('p') || i, x = p.nextElementSibling; return !(x && x.tagName === 'DETAILS'); }); let n = 0, tin = 0, tot = 0, fx = 0, k = 0, err = '';
    for (const i of I) { step(`${++k}/${I.length}`); try {
      const im = new Image(); im.src = i.getAttribute('src'); await im.decode(); if (im.naturalWidth < 260 || im.naturalHeight < 90) continue;
      const r = await docAnh(im, p => step(`${k}/${I.length}, ${p}%`)), t = r.P.filter(s => /[\p{L}\p{N}]{2}/u.test(s)); if (r.n < 6 || r.bad > r.n * .4) continue;
      const d = el('details', {}, el('summary', { textContent: r.bad ? `Chữ máy đọc từ ảnh, ${r.bad} chỗ ⁇ cần dò` : 'Chữ máy đọc từ ảnh, chưa dò' }), ...t.map(s => el('p', { textContent: s }))); (i.closest('p') || i).after(d); n++; tin += r.bad; tot += r.n; fx += r.fixed;
    } catch (e) { console.error(e); err = 'có ảnh chưa đọc được chữ: ' + (e.message || e); if (!n && k === 1) break; } }
    return { h: n ? b.innerHTML : h, n, bad: tin, tot, fx, err, all: I.length };
  }
  // ---- che thông tin người bệnh trước khi lưu bài
  async function hideWho(h, v, t, r) {
    const b = new DOMParser().parseFromString(h, 'text/html').body, raw = b.cloneNode(true); raw.querySelectorAll('p,li,td,th,h1,h2,h3,h4,h5,h6,br,summary').forEach(x => x.after('\n')); const F = A.cases.anDinhDanh(raw.textContent).thay; if (!F.length) return h;
    if (!await dialog('Có thông tin của người bệnh?', el('div', {}, el('p', { textContent: `Trong “${t}” app thấy:` }), el('ul', {}, ...F.slice(0, 12).map(x => el('li', { textContent: `${x.loai}: ${x.cu} → ${x.moi}` }))), el('p', { textContent: 'Che thì chỉ thay chữ trong app, file gốc không đổi. App không che được chữ nằm trong ảnh.' })), [['Che rồi lưu', 1, 1], ['Không phải, giữ nguyên', null]])) return h;
    const w = b.ownerDocument.createTreeWalker(b, 4), S1 = F.slice().sort((x, y) => y.cu.length - x.cu.length); let n; while (n = w.nextNode()) { let s = n.data.normalize('NFC'); const o = s; S1.forEach(x => { s = s.replaceAll(x.cu, x.moi); }); if (s !== o) n.data = s; }
    S1.forEach(x => { v.title = v.title.replaceAll(x.cu, x.moi); }); r.hid = 1; const left = S1.filter(x => b.textContent.includes(x.cu)).length; r.w.push(`đã che ${F.length - left} thông tin người bệnh${left ? `, còn ${left} chỗ chưa che được, hãy tự xem lại` : ''}${r.ocr ? '; tên và số trong chính ảnh vẫn còn, hãy che ảnh trước rồi nhập lại' : ''}`); return b.innerHTML;
  }
  async function report(title, L) { const r = await dialog(title, el('div', { className: 'rep' }, ...L.map(x => el('p', { textContent: x }))), [['Đóng', 1, 1], ['Chép báo cáo', 2]]); if (r === 2) await copy(title + '\n' + L.join('\n')); }
  const pasteLesson = async () => {
    const t = area('Dán bài vào đây. Dòng bắt đầu bằng # là đề mục.'), s = el('input', { placeholder: 'Môn', value: A.cur() ? (S().lessons.get(A.cur().l) || {}).subj || '' : '' }), r = await dialog('Dán chữ thành bài', el('div', {}, t, s), [['Tạo bài', () => t.value, 1], ['Hủy', null]]); if (!r || !r.trim()) return;
    const m = await readMd(r), c = convertMarks(m.html), h1 = /<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/.exec(c.html), title = m.title || (h1 ? h1[1].replace(/<[^>]+>/g, '').trim() : 'Bài chưa đặt tên'), l = await A.addLesson({ title: ent(title), subj: s.value.trim(), tags: m.tags, src: m.src }, c.html); await A.open(l);
  };
  // ---- kiểm tra kho
  const CODE = [[/\*\*[^*\n]+\*\*/, 'còn ký hiệu **'], [/(^|\s)#{1,6} \S/, 'còn ký hiệu #'], [/<br\s*\/?>|<\/?(b|i|sub|sup|u)>/, 'còn thẻ mã như <br>'], [/\$[^$\s][^$]*[\\_^][^$]*\$/, 'công thức còn ở dạng $…$'], [/\[\[|\]\]/, 'còn ký hiệu [[ ]]'], [/```/, 'còn ký hiệu ```'], [/==[^=]+==/, 'còn ký hiệu =='], [/\|\s*:?-{3,}/, 'bảng còn ở dạng mã'], [/\[Thiếu hình:/, 'thiếu hình'], [/\[(Thêm mới|Cần kiểm tra)[^\]]*\]/, 'còn dấu kiểu cũ']];
  async function check(l0) {
    const out = [], add = (l, pid, head, msg, find) => out.push({ l, pid, head, msg, find }); T('Đang kiểm tra…'); const imgs = new Map();
    for (const l of lessons()) { if (l0 && l.id !== l0) continue; const P = S().lessonParts(l.id), all = []; let nx = null;
      P.forEach((p, i) => {
        const b = new DOMParser().parseFromString(p.h, 'text/html').body, h = b.firstElementChild, isH = h && /^H[1-6]$/.test(h.tagName), head = isH ? h.textContent.trim() : '(đầu bài)'; b.querySelectorAll('span.math').forEach(m => m.remove());
        const D = [...b.querySelectorAll('div.dg')]; D.forEach(d => { const g = DG.dec(d.dataset.g || ''); if (!g) return add(l.id, p.pid, head, 'sơ đồ hỏng dữ liệu'); const lk = new Set(g.e.flatMap(e => [e.a, e.b])), alone = g.n.filter(n => !lk.has(n.i) && !n.x); if (g.n.length > 1 && alone.length) add(l.id, p.pid, head, `sơ đồ có ${alone.length} ô chưa nối: ${alone[0].t.map(t => t[1]).join(' ').slice(0, 40)}`); if (g.n.some(n => !n.t.some(t => t[1]))) add(l.id, p.pid, head, 'sơ đồ có ô trống'); });
        const t = b.textContent; all.push(t); CODE.forEach(([r, m]) => { const q = r.exec(t); if (q) add(l.id, p.pid, head, m, q[0].trim()); }); b.querySelectorAll('img').forEach(im => { const s = im.getAttribute('src') || ''; if (!s || /^(data|blob):/.test(s)) add(l.id, p.pid, head, 'hình chưa được lưu lên kho'); else imgs.set(s, [...(imgs.get(s) || []), [l.id, p.pid, head]]); });
        if (isH && !b.textContent.slice(head.length).trim() && !b.querySelector('img,.dg,table')) { nx = P[i + 1]; const lv = nx && (/^\s*<h([1-6])/.exec(nx.h) || [])[1]; if (!lv || +lv <= +h.tagName[1]) add(l.id, p.pid, head, 'đề mục chưa có nội dung'); }
      });
      const N = numsOf(P.map(p => p.h.replace(/data-g="[^"]*"/g, '')).join(' ')), pl = low1(all.join(' '));
      A.study.cardsOf(l.id).filter(c => !c.by).forEach(c => { const q = [c.q, c.a, ...(c.opts ? [c.opts[c.ok]] : []), ...(c.steps || []), ...(c.parts || []).flatMap(p => [p.a])].join(' '), x = [...numsOf((c.t === 'case' || c.t === 'ddx' || c.t === 'mcq') ? q.replace(c.q, '') : q)].filter(n => !N.has(n) && +n > 5); if (x.length) add(l.id, c.pid, 'Câu hỏi: ' + plainOf(c.q).slice(0, 60), `số ${x.slice(0, 4).join(', ')} không có trong bài`); });
      [...S().notes.values()].filter(n => !n.del && n.l === l.id && !pl.includes(low1(n.term))).forEach(n => add(l.id, '', 'Chú thích: ' + n.term, 'thuật ngữ không còn xuất hiện trong bài'));
    }
    await Promise.all([...imgs].map(([s, w]) => new Promise(ok => { const i = new Image(), t = setTimeout(ok, 15000); i.onload = () => { clearTimeout(t); ok(); }; i.onerror = () => { clearTimeout(t); w.forEach(x => add(...x, 'hình không mở được')); ok(); }; i.src = s; })));
    if (S().conflicts.size) out.unshift({ head: 'Toàn app', msg: `${S().conflicts.size} chỗ hai máy cùng sửa, cần chọn bản giữ lại` }); A.status(); return out;
  }
  async function checkUi() {
    const L = await check(), name = x => (x.l ? S().lessons.get(x.l).title + ' › ' : '') + x.head; if (!L.length) return say('Kiểm tra các bài', 'Không thấy lỗi nào về ký hiệu, hình, đề mục, sơ đồ, câu hỏi. Phần này không kiểm tra đúng sai về y khoa.');
    const old = L.filter(x => x.msg === 'còn dấu kiểu cũ').length, box = el('div', { className: 'mn' }, ...L.slice(0, 150).map(x => { const b = el('button', { onclick: guard(async () => { $('dlg').close(); if (x.l) { await A.openAt(x.l, x.find || x.head, x.find ? undefined : x.pid || undefined); } }) }); b.append(el('b', { textContent: x.msg }), el('small', { textContent: name(x) })); return b; }));
    const r = await dialog(`Có ${L.length} chỗ cần xem`, box, [['Đóng', 1, 1], ['Chép danh sách', 2], ...(old ? [['Đổi hết dấu kiểu cũ', 3]] : [])]); if (r === 2) await copy(L.map(x => `${name(x)}: ${x.msg}`).join('\n')); if (r === 3) await fixMarks();
  }
  async function fixMarks() { let n = 0; await A.stopEdit(); for (const l of lessons()) for (const p of S().lessonParts(l.id)) { const r = convertMarks(p.h.replace(/data-g="[^"]*"/g, m => m)); if (r.n && r.html !== p.h) { n += r.n; S().stage(p.pid, { l: p.l, n: p.n, h: r.html }, p.rev); } } await S().flush(); A.repaint(); say('Đổi dấu', `Đã đổi ${n} dấu. Bản cũ nằm trong Lịch sử phiên bản của từng bài.`); }
  // ---- dán câu hỏi
  async function pasteCards(l) {
    const t = area('Dán các câu hỏi vào đây'), r = await dialog('Dán nhiều câu hỏi', el('div', {}, el('p', { textContent: 'Chưa có câu hỏi? Bấm Chép lời nhắc trong thẻ Câu hỏi, dán vào ChatGPT, Gemini hoặc Claude, rồi chép kết quả về đây.' }), t), [['Đọc câu hỏi', () => t.value, 1], ['Hủy', null]]); if (!r || !r.trim()) return;
    const C = parseCards(r), N = numsOf(S().lessonParts(l).map(p => p.h.replace(/data-g="[^"]*"/g, '')).join(' ')), R = A.rows(l); if (!C.length) return say('Dán câu hỏi', 'Không thấy câu nào. Mỗi câu cần bắt đầu bằng một dòng như [Điền khuyết] hoặc [Trắc nghiệm].');
    const box = el('div', { className: 'imp' }); C.forEach(c => { if (!c.bad) { const q = [c.a, ...(c.t === 'cloze' ? [c.q] : []), ...(c.opts ? [c.opts[c.ok]] : []), ...(c.steps || []), ...(c.parts || []).map(p => p.a)].join(' '); c.warn = [...numsOf(q)].filter(n => !N.has(n) && +n > 5); const s = low1(c.sec || ''), m = s && R.find(x => low1(x.head) === s) || s && R.find(x => low1(x.head).includes(s)); c.pid = m ? m.pid : ''; } c.on = !c.bad; const k = el('input', { type: 'checkbox', checked: c.on, disabled: !!c.bad, ariaLabel: 'Nhận câu này', onchange: () => { c.on = k.checked; } }); box.append(el('div', {}, k, el('span', {}, el('b', { textContent: c.name + ': ' }), plainOf(c.q || escH(c.raw)).slice(0, 150)), c.bad ? el('small', { className: 'bad', textContent: c.bad }) : c.warn.length ? el('small', { className: 'bad', textContent: `Số ${c.warn.join(', ')} không có trong bài, hãy kiểm lại` }) : '')); });
    if (!await dialog(`Đọc được ${C.filter(c => !c.bad).length}/${C.length} câu`, box, [['Lưu các câu đã chọn', 1, 1], ['Hủy', null]])) return; let n = 0, at = Date.now();
    C.filter(c => c.on && !c.bad).forEach(c => { const d = { l, pid: c.pid || '', t: c.t, v: c.v, q: c.q, a: c.a || '', made: at + n++, del: false }; if (c.steps) d.steps = c.steps; if (c.opts) { d.opts = c.opts; d.ok = c.ok; } if (c.parts) d.parts = c.parts; S().put('cards/c' + rid(), d); }); A.study.badge(); A.panel().draw(); return n;
  }
  // ---- lời nhắc soạn sẵn
  const toText = h => { const b = new DOMParser().parseFromString(h, 'text/html').body, out = [], walk = (n, d) => { for (const c of n.children) { const t = c.tagName; if (/^H[1-6]$/.test(t)) out.push('\n' + '#'.repeat(+t[1]) + ' ' + c.textContent.trim()); else if (t === 'UL' || t === 'OL') [...c.children].forEach((li, i) => { const k = li.cloneNode(true); k.querySelectorAll('ul,ol').forEach(x => x.remove()); out.push('  '.repeat(d) + (t === 'OL' ? i + 1 + '. ' : '- ') + k.textContent.replace(/\s+/g, ' ').trim()); li.querySelectorAll(':scope>ul,:scope>ol').forEach(x => { const w = document.createElement('div'); w.append(x.cloneNode(true)); walk(w, d + 1); }); }); else if (t === 'TABLE') c.querySelectorAll('tr').forEach(r => out.push('| ' + [...r.cells].map(x => x.textContent.replace(/\s+/g, ' ').trim()).join(' | ') + ' |')); else if (/^(DIV|BLOCKQUOTE|DETAILS)$/.test(t)) walk(c, d); else if (c.textContent.trim()) out.push(c.textContent.replace(/\s+/g, ' ').trim()); } }; walk(b, 0); return out.join('\n').trim(); };
  const FMT = `Viết đúng định dạng dưới đây, không thêm lời dẫn, không dùng chữ đậm. Dòng "Mục:" chép đúng tên đề mục chứa ý đó.

[Điền khuyết]
Mục: tên đề mục
Câu: một câu trong bài, chỗ cần nhớ đặt trong {{hai ngoặc nhọn}}

[Hỏi đáp ngắn]
Mục: …
Hỏi: …
Đáp: …

[Giải thích cơ chế]
Mục: …
Hỏi: Vì sao …?
Đáp: chuỗi nguyên nhân → kết quả

[Phân biệt]
Mục: …
Hỏi: …
Đáp: …

[Sắp thứ tự]
Mục: …
Hỏi: …
1. bước đầu
2. bước tiếp
3. bước cuối

[Trắc nghiệm]
Mục: …
Hỏi: một tình huống ngắn và câu hỏi
A. …
*B. đáp án đúng có dấu * ở đầu
C. …
D. …
Vì sao: vì sao đúng, vì sao các ý kia sai

[Tình huống lâm sàng]
Mục: …
Ca: tuổi, giới, lý do khám, triệu chứng
Hỏi: …
Đáp: …

[Ca cho từng phần]
Mục: …
Ca: dữ kiện ban đầu
Hỏi: …
Đáp: …
Hỏi: dữ kiện mới và câu hỏi
Đáp: …

[Tìm chỗ sai]
Mục: …
Hỏi: một nhận định có chỗ sai
Đáp: sai ở đâu, sửa thế nào, vì sao`;
  const PR = {
    cards: ['Tạo câu hỏi ôn tập', 'Dán kết quả vào thẻ Câu hỏi › Dán nhiều câu', t => `Tạo 10 câu hỏi ôn tập từ bài dưới đây: 3 câu cấp Nhớ (điền khuyết, hỏi đáp ngắn), 3 câu cấp Hiểu (giải thích cơ chế, phân biệt, sắp thứ tự), 2 câu cấp Áp dụng (trắc nghiệm, tình huống lâm sàng), 2 câu cấp Phân tích (ca cho từng phần, tìm chỗ sai).
Quy tắc:
- Đáp án chỉ lấy từ bài. Không thêm số liệu, liều thuốc hay ngưỡng nào ngoài bài. Ý nào trong bài không đủ để ra câu hỏi thì bỏ.
- Ưu tiên ý có dấu ★. Bỏ qua ý có dấu ⁇.
- Phương án nhiễu phải hợp lý và cùng loại với đáp án đúng.
${FMT}

BÀI:
${t}`],
    dg: ['Tạo sơ đồ', 'Khi soạn bài: nút Sơ đồ › Từ dàn ý, dán vào', t => `Tóm đoạn dưới đây thành một sơ đồ. Chỉ dùng ý và số liệu có trong đoạn. Tối đa 15 ô, mỗi ô ngắn gọn.
Trả lời bằng dàn ý thụt đầu dòng, không thêm lời dẫn:
# Tiêu đề nói kết luận chính
Ý gốc
  Ý con | dòng chữ nhỏ bên dưới
    [chữ trên mũi tên] Ý cháu {đỏ}
  Câu hỏi rẽ nhánh?
    [có] …
    [không] …
Ý con => Ý cháu khác: chữ trên mũi tên
> Ghi chú dưới sơ đồ
Quy ước: thụt 2 dấu cách là ô con; màu dùng được: {xanh} cho kết luận, {đỏ} cho cảnh báo; dòng có => chỉ dùng khi cần nối thêm hai ô đã có.

ĐOẠN:
${t}`],
    review: ['Kiểm nội dung bài', 'Đọc kết quả rồi tự sửa trong bài', t => `Kiểm nội dung y khoa của bài dưới đây. Tra nguồn trước khi kết luận về điều trị, liều thuốc, tiêu chuẩn chẩn đoán và ngưỡng xét nghiệm; nêu tên văn bản và năm. Không sửa cả bài.
Trả lời bằng bảng: tên đề mục | câu trong bài | vấn đề (sai, cũ, thiếu điều kiện, chưa rõ nguồn) | nên sửa thế nào | nguồn. Ý nào không tra được nguồn thì ghi "chưa tra được", không đoán. Ưu tiên ý có dấu ○ và ⁇.

BÀI:
${t}`],
    write: ['Soạn bài mới từ tài liệu', 'Dán kết quả vào Nhập bài › Dán chữ', () => `Soạn bài học từ tài liệu tôi gửi kèm. Chỉ dùng ý có trong tài liệu; ý bổ sung từ nguồn khác thì tra trước, ghi nguồn, và thêm ký tự ⊕ ở cuối ý.
Viết bằng Markdown đơn giản: # tên bài, ## và ### đề mục, gạch đầu dòng, bảng khi so sánh, chữ đậm cho thuật ngữ chính. Khung nội dung ra thi viết sau dấu >. Không dùng HTML.
Dấu dùng cuối ý: ★ thầy nhấn mạnh hoặc ra thi, † lời thầy giảng, ⁇ nghi sai hoặc lệch nguồn, ○ bổ sung chưa kiểm.
Mỗi mắt xích cơ chế nêu rõ vì sao.`]
  };
  async function prompts(only) {
    const c = A.cur(), box = el('div', { className: 'mn' }); let scope = 'sec', k = null; const P = c ? S().lessonParts(c.l) : [], pid = c && (A.pickedPid() || A.topPid()), i0 = P.findIndex(p => p.pid === pid), lv = i0 < 0 ? 0 : +(/^\s*<h([1-6])/.exec(P[i0].h) || [0, 9])[1], sec = i0 < 0 ? P : P.filter((p, i) => i === i0 || i > i0 && !P.slice(i0 + 1, i + 1).some(q => +(/^\s*<h([1-6])/.exec(q.h) || [0, 9])[1] <= lv));
    const ch = el('div', { className: 'chips' }), dr = () => ch.replaceChildren(...[['sec', 'Mục đang đọc' + (i0 >= 0 ? ': ' + (toText(P[i0].h).split('\n')[0].replace(/^#+ /, '').slice(0, 34)) : '')], ['all', 'Cả bài']].map(([v, t]) => el('button', { textContent: t, className: scope === v ? 'on' : '', onclick: () => { scope = v; dr(); } }))); if (c) dr();
    const res = el('p', { className: 'hint' }); Object.entries(PR).filter(([q]) => (!only || q === only) && (c || q === 'write')).forEach(([q, [t, d, f]]) => { const b = el('button', { onclick: guard(async () => { const x = f((scope === 'all' ? P : sec).map(p => toText(p.h)).join('\n')); const ok = await copy(x); api.lastPrompt = x; res.textContent = ok ? `Đã chép (${x.length.toLocaleString('vi-VN')} ký tự).${x.length > 40000 ? ' Bài dài nên tốn nhiều hạn mức; chép từng mục sẽ rẻ hơn và câu hỏi sát hơn.' : ''} Dán vào ChatGPT, Gemini hoặc Claude. Có kết quả: ${d.charAt(0).toLowerCase() + d.slice(1)}.` : 'Trình duyệt không cho chép.'; }) }); b.append(el('b', { textContent: t }), el('small', { textContent: d })); box.append(b); });
    await dialog('Chép lời nhắc cho AI', el('div', {}, c ? ch : '', box, res), [['Đóng', null]]);
  }
  async function askDg() { const t = area('Ví dụ:\n# Tiêu đề\nÝ chính\n  Nhánh 1 | chữ nhỏ\n    [nhãn] Nhánh con\n  Nhánh 2 {xanh}', 11), r = await dialog('Sơ đồ từ dàn ý', el('div', {}, el('p', { textContent: 'Mỗi dòng một ô, thụt vào là ô con. Nhận cả mã Mermaid.' }), t), [['Tạo sơ đồ', () => t.value, 1], ['Hủy', null]]); if (!r || !r.trim()) return null; const g = DGT.parse(r); if (!g) { await say('Sơ đồ', 'Chưa đọc được dàn ý này.'); return null; } return g; }
  const api = { importAsk, importFiles, pasteLesson, check, checkUi, fixMarks, pasteCards, prompts, askDg, toText };
  return api;
}
