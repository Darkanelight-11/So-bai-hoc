// @file sync.js
// Kho bài học: đọc trực tiếp từ db, ghi từng mục, không ghi đè im lặng.
// parts/{pid}: {l bài, n thứ tự, h nội dung, rev, anc các rev trước, dev, at, del}
const NOW = () => Date.now();
const rid = () => Math.random().toString(36).slice(2, 10);
const LSP = 'sbh:d:', LSO = 'sbh:o:';

class Store {
  constructor({ db, ls, dev, emit, delay = 2000 }) {
    Object.assign(this, { db, ls, dev, emit, delay });
    this.parts = new Map(); this.lessons = new Map(); this.conflicts = new Map(); this.links = new Map();
    this.notes = new Map(); this.cards = new Map(); this.srs = new Map(); this.out = new Map(); // chú thích, câu hỏi, lịch ôn và hàng chờ gửi
    this.pend = new Map();      // mục chưa gửi xong
    this.wrote = new Set();     // rev do máy này ghi
    this.mine = new Map();      // bản cuối máy này ghi cho từng mục
    this.histAt = new Map();
    this.live = false; this.back = 0; this.busy = false; this.err = null;
    this.loadDrafts();
  }
  loadDrafts() {
    try {
      for (let i = 0; i < this.ls.length; i++) {
        const k = this.ls.key(i);
        if (k && k.startsWith(LSO)) { const o = JSON.parse(this.ls.getItem(k)), [c, id] = k.slice(LSO.length).split('/'); this.out.set(c + '/' + id, o); this[c].set(id, o.data); }
        if (k && k.startsWith(LSP)) this.pend.set(k.slice(LSP.length), JSON.parse(this.ls.getItem(k)));
      }
    } catch (e) { /* không có bộ nhớ trình duyệt */ }
  }
  draft(pid) {
    try {
      const p = this.pend.get(pid);
      if (p) this.ls.setItem(LSP + pid, JSON.stringify(p)); else this.ls.removeItem(LSP + pid);
      this.draftBad = false;
    } catch (e) { this.draftBad = true; }
  }
  start() {
    const die = e => { this.dead = e.code || 'unavailable'; this.emit('dead', this.dead); };
    this.db.collection('lessons').onSnapshot(s => { this.fill(this.lessons, s); this.emit('lessons'); }, die);
    this.db.collection('conflicts').onSnapshot(s => { this.fill(this.conflicts, s); this.emit('conflicts'); }, die);
    this.db.collection('links').onSnapshot(s => { this.fill(this.links, s); this.emit('links'); }, () => {});
    for (const c of ['notes', 'cards', 'srs']) this.db.collection(c).onSnapshot(s => {
      this.fill(this[c], s); this.out.forEach((o, p) => { if (p.startsWith(c + '/')) this[c].set(p.slice(c.length + 1), o.data); }); this.emit(c);
    }, die);
    this.db.collection('parts').onSnapshot(s => this.onParts(s), die);
  }
  fill(map, s) { map.clear(); s.docs.forEach(d => map.set(d.id, d.data())); }
  onParts(s) {
    const first = !this.live && !s.metadata.fromCache;
    if (!s.metadata.fromCache) this.live = true;
    const changed = [];
    for (const c of s.docChanges()) {
      const pid = c.doc.id, d = c.doc.data(), old = this.parts.get(pid);
      if (c.type === 'removed') { this.parts.delete(pid); if (old) changed.push([pid, null]); continue; }
      this.parts.set(pid, d);
      if (old && old.rev === d.rev) continue;
      if (!this.wrote.has(d.rev)) { this.checkLost(pid, d); changed.push([pid, d]); }
    }
    this.emit('parts', { changed, first });
    if (first && this.pend.size) this.flush();
    if (first && this.out.size) this.send();
  }
  // Máy kia ghi mà không thấy bản của máy này: giữ bản này lại thành bản thứ hai.
  checkLost(pid, d) {
    const m = this.mine.get(pid);
    if (!m) return;
    this.mine.delete(pid);
    if ((d.anc || []).includes(m.rev) || d.h === m.h || m.del) return;
    this.keepCopy(pid, { ...m, l: d.l, dev: this.dev }).catch(() => {
      if (!this.pend.has(pid)) { this.pend.set(pid, { l: d.l, n: d.n, h: m.h, base: m.rev }); this.draft(pid); this.later(); }
    });
  }
  keepCopy(pid, c) {
    return this.db.doc('conflicts/' + pid + '-' + c.rev).set({ pid, l: c.l, h: c.h, n: c.n ?? 0, dev: c.dev || '', at: c.at || NOW(), made: NOW() });
  }
  stage(pid, v, base) {
    const old = this.pend.get(pid);
    this.pend.set(pid, { ...v, base: old ? old.base : (base || '') });
    this.draft(pid); this.later(); this.emit('status');
  }
  // Ghi một chú thích, câu hỏi hoặc lịch ôn: hiện ngay, giữ trên máy, gửi khi có mạng.
  put(path, data) {
    const [c, id] = path.split('/'), old = this.out.get(path), cur = this[c].get(id);
    const o = { data: { ...data, rev: rid(), dev: this.dev, at: NOW() }, base: old ? old.base : (cur && cur.rev) || '' };
    this[c].set(id, o.data); this.out.set(path, o);
    try { this.ls.setItem(LSO + path, JSON.stringify(o)); } catch (e) { this.draftBad = true; }
    this.emit(c); clearTimeout(this.to); this.to = setTimeout(() => this.send(), 150); return id;
  }
  async send() {
    if (this.sending) { this.resend = true; return; }
    this.sending = true; let bad = false;
    for (const [path, o] of [...this.out]) try {
      const ref = this.db.doc(path), s = await ref.get();
      if (s.metadata && s.metadata.fromCache && !s.metadata.hasPendingWrites) throw { code: 'unavailable' };
      const cur = s.exists ? s.data() : null, c = path.split('/')[0]; let skip = false;
      if (cur && cur.rev !== o.base && cur.rev !== o.data.rev) {
        if (c === 'srs') skip = (cur.last || 0) > (o.data.last || 0);
        else if (!cur.del) await this.db.doc(path + '-' + cur.rev).set({ ...cur, copy: true });
      }
      if (!skip) await ref.set(o.data);
      const now = this.out.get(path);
      if (now === o) { this.out.delete(path); try { this.ls.removeItem(LSO + path); } catch (e) {} if (skip) this[c].set(path.split('/')[1], cur); } else { now.base = o.data.rev; this.resend = true; }
    } catch (e) { this.err = e.code || 'unavailable'; bad = true; break; }
    this.sending = false; if (!bad && !this.pend.size) this.err = null;
    if (bad) { clearTimeout(this.to); this.to = setTimeout(() => this.send(), 5000); } else if (this.resend) { this.resend = false; this.send(); }
    this.emit('status');
  }
  later(ms = this.delay) { clearTimeout(this.tm); this.tm = setTimeout(() => this.flush(), ms); }
  async flush() {
    if (this.busy) { this.again = true; return; }
    clearTimeout(this.tm); if (this.out.size) this.send();
    if (!this.pend.size) return;
    this.busy = true; this.err = null; this.emit('status');
    // Gửi phần mới hoặc dài ra trước, phần xóa sau cùng: đứt giữa chừng thì thừa chứ không thiếu chữ.
    const order = [...this.pend.keys()].sort((a, b) => this.rank(a) - this.rank(b));
    try {
      for (const pid of order) await this.save(pid);
      this.back = 0;
    } catch (e) {
      this.err = e.code || 'unavailable';
      this.back = Math.min(30000, (this.back || 1500) * 2);
      if (!['invalid_argument', 'quota_exceeded', 'revoked'].includes(this.err)) this.later(this.back);
    }
    this.busy = false;
    if (this.again) { this.again = false; if (!this.err) this.later(300); }
    this.emit('status');
  }
  rank(pid) { const p = this.pend.get(pid), o = this.parts.get(pid); return p.del ? 9 : !o ? 0 : p.h.length >= o.h.length ? 1 : 2; }
  async save(pid) {
    const p = this.pend.get(pid);
    if (!p) return;
    const ref = this.db.doc('parts/' + pid), s = await ref.get();
    if (s.metadata && s.metadata.fromCache && !s.metadata.hasPendingWrites) throw { code: 'unavailable' };
    const cur = s.exists ? s.data() : null;
    let rev;
    if (cur && cur.h === p.h && !!cur.del === !!p.del && cur.n === p.n) rev = cur.rev;
    else {
      if (cur && !cur.del && cur.rev !== p.base && cur.h !== p.h) await this.keepCopy(pid, cur);
      if (cur && !cur.del && cur.h !== p.h && (p.del || NOW() - (this.histAt.get(pid) || 0) > 6e5)) {
        await this.db.doc('hist/' + pid + '-' + cur.rev).set({ pid, l: cur.l, n: cur.n, h: cur.h, dev: cur.dev || '', at: cur.at || 0, saved: NOW() });
        this.histAt.set(pid, NOW());
      }
      rev = rid();
      const doc = { l: p.l, n: p.n, h: p.h, rev, anc: cur ? [cur.rev, ...(cur.anc || [])].slice(0, 60) : [], dev: this.dev, at: NOW(), del: !!p.del };
      this.wrote.add(rev);
      this.mine.set(pid, { rev, h: p.h, n: p.n, at: doc.at, del: !!p.del });
      await ref.set(doc);
      this.parts.set(pid, doc);
    }
    const now = this.pend.get(pid);
    if (now === p) this.pend.delete(pid); else now.base = rev;
    this.draft(pid);
    this.emit('saved', { pid, rev });
  }
  lessonParts(l) {
    const out = new Map();
    for (const [pid, d] of this.parts) if (d.l === l) out.set(pid, d);
    for (const [pid, d] of this.pend) if (d.l === l) out.set(pid, { ...(out.get(pid) || {}), ...d });
    return [...out].filter(([, d]) => !d.del).map(([pid, d]) => ({ pid, ...d })).sort((a, b) => a.n - b.n || (a.pid < b.pid ? -1 : 1));
  }
}

// ---- thứ tự mục: giữ số cũ khi còn tăng dần, mục mới chen vào giữa
function orderParts(list) {
  let prev = null;
  for (let i = 0; i < list.length; i++) {
    let n = list[i].n;
    if (n == null || (prev != null && n <= prev)) {
      let nx = null;
      for (let j = i + 1; j < list.length; j++) if (list[j].n != null && (prev == null || list[j].n > prev)) { nx = list[j].n; break; }
      n = prev == null ? (nx == null ? 1 : nx - 1) : nx == null ? prev + 1 : (prev + nx) / 2;
      list[i].n = n;
    }
    prev = n;
  }
  return list;
}

// ---- tìm kiếm
const low = s => s.normalize('NFC').toLowerCase();
const bare = s => low(s).replace(/[^\x00-\x7f]/g, c => c === 'đ' ? 'd' : (c.normalize('NFD')[0] || c));
const SYN = [['lao', 'tb'], ['dai thao duong', 'tieu duong', 'dtd'], ['tang huyet ap', 'cao huyet ap', 'tha'], ['neuron', 'no ron', 'te bao than kinh'],
  ['nhoi mau co tim', 'nmct'], ['suy tim', 'st'], ['benh phoi tac nghen man tinh', 'copd'], ['viem phoi do pneumocystis', 'pcp'],
  ['he than kinh trung uong', 'tktw'], ['dich nao tuy', 'dnt', 'csf'], ['tuberculin', 'tst', 'mantoux'], ['isoniazid', 'inh'], ['rifampicin', 'rifampin', 'rif'],
  ['khang sinh do', 'ksd'], ['x-quang', 'xquang', 'x quang', 'xq'], ['mang ngoai tim', 'mang tim'], ['hach', 'hach bach huyet']];
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wordAt = t => new RegExp('(?<![\\p{L}\\p{N}])' + esc(t), 'gu');
function variants(q) {
  const out = [q];
  for (const g of SYN) for (const a of g) {
    const re = new RegExp('(?<![\\p{L}\\p{N}])' + esc(a) + '(?![\\p{L}\\p{N}])', 'u');
    if (re.test(q)) for (const b of g) if (b !== a) out.push(q.replace(re, b));
  }
  return [...new Set(out)].slice(0, 12);
}
// rows: [{pid,l,head,text}] -> kết quả kèm danh sách từ khớp
function search(rows, query) {
  const q = low(query).replace(/\s+/g, ' ').trim();
  if (!q) return [];
  const run = (vs, f) => {
    const out = [];
    for (const r of rows) {
      const head = f(r.head), text = f(r.text);
      let best = null;
      vs.forEach((v, vi) => {
        const ph = (text.match(wordAt(v)) || []).length, hh = (head.match(wordAt(v)) || []).length;
        let score = 0, terms = [v];
        if (ph || hh) score = 40 + Math.min(ph, 12) * 3 + (hh ? 60 : 0);
        else {
          const ws = v.split(' ').filter(Boolean);
          if (ws.length > 1 && ws.every(w => wordAt(w).test(text) || wordAt(w).test(head))) {
            score = 8 + ws.filter(w => wordAt(w).test(head)).length * 8; terms = ws;
          }
        }
        if (score && vi) score *= .7;
        if (score && (!best || score > best.score)) best = { score, terms };
      });
      if (best) {
        const at = Math.max(0, text.search(wordAt(best.terms[0])));
        out.push({ ...r, ...best, at });
      }
    }
    return out.sort((a, b) => b.score - a.score);
  };
  const accented = q !== bare(q);
  if (accented) { const r = run([q], low); if (r.length) return r; }
  return run(variants(bare(q)), bare);
}
if (typeof module !== 'undefined') module.exports = { Store, orderParts, search, bare, low };
