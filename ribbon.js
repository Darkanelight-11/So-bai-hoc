// @file ribbon.js
"use strict";
// Thanh công cụ kiểu Word: thẻ, nhóm, nhãn nhóm. Mỗi nút gọi lệnh của trình soạn.
function makeRibbon(ed, host, api) {
  const mk = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
  const S = p => { const x = document.createElement('span'); x.className = 'i'; x.innerHTML = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`; return x; };
  const L = (...w) => w.map(([x, y, n]) => `<path d="M${x} ${y}h${n}"/>`).join('');
  const I = {
    undo: '<path d="M9 7L4 11l5 4"/><path d="M4 11h10a5 5 0 0 1 0 10h-3"/>', redo: '<path d="M15 7l5 4-5 4"/><path d="M20 11H10a5 5 0 0 0 0 10h3"/>',
    cut: '<circle cx="6" cy="18" r="2.500"/><circle cx="18" cy="18" r="2.500"/><path d="M8 16L17 4M16 16L7 4"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    brush: '<path d="M5 4h12v5H5zM17 6h3v6h-8v3"/><path d="M10.500 15h3v6h-3z"/>', clear: '<path d="M4 6V4h12v2M10 4L7 17M5 20h6"/><path d="M15 14l6 6M21 14l-6 6"/>',
    ul: '<circle cx="4.500" cy="6" r="1"/><circle cx="4.500" cy="12" r="1"/><circle cx="4.500" cy="18" r="1"/>' + L([9, 6, 11], [9, 12, 11], [9, 18, 11]), ol: '<path d="M3.500 5l1.500-1v5M3.500 14.500c0-2 3-1.500 2.500.300L3.500 18H6.500"/>' + L([10, 6, 10], [10, 12, 10], [10, 18, 10]),
    out: L([4, 5, 16], [11, 10, 9], [11, 14, 9], [4, 19, 16]) + '<path d="M7 9l-3 3 3 3"/>', ind: L([4, 5, 16], [11, 10, 9], [11, 14, 9], [4, 19, 16]) + '<path d="M4 9l3 3-3 3"/>',
    al: L([4, 5, 16], [4, 10, 10], [4, 15, 16], [4, 20, 10]), ac: L([4, 5, 16], [7, 10, 10], [4, 15, 16], [7, 20, 10]), ar: L([4, 5, 16], [10, 10, 10], [4, 15, 16], [10, 20, 10]), aj: L([4, 5, 16], [4, 10, 16], [4, 15, 16], [4, 20, 16]),
    lh: L([11, 6, 9], [11, 12, 9], [11, 18, 9]) + '<path d="M5 5v14M3 7l2-2 2 2M3 17l2 2 2-2"/>', find: '<circle cx="10.500" cy="10.500" r="6"/><path d="M15 15l5 5"/>', all: '<rect x="4" y="4" width="16" height="16" rx="1" stroke-dasharray="3 3"/><path d="M8 12h8"/>',
    table: '<rect x="3" y="4" width="18" height="16" rx="1.500"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/>', img: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.500" cy="9.500" r="1.500"/><path d="M4 18l5-5 4 4 3-3 4 4"/>', fx: '<path d="M3 13l2-1 3 7 5-14h8"/><path d="M14 11l5 7M19 11l-5 7"/>',
    fold: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l2 2 2-2M14 10h4M7 15h11"/>', sym: '<path d="M4 20h5v-3a7 7 0 1 1 6 0v3h5"/>', hr: '<path d="M3 12h18"/>', dg: '<rect x="8" y="3" width="8" height="5" rx="1"/><rect x="2" y="16" width="8" height="5" rx="1"/><rect x="14" y="16" width="8" height="5" rx="1"/><path d="M12 8v4M6 16v-4h12v4"/>', link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
    ra: '<rect x="4" y="13" width="16" height="6"/><path d="M12 10V4M9 7h6"/>', rb: '<rect x="4" y="5" width="16" height="6"/><path d="M12 20v-6M9 17h6"/>', rd: '<rect x="4" y="9" width="16" height="6"/><path d="M9 19l6 0"/>', cl: '<rect x="13" y="4" width="6" height="16"/><path d="M10 12H4M7 9v6"/>', cr: '<rect x="5" y="4" width="6" height="16"/><path d="M20 12h-6M17 9v6"/>', cd: '<rect x="9" y="4" width="6" height="16"/><path d="M18 12h3"/>',
    mg: '<rect x="3" y="6" width="18" height="12"/><path d="M7 12h3M17 12h-3M8.500 10.500L10 12l-1.500 1.500M15.500 10.500L14 12l1.500 1.500"/>', sp: '<rect x="3" y="6" width="18" height="12"/><path d="M12 6v12"/>', hd: '<rect x="3" y="4" width="18" height="16"/><path d="M3 9h18" stroke-width="4"/>', del: '<rect x="3" y="4" width="18" height="16"/><path d="M8 8l8 8M16 8l-8 8"/>'
  };
  const run = (c, v) => { ed.focus(); ed.execCommand(c, false, v); ed.nodeChanged(); api.soon(); };
  const act = f => { ed.focus(); ed.undoManager.transact(f); ed.nodeChanged(); api.soon(); };
  const watch = [];
  let pop = null; const shut = () => { if (pop) { pop.remove(); pop = null; } };
  // Giữ vùng chọn trong bài khi bấm nút.
  const keep = e => { e.addEventListener('mousedown', v => v.preventDefault()); return e; };
  const btn = (icon, tip, f, st, text) => { const b = keep(mk('button', { type: 'button', title: tip, ariaLabel: tip, className: text ? 'tx' : '' }, ...(typeof icon === 'string' && I[icon] ? [S(I[icon])] : icon ? [icon] : []), ...(text ? [mk('span', { className: 'lb', textContent: text })] : []))); b.onclick = () => { shut(); f(b); }; if (st) watch.push(() => b.setAttribute('aria-pressed', !!st())); return b; };
  const drop = (b, fill) => { if (pop && pop.o === b) { shut(); return; } shut(); pop = keep(mk('div', { className: 'rpop' })); pop.o = b; fill(pop); document.getElementById('main').append(pop); const r = b.getBoundingClientRect(); pop.style.left = Math.max(6, Math.min(r.left, innerWidth - pop.offsetWidth - 6)) + 'px'; pop.style.top = r.bottom + 4 + 'px'; };
  const list = (b, items, now) => drop(b, p => items.forEach(([t, f, sty]) => { const x = mk('button', { type: 'button', textContent: t }); if (sty) x.style.cssText = sty; if (now === t) x.setAttribute('aria-pressed', true); x.onclick = () => { shut(); f(); }; p.append(x); }));
  const arrow = (tip, f) => { const b = btn('', tip, () => {}, null, ''); b.className = 'ar'; b.textContent = '▾'; b.onclick = () => f(b); return b; };
  const fm = n => ed.formatter.match(n), T = (t, css) => { const s = mk('span', { textContent: t, className: 'g' }); s.style.cssText = css || ''; return s; };
  const group = (name, ...rows) => mk('div', { className: 'rg' }, mk('div', { className: 'rr' }, ...rows.map(r => Array.isArray(r) ? mk('div', { className: 'rw' }, ...r) : r)), mk('small', { textContent: name }));

  // --- phông và cỡ chữ (12 là cỡ thường của bài)
  const FONTS = [['Mặc định', ''], ['Times New Roman', '"Times New Roman",serif'], ['Arial', 'Arial,sans-serif'], ['Georgia', 'Georgia,serif'], ['Courier New', '"Courier New",monospace']], SIZES = [9, 10, 11, 12, 13, 14, 16, 18, 20, 24, 28, 36];
  const node = () => ed.selection.getNode(), px = () => parseFloat(getComputedStyle(node()).fontSize) / parseFloat(getComputedStyle(document.documentElement).fontSize) * 12;
  const setSize = n => run('FontSize', n === 12 && !isHead() ? '' : +(n / 12).toFixed(4) + 'rem'), isHead = () => !!ed.dom.getParent(node(), 'h1,h2,h3,h4,h5,h6');
  const fontB = btn('', 'Phông chữ', b => {}, null, 'Mặc định'), sizeB = btn('', 'Cỡ chữ', b => {}, null, '12'); fontB.className = 'sl w'; sizeB.className = 'sl';
  fontB.onclick = () => list(fontB, FONTS.map(([t, v]) => [t, () => v ? run('FontName', v) : act(() => ed.formatter.remove('fontname')), v && 'font-family:' + v]), fontB.textContent);
  sizeB.onclick = () => list(sizeB, SIZES.map(n => [String(n), () => setSize(n)]), sizeB.textContent);
  watch.push(() => { const f = getComputedStyle(node()).fontFamily.toLowerCase(); fontB.textContent = (FONTS.slice(1).find(([t]) => f.startsWith('"' + t.toLowerCase()) || f.startsWith(t.toLowerCase())) || FONTS[0])[0]; sizeB.textContent = Math.round(px()); });
  const bump = d => { const n = Math.round(px()), k = d > 0 ? SIZES.find(x => x > n) : [...SIZES].reverse().find(x => x < n); if (k) setSize(k); };
  // --- đổi chữ hoa, chữ thường
  const recase = how => act(() => {
    const r = ed.selection.getRng(); if (r.collapsed) return;
    const root = r.commonAncestorContainer, ns = []; if (root.nodeType === 3) ns.push(root); else { const w = document.createTreeWalker(root, 4); let n; while (n = w.nextNode()) if (r.intersectsNode(n) && !n.parentElement.closest('.math')) ns.push(n); }
    const a = r.startContainer, ao = r.startOffset, z = r.endContainer, zo = r.endOffset; let first = true;
    ns.forEach(n => { const i = n === a ? ao : 0, j = n === z ? zo : n.data.length; let t = n.data.slice(i, j); if (!t) return;
      if (how === 'U') t = t.toLocaleUpperCase('vi'); else if (how === 'l') t = t.toLocaleLowerCase('vi'); else if (how === 'T') t = t.toLocaleLowerCase('vi').replace(/(^|[^\p{L}\p{N}])(\p{L})/gu, (m, x, y) => x + y.toLocaleUpperCase('vi')); else { t = t.toLocaleLowerCase('vi').replace(/([.!?]\s+)(\p{L})/gu, (m, x, y) => x + y.toLocaleUpperCase('vi')); if (first) t = t.replace(/\p{L}/u, y => y.toLocaleUpperCase('vi')); }
      first = false; n.data = n.data.slice(0, i) + t + n.data.slice(j); });
    const q = document.createRange(); q.setStart(a, Math.min(ao, a.length ?? a.childNodes.length)); q.setEnd(z, Math.min(zo, z.length ?? z.childNodes.length)); ed.selection.setRng(q);
  });
  // --- màu: nút chính dùng lại màu vừa chọn, mũi tên mở bảng màu
  const paint = (pre, opts, tip, face) => {
    let last = opts[0][0]; const off = () => opts.forEach(([k]) => ed.formatter.remove(pre + k)), set = k => act(() => { off(); if (k) ed.formatter.apply(pre + k); });
    const b = btn(face, tip, () => set(last)), show = () => { b.style.setProperty('--c', opts.find(o => o[0] === last)[2]); }; b.classList.add('cl'); show();
    return mk('span', { className: 'sp' }, b, arrow('Chọn ' + tip.toLowerCase(), a => drop(a, p => { p.classList.add('sw'); opts.forEach(([k, t, c]) => { const x = mk('button', { type: 'button', title: t, ariaLabel: t }); x.style.background = c; x.onclick = () => { shut(); last = k; show(); set(k); }; p.append(x); }); const n = mk('button', { type: 'button', className: 'no', textContent: 'Bỏ màu' }); n.onclick = () => { shut(); set(null); }; p.append(n); })));
  };
  // --- chép định dạng
  const INL = ['bold', 'italic', 'underline', 'strikethrough', 'subscript', 'superscript', ...['do', 'cam', 'luc', 'lam', 'tim'].map(x => 't-' + x), ...['v', 'l', 'd', 'x'].map(x => 'm-' + x)];
  let brush = null; const brushB = btn('brush', 'Chép định dạng: bấm nút, rồi quét vào chỗ muốn áp dụng', () => { if (brush) { brush = null; } else brush = { f: INL.filter(fm), size: ed.dom.getStyle(ed.dom.getParent(node(), 'span[style*="font-size"]') || node(), 'font-size'), h: (ed.dom.getParent(node(), 'h1,h2,h3,h4,h5,h6') || {}).tagName }; paper(); }, () => !!brush, 'Chép định dạng');
  const paper = () => { ed.getBody().style.cursor = brush ? 'copy' : ''; brushB.setAttribute('aria-pressed', !!brush); };
  const onUp = () => setTimeout(() => { if (!brush || ed.selection.isCollapsed()) return; const b = brush; brush = null; act(() => { if (b.h) ed.execCommand('FormatBlock', false, b.h.toLowerCase()); ed.execCommand('RemoveFormat'); INL.forEach(x => ed.formatter.remove(x)); b.f.forEach(x => ed.formatter.apply(x)); if (/rem$/.test(b.size || '')) ed.execCommand('FontSize', false, b.size); }); paper(); });
  ed.on('mouseup touchend', onUp);

  const cmd = (i, tip, c, q, v) => btn(i, tip, () => run(c, v), q);
  const lhB = btn('lh', 'Giãn dòng', () => {}); lhB.onclick = () => list(lhB, ['1', '1.15', '1.5', '2'].map(n => [n.replace('.', ','), () => run('LineHeight', n)]).concat([['Mặc định', () => act(() => ed.formatter.remove('lineheight'))]]));
  const aaB = btn('', 'Đổi chữ hoa, chữ thường', () => {}, null, 'Aa'); aaB.onclick = () => list(aaB, [['Hoa đầu câu', () => recase('S')], ['chữ thường', () => recase('l')], ['CHỮ HOA', () => recase('U')], ['Hoa Mỗi Từ', () => recase('T')]]);
  const style = (t, cls, f, q) => { const b = btn('', t, f, q, t); b.append(mk('span', { className: 'sh', textContent: t.replace('Đề mục ', 'Mục ').replace(' ra thi', '').replace('Đoạn văn', 'Đoạn') })); b.className = 'st ' + cls; return b; };
  const styles = mk('div', { className: 'rs' }, style('Đoạn văn', '', () => run('FormatBlock', 'p'), () => !isHead() && !fm('co')), ...[1, 2, 3, 4, 5, 6].map(n => style('Đề mục ' + n, 'h' + n, () => run('FormatBlock', 'h' + n), () => !!ed.dom.getParent(node(), 'h' + n))), style('Khung ra thi', 'kh', () => act(() => ed.formatter.toggle('co')), () => fm('co')));

  const kieu = group('Kiểu', styles); kieu.classList.add('ki');
  const home = [
    group('Bảng tạm', [cmd('undo', 'Hoàn tác (Ctrl+Z)', 'Undo'), cmd('redo', 'Làm lại (Ctrl+Y)', 'Redo'), cmd('cut', 'Cắt (Ctrl+X)', 'Cut'), cmd('copy', 'Sao chép (Ctrl+C)', 'Copy')], [brushB]),
    group('Phông chữ', [fontB, sizeB, btn(T('A⁺', 'font-size:17px'), 'Tăng cỡ chữ', () => bump(1)), btn(T('A⁻', 'font-size:14px'), 'Giảm cỡ chữ', () => bump(-1)), aaB, btn('clear', 'Xóa định dạng', () => act(() => { ed.execCommand('RemoveFormat'); INL.forEach(x => ed.formatter.remove(x)); }))],
      [cmd(T('B', 'font-weight:700'), 'Đậm (Ctrl+B)', 'Bold', () => fm('bold')), cmd(T('I', 'font-style:italic;font-family:Georgia,serif'), 'Nghiêng (Ctrl+I)', 'Italic', () => fm('italic')), cmd(T('U', 'text-decoration:underline'), 'Gạch chân (Ctrl+U)', 'Underline', () => fm('underline')), cmd(T('ab', 'text-decoration:line-through'), 'Gạch ngang', 'Strikethrough', () => fm('strikethrough')), cmd(T('x₂'), 'Chỉ số dưới', 'Subscript', () => fm('subscript')), cmd(T('x²'), 'Chỉ số trên', 'Superscript', () => fm('superscript')),
        paint('m-', [['v', 'Vàng', '#f2d43a'], ['l', 'Xanh lá', '#6fce83'], ['d', 'Hồng', '#f08fa0'], ['x', 'Xanh dương', '#6db9f2']], 'Tô nền', S('<path d="M14 4l6 6-8 8H8l-2-2v-4z"/><path d="M6 16l-3 3h5"/>')), paint('t-', [['do', 'Đỏ', '#d8402f'], ['cam', 'Cam', '#d5791a'], ['luc', 'Xanh lá', '#2f9a52'], ['lam', 'Xanh dương', '#2f7fd6'], ['tim', 'Tím', '#9a55d6']], 'Màu chữ', T('A', 'font-weight:700'))]),
    group('Đoạn văn', [cmd('ul', 'Dấu đầu dòng', 'InsertUnorderedList', () => ed.queryCommandState('InsertUnorderedList')), cmd('ol', 'Đánh số', 'InsertOrderedList', () => ed.queryCommandState('InsertOrderedList')), cmd('out', 'Giảm thụt lề', 'Outdent'), cmd('ind', 'Tăng thụt lề', 'Indent')],
      [cmd('al', 'Căn trái', 'JustifyLeft', () => fm('alignleft')), cmd('ac', 'Căn giữa', 'JustifyCenter', () => fm('aligncenter')), cmd('ar', 'Căn phải', 'JustifyRight', () => fm('alignright')), cmd('aj', 'Căn đều', 'JustifyFull', () => fm('alignjustify')), lhB]),
    kieu,
    group('Chỉnh sửa', [btn('find', 'Tìm và thay thế trong bài (Ctrl+F)', () => run('SearchReplace'), null, 'Tìm, thay')], [btn('all', 'Chọn tất cả (Ctrl+A)', () => run('SelectAll'), null, 'Chọn hết')])
  ];
  const big = (i, t, tip, f) => btn(i, tip, f, null, t);
  const tabB = big('table', 'Bảng', 'Chèn bảng', () => {}); tabB.onclick = () => drop(tabB, p => {
    p.classList.add('gd'); const n = mk('b', { textContent: 'Chọn số cột và hàng' }), g = mk('div'); p.append(n, g);
    for (let r = 1; r <= 7; r++) for (let c = 1; c <= 8; c++) { const x = mk('button', { type: 'button', ariaLabel: `${c} cột, ${r} hàng` }); x.onmouseenter = x.onfocus = () => { n.textContent = `${c} cột × ${r} hàng`;[...g.children].forEach((y, i) => y.classList.toggle('on', i % 8 < c && Math.floor(i / 8) < r)); }; x.onclick = () => { shut(); run('mceInsertTable', { rows: r, columns: c }); }; g.append(x); }
  });
  const dauB = btn(T('★', 'font-size:16px'), 'Chèn dấu: ra thi, chưa kiểm, thêm mới…', () => {}, null, 'Dấu'); dauB.firstChild.classList.add('i');
  dauB.onclick = () => list(dauB, api.marks.map(([c, t]) => [c + '\u2002' + t, () => api.mark(ed, c)]));
  const dgB = btn('dg', 'Chèn sơ đồ ô và mũi tên, sửa được ngay trong bài', () => {}, null, 'Sơ đồ');
  dgB.onclick = () => list(dgB, [['Sơ đồ mới', () => api.dg(ed)], ['Từ dàn ý…', () => api.dg(ed, true)]]);
  const insert = group('Chèn', [tabB, big('img', 'Hình ảnh', 'Chèn hình từ máy', () => { const f = mk('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif' }), bm = ed.selection.getBookmark(2); f.onchange = api.guard(async () => { if (!f.files[0]) return; const u = await api.putImage(f.files[0]); ed.focus(); ed.selection.moveToBookmark(bm); ed.insertContent(`<img src="${u}" alt="" width="500">`); api.soon(); }); f.click(); }), big('fold', 'Thu gọn', 'Chèn mục thu gọn: bấm mới mở, dùng để giấu đáp án', () => run('InsertAccordion')), big('fx', 'Công thức', 'Chèn công thức', () => api.formula(ed))], [big('sym', 'Ký hiệu', 'Chèn ký hiệu đặc biệt', () => run('mceShowCharmap')), big('link', 'Liên kết', 'Chèn liên kết trang web', () => run('mceLink')), dgB, dauB, big('hr', 'Đường kẻ', 'Chèn đường kẻ ngang', () => run('InsertHorizontalRule'))]); insert.classList.add('in');
  const tb = (i, t, c, v) => btn(i, t, () => run(c, v));
  const table = group('Bảng đang chọn', [tb('ra', 'Thêm hàng trên', 'mceTableInsertRowBefore'), tb('rb', 'Thêm hàng dưới', 'mceTableInsertRowAfter'), tb('rd', 'Xóa hàng', 'mceTableDeleteRow'), tb('hd', 'Đặt làm hàng tiêu đề', 'mceTableRowType', { type: 'header' }), tb('mg', 'Gộp ô', 'mceTableMergeCells')],
    [tb('cl', 'Thêm cột trái', 'mceTableInsertColBefore'), tb('cr', 'Thêm cột phải', 'mceTableInsertColAfter'), tb('cd', 'Xóa cột', 'mceTableDeleteCol'), tb('sp', 'Tách ô', 'mceTableSplitCells'), tb('del', 'Xóa cả bảng', 'mceTableDelete')]); table.classList.add('ta');
  let small = false; try { small = localStorage.getItem('sbh:rib') === '1'; } catch (e) {}
  const foldB = btn('', 'Thu gọn thanh công cụ', () => { small = !small; try { localStorage.setItem('sbh:rib', small ? '1' : ''); } catch (e) {} draw(); }); foldB.className = 'rf';
  const box = mk('div', { className: 'rib' }, mk('div', { className: 'rp' }, ...home, insert, table), foldB);
  const draw = () => { box.classList.toggle('min', small); foldB.textContent = small ? '▾' : '▴'; foldB.title = foldB.ariaLabel = small ? 'Mở thanh công cụ' : 'Thu gọn thanh công cụ'; };
  host.replaceChildren(box); draw();
  const sync = () => { if (!ed.initialized || ed.removed) return; const t = !!ed.dom.getParent(node(), 'table'); box.classList.toggle('intab', t); watch.forEach(f => { try { f(); } catch (e) {} }); };
  ed.on('NodeChange', sync); sync();
  const away = v => { if (pop && !pop.contains(v.target) && !(pop.o && pop.o.contains(v.target))) shut(); }; document.addEventListener('mousedown', away, true); const esc = v => { if (v.key === 'Escape') shut(); }; document.addEventListener('keydown', esc, true);
  return () => { shut(); document.removeEventListener('mousedown', away, true); document.removeEventListener('keydown', esc, true); host.replaceChildren(); };
}
