// Vercel 서버리스 함수: /api/diet (오늘의 학식)
const { getDiet } = require('../lib/crawler');
module.exports = async (req, res) => {
  try {
    res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=1200');
    res.status(200).json(await getDiet());
  } catch (e) { res.status(502).json({ error: String(e.message || e) }); }
};
