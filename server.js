// 로컬 실행용 서버 (외부 라이브러리 없음): 정적 파일 + /api/notices
// 실행: node server.js  ->  http://localhost:8000
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { getNotices, search } = require('./lib/crawler');
const PORT = process.env.PORT || 8000;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json' };

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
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
  if (!f.startsWith(__dirname) || /[\\/](lib|api|server\.js)/.test(f.slice(__dirname.length))) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (err, buf) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(buf);
  });
}).listen(PORT, () => console.log('가천프라자: http://localhost:' + PORT));
