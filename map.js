// @file map.js
"use strict";
// Mối liên quan giữa các đề mục: nối khi cùng nhắc tới những thuật ngữ ít gặp ở nơi khác.
// Thuật ngữ lấy từ chữ đậm, đề mục và từ viết tắt có trong chính bài học.
const STOPT = new Set(['chức năng', 'cấu tạo', 'đặc điểm', 'phân loại', 'nguyên tắc', 'mục tiêu', 'đại cương', 'nội dung', 'hoạt động', 'tự giải thích', 'truy xuất', 'đáp án', 'thêm mới', 'cần kiểm tra', 'nội dung thường ra thi', 'lưu ý', 'ý chính', 'nguyên nhân', 'chẩn đoán', 'điều trị', 'lâm sàng', 'xét nghiệm', 'người bệnh', 'mức độ', 'có thể', 'không có', 'phản bác', 'mở bài', 'biến chứng', 'triệu chứng', 'định nghĩa', 'cơ chế', 'so sánh', 'trường hợp', 'kết quả', 'sinh lý', 'trung ương', 'ngoại biên', 'tế bào', 'dương tính', 'âm tính', 'hay không', 'ngoài ra', 'kết luận', 'thời gian', 'mỗi năm', 'cả đời', 'vận động', 'cảm giác', 'byt', 'complex', 'yds', 'guyton', 'theo dõi điều trị', 'ở trẻ em', 'người lớn', 'thường gặp', 'quan trọng', 'ví dụ', 'một bên', 'hai bên', 'giải thích', 'mục đích', 'chỉ định', 'chống chỉ định', 'ưu điểm', 'nhược điểm']);
const tok = s => s.normalize('NFC').match(/[\p{L}\p{N}][\p{L}\p{N}⁺⁻₀-₉+]*/gu) || [];
const tidy = s => low(s).replace(/^\s*(bảng|sơ đồ|nhóm|hình|bước)\s+[a-z0-9]+\b/u, '').replace(/^[\s\divxl.)(-]+(?=[\s.)])/u, '').replace(/[^\p{L}\p{N}⁺⁻₀-₉+/\s-]/gu, ' ').replace(/\s+/g, ' ').trim();
const lowKey = s => tok(low(s)).join(' ');
// Tên hiện ra: giữ chữ hoa của bài, bỏ số thứ tự đầu dòng.
const nice = (seg, k) => { const s = tok(seg), n = k.split(' ').length; return s.slice(-n).join(' ').length ? s.slice(s.findIndex((w, i) => low(s.slice(i, i + n).join(' ')) === k)).slice(0, n).join(' ') || k : k; };
function buildGraph(rows, links = new Map()) {
  const cand = new Map(), put = (k, name) => { if (k && !STOPT.has(k) && !cand.has(k)) cand.set(k, name); };
  for (const r of rows) {
    for (const b of [...(r.bold || []), r.head]) for (const seg of b.split(/[,;:()→=\n]|\s[–—-]\s/)) {
      const k = lowKey(tidy(seg)), n = k.split(' ').length;
      if (n >= 2 && n <= 5 && k.length >= 6 && !/^\d|(^| )qđ( |$)|^(có|không|không phải|là|vì|khi|nếu|ở|sau|trước|theo) /.test(k)) put(k, nice(seg, k));
    }
    for (const w of tok(r.text)) if (/^(?=.*\p{Lu}.*\p{Lu})[\p{L}\p{N}]{3,9}$/u.test(w) && !/^[IVXLC]+$/.test(w) || /^[a-z]{7,}$/i.test(w)) put(w.toLowerCase(), w);
  }
  const syn = new Map();
  SYN.forEach(g => { const have = [...cand.keys()].filter(k => g.some(x => x.length > 2 && x === bare(k))); have.slice(1).forEach(k => syn.set(k, have[0])); });
  const has = rows.map(r => {
    const t = tok(low(r.text)), s = new Set();
    for (let i = 0; i < t.length; i++) { let g = ''; for (let n = 0; n < 5 && i + n < t.length; n++) { g = n ? g + ' ' + t[i + n] : t[i]; if (cand.has(g)) s.add(syn.get(g) || g); } }
    return s;
  });
  const df = new Map(); has.forEach(s => s.forEach(k => df.set(k, (df.get(k) || 0) + 1)));
  const N = rows.length, cap = Math.max(4, Math.min(N * .16, 26)), idf = k => Math.log((N + 1) / df.get(k));
  // Cụm dài chứa cụm ngắn cùng nơi: chỉ tính cụm dài.
  const terms = has.map(s => { const a = [...s].filter(k => df.get(k) >= 2 && df.get(k) <= cap); return new Set(a.filter(k => !a.some(m => m !== k && (' ' + m + ' ').includes(' ' + k + ' ') && df.get(m) === df.get(k)))); });
  const norm = terms.map(s => Math.sqrt([...s].reduce((a, k) => a + idf(k) ** 2, 0)) || 1), all = [];
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
    const sh = []; terms[i].forEach(k => { if (terms[j].has(k)) sh.push(k); });
    if (!sh.length) continue;
    const w = sh.reduce((a, k) => a + idf(k) ** 2, 0), s = w / (norm[i] * norm[j]);
    if (sh.length > 1 || df.get(sh[0]) <= 3 && sh[0].split(' ').length > (rows[i].l === rows[j].l ? 1 : 2)) all.push({ i, j, s: s * (1 + Math.min(sh.length, 5) * .15), why: sh.sort((a, b) => idf(b) - idf(a)).slice(0, 5).map(k => cand.get(k)) });
  }
  all.sort((a, b) => b.s - a.s);
  const deg = new Array(N).fill(0), out = [], id = r => r.pid, key = (a, b) => a < b ? a + '~' + b : b + '~' + a, done = new Set();
  const at = new Map(rows.map((r, i) => [r.pid, i]));
  for (const [k, v] of links) if (v.on && at.has(v.a) && at.has(v.b)) { const i = at.get(v.a), j = at.get(v.b); done.add(k); deg[i]++; deg[j]++; out.push({ i, j, s: 1, why: ['bạn tự nối'], own: true }); }
  for (const e of all) {
    const k = key(id(rows[e.i]), id(rows[e.j]));
    if (done.has(k) || links.has(k)) continue;
    if (e.s < .1 || Math.min(deg[e.i], deg[e.j]) >= 4 || Math.max(deg[e.i], deg[e.j]) >= 9) continue;
    deg[e.i]++; deg[e.j]++; out.push(e);
  }
  return { rows, edges: out, deg };
}
if (typeof module !== 'undefined') module.exports = { buildGraph };
