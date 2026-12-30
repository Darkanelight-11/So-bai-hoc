// @file ocr.js
"use strict";
// Đọc chữ trong ảnh ngay trên máy bằng Tesseract, dữ liệu tiếng Việt. Khoảng 6 MB, chỉ tải khi dùng tới.
let _ocr = null, _ocrBao = null;
async function mayDocChu() {
  return _ocr ||= (async () => {
    await lib('ocr/tesseract.min.js');
    const b = await fetch('ocr/vie.json').then(r => { if (!r.ok) throw new Error('Không tải được dữ liệu chữ tiếng Việt.'); return r.json(); });
    const bin = atob(b.d), u = new Uint8Array(bin.length); for (let i = 0; i < u.length; i++) u[i] = bin.charCodeAt(i);
    const goc = new URL('ocr/', document.baseURI).href;
    return Tesseract.createWorker([{ code: 'vie', data: u }], 1, { workerPath: goc + 'worker.min.js', corePath: goc + 'core.js', workerBlobURL: !window.LOCAL, gzip: true, cacheMethod: 'none', logger: m => m.status === 'recognizing text' && _ocrBao && _ocrBao(Math.round(m.progress * 100)) });
  })().then(async w => { await w.setParameters({ tessedit_pageseg_mode: '3', preserve_interword_spaces: '0' }); return w; }).catch(l => { _ocr = null; throw new Error('Không đọc được chữ trong ảnh ở cửa sổ này. ' + (l?.message || '')); });
}
// Bảng cặp từ: nền (từ điển, QĐ 162/QĐ-BYT) cộng với các bài chữ thật đang có trong app. Không học từ chữ máy đọc chưa dò.
let _nen = null, _hoc = '', _mo = null;
async function moHinh() {
  _nen = _nen || await fetch('ocr/nen.txt').then(r => { if (!r.ok) throw new Error('Không tải được bảng từ tiếng Việt.'); return r.text(); });
  const S = window.__sbh && __sbh.app.S, P = S ? [...S.parts.values()].filter(p => !p.del) : [], k = P.length + ':' + Math.max(0, ...P.map(p => p.at || 0)); if (_mo && k === _hoc) return _mo;
  const M = SUA.Model(); SUA.load(M, _nen); for (const p of P) { const b = new DOMParser().parseFromString(p.h, 'text/html').body; b.querySelectorAll('details').forEach(d => { if (/^Chữ máy đọc từ ảnh/.test(d.textContent.trim())) d.remove(); }); b.querySelectorAll('p,li,td,th,h1,h2,h3,h4,h5,h6,br,summary').forEach(x => x.after('\n\n')); M.learn(b.textContent); } _hoc = k; return _mo = M;
}
async function docAnh(nguon, bao) {
  const w = await mayDocChu(), M = await moHinh(); let im = nguon; if (nguon instanceof Blob) { im = await createImageBitmap(nguon); }
  const W0 = im.naturalWidth || im.width, H0 = im.naturalHeight || im.height, ve = r => { const c = document.createElement('canvas'); c.width = r; c.height = Math.round(H0 * r / W0); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); return c; };
  // Đọc hai lần độc lập ở hai cỡ ảnh, rồi đối chiếu
  const R1 = Math.max(1000, Math.min(3000, W0 < 1700 ? 1700 : W0)), R = []; for (const [k, r] of [R1, Math.round(R1 * .765)].entries()) { const c = ve(r); _ocrBao = p => bao && bao(Math.round(k * 50 + p / 2)); const { data } = await w.recognize(c, {}, { blocks: true, text: true }); R.push(data); c.width = c.height = 0; }
  const L = R.map((d, k) => { const o = []; (d.blocks || []).forEach((b, i) => b.paragraphs.forEach((p, j) => p.lines.forEach(l => o.push({ par: i + '.' + j, y: l.bbox.y0 / (k ? .765 : 1), wide: (l.bbox.x1 - b.bbox.x0) / Math.max(1, b.bbox.x1 - b.bbox.x0), words: l.words.map(x => ({ t: x.text, c: x.confidence })) })))); return o; }), m = SUA.merge(M, L[0], L[1]);
  return { text: m.P.join('\n'), P: m.P, n: m.n, bad: m.bad, fixed: m.fixed, tin: m.n ? Math.round((1 - m.bad / m.n) * 100) : 0 };
}
async function docPdfQuet(buf, bao) {
  const pdf = await (await pdfLib()).getDocument({ data: new Uint8Array(buf), isEvalSupported: false, verbosity: 0 }).promise, ra = []; let tin = 0;
  for (let i = 1; i <= pdf.numPages; i++) { const t = await pdf.getPage(i), v = t.getViewport({ scale: 2.2 }), k = document.createElement('canvas'); k.width = v.width; k.height = v.height; await t.render({ canvasContext: k.getContext('2d'), viewport: v }).promise; const r = await docAnh(k, p => bao && bao(`trang ${i}/${pdf.numPages}, ${p}%`)); ra.push(r.text.trim()); tin += r.tin; k.width = k.height = 0; }
  return { text: ra.join('\n\n'), tin: tin / pdf.numPages };
}
