// @file backup.js
"use strict";
// Sao lưu tự động: chỉ chạy trong app đã cài trên máy tính. Chỉ tạo và ghi file trong thư mục sao lưu, không xóa gì.
const BKDIR = '';
const BKCA = ''; // bệnh án để thư mục riêng, không lẫn với bài học
function makeBackup(A) {
  let D = null, busy = false, last = null; try { last = JSON.parse(A.mem('bk') || 'null'); } catch (e) {}
  const two = n => String(n).padStart(2, '0'), day = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, join = (...p) => p.join('\\');
  const label = () => { const b = A.$('bk'); if (!b) return; b.hidden = !(D && D.fs); if (b.hidden) return; b.textContent = busy ? 'Đang sao lưu…' : last && last.t ? 'Sao lưu ' + new Date(last.t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : 'Chưa sao lưu, bấm để bật'; b.classList.toggle('bad', !busy && (!last || Date.now() - last.t > 2 * 864e5)); };
  const stamp = l => { const S = A.S(); let m = (S.lessons.get(l) || {}).at || 0; for (const x of [S.parts, S.notes]) for (const [, p] of x) if (p.l === l && p.at > m) m = p.at; return m; };
  async function run(ask) {
    const S = A.S(); if (busy || !S || !S.live || !D || !D.fs) return 'off';
    if (!ask && await D.permissions.state('full-access').catch(() => '') !== 'granted') { label(); return 'ask'; }
    busy = true; label();
    try {
      const done = (last && last.l) || {}, now = new Date(), dir = join(BKDIR, day(now)), todo = [...S.lessons].filter(([id, l]) => !l.del && stamp(id) > (done[id] || 0)); let n = 0;
      await D.fs.mkdir(BKDIR, { recursive: true });
      for (const [id, l] of todo) {
        const s = stamp(id), sub = join(dir, A.fname(l.subj || 'Chưa xếp môn')); await D.fs.mkdir(sub, { recursive: true });
        const b = new Uint8Array(await (await A.wordOf(id)).arrayBuffer()), f = join(sub, A.fname(l.title) + '.docx'); await D.fs.writeFile(f, b);
        if ((await D.fs.stat(f)).size !== b.length) throw new Error('File ghi ra không đủ dung lượng'); done[id] = s; n++;
      }
      const o = m => Object.fromEntries(m), J = JSON.stringify({ lessons: o(S.lessons), parts: o(S.parts), notes: o(S.notes), cards: o(S.cards), srs: o(S.srs), links: o(S.links) }), sig = [S.parts, S.notes, S.cards, S.srs, S.lessons].map(m => Math.max(0, ...[...m.values()].map(x => x.at || 0))).join();
      if (n || !last || last.sig !== sig) { await D.fs.mkdir(dir, { recursive: true }); await D.fs.writeFile(join(dir, 'du-lieu-goc.json'), J, 'utf8'); }
      // Bệnh án: mỗi ca đã sửa một file Word, kèm một file dữ liệu đầy đủ. Lỗi ở đây không làm mất phần sao lưu bài.
      const dc = (last && last.c) || {}; let ec = null; try { const Q = A.cases && A.cases.sao && A.cases.sao(), ch = Q ? Q.ca.filter(c => c.sua > (dc[c.id] || 0)) : []; if (ch.length) { const dr = join(BKCA, day(now)); await D.fs.mkdir(dr, { recursive: true }); for (const c of ch) { const w = await Q.word(c.id); if (w) { const sub = join(dr, A.fname(c.khoa)); await D.fs.mkdir(sub, { recursive: true }); await D.fs.writeFile(join(sub, A.fname(c.ten) + ' ' + c.id.slice(-4) + '.docx'), new Uint8Array(await w.arrayBuffer())); } } await D.fs.writeFile(join(dr, 'du-lieu-goc.json'), Q.json(), 'utf8'); ch.forEach(c => { dc[c.id] = c.sua; }); } } catch (e) { console.error(e); ec = e; }
      last = { t: +now, l: done, sig, c: dc }; A.mem('bk', JSON.stringify(last)); if (ec) throw ec; return n;
    } finally { busy = false; label(); }
  }
  return {
    init(d) { D = d; label(); if (!D || !D.fs) return; const go = () => run(false).catch(e => { console.error(e); const b = A.$('bk'); b.textContent = 'Sao lưu lỗi, bấm để thử lại'; b.classList.add('bad'); }); setTimeout(go, 45000); setInterval(go, 36e5);
      A.$('bk').onclick = A.guard(async () => { const n = await run(true); if (typeof n === 'number') A.say('Đã sao lưu', `${n ? n + ' bài có thay đổi đã được ghi' : 'Không có bài nào thay đổi từ lần trước'}. Thư mục: ${BKDIR}. Bệnh án nằm riêng ở ${BKCA}. Từ nay app tự sao lưu mỗi giờ khi đang mở; mỗi ngày một thư mục riêng, không xóa bản cũ.`); }); },
    info() { return D && D.fs ? null : D && D.install; }, run
  };
}
