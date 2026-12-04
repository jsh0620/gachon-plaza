// 인기 검색어 저장소: Node 내장 SQLite(node:sqlite)를 쓰고, 없으면 JSON 파일로 대신합니다.
'use strict';
const fs = require('fs'), path = require('path');
const FILE = process.env.DB_FILE || path.join(__dirname, '..', 'data', 'plaza.db');
fs.mkdirSync(path.dirname(FILE), { recursive: true });
let hit, top;
try {
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(FILE);
  db.exec('CREATE TABLE IF NOT EXISTS searches (q TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0, last INTEGER NOT NULL)');
  const up = db.prepare('INSERT INTO searches (q, n, last) VALUES (?, 1, ?) ON CONFLICT(q) DO UPDATE SET n = n + 1, last = excluded.last');
  const sel = db.prepare('SELECT q, n FROM searches ORDER BY n DESC, last DESC LIMIT ?');
  hit = (q) => up.run(q, Date.now());
  top = (k) => sel.all(k).map((r) => ({ q: r.q, count: r.n }));
} catch (e) {
  const jf = FILE + '.json';
  let m = {};
  try { m = JSON.parse(fs.readFileSync(jf, 'utf8')); } catch (_) {}
  hit = (q) => { m[q] = (m[q] || 0) + 1; fs.writeFileSync(jf, JSON.stringify(m)); };
  top = (k) => Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, k).map(([q, count]) => ({ q, count }));
}
module.exports = { hit, top };
