// 로컬 실행용 서버 (외부 라이브러리 없음): 정적 파일 + /api/notices
// 실행: node server.js  ->  http://localhost:8000
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { getNotices, search } = require('./lib/crawler');
const db = require('./lib/db');
const PORT = process.env.PORT || 8000;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json' };

const hits = new Map();   // IP별 최근 요청 시각 (분당 30회 제한)
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  // 인기 검색어 (모든 사용자가 같은 DB를 씁니다)
  if (u.pathname === '/api/popular') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify(db.top(Math.min(+u.searchParams.get('n') || 8, 20))));
  }
  if (u.pathname === '/api/hit' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 1000) req.destroy(); });
    req.on('end', () => {
      let q = '';
      try { q = String(JSON.parse(body).q || '').trim().toLowerCase(); } catch (e) {}
      const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress, now = Date.now(), w = (hits.get(ip) || []).filter((t) => now - t < 60000);
      const ok = q.length >= 2 && q.length <= 30 && /^[0-9a-zA-Z가-힣 ]+$/.test(q) && w.length < 30;   // 이상한 값, 도배는 무시
      if (ok) { db.hit(q); w.push(now); hits.set(ip, w); }
      res.writeHead(ok ? 204 : 400); res.end();
    });
    return;
  }
  if (u.pathname === '/api/diet') {
    try {
      const data = await require('./lib/crawler').getDiet();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(JSON.stringify(data));
    } catch (e) { res.writeHead(502); return res.end('{}'); }
  }
  if (u.pathname === '/api/notices') {
    try {
      const q = (u.searchParams.get('q') || '').slice(0, 40);
      const data = q ? await search(q) : await getNotices({ pages: Math.min(+u.searchParams.get('pages') || 3, 6) });
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(data));
    } catch (e) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: String(e.message || e) }));
    }
    return;
  }
  let f = path.join(__dirname, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
  if (!f.startsWith(__dirname) || /[\\/](lib|api|server\.js|ecosystem|deploy|node_modules)|plaza\.db/.test(f.slice(__dirname.length))) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (err, buf) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(buf);
  });
}).listen(PORT, () => console.log('가천프라자: http://localhost:' + PORT));
