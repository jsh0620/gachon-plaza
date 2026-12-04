// 가천프라자 - 화면(라우터, 검색, Dock)
(function () {
  'use strict';
  const { HashTable, mergeSort, lowerBound, Engine, words } = window.ALG;
  // 공지 데이터는 서버(/api/notices)가 가천대 게시판에서 실시간으로 가져옵니다. 실패하면 샘플 데이터로 대체합니다.
  const state = { docs: [], live: false, fetchedAt: null, asked: new Set(), loading: true };
  let engine = new Engine([]);
  function setDocs(list) {
    state.docs = list.map((d, i) => ({ ...d, id: i + 1 })); // 화면에 쓰기 좋은 짧은 번호
    engine = new Engine(state.docs);                      // 문서가 바뀌면 역색인·사전·그래프를 다시 만듭니다
  }
  async function api(q) {
    const r = await fetch('/api/notices?pages=' + (q ? 2 : 3) + (q ? '&q=' + encodeURIComponent(q) : ''));
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CATS = ['전체', '학교정보', '학사', '장학', '취업', '비교과', '뉴스', '일반'];
  let homeCat = '전체';

  // ===== 테마 (토글형, 글자 없음) =====
  const themeBtn = $('#theme');
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    themeBtn.setAttribute('aria-checked', String(t === 'dark'));
    try { localStorage.setItem('plaza.theme', t); } catch (e) {}
  }
  applyTheme(document.documentElement.getAttribute('data-theme') || 'light');
  themeBtn.addEventListener('click', () => applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'));
  $('#school').href = window.SCHOOL_URL;

  // ===== 인기 검색어: 해시 테이블(검색어 -> 횟수) + 병합 정렬 =====
  const counts = new HashTable(61);
  const SEED = { 수강신청: 42, 장학금: 38, 셔틀버스: 31, 졸업요건: 24, 도서관: 19, 휴학: 15 };
  const hourNow = () => Math.floor(Date.now() / 3600000);
  const hourLabel = (h) => String(new Date(h * 3600000 + 9 * 3600000).getUTCHours()).padStart(2, '0') + ':00';   // 한국 시간
  let popLabel = hourLabel(hourNow());   // "17:00 기준"
  let saved = {};
  try { const s = JSON.parse(localStorage.getItem('plaza.counts') || '{}'); if (s.h === hourNow()) saved = s.c || {}; } catch (e) {}   // 서버가 없으면 이 브라우저의 이번 시간 기록만 사용
  for (const k in SEED) counts.put(k, SEED[k]);   // 서버가 없을 때만 보여 주는 초기값
  for (const k in saved) counts.put(k, saved[k]);
  let serverCounts = false;   // 서버(DB)가 있으면 모든 사용자의 검색 기록을 쓰고, 없으면 이 브라우저 기록만 씁니다
  async function loadPopular() {
    try {
      const r = await fetch('/api/popular?n=10', { cache: 'no-store' });
      if (!r.ok) return;
      const data = await r.json();
      const list = Array.isArray(data) ? data : data.list;
      popLabel = data.hour || popLabel;
      serverCounts = true;
      for (let i = 0; i < counts.buckets.length; i++) counts.buckets[i] = null;
      counts.count = 0;
      list.forEach((x) => counts.put(x.q, x.count));
    } catch (e) { /* 서버가 없으면 브라우저 기록 사용 */ }
  }
  // 오타(사전에 없는 단어, 또는 교정 후보가 있는 입력)와 결과가 없는 검색은 인기 검색어에 세지 않습니다
  function isTypo(q) {
    if (engine.correct(q)) return true;
    return !engine.search(q).length && words(q).some((w) => !engine.known(w));
  }
  function bump(q) {
    const k = q.trim().toLowerCase();
    if (!k || isTypo(k)) return;
    if (serverCounts) {
      fetch('/api/hit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q: k }) }).catch(() => {});
      counts.put(k, (counts.get(k) || 0) + 1);
      return;
    }
    counts.put(k, (counts.get(k) || 0) + 1);
    saved[k] = counts.get(k);
    try { localStorage.setItem('plaza.counts', JSON.stringify({ h: hourNow(), c: saved })); } catch (e) {}
  }
  const topSearches = (n) => mergeSort(counts.entries(), (a, b) => b[1] - a[1]).slice(0, n);

  const rankHtml = (n) => topSearches(n).map(([k, v], i) =>
    `<li><a href="#/search?q=${encodeURIComponent(k)}"><span class="n">${i + 1}</span>${esc(k)}<span class="c">${v}회</span></a></li>`).join('') || '<li class="none">아직 검색 기록이 없어요</li>';

  // ===== 검색창 + 자동완성 (이진 검색) =====
  function searchBox(value, cat) {
    return `<div class="sbox"><form role="search" data-cat="${esc(cat)}">
      <input id="q" type="search" autocomplete="off" placeholder="찾고 싶은 정보를 입력하세요 (예: 장학금 신청)" aria-label="검색어" value="${esc(value)}">
      <button class="go" type="submit">검색</button></form>
      <ul class="sug" id="sug" role="listbox" hidden></ul></div>`;
  }
  function bindSearch(getCat) {
    const form = $('.sbox form'), input = $('#q'), sug = $('#sug');
    let items = [], sel = -1;
    const close = () => { sug.hidden = true; sel = -1; };
    const go = (text) => {
      const q = text.trim();
      if (!q) return;
      bump(q);
      location.hash = `#/search?q=${encodeURIComponent(q)}&cat=${encodeURIComponent(getCat())}`;
    };
    input.addEventListener('input', () => {
      items = engine.suggest(input.value);
      if (!items.length) return close();
      const typed = input.value.trim().toLowerCase();
      sug.innerHTML = items.map((s, i) => `<li role="option" data-i="${i}" aria-selected="false"><b>${esc(s.slice(0, typed.length))}</b>${esc(s.slice(typed.length))}</li>`).join('');
      sug.hidden = false; sel = -1;
    });
    input.addEventListener('keydown', (e) => {
      if (sug.hidden || !items.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        [...sug.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === sel)));
        input.value = items[sel];
      } else if (e.key === 'Escape') close();
    });
    sug.addEventListener('mousedown', (e) => {
      const li = e.target.closest('li');
      if (li) { e.preventDefault(); input.value = items[+li.dataset.i]; close(); go(input.value); }
    });
    input.addEventListener('blur', close);
    form.addEventListener('submit', (e) => { e.preventDefault(); close(); go(input.value); });
  }

  // ===== 화면: 메인 =====
  function viewHome() {
    const latest = mergeSort(state.docs, (a, b) => (a.date < b.date ? 1 : -1)).slice(0, 4);
    $('#view').innerHTML = `
      <section class="hero"><svg class="pin" aria-hidden="true"><use href="#pin"/></svg>
        <div class="hero-in">
          <h1>가천대 정보, 한 곳에서 찾고 바로 이동하세요</h1>
          <p class="lead">공지와 학사 정보는 검색하고, 자주 쓰는 사이트는 아래 바로가기로 열어요.</p>
          ${searchBox('', homeCat)}
          <div class="cats" role="group" aria-label="검색 범위">${CATS.map((c) => `<button class="cat" aria-pressed="${c === homeCat}" data-cat="${c}">${c}</button>`).join('')}</div>
        </div></section>
      <section class="board">
        <div class="card"><h2>많이 찾는 검색어 <small class="asof">${popLabel} 기준</small></h2><ol class="rank">${rankHtml(4)}</ol></div>
        <div class="card"><h2>최신 공지</h2><ul class="notice">${latest.map((d) =>
          `<li><a href="${esc(d.url)}" target="_blank" rel="noopener"><span>${esc(d.title)}</span><span class="d">${d.date.slice(5).replace('-', '.')}</span></a></li>`).join('')}</ul></div>
        <a class="card school" href="${esc(window.SCHOOL_URL)}" target="_blank" rel="noopener">
          <div><small>공식 사이트</small><strong>가천대학교 홈페이지로 이동</strong></div><span class="arrow">열기 ↗</span></a>
      </section>
      <p class="sample">${state.live ? `가천대학교 전체공지 게시판에서 실시간으로 가져온 ${state.docs.length}건이에요 (${new Date(state.fetchedAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })} 기준). 검색하면 학교 게시판도 함께 조회해요.`
        : '학교 사이트에 연결하지 못해 샘플 공지를 보여주고 있어요. 터미널에서 node server.js로 실행했는지 확인해 주세요.'}</p>`;
    bindSearch(() => homeCat);
    $('.cats').addEventListener('click', (e) => {
      const b = e.target.closest('.cat'); if (!b) return;
      homeCat = b.dataset.cat;
      [...$('.cats').children].forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    });
  }

  // ===== 화면: 검색 결과 =====
  function highlight(text, q) {
    let out = esc(text);
    const terms = new Set();
    for (const w of words(q)) {
      if (w.length < 2) continue;
      if (text.toLowerCase().includes(w)) terms.add(w);
      else for (let i = 0; i < w.length - 1; i++) terms.add(w.slice(i, i + 2));
    }
    if (!terms.size) return out;
    const re = new RegExp('(' + [...terms].sort((a, b) => b.length - a.length).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
    return out.replace(re, '<mark>$1</mark>');
  }
  function viewSearch(p) {
    const q = p.get('q') || '', cat = p.get('cat') || '전체', sort = p.get('sort') || 'relevance';
    const res = engine.search(q, { cat, sort });
    const fix = engine.correct(q);
    const url = (o) => `#/search?q=${encodeURIComponent(o.q ?? q)}&cat=${encodeURIComponent(o.cat ?? cat)}&sort=${o.sort ?? sort}`;
    const related = res.length ? engine.related(res[0].doc.id) : [];
    $('#view').innerHTML = `<div class="page">${searchBox(q, cat)}
      <div class="rwrap"><section aria-live="polite">
        <div class="live" id="live" hidden></div>
        ${fix ? `<div class="fix">혹시 <a href="${url({ q: fix })}">${esc(fix)}</a>을(를) 찾으셨나요?</div>` : ''}
        <div class="tabs">${CATS.map((c) => `<a class="cat" style="text-decoration:none" href="${url({ cat: c })}" aria-pressed="${c === cat}">${c}</a>`).join('')}</div>
        <div class="bar"><span class="count">${res.length}건</span>
          <div class="seg" role="group" aria-label="정렬">
            <button data-s="relevance" aria-pressed="${sort !== 'recent'}">관련도순</button>
            <button data-s="recent" aria-pressed="${sort === 'recent'}">최신순</button></div></div>
        ${res.length ? res.map((r) => `<article class="res">
            <h3><a href="${esc(r.doc.url)}" target="_blank" rel="noopener">${highlight(r.doc.title, q)}</a></h3>
            <div class="meta">${[r.doc.cat, r.doc.dept, r.doc.date].filter(Boolean).map(esc).join(' · ')}</div>
            ${r.doc.body ? `<p>${highlight(r.doc.body, q)}</p>` : ''}
            <div class="foot">${r.doc.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}<span class="tag">점수 ${r.score.toFixed(1)}</span>
              <a class="go-orig" href="${esc(r.doc.url)}" target="_blank" rel="noopener">원문 보기 ↗</a></div></article>`).join('')
          : `<div class="empty"><p>“${esc(q)}”에 맞는 공지를 찾지 못했어요.</p><p>검색어를 줄이거나 다른 단어로 다시 검색해 보세요.</p></div>`}
      </section>
      <aside class="aside">
        <div class="card hot"><h2>실시간 인기 검색어 <small class="asof">${popLabel} 기준</small></h2><ol class="rank">${rankHtml(6)}</ol></div>
        <div class="card"><h2>관련 문서</h2>${related.length ? `<ul>${related.map((d) => `<li><a href="${esc(d.url)}" target="_blank" rel="noopener">${esc(d.title)}</a></li>`).join('')}</ul>` : '<p style="color:var(--sub);font-size:14px">검색 결과가 있으면 연관된 문서를 보여줘요.</p>'}</div>
        <div class="card why"><h2>이 검색에 쓰인 알고리즘</h2><p>해시 검색, 병합 정렬, 이진 검색, LCS, BFS가 어떻게 동작했는지 단계별로 볼 수 있어요.</p>
          <a href="#/algo?q=${encodeURIComponent(q)}">알고리즘 보기</a></div>
      </aside></div></div>`;
    bindSearch(() => cat);
    liveSearch(q, p);
    $('.seg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) location.hash = url({ sort: b.dataset.s }); });
  }

  // 실시간 검색: 학교 게시판에서 검색어로 한 번 더 가져와 문서를 합친 뒤 다시 보여줍니다
  function liveSearch(q, p) {
    const box = $('#live');
    if (!state.live || !q.trim() || !box) return;
    const key = q.trim().toLowerCase();
    if (state.asked.has(key)) return;
    state.asked.add(key);
    box.hidden = false; box.textContent = '가천대 게시판에서 실시간으로 더 찾는 중…';
    api(q.trim()).then((d) => {
      const have = new Set(state.docs.map((x) => x.url));
      const add = d.docs.filter((x) => !have.has(x.url));
      if (add.length) setDocs(state.docs.concat(add));
      const here = (location.hash.slice(1).split('?')[1] || '');
      if (add.length && new URLSearchParams(here).get('q') === p.get('q') && location.hash.startsWith('#/search')) { viewSearch(p); const b = $('#live'); if (b) { b.hidden = false; b.textContent = `게시판에서 ${add.length}건을 더 가져왔어요.`; } }
      else if (box.isConnected) box.textContent = '게시판 조회를 마쳤어요. 새로 추가된 공지는 없어요.';
    }).catch(() => { if (box.isConnected) box.textContent = '게시판 실시간 조회에 실패했어요. 가져와 둔 공지에서만 찾았어요.'; });
  }

  // ===== 라우터 =====
  function route() {
    const [path, qs] = (location.hash.slice(1) || '/').split('?');
    const p = new URLSearchParams(qs || '');
    window.scrollTo(0, 0);
    closePop();
    $('.dock-wrap').hidden = !(path === '/' || path === '');   // 하단바는 메인 화면에서만
    if (state.loading) { $('#view').innerHTML = '<div class="page"><p class="loading">가천대 공지를 불러오는 중…</p></div>'; return; }
    if (path === '/search') viewSearch(p);
    else if (path === '/algo') window.renderAlgo($('#view'), engine, p);
    else viewHome();
  }
  window.addEventListener('hashchange', route);

  // ===== Dock (해시 테이블 + 맥 스타일 확대) =====
  const dockEl = $('#dock');
  dockEl.innerHTML = window.DOCK.map((i) => {
    const inner = `<span class="tile tone-${i.tone}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${window.ICONS[i.icon]}"/></svg></span><span class="lb">${esc(i.name)}</span>`;
    return i.url
      ? `<a class="dk" href="${esc(i.url)}" target="_blank" rel="noopener" aria-label="${esc(i.name)} 열기">${inner}</a>`
      : `<button class="dk" data-pop="${i.popover}" aria-label="${esc(i.name)} 바로 이동" aria-haspopup="true">${inner}</button>`;
  }).join('');
  const dks = [...dockEl.querySelectorAll('.dk')];
  let centers = [], raf = 0, mx = 0;
  const measure = () => { centers = dks.map((el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; }); };
  const paint = () => { raf = 0; dks.forEach((el, i) => el.style.setProperty('--s', (1 + 0.26 * Math.max(0, 1 - Math.abs(mx - centers[i]) / 80)).toFixed(3))); };
  dockEl.addEventListener('mouseenter', measure);
  window.addEventListener('resize', measure);
  dockEl.addEventListener('mousemove', (e) => { mx = e.clientX; if (!raf) raf = requestAnimationFrame(paint); });   // 프레임당 한 번만 계산 (레이아웃 읽기는 진입 시 1회)
  dockEl.addEventListener('mouseleave', () => { cancelAnimationFrame(raf); raf = 0; dks.forEach((el) => el.style.setProperty('--s', 1)); });

  // 학과 바로 이동: 학과명 정렬 배열 + 이진 검색(접두어), 학과 -> 정보는 해시 테이블
  const deptMap = new HashTable(101);
  const deptKeys = window.DEPTS.map((d) => { const k = d.name + ' ' + d.college; deptMap.put(k, d); return k; }).sort();
  function deptList(q) {
    if (!q) return window.DEPTS;                                   // 입력이 없으면 대학별로 전체 표시
    const out = [], seen = new Set();
    for (let i = lowerBound(deptKeys, q); i < deptKeys.length && deptKeys[i].startsWith(q); i++) { out.push(deptMap.get(deptKeys[i])); seen.add(deptKeys[i]); }
    deptKeys.forEach((k) => { if (!seen.has(k) && k.includes(q)) out.push(deptMap.get(k)); });   // 가운데 글자·대학명 검색
    return out;
  }
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  function dietHtml(d) {
    const dt = new Date(d.date + 'T00:00:00');
    let h = `<h3>오늘의 학식 <small>${dt.getMonth() + 1}월 ${dt.getDate()}일(${WD[dt.getDay()]})</small></h3><div class="diet">`;
    h += d.places.map((p) => {
      if (p.error) return `<section><h4>${esc(p.name)}</h4><p class="none">식단을 불러오지 못했어요</p></section>`;
      const meals = p.meals.filter((m) => m.items.length);
      return `<section><h4>${esc(p.name)}</h4><p class="hrs">${esc(p.hours)}</p>` + (meals.length
        ? meals.map((m) => `<div class="meal"><b>${esc(m.meal)}</b><span>${m.items.map(esc).join(' · ')}</span></div>`).join('')
        : '<p class="none">오늘 등록된 식단이 없어요</p>') + '</section>';
    }).join('');
    return h + '</div><a class="more" href="https://www.gachon.ac.kr/kor/1158/subview.do" target="_blank" rel="noopener">학식 페이지 열기 ↗</a>';
  }
  function closePop() { const o = $('#pop'); if (o) o.remove(); }
  dockEl.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-pop]');
    if (!b) return;
    if ($('#pop')) return closePop();
    const kind = b.dataset.pop, r = b.getBoundingClientRect(), w = kind === 'dining' ? 360 : 320;
    const pop = document.createElement('div');
    pop.id = 'pop'; pop.className = 'pop ' + kind; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', kind === 'dining' ? '오늘의 학식' : '학과 바로 이동');
    pop.style.width = w + 'px';
    pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
    document.body.appendChild(pop);
    if (kind === 'dining') {
      pop.innerHTML = '<h3>오늘의 학식</h3><p class="none">불러오는 중…</p>';
      try {
        const res = await fetch('/api/diet');
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const d = await res.json();
        if ($('#pop') === pop) pop.innerHTML = dietHtml(d);
      } catch (err) {
        if ($('#pop') === pop) pop.innerHTML = '<h3>오늘의 학식</h3><p class="none">서버가 있는 배포 주소에서만 오늘 식단을 볼 수 있어요.</p><a class="more" href="https://www.gachon.ac.kr/kor/1158/subview.do" target="_blank" rel="noopener">학식 페이지 열기 ↗</a>';
      }
      return;
    }
    pop.innerHTML = '<h3>학과 <small>' + window.DEPTS.length + '개</small></h3><input type="search" placeholder="학과명 또는 대학 (예: 컴퓨, 공과)" aria-label="학과 검색"><ul></ul>';
    const ul = $('ul', pop), inp = $('input', pop);
    const draw = () => {
      const q = inp.value.trim(), list = deptList(q);
      let last = '';
      ul.innerHTML = list.length ? list.map((d) => {
        const head = !q && d.college !== last ? `<li class="grp">${esc(d.college)}</li>` : '';
        last = d.college;
        return head + `<li><a href="${esc(d.url)}" target="_blank" rel="noopener">${esc(d.name)}<em>${q ? esc(d.college) : '이동 ↗'}</em></a></li>`;
      }).join('') : '<li><span>일치하는 학과가 없어요</span></li>';
    };
    inp.addEventListener('input', draw); draw(); inp.focus();
  });
  document.addEventListener('mousedown', (e) => { if (!e.target.closest('#pop') && !e.target.closest('[data-pop]')) closePop(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePop(); });

  async function init() {
    route();
    loadPopular();
    try {
      const d = await api('');
      if (!d.docs || !d.docs.length) throw new Error('empty');
      state.fetchedAt = d.fetchedAt; state.live = true; setDocs(d.docs);
    } catch (e) {
      state.live = false; setDocs(window.DOCS || []);
    }
    state.loading = false;
    await loadPopular();
    route();
  }
  init();
})();
