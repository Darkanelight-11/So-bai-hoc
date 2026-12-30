// @file word.js
// Nhập và xuất Word
const CDN = new URL('lib/', document.baseURI).href;
const libs = {};
const lib = u => libs[u] = libs[u] || new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => { delete libs[u]; no(new Error('App bị thiếu file, hãy mở lại app khi có mạng')); }; document.head.append(s); });

async function readWord(file, putImage) {
  await lib(CDN + 'mammoth@1.13.0/mammoth.browser.min.js');
  const r = await mammoth.convertToHtml({ arrayBuffer: await keepColor(await file.arrayBuffer()) }, {
    styleMap: ["p[style-name='Title'] => h1:fresh", 'u => u', 'strike => s', ...Object.keys(CSSC).map(k => `r[style-name='sbh ${k}'] => span.${k}`), ...Object.entries(HL).map(([k, c]) => `highlight[color='${c}'] => mark.${k}`), 'highlight => mark'],
    convertImage: mammoth.images.imgElement(async im => {
      const b = new Blob([await im.readAsArrayBuffer()], { type: im.contentType });
      return { src: await putImage(b) };
    })
  });
  return foldAnswers(r.value);
}
// Thư viện đọc Word bỏ màu chữ. Chữ mang đúng 5 màu do app xuất ra thì gắn kiểu riêng để đọc lại được màu; màu khác giữ như cũ.
async function keepColor(buf) {
  try {
    await lib(CDN + 'jszip@3.10.1/dist/jszip.min.js'); const z = await JSZip.loadAsync(buf), f = z.file('word/document.xml'), s = z.file('word/styles.xml'); if (!f || !s) return buf;
    const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', d = new DOMParser().parseFromString(await f.async('string'), 'text/xml'), of = Object.fromEntries(Object.entries(CSSC).map(([k, v]) => [v, k])), use = new Set();
    for (const c of [...d.getElementsByTagNameNS(W, 'color')]) { const k = of[(c.getAttributeNS(W, 'val') || '').toUpperCase()], p = c.parentNode; if (!k || p.localName !== 'rPr' || p.parentNode.localName !== 'r' || [...p.children].some(e => e.localName === 'rStyle')) continue; const e = d.createElementNS(W, 'w:rStyle'); e.setAttributeNS(W, 'w:val', 'sbh' + k); p.prepend(e); use.add(k); }
    if (!use.size) return buf;
    const st = (await s.async('string')).replace(/<\/w:styles>\s*$/, [...use].map(k => `<w:style w:type="character" w:customStyle="1" w:styleId="sbh${k}"><w:name w:val="sbh ${k}"/></w:style>`).join('') + '</w:styles>');
    z.file('word/document.xml', new XMLSerializer().serializeToString(d)); z.file('word/styles.xml', st); return await z.generateAsync({ type: 'arraybuffer' });
  } catch (e) { console.warn('màu chữ', e); return buf; }
}
// Dòng "Đáp án" đứng riêng: gói phần sau nó (tới đề mục kế tiếp) thành mục thu gọn.
function foldAnswers(html) {
  const b = new DOMParser().parseFromString(html, 'text/html').body;
  // Khung một ô trong Word thành khung nội dung quan trọng.
  for (const t of [...b.querySelectorAll('table')]) { const c = t.querySelectorAll('td,th'); if (c.length === 1 && !c[0].querySelector('table')) { const q = document.createElement('blockquote'); q.className = 'co'; q.append(...c[0].childNodes); t.replaceWith(q); } }
  const stop = n => /^H[1-6]$/.test(n.tagName) || n.className === 'co' || n.querySelector('h1,h2,h3,h4,h5,h6');
  for (const p of [...b.children]) if (/^Đáp án:?$/.test(p.textContent.trim().normalize('NFC')) && !/^H[1-6]$/.test(p.tagName)) {
    const d = document.createElement('details'), s = document.createElement('summary'), x = document.createElement('div');
    d.className = 'mce-accordion'; s.className = 'mce-accordion-summary'; x.className = 'mce-accordion-body'; s.textContent = 'Đáp án'; d.append(s, x);
    let n = p.nextElementSibling;
    while (n && !stop(n) && !/^Đáp án:?$/.test(n.textContent.trim().normalize('NFC'))) { const m = n.nextElementSibling; x.append(n); n = m; }
    if (x.children.length) p.replaceWith(d);
  }
  return b.innerHTML;
}

const CSSC = { 't-do': 'C3271B', 't-cam': 'C56A0E', 't-luc': '1F7A3D', 't-lam': '1763B5', 't-tim': '7A36B3' };
const HL = { 'm-l': 'green', 'm-d': 'magenta', 'm-x': 'cyan' };
async function makeWord(title, html) {
  await lib(CDN + 'docx@9.16.1/dist/index.iife.js');
  const D = window.docx, body = new DOMParser().parseFromString(html, 'text/html').body, nums = [];
  let inst = 0;
  const H = { H1: 'Heading1', H2: 'Heading2', H3: 'Heading3', H4: 'Heading4', H5: 'Heading5', H6: 'Heading6' };
  async function pic(im) {
    try {
      const b = await (await fetch(im.getAttribute('src'))).blob(), bm = await createImageBitmap(b);
      let w = Math.min(+im.getAttribute('width') || bm.width, 600), h = w * bm.height / bm.width;
      if (h > 820) { w *= 820 / h; h = 820; }
      let type = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif' }[b.type], data = await b.arrayBuffer();
      if (!type) { const c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height; c.getContext('2d').drawImage(bm, 0, 0); data = await (await new Promise(r => c.toBlob(r, 'image/png'))).arrayBuffer(); type = 'png'; }
      return new D.ImageRun({ type, data, transformation: { width: Math.round(w), height: Math.round(h) } });
    } catch (e) { return new D.TextRun({ text: '[Hình chưa tải được]', italics: true }); }
  }
  async function runs(n, f = {}) {
    const out = [];
    for (const c of n.childNodes) {
      if (c.nodeType === 3) { const t = c.data.replace(/[\n\t ]+/g, ' '); if (t) out.push(new D.TextRun({ text: t, ...f })); continue; }
      if (c.nodeType !== 1) continue;
      const g = { ...f }, t = c.tagName, st = c.style || {};
      if (t === 'BR') { out.push(new D.TextRun({ break: 1 })); continue; }
      if (t === 'IMG') { out.push(await pic(c)); continue; }
      if (c.classList.contains('mk') && c.dataset.d) { out.push(new D.TextRun({ text: `${c.textContent.trim()} (${c.dataset.d})`, ...f })); continue; }
      if (t === 'B' || t === 'STRONG' || t === 'TH') g.bold = true;
      if (t === 'I' || t === 'EM') g.italics = true;
      if (t === 'U' || /underline/.test(st.textDecoration)) g.underline = {};
      if (t === 'S' || t === 'DEL' || /line-through/.test(st.textDecoration)) g.strike = true;
      if (t === 'SUB') g.subScript = true;
      if (t === 'SUP') g.superScript = true;
      if (t === 'MARK') g.highlight = HL[c.className] || 'yellow';
      const rem = /^([\d.]+)rem$/.exec(st.fontSize || ''); if (rem) g.size = Math.round(rem[1] * 24);
      if (st.fontFamily) g.font = st.fontFamily.split(',')[0].replace(/["']/g, '').trim();
      if (CSSC[c.className]) g.color = CSSC[c.className];
      out.push(...await runs(c, g));
    }
    return out;
  }
  const BLOCK = /^(P|H[1-6]|UL|OL|TABLE|BLOCKQUOTE|DIV|HR|FIGURE|PRE|DETAILS|SUMMARY)$/;
  async function blocks(n, o = {}) {
    const out = []; let line = null;
    const para = async (el, more = {}) => out.push(new D.Paragraph({ ...o.p, ...more, children: await runs(el) }));
    const flush = async () => { if (line && line.textContent.trim() || line && line.querySelector('img')) await para(line); line = null; };
    for (const c of [...n.childNodes]) {
      if (c.nodeType !== 1 || !BLOCK.test(c.tagName)) { if (c.nodeType === 3 && !c.data.trim() && !line) continue; line = line || document.createElement('p'); line.append(c.cloneNode(true)); continue; }
      await flush();
      const t = c.tagName, al = { center: 'center', right: 'right', justify: 'both' }[c.style.textAlign], lh = parseFloat(c.style.lineHeight), sp = { ...(al && { alignment: al }), ...(lh && { spacing: { after: 60, line: Math.round(lh * 240), lineRule: 'auto' } }) };
      if (c.classList.contains('dg') && c.dataset.g) { try { await document.fonts.ready; const g = DG.dec(c.dataset.g), v = DG.canvas(g), data = await (await new Promise(r => v.c.toBlob(r, 'image/png'))).arrayBuffer(), k = Math.min(1, 610 / v.w, 850 / v.h); out.push(new D.Paragraph({ alignment: 'center', spacing: { lineRule: 'auto' }, children: [new D.ImageRun({ type: 'png', data, transformation: { width: Math.round(v.w * k), height: Math.round(v.h * k) }, altText: { title: g.t || 'Sơ đồ', description: DG.plain(g).replace(/<[^>]+>/g, ' ').slice(0, 900), name: 'Sơ đồ' } })] })); continue; } catch (e) { console.error(e); } }
      if (H[t]) await para(c, { heading: H[t], ...sp });
      else if (t === 'P' || t === 'PRE') await para(c, sp);
      else if (t === 'UL' || t === 'OL') await list(c, 0, out, ++inst, o);
      else if (t === 'TABLE') { const x = await table(c); if (x) out.push(x, new D.Paragraph('')); }
      else if (t === 'BLOCKQUOTE' && c.classList.contains('co')) { const k = await blocks(c); out.push(new D.Table({ width: { size: 100, type: 'pct' }, rows: [new D.TableRow({ children: [new D.TableCell({ shading: { fill: 'EDF5EE' }, children: k.length ? k : [new D.Paragraph('')] })] })] }), new D.Paragraph('')); }
      else if (t === 'SUMMARY') out.push(new D.Paragraph({ children: await runs(c, { bold: true }) }));
      else out.push(...await blocks(c, o));
    }
    await flush();
    return out;
  }
  async function list(ul, lv, out, id, o) {
    const ord = ul.tagName === 'OL';
    for (const li of ul.children) {
      if (li.tagName === 'UL' || li.tagName === 'OL') { await list(li, Math.min(lv + 1, 8), out, ord === (li.tagName === 'OL') ? id : ++inst, o); continue; }
      let first = true, line = document.createElement('p');
      const put = async el => {
        const m = first ? { numbering: { reference: ord ? 'so' : 'cham', level: lv, instance: id } } : { indent: { left: 360 * (lv + 1) } };
        out.push(new D.Paragraph({ ...m, children: await runs(el) })); first = false;
      };
      for (const c of [...li.childNodes]) {
        if (c.nodeType === 1 && BLOCK.test(c.tagName)) {
          if (line.textContent.trim() || line.querySelector('img')) await put(line);
          line = document.createElement('p');
          if (c.tagName === 'UL' || c.tagName === 'OL') { if (first) await put(line); await list(c, Math.min(lv + 1, 8), out, ++inst, o); }
          else if (c.tagName === 'P' || c.tagName === 'DIV') await put(c);
          else out.push(...await blocks((() => { const d = document.createElement('div'); d.append(c.cloneNode(true)); return d; })()));
        } else line.append(c.cloneNode(true));
      }
      if (line.textContent.trim() || line.querySelector('img')) await put(line);
    }
  }
  async function table(t) {
    const rows = [];
    for (const r of t.rows) {
      const cells = [];
      for (const c of r.cells) {
        const k = await blocks(c);
        cells.push(new D.TableCell({ columnSpan: c.colSpan, rowSpan: c.rowSpan, ...(c.tagName === 'TH' && { shading: { fill: 'F2F2F2' } }), margins: { top: 60, bottom: 60, left: 100, right: 100 }, children: k.length ? k : [new D.Paragraph('')] }));
      }
      if (cells.length) rows.push(new D.TableRow({ cantSplit: true, tableHeader: r.parentNode.tagName === 'THEAD', children: cells }));
    }
    return rows.length ? new D.Table({ width: { size: 100, type: 'pct' }, rows }) : null;
  }
  const lv = f => [...Array(9)].map((_, i) => ({ level: i, ...f(i), alignment: 'left', style: { paragraph: { indent: { left: 360 * (i + 1), hanging: 280 } } } }));
  const children = await blocks(body), hd = (size, color) => ({ run: { size, bold: true, color, font: 'Times New Roman' }, paragraph: { spacing: { before: 200, after: 80 } } });
  const doc = new D.Document({
    title,
    styles: { default: { document: { run: { font: 'Times New Roman', size: 24 }, paragraph: { spacing: { after: 60, line: 276, lineRule: 'auto' } } }, heading1: hd(34, '1769AA'), heading2: hd(30, '1769AA'), heading3: hd(27, '1F7A4D'), heading4: hd(25, '127A76'), heading5: hd(24, 'A85A0A'), heading6: hd(24, 'B23A37') } },
    numbering: { config: [{ reference: 'cham', levels: lv(i => ({ format: 'bullet', text: '•◦▪'[i % 3] })) }, { reference: 'so', levels: lv(i => ({ format: ['decimal', 'lowerLetter', 'lowerRoman'][i % 3], text: `%${i + 1}.` })) }] },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } }, children }]
  });
  return D.Packer.toBlob(doc);
}
