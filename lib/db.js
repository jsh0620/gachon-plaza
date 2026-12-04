// 인기 검색어 저장소 (1시간 단위): Node 내장 SQLite(node:sqlite)를 쓰고, 없으면 JSON 파일로 대신합니다.
// 검색어는 "시간 칸(hour)"별로 횟수를 세고, 지금 시간 칸의 순위를 "17:00 기준"처럼 보여 줍니다. (한국 시간)
'use strict';
const fs = require('fs'), path = require('path');
const FILE = process.env.DB_FILE || path.join(__dirname, '..', 'data', 'plaza.db');
fs.mkdirSync(path.dirname(FILE), { recursive: true });
const HOUR = 3600000;
const slot = () => Math.floor(Date.now() / HOUR);                                   // 지금이 몇 번째 1시간인지
const label = (h) => String(new Date(h * HOUR + 9 * HOUR).getUTCHours()).padStart(2, '0') + ':00';   // 한국 시간 "HH:00"
let hit, rows;
try {
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(FILE);
  db.exec('CREATE TABLE IF NOT EXISTS hourly (h INTEGER NOT NULL, q TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, last INTEGER NOT NULL, PRIMARY KEY (h, q))');
  const up = db.prepare('INSERT INTO hourly (h, q, n, last) VALUES (?, ?, 1, ?) ON CONFLICT(h, q) DO UPDATE SET n = n + 1, last = excluded.last');
  const sel = db.prepare('SELECT q, n FROM hourly WHERE h = ? ORDER BY n DESC, last DESC LIMIT ?');
  const old = db.prepare('DELETE FROM hourly WHERE h < ?');
  hit = (q) => { up.run(slot(), q, Date.now()); old.run(slot() - 24 * 14); };      // 2주보다 오래된 기록은 지움
  rows = (h, k) => sel.all(h, k).map((r) => ({ q: r.q, count: r.n }));
} catch (e) {
  const jf = FILE + '.json';
  let m = {};
  try { m = JSON.parse(fs.readFileSync(jf, 'utf8')); } catch (_) {}
  if (m.q || Object.values(m).some((v) => typeof v === 'number')) m = {};
  hit = (q) => { const h = slot(); (m[h] = m[h] || {})[q] = ((m[h] || {})[q] || 0) + 1; for (const k in m) if (+k < h - 24 * 14) delete m[k]; fs.writeFileSync(jf, JSON.stringify(m)); };
  rows = (h, k) => Object.entries(m[h] || {}).sort((a, b) => b[1] - a[1]).slice(0, k).map(([q, count]) => ({ q, count }));
}
// 지금 시간 칸의 순위. 이번 시간에 아직 검색이 없으면 직전 시간 칸을 보여 줍니다.
function top(k) {
  let h = slot(), list = rows(h, k);
  if (!list.length) { const prev = rows(h - 1, k); if (prev.length) { h -= 1; list = prev; } }
  return { hour: label(h), list };
}
module.exports = { hit, top, label, slot };
