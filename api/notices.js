// Vercel 서버리스 함수: 배포했을 때 /api/notices 로 동작합니다 (로컬에서는 server.js가 같은 일을 함)
const { getNotices, search } = require('../lib/crawler');
module.exports = async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    const q = (url.searchParams.get('q') || '').slice(0, 40);
    const data = q ? await search(q, { bodies: 16 }) : await getNotices({ pages: Math.min(+url.searchParams.get('pages') || 3, 6), bodies: 24 });
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    res.status(200).json(data);
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) });
  }
};
