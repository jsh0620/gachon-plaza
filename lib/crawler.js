// 가천대 전체공지 게시판 실시간 수집기 (서버에서만 실행: 브라우저는 다른 사이트를 직접 읽을 수 없어서)
// 출처: https://www.gachon.ac.kr/kor/7986/subview.do (가천대학교 전체공지)
'use strict';
const BASE = 'https://www.gachon.ac.kr';
const LIST = BASE + '/commonNotice/kor/artclList.do';
const UA = 'GachonPlaza-student-project/1.0 (course project; low-rate)';
const TTL = 5 * 60 * 1000;           // 같은 요청은 5분간 재사용 (학교 서버 부담 줄이기)
const listCache = new Map();         // 요청 키 -> {t, docs}
const bodyCache = new Map();         // 공지 번호 -> 본문 요약

const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&nbsp;': ' ', '&ldquo;': '"', '&rdquo;': '"', '&lsquo;': "'", '&rsquo;': "'", '&rarr;': '→', '&larr;': '←', '&hellip;': '…', '&middot;': '·' };
const QUOTE = { 145: "'", 146: "'", 147: '"', 148: '"' };
const decode = (s) => s.replace(/&#(\d+);/g, (_, n) => QUOTE[n] || String.fromCharCode(+n)).replace(/&[a-z]+;/g, (m) => ENT[m] ?? m);
const text = (html) => decode(html.replace(/<\/?span[^>]*>/g, '').replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

async function get(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html' }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.text();
}

// 제목 앞의 [분류]로 카테고리와 태그를 만듭니다.
function classify(title, dept) {
  const m = title.match(/^\s*((?:\[[^\]]+\]\s*)+)/);
  const head = m ? [...m[1].matchAll(/\[([^\]]+)\]/g)].map((x) => x[1]) : [];
  const first = head[0] || '';
  let cat = '일반';
  if (first.startsWith('학사')) cat = '학사';
  else if (first.startsWith('장학')) cat = '장학';
  else if (first.startsWith('취업')) cat = '취업';
  else if (first.includes('비교과')) cat = '비교과';
  const tags = new Set();
  head.forEach((h) => h.split(/[_\-]/).forEach((t) => t.trim() && tags.add(t.trim())));
  if (dept) tags.add(dept);
  return { cat, tags: [...tags] };
}

function parseList(html) {
  const out = [];
  for (const row of html.split(/<tr[\s>]/).slice(1)) {
    const seq = row.match(/jf_viewArtcl\('kor',\s*'(\d+)'\)/);
    const title = row.match(/<strong>([\s\S]*?)<\/strong>/);
    if (!seq || !title) continue;
    const dept = text((row.match(/class="td-write">([\s\S]*?)<\/td>/) || [])[1] || '');
    const date = text((row.match(/class="td-date">([\s\S]*?)<\/td>/) || [])[1] || '').replace(/\./g, '-');
    const t = text(title[1]);
    const { cat, tags } = classify(t, dept);
    out.push({ id: +seq[1], title: t, cat, date, dept, tags, body: '', url: `${BASE}/commonNotice/kor/${seq[1]}/artclView.do` });
  }
  return out;
}

async function fetchBody(id) {
  if (bodyCache.has(id)) return bodyCache.get(id);
  const html = await get(`${BASE}/commonNotice/kor/${id}/artclView.do`);
  const con = html.match(/<div class="view-con">([\s\S]*?)<div class="view-file/) || html.match(/<div class="view-con">([\s\S]*)/);
  const body = con ? text(con[1]).slice(0, 320) : '';
  bodyCache.set(id, body);
  return body;
}

// pages: 가져올 목록 쪽수(쪽당 50건), q: 학교 게시판 제목 검색어, bodies: 본문을 채울 최대 건수
async function getNotices({ pages = 3, q = '', bodies = 30 } = {}) {
  const key = `${pages}|${q}|${bodies}`;
  const hit = listCache.get(key);
  if (hit && Date.now() - hit.t < TTL) return { ...hit.res, cached: true };
  const qs = (p) => `${LIST}?page=${p}&srchColumn=${q ? 'sj' : ''}&srchWord=${encodeURIComponent(q)}`;
  const lists = await Promise.all(Array.from({ length: pages }, (_, i) => get(qs(i + 1)).then(parseList).catch(() => [])));
  const seen = new Set(), docs = [];
  for (const d of lists.flat()) if (!seen.has(d.id)) { seen.add(d.id); docs.push(d); }
  // 최신 글부터 본문 요약을 채웁니다 (동시 6건, 최대 7초)
  const todo = docs.slice(0, bodies), deadline = Date.now() + 7000;
  let k = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (k < todo.length && Date.now() < deadline) {
      const d = todo[k++];
      try { d.body = await fetchBody(d.id); } catch (e) { /* 본문을 못 읽어도 제목만으로 검색합니다 */ }
    }
  }));
  for (const d of docs) if (!d.body && bodyCache.has(d.id)) d.body = bodyCache.get(d.id);
  const res = { fetchedAt: new Date().toISOString(), source: BASE + '/kor/7986/subview.do', count: docs.length, docs };
  if (docs.length) listCache.set(key, { t: Date.now(), res });
  return res;
}

// ===== 학교 통합검색 (https://search.gachon.ac.kr) : 요람, 학교 소개, 담당 부서 같은 공지 밖의 정보까지 =====
const SEARCH = 'https://search.gachon.ac.kr/search/front/Search.jsp';
const SECTIONS = [['menuSearch', '학교정보'], ['webpageSearch', '학교정보'], ['newsSearch', '뉴스'], ['noticeSearch', '일반'], ['boardSearch', '일반']];
const pick = (html, cls) => text((html.match(new RegExp('<p class="' + cls + '">([\\s\\S]*?)</p>')) || [])[1] || '');

function parseSite(html) {
  const marks = SECTIONS.map(([id, cat]) => ({ cat, at: html.indexOf('id="' + id + '"') })).filter((m) => m.at >= 0).sort((a, b) => a.at - b.at);
  const out = [];
  marks.forEach((m, i) => {
    const part = html.slice(m.at, i + 1 < marks.length ? marks[i + 1].at : undefined);
    for (const a of part.matchAll(/<a href="(https?:[^"]+)"[^>]*title="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)) {
      const url = decode(a[1]);
      let title = pick(a[3], 'title') || text(a[3]);
      const nav = pick(a[3], 'nav') || (m.cat === '학교정보' && !pick(a[3], 'title') ? text(a[3]) : '');
      if (!pick(a[3], 'title')) title = decode(a[2]).replace(/\s*\[새창열기\]$/, '');
      if (!title) continue;
      const date = pick(a[3], 'date') || pick(a[3], 'news-date');
      const isBoard = /artclView\.do/.test(url);
      const c = isBoard ? classify(title, '') : { cat: m.cat, tags: [] };
      const info = pick(a[3], 'info'), crumb = nav.replace(/^\[([^\]]*)\]\s*>?\s*/, '$1 > ').replace(/ > $/, '');
      out.push({ id: 0, title, cat: m.cat === '일반' ? c.cat : m.cat, date: date.replace(/\./g, '-'), dept: m.cat === '학교정보' ? (info ? crumb : '') : (m.cat === '뉴스' ? '가천뉴스' : ''), tags: m.cat === '학교정보' ? crumb.split('>').map((x) => x.trim()).filter(Boolean).slice(1, 4) : c.tags, body: info || crumb, url });
    }
  });
  return out;
}

async function searchSite(q) {
  const key = 'site|' + q, hit = listCache.get(key);
  if (hit && Date.now() - hit.t < TTL) return hit.docs;
  const docs = parseSite(await get(SEARCH + '?qt=' + encodeURIComponent(q)));
  if (docs.length) listCache.set(key, { t: Date.now(), docs });
  return docs;
}

// 검색어가 있으면: 공지 게시판 제목 검색 + 학교 통합검색을 함께 가져와 합칩니다
async function search(q, opt = {}) {
  const [board, site] = await Promise.all([getNotices({ pages: 2, q, bodies: opt.bodies ?? 24 }).catch(() => ({ docs: [] })), searchSite(q).catch(() => [])]);
  const seen = new Set(), docs = [];
  for (const d of [...site, ...board.docs]) if (!seen.has(d.url)) { seen.add(d.url); docs.push(d); }
  return { fetchedAt: new Date().toISOString(), source: SEARCH, count: docs.length, docs };
}


// ===== 학식 (글로벌캠퍼스 3곳, 오늘 식단) =====
// 출처: https://www.gachon.ac.kr/kor/1158/subview.do (학생식당) - 각 식당 페이지는 이번 주 식단표를 보여줍니다.
const DIETS = [['비전타워 식당', 7347], ['학생생활관 식당', 7350], ['교육대학원 식당', 7349]];
const dietCache = new Map();         // 식당 번호 -> {t, page}

function parseDiet(html) {
  const info = {};
  for (const m of html.matchAll(/<span class="title">([\s\S]*?)<\/span>\s*<span class="info">([\s\S]*?)<\/span>/g)) info[text(m[1])] = text(m[2]);
  const body = (html.split('<tbody>')[1] || '').split('</tbody>')[0].replace(/<!--[\s\S]*?-->/g, '');
  const days = {};
  let cur = null;
  for (const tr of body.match(/<tr[\s\S]*?<\/tr>/g) || []) {
    const th = tr.match(/<th[^>]*>([\s\S]*?)<\/th>/);
    if (th) {
      const d = text(th[1]).match(/(\d{4})\.(\d\d)\.(\d\d)/);
      if (d) { cur = d[1] + '-' + d[2] + '-' + d[3]; days[cur] = days[cur] || []; }
    }
    const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
    if (!cur || tds.length < 2) continue;
    let items = tds[1].split(/<br\s*\/?>/i).map(text).filter(Boolean);
    if (items.length === 1 && (/없습니다/.test(items[0]) || items[0] === '-')) items = [];
    days[cur].push({ meal: text(tds[0]), items });
  }
  return { info, days };
}

async function getDiet(now = Date.now()) {
  const today = new Date(now + 9 * 3600 * 1000).toISOString().slice(0, 10);   // 한국 시간 기준 오늘
  const places = await Promise.all(DIETS.map(async ([name, id]) => {
    try {
      let c = dietCache.get(id);
      if (!c || now - c.t > 10 * 60 * 1000) { c = { t: now, page: parseDiet(await get(BASE + '/kor/' + id + '/subview.do')) }; dietCache.set(id, c); }
      return { name, place: c.page.info['식당 위치'] || '', hours: c.page.info['운영시간'] || '', meals: c.page.days[today] || [] };
    } catch (e) { return { name, error: true }; }
  }));
  return { date: today, places };
}

module.exports = { getNotices, search, parseList, parseSite, classify, getDiet, parseDiet };
