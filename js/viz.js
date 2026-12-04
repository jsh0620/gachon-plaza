// 가천프라자 - "알고리즘 보기" 화면: algorithms.js의 실제 코드를 단계별로 시각화
(function () {
  'use strict';
  const { HashTable, mergeSort, lowerBound, lcsTable, lcsPath, similarity, bfs, words } = window.ALG;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let stopCurrent = () => {};

  // 단계 재생기: draw(i) -> {html, note}
  function stepper(host, n, draw) {
    stopCurrent();
    host.innerHTML = `<div class="stage"></div>
      <div class="ctrl"><button data-a="prev" aria-label="이전 단계">‹</button><button data-a="play">재생</button><button data-a="next" aria-label="다음 단계">›</button>
      <input type="range" min="0" max="${n - 1}" value="0" aria-label="단계 이동"><span class="cnt"></span></div><p class="note" aria-live="polite"></p>`;
    const stage = host.querySelector('.stage'), note = host.querySelector('.note');
    const range = host.querySelector('input'), cnt = host.querySelector('.cnt'), play = host.querySelector('[data-a=play]');
    let i = 0, timer = null;
    const set = (k) => {
      i = Math.max(0, Math.min(n - 1, k)); range.value = i; cnt.textContent = `${i + 1} / ${n}`;
      const r = draw(i); stage.innerHTML = r.html; note.textContent = r.note;
    };
    const stop = () => { clearInterval(timer); timer = null; play.textContent = '재생'; };
    host.querySelector('.ctrl').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.a === 'prev') { stop(); set(i - 1); }
      else if (b.dataset.a === 'next') { stop(); set(i + 1); }
      else if (timer) stop();
      else { if (i >= n - 1) set(0); play.textContent = '멈춤'; timer = setInterval(() => (i >= n - 1 ? stop() : set(i + 1)), 1000); }
    });
    range.addEventListener('input', () => { stop(); set(+range.value); });
    set(0);
    stopCurrent = stop;
  }

  const short = (s, n = 14) => (s.length > n ? s.slice(0, n) + '…' : s);

  // ---------- 1. 해시 검색 ----------
  function modHash(host, engine, p) {
    const w0 = words(p.get('q') || '')[0] || '장학';
    host.innerHTML = `<div class="inp"><label for="v-in">검색어(2글자)</label><input id="v-in" maxlength="2" value="${esc(w0.slice(0, 2))}"><button id="v-go">보기</button></div><div id="v-host"></div>`;
    const run = () => {
      const term = host.querySelector('#v-in').value.trim().slice(0, 2) || '장학';
      const demo = new HashTable(11); // 설명용으로 버킷 11개짜리 표를 만들어 실제 역색인의 항목을 넣습니다
      engine.topTerms(14).forEach((t) => demo.put(t, engine.index.get(t)));
      const real = engine.index.get(term);
      if (real) demo.put(term, real);
      const idx = demo.hash(term);
      const calc = []; let h = 0;
      for (const ch of term) { h = (h * 31 + ch.charCodeAt(0)) % 11; calc.push({ ch, code: ch.charCodeAt(0), h }); }
      const chain = []; for (let n = demo.buckets[idx]; n; n = n.next) chain.push(n);
      const steps = [];
      calc.forEach((_, i) => steps.push({ t: 'calc', i }));
      steps.push({ t: 'bucket' });
      chain.forEach((n, j) => steps.push({ t: 'cmp', j, ok: n.key === term }));
      steps.push({ t: 'result' });
      stepper(host.querySelector('#v-host'), steps.length, (k) => {
        const s = steps[k];
        const lines = calc.slice(0, s.t === 'calc' ? s.i + 1 : calc.length).map((c, i) => `‘${esc(c.ch)}’(코드 ${c.code}) → h = ${i === 0 ? '0×31' : calc[i - 1].h + '×31'} + ${c.code} → 11로 나눈 나머지 ${c.h}`);
        const showIdx = s.t !== 'calc' || s.i === calc.length - 1;
        let rows = '';
        for (let b = 0; b < 11; b++) {
          let nodes = '', j = 0;
          for (let n = demo.buckets[b]; n; n = n.next, j++) {
            const on = b === idx && s.t === 'cmp' && s.j === j;
            nodes += `<span class="ar">→</span><span class="node ${on ? (s.ok ? 'ok' : 'act') : (b === idx && s.t === 'result' && n.key === term ? 'ok' : '')}">${esc(n.key)}</span>`;
          }
          rows += `<div class="hrow"><span class="hidx ${b === idx && showIdx && s.t !== 'calc' ? 'act' : ''}">${b}</span>${nodes || '<span class="ar">비어 있음</span>'}</div>`;
        }
        let post = '';
        if (s.t === 'result') {
          post = real ? `<div class="qrow"><b>포스팅 리스트(연결 리스트)</b>${(() => { let o = '', c = 0; for (let n = real; n && c < 8; n = n.next, c++) o += `<span class="ar">→</span><span class="node ok">문서 #${n.doc} (${n.tf}점)</span>`; return o; })()}</div>` : '<div class="qrow">이 검색어를 담은 문서가 없어요.</div>';
        }
        let note = '';
        if (s.t === 'calc') note = `글자마다 값을 이어 계산해 버킷 번호를 정해요. (${s.i + 1}/${calc.length}글자)`;
        else if (s.t === 'bucket') note = `‘${term}’은 ${idx}번 버킷에 있어요. 전체를 훑지 않고 이 칸만 확인해요.`;
        else if (s.t === 'cmp') note = s.ok ? `연결 리스트를 따라가다 같은 키 ‘${term}’를 찾았어요.` : `‘${chain[s.j].key}’는 다른 키라서 다음 칸으로 넘어가요.`;
        else note = real ? `‘${term}’이 들어간 문서 목록이에요. 이 목록의 점수를 합쳐 검색 결과를 만들어요.` : '이 칸에는 ‘' + term + '’이 없어요. 문서에 없는 단어예요.';
        return { html: `<div class="calc">${lines.join('<br>')}${showIdx ? `<br><b>버킷 번호 = ${idx}</b>` : ''}</div>${rows}${post}`, note };
      });
    };
    host.querySelector('#v-go').addEventListener('click', run);
    host.querySelector('#v-in').addEventListener('keydown', (e) => e.key === 'Enter' && run());
    run();
  }

  // ---------- 2. 병합 정렬 ----------
  function modMerge(host, engine, p) {
    host.innerHTML = `<div class="inp"><label for="v-in">검색어</label><input id="v-in" value="${esc(p.get('q') || '장학금')}"><button id="v-go">보기</button></div><div id="v-host"></div>`;
    const run = () => {
      let q = host.querySelector('#v-in').value.trim() || '장학금';
      let res = engine.search(q);
      if (res.length < 3) { q = '신청'; res = engine.search(q); }
      const arr = res.slice(0, 8).sort((a, b) => a.doc.id - b.doc.id); // 섞인 상태에서 시작
      const snaps = [{ a: arr, l: -1, m: -1, r: -1 }];
      mergeSort(arr, (a, b) => b.score - a.score, (a, l, m, r) => snaps.push({ a, l, m, r }));
      const max = Math.max(...arr.map((x) => x.score));
      stepper(host.querySelector('#v-host'), snaps.length, (k) => {
        const s = snaps[k];
        const bars = s.a.map((x, i) => `<div class="bar1 ${i >= s.l && i < s.r ? 'act' : ''} ${i === s.m - 1 ? 'mid-l' : ''}"><i style="height:${Math.max(6, (x.score / max) * 100)}%" title="${esc(x.doc.title)}"></i><span>#${x.doc.id}</span></div>`).join('');
        const last = k === snaps.length - 1;
        const note = k === 0 ? `“${q}” 검색 결과 ${arr.length}개가 섞인 순서로 놓여 있어요. 막대 높이는 점수예요.`
          : last ? `정렬 끝! 1위: ${short(s.a[0].doc.title, 20)}` : `${s.l + 1}~${s.m}번째와 ${s.m + 1}~${s.r}번째 묶음을 점수 높은 순으로 합쳤어요. (절반씩 나눠 푸는 분할 정복)`;
        return { html: `<div class="bars">${bars}</div>`, note };
      });
    };
    host.querySelector('#v-go').addEventListener('click', run);
    host.querySelector('#v-in').addEventListener('keydown', (e) => e.key === 'Enter' && run());
    run();
  }

  // ---------- 3. 이진 검색 ----------
  function modBinary(host, engine, p) {
    const w0 = words(p.get('q') || '')[0] || '장학';
    host.innerHTML = `<div class="inp"><label for="v-in">입력한 글자</label><input id="v-in" maxlength="4" value="${esc(w0.slice(0, 2))}"><button id="v-go">보기</button></div><div id="v-host"></div>`;
    const run = () => {
      const key = host.querySelector('#v-in').value.trim() || '장학';
      const dict = engine.dict, tr = [];
      const idx = lowerBound(dict, key, (lo, mid, hi, right) => tr.push({ lo, mid, hi, right }));
      const hits = []; for (let i = idx; i < dict.length && dict[i].startsWith(key) && hits.length < 6; i++) hits.push(i);
      stepper(host.querySelector('#v-host'), tr.length + 1, (k) => {
        const done = k === tr.length, s = tr[Math.min(k, tr.length - 1)];
        const chips = dict.map((w, i) => {
          let c = 'chip';
          if (done) c += hits.includes(i) ? ' hit' : ' off';
          else if (i < s.lo || i >= s.hi) c += ' off';
          if (!done && i === s.mid) c += ' mid';
          return `<span class="${c}">${esc(w)}</span>`;
        }).join('');
        const note = done ? (hits.length ? `‘${key}’로 시작하는 첫 단어 위치를 찾았어요. 이어지는 단어가 추천 검색어가 돼요: ${hits.map((i) => dict[i]).join(', ')}` : `‘${key}’로 시작하는 단어가 없어요.`)
          : `남은 범위의 가운데 ‘${dict[s.mid]}’와 ‘${key}’를 비교해요. ${s.right ? '가운데가 더 앞이라 오른쪽 절반만 남겨요.' : '가운데가 같거나 뒤라서 왼쪽 절반만 남겨요.'}`;
        return { html: `<p style="font-size:13px;color:var(--sub);margin-bottom:8px">정렬된 단어 사전(배열) ${dict.length}개 — 밝게 남은 칸이 아직 후보예요.</p><div class="chips">${chips}</div>`, note };
      });
    };
    host.querySelector('#v-go').addEventListener('click', run);
    host.querySelector('#v-in').addEventListener('keydown', (e) => e.key === 'Enter' && run());
    run();
  }

  // ---------- 4. LCS (오타 교정) ----------
  function modLcs(host, engine, p) {
    const w0 = words(p.get('q') || '')[0] || '장학굼';
    host.innerHTML = `<div class="inp"><label for="v-in">오타 입력</label><input id="v-in" maxlength="6" value="${esc(w0.slice(0, 6))}"><button id="v-go">보기</button><label for="v-sel">비교할 단어</label><select id="v-sel"></select></div><div id="v-host"></div>`;
    const sel = host.querySelector('#v-sel');
    const fill = () => {
      const a = host.querySelector('#v-in').value.trim() || '장학굼';
      const top = mergeSort(engine.dict.map((d) => [d, similarity(a, d)]), (x, y) => y[1] - x[1]).slice(0, 6);
      sel.innerHTML = top.map(([d, s]) => `<option value="${esc(d)}">${esc(d)} (${s.toFixed(2)})</option>`).join('');
    };
    const run = () => {
      const a = host.querySelector('#v-in').value.trim() || '장학굼', b = sel.value;
      const t = lcsTable(a, b), path = lcsPath(a, b, t), onPath = new Set(path.map(([i, j]) => i + ',' + j));
      const n = a.length, m = b.length, cells = n * m;
      const L = t[n][m], sim = (2 * L) / (n + m);
      stepper(host.querySelector('#v-host'), cells + 1, (k) => {
        const final = k === cells;
        const ci = final ? n : Math.floor(k / m) + 1, cj = final ? m : (k % m) + 1;
        let html = `<table class="dp"><tr><th></th><th></th>${[...b].map((c) => `<th>${esc(c)}</th>`).join('')}</tr>`;
        for (let i = 0; i <= n; i++) {
          html += `<tr><th>${i === 0 ? '' : esc(a[i - 1])}</th>`;
          for (let j = 0; j <= m; j++) {
            const known = i === 0 || j === 0 || i < ci || (i === ci && j <= cj) || final;
            const cls = final && onPath.has(i + ',' + j) ? 'path' : (!final && i === ci && j === cj ? 'cur' : '');
            html += `<td class="${cls}">${known ? t[i][j] : ''}</td>`;
          }
          html += '</tr>';
        }
        html += '</table>';
        let note;
        if (final) note = `LCS 길이 ${L} → 유사도 = 2×${L} ÷ (${n}+${m}) = ${sim.toFixed(2)}. ${sim >= 0.66 ? `0.66 이상이라 “혹시 ${b}을(를) 찾으셨나요?”로 제안해요.` : '0.66 미만이라 제안하지 않아요.'}`;
        else if (a[ci - 1] === b[cj - 1]) note = `‘${a[ci - 1]}’ = ‘${b[cj - 1]}’ 이라 왼쪽 위 값 ${t[ci - 1][cj - 1]}에 1을 더해 ${t[ci][cj]}.`;
        else note = `‘${a[ci - 1]}’ ≠ ‘${b[cj - 1]}’ 이라 위(${t[ci - 1][cj]})와 왼쪽(${t[ci][cj - 1]}) 중 큰 값 ${t[ci][cj]}.`;
        return { html, note };
      });
    };
    fill(); run();
    host.querySelector('#v-go').addEventListener('click', () => { fill(); run(); });
    host.querySelector('#v-in').addEventListener('keydown', (e) => { if (e.key === 'Enter') { fill(); run(); } });
    sel.addEventListener('change', run);
  }

  // ---------- 5. BFS (관련 문서) ----------
  function modBfs(host, engine, p) {
    const top = engine.search(p.get('q') || '장학금')[0];
    const startId = top ? top.doc.id : 1;
    host.innerHTML = `<div class="inp"><label for="v-sel">시작 문서</label><select id="v-sel">${engine.docs.map((d) => `<option value="${d.id}" ${d.id === startId ? 'selected' : ''}>#${d.id} ${esc(short(d.title, 22))}</option>`).join('')}</select></div><div id="v-host"></div>`;
    const run = () => {
      const start = +host.querySelector('#v-sel').value;
      const tr = [{ type: 'start', node: start, queue: [] }];
      const { order, dist } = bfs(engine.adj, start, 2, (type, node, queue) => tr.push({ type, node, queue }));
      const nodes = order.slice(0, 14), inSet = new Set(nodes);
      const steps = tr.filter((s) => inSet.has(s.node));
      const W = 520, H = 360, cx = W / 2, cy = H / 2, pos = new Map();
      [0, 1, 2].forEach((d) => {
        const g = nodes.filter((id) => dist.get(id) === d);
        g.forEach((id, i) => {
          const ang = (2 * Math.PI * i) / g.length - Math.PI / 2, r = d === 0 ? 0 : d === 1 ? 100 : 160;
          pos.set(id, [cx + r * Math.cos(ang) * 1.35, cy + r * Math.sin(ang)]);
        });
      });
      stepper(host.querySelector('#v-host'), steps.length, (k) => {
        const s = steps[k], seen = new Set(), queued = new Set(s.queue.filter((x) => inSet.has(x)));
        for (let i = 0; i <= k; i++) if (steps[i].type === 'visit') seen.add(steps[i].node);
        let svg = `<svg class="gsvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="문서 연결 그래프">`;
        nodes.forEach((u) => (engine.adj.get(u) || []).forEach((v) => { if (u < v && inSet.has(v)) svg += `<line x1="${pos.get(u)[0]}" y1="${pos.get(u)[1]}" x2="${pos.get(v)[0]}" y2="${pos.get(v)[1]}" stroke="var(--line)" stroke-width="2"/>`; }));
        nodes.forEach((id) => {
          const [x, y] = pos.get(id), cur = s.type !== 'enqueue' && s.node === id;
          const fill = cur ? 'var(--cobalt)' : seen.has(id) ? 'var(--orange)' : queued.has(id) || (s.type === 'enqueue' && s.node === id) ? 'var(--sky)' : 'var(--surface)';
          svg += `<g><title>${esc(engine.byId.get(id).title)}</title><circle cx="${x}" cy="${y}" r="17" fill="${fill}" stroke="var(--ink)" stroke-width="2.5"/><text x="${x}" y="${y}" ${cur ? 'style="fill:#fff"' : ''}>${id}</text></g>`;
        });
        svg += '</svg>';
        const q = s.queue.filter((x) => inSet.has(x));
        const legend = `<div class="qrow"><b>큐</b>${q.length ? q.map((x) => `<span class="node act">#${x}</span>`).join('<span class="ar">→</span>') : '<span class="ar">비어 있음</span>'}</div>
          <div class="qrow"><b>방문 순서</b>${[...seen].map((x) => `<span class="node ok">#${x}</span>`).join('<span class="ar">→</span>') || '<span class="ar">아직 없음</span>'}</div>`;
        const title = short(engine.byId.get(s.node).title, 22);
        const note = s.type === 'start' ? `#${s.node} “${title}”에서 출발해요. 가까운 문서부터 차례로 볼 거예요.`
          : s.type === 'visit' ? `#${s.node} “${title}”를 방문했어요. 아직 안 본 이웃 문서를 큐에 넣어요.`
            : `#${s.node} “${title}”를 큐 뒤에 넣었어요. 앞에서부터 꺼내 방문해요.`;
        return { html: svg + legend, note };
      });
    };
    host.querySelector('#v-sel').addEventListener('change', run);
    run();
  }

  const MODS = [
    { id: 'hash', name: '해시 검색', sub: '단어로 문서를 바로 찾기', ds: ['해시 테이블', '연결 리스트'], al: ['해시 검색'], fr: 'FR-01 키워드 검색', try: (q) => `#/search?q=${q}`,
      desc: '문서의 모든 2글자 조각을 해시 테이블에 담아 두면, 검색어가 들어간 문서 목록을 전체를 훑지 않고 한 번에 가져와요.', run: modHash },
    { id: 'merge', name: '병합 정렬', sub: '결과를 점수순으로 정렬', ds: ['배열'], al: ['병합 정렬 (분할 정복)'], fr: 'FR-02 관련도순·최신순 정렬', try: (q) => `#/search?q=${q}&sort=recent`,
      desc: '검색 결과를 절반씩 나눠 각각 정렬한 뒤 합쳐요. 점수가 같으면 원래 순서를 지켜서 결과가 안정적이에요.', run: modMerge },
    { id: 'binary', name: '이진 검색', sub: '입력 중 자동완성', ds: ['배열'], al: ['이진 검색'], fr: 'FR-03 자동완성, 학과 바로 이동', try: () => '#/',
      desc: '정렬된 단어 사전에서 가운데부터 비교해 범위를 절반씩 줄여요. 입력한 글자로 시작하는 첫 단어를 빠르게 찾아 추천해요.', run: modBinary },
    { id: 'lcs', name: 'LCS', sub: '오타를 고쳐서 제안', ds: ['배열 (2차원 표)'], al: ['LCS (동적 계획법)'], fr: 'FR-04 오타 교정', try: () => '#/search?q=장학굼',
      desc: '입력한 단어와 사전 단어의 공통 글자 순서(LCS)가 가장 긴 단어를 찾아 “혹시 이걸 찾으셨나요?”로 알려줘요. 작은 표를 채워 나가며 계산해요.', run: modLcs },
    { id: 'bfs', name: 'BFS', sub: '관련 문서 추천', ds: ['그래프 (인접 리스트)', '큐'], al: ['BFS'], fr: 'FR-05 관련 문서', try: (q) => `#/search?q=${q}`,
      desc: '같은 주제(태그)를 가진 문서를 선으로 이은 그래프에서, 1위 결과와 가까운 문서부터 차례로 찾아 오른쪽에 보여줘요.', run: modBfs },
  ];

  // ---------- 자료구조 화면 (정적 그림: 실제 engine 안의 데이터를 그대로 보여 줍니다) ----------
  const chips = (arr, cls = '') => arr.map((x) => `<span class="node ${cls}">${x}</span>`).join('<span class="ar">→</span>');
  function dsHash(host, engine) {
    const t = new HashTable(11);
    engine.topTerms(16).forEach((k) => t.put(k, 1));
    let rows = '';
    for (let b = 0; b < 11; b++) {
      const keys = []; for (let n = t.buckets[b]; n; n = n.next) keys.push(esc(n.key));
      rows += `<div class="hrow"><span class="hidx">${b}</span>${keys.length ? chips(keys) : '<span class="ar">비어 있음</span>'}</div>`;
    }
    host.innerHTML = `<div class="stage">${rows}</div><p class="note">같은 번호(버킷)에 여러 단어가 몰리면 줄로 이어 붙여요(체이닝). 번호는 글자 코드로 계산해요: h = (h × 31 + 글자 코드) mod 크기.</p>`;
  }
  function dsList(host, engine, p) {
    const w = (words(p.get('q') || '')[0] || '장학').slice(0, 2);
    const term = engine.index.get(w) ? w : engine.topTerms(1)[0];
    const nodes = []; for (let n = engine.index.get(term); n && nodes.length < 10; n = n.next) nodes.push(`#${n.doc} <small>tf ${n.tf}</small>`);
    host.innerHTML = `<div class="stage"><div class="qrow"><b>‘${esc(term)}’</b>${chips(nodes)}<span class="ar">→ 끝</span></div></div>
      <p class="note">단어 하나가 들어 있는 문서를 연결 리스트로 이어 둬요(포스팅 리스트). 새 문서는 맨 앞에 붙이면 되니 추가가 빨라요. 검색하면 이 줄을 따라가며 점수를 더해요.</p>`;
  }
  function dsArray(host, engine, p) {
    const w = words(p.get('q') || '')[0] || '장학';
    const lo = Math.max(0, Math.min(lowerBound(engine.dict, w) - 3, engine.dict.length - 14));
    const part = engine.dict.slice(lo, lo + 14);
    host.innerHTML = `<div class="stage"><div class="qrow">${part.map((x, i) => `<span class="node"><small>${lo + i}</small> ${esc(x)}</span>`).join('')}</div></div>
      <p class="note">단어 사전은 가나다순으로 정렬된 배열이에요(전체 ${engine.dict.length}개). 번호로 어느 칸이든 바로 읽을 수 있어서 이진 검색이 가능해요. 오타 교정의 LCS 표도 2차원 배열이에요.</p>`;
  }
  function dsGraph(host, engine) {
    const rows = engine.docs.filter((d) => (engine.adj.get(d.id) || []).length).slice(0, 8)
      .map((d) => `<div class="qrow"><b>#${d.id}</b>${chips((engine.adj.get(d.id) || []).slice(0, 8).map((x) => '#' + x), 'act')}</div>`).join('');
    host.innerHTML = `<div class="stage">${rows || '<span class="ar">연결된 문서가 아직 없어요</span>'}</div>
      <p class="note">같은 주제(태그)를 가진 공지끼리 선으로 이은 그래프예요. 문서마다 이웃 문서 번호를 목록으로 들고 있는 인접 리스트 방식이에요.</p>`;
  }
  function dsQueue(host, engine, p) {
    const top = engine.search(p.get('q') || '장학금')[0];
    const start = top ? top.doc.id : 1, log = [];
    bfs(engine.adj, start, 2, (type, node, queue) => log.push({ type, node, queue }));
    const rows = log.slice(0, 7).map((l) => `<div class="qrow"><b>${l.type === 'visit' ? '꺼냄' : '넣음'} #${l.node}</b>${l.queue.length ? chips(l.queue.slice(0, 8).map((x) => '#' + x), 'act') : '<span class="ar">큐 비어 있음</span>'}</div>`).join('');
    host.innerHTML = `<div class="stage">${rows}</div><p class="note">먼저 넣은 문서를 먼저 꺼내요(FIFO). 그래서 가까운 문서부터 차례로 방문해요.</p>`;
  }

  const DS = [
    { id: 'ds-hash', name: '해시 테이블', sub: '단어 → 문서 목록, 인기 검색어', use: '키워드 검색(역색인), 인기 검색어 집계, 학과명 → 주소', algo: ['hash'], desc: '키를 계산한 번호 칸에 바로 저장해서, 찾을 때 전체를 훑지 않아도 돼요.', run: dsHash },
    { id: 'ds-list', name: '연결 리스트', sub: '단어가 든 문서 줄 세우기', use: '역색인의 포스팅 리스트, 해시 충돌 처리(체이닝)', algo: ['hash'], desc: '칸마다 다음 칸을 가리켜 이어 붙이는 구조예요. 중간 추가가 쉬워요.', run: dsList },
    { id: 'ds-array', name: '배열', sub: '정렬된 사전, 정렬 대상, 표', use: '자동완성용 단어 사전, 정렬할 검색 결과, LCS 표', algo: ['binary', 'merge', 'lcs'], desc: '연속된 칸에 번호로 바로 접근해요. 정렬해 두면 이진 검색을 쓸 수 있어요.', run: dsArray },
    { id: 'ds-graph', name: '그래프', sub: '관련 있는 공지 연결', use: '관련 문서 추천(인접 리스트)', algo: ['bfs'], desc: '점(문서)과 선(관계)으로 이루어진 구조예요. 문서마다 이웃 목록을 가져요.', run: dsGraph },
    { id: 'ds-queue', name: '큐', sub: '먼저 온 것부터 처리', use: 'BFS가 다음에 방문할 문서를 기다리는 줄', algo: ['bfs'], desc: '먼저 들어간 것이 먼저 나오는 줄이에요(FIFO).', run: dsQueue },
  ];


  // ---------- 실제 사용 예시: 학생이 검색할 때 내부에서 일어나는 일을 실제 데이터로 보여 줍니다 ----------
  const { grams } = window.ALG;
  const tt = (d, n = 28) => esc(short(d.title, n));
  const jo = (w, a, b) => { const c = (w || ' ').charCodeAt(w.length - 1) - 0xAC00; return c >= 0 && c % 28 ? a : b; };   // 받침 있으면 a, 없으면 b
  function pickTerm(engine, q) {
    const cands = [q, '장학금', '수강신청', '등록금'].map((x) => (x || '').trim()).filter(Boolean);
    for (const c of cands) if (engine.search(c).length) return c;
    return engine.topTerms(1)[0] || '장학';
  }

  // 자료구조 예시: 알고리즘이 아니라 "자료구조 자체"가 어떻게 쓰이는지(저장·추가·연결)를 보여 줍니다
  function dsExample(id, engine, T, res, top, gs, chain) {
    const idList = (arr) => arr.map((x) => '#' + x).join(', ');
    if (id === 'ds-hash') {
      const pop = new HashTable(61), dept = new HashTable(101), d0 = (window.DEPTS || []).find((d) => d.name === '컴퓨터공학과') || (window.DEPTS || [])[0];
      const key = d0 ? d0.name + ' ' + d0.college : '';
      return { sc: `해시 테이블은 서비스 곳곳에서 “이름표로 바로 꺼내는 서랍장”으로 쓰여요.`, steps: [
        `<b>역색인</b>: 학생이 “${esc(T)}”을 검색하면 조각 ${gs.slice(0, 3).map((g) => `‘${esc(g)}’ → ${engine.index.hash(g)}번 칸(문서 ${chain(g)}건)`).join(', ')}만 열어요.`,
        `<b>인기 검색어</b>: “${esc(T)}”의 해시 번호는 ${pop.hash(T.toLowerCase())}번 칸이에요. 그 칸에서 횟수를 찾아 1 올리고, 없으면 새로 넣어요.`,
        d0 ? `<b>학과 바로가기</b>: ‘${esc(key)}’ → ${dept.hash(key)}번 칸에 주소가 있어요. 학과 ${window.DEPTS.length}개 중에서도 한 번에 찾아 이동해요.` : '' ].filter(Boolean) };
    }
    if (id === 'ds-list') {
      const g = gs[0], nodes = []; for (let n = engine.index.get(g); n && nodes.length < 3; n = n.next) nodes.push(n);
      const byBucket = new Map(); let clash = null;
      for (const [k] of engine.index.entries()) { const b = engine.index.hash(k); if (byBucket.has(b)) { clash = [byBucket.get(b), k, b]; break; } byBucket.set(b, k); }
      return { sc: `연결 리스트는 “줄이 계속 늘어나도 끼워 넣기 쉬운” 곳에 쓰여요.`, steps: [
        `<b>포스팅 리스트</b>: ‘${esc(g)}’${jo(g, '이', '가')} 든 문서를 ${nodes.map((n) => `#${n.doc}`).join(' → ')} → … 로 이어 둬요.`,
        `<b>새 공지 추가</b>: 새 공지 #${engine.docs.length + 1}에 ‘${esc(g)}’${jo(g, '이', '가')} 있으면 새 칸을 만들어 기존 맨 앞(#${nodes[0] ? nodes[0].doc : '-'})을 가리키게 하고 머리만 바꿔요. 뒤로 가거나 다른 칸을 옮길 필요가 없어요.`,
        clash ? `<b>해시 충돌</b>: ‘${esc(clash[0])}’${jo(clash[0], '과', '와')} ‘${esc(clash[1])}’${jo(clash[1], '은', '는')} 둘 다 ${clash[2]}번 칸이에요. 같은 칸에서 줄로 이어 붙여 둘 다 보관해요(체이닝).` : `<b>해시 충돌</b>: 서로 다른 단어가 같은 칸에 걸리면 같은 칸에서 줄로 이어 붙여요.` ] };
    }
    if (id === 'ds-array') {
      const w = words(T)[0] || T, pos = lowerBound(engine.dict, w);
      return { sc: `배열은 “번호로 바로 읽을 수 있는 줄 세운 칸”이에요.`, steps: [
        `<b>정렬된 단어 사전</b>: ${engine.dict.length}칸. 가운데(${Math.floor(engine.dict.length / 2)}번)를 바로 읽을 수 있어서 이진 검색이 가능해요. ‘${esc(w)}’의 자리는 ${pos}번 칸이에요.`,
        `<b>검색 결과 목록</b>: “${esc(T)}” 결과 ${res.length}건의 점수를 배열 [${res.slice(0, 4).map((r) => r.score.toFixed(1)).join(', ')}${res.length > 4 ? ', …' : ''}]에 담아 정렬해요.`,
        `<b>LCS 표</b>: 오타를 비교할 때는 (글자 수+1)×(글자 수+1) 크기의 2차원 배열 표를 채워요.` ] };
    }
    if (id === 'ds-graph') {
      const nb = top ? engine.adj.get(top.doc.id) || [] : [];
      let edges = 0; engine.adj.forEach((a) => { edges += a.length; });
      const n1 = nb[0] ? engine.byId.get(nb[0]) : null;
      const shared = n1 && top ? top.doc.tags.find((t) => n1.tags.includes(t)) : '';
      return { sc: `그래프는 “공지끼리 어떤 관계인지”를 저장해요.`, steps: top ? [
        `공지 ${engine.docs.length}건이 점(정점), 같은 태그를 가진 쌍이 선(간선) ${edges / 2}개예요.`,
        `<b>인접 리스트</b>: #${top.doc.id}(${tt(top.doc, 20)})의 이웃 → [${idList(nb.slice(0, 6))}${nb.length > 6 ? ', …' : ''}] (${nb.length}건)`,
        n1 ? `두 공지 #${top.doc.id}, #${n1.id}(${tt(n1, 20)})는 태그 ‘${esc(shared || '-')}’${jo(shared || '-', '이', '가')} 같아서 선으로 이어졌어요.` : '이웃이 없어요.' ] : ['결과가 없어요.'] };
    }
    if (id === 'ds-queue') {
      const log = []; if (top) bfs(engine.adj, top.doc.id, 2, (type, node, queue) => log.push({ type, node, queue }));
      return { sc: `큐는 “먼저 온 순서대로 처리하는 줄”이에요. BFS가 다음에 살펴볼 공지를 이 줄에 세워요.`, steps: top ? [
        ...log.slice(0, 4).map((l) => `${l.type === 'visit' ? '<b>꺼냄</b>' : '넣음'} #${l.node} → 줄: [${l.queue.length ? idList(l.queue.slice(0, 5)) + (l.queue.length > 5 ? ', …' : '') : '비어 있음'}]`),
        `맨 앞에서 꺼내고 맨 뒤에 넣기 때문에, 시작 공지와 가까운 공지부터 처리돼요(FIFO).` ] : ['결과가 없어요.'] };
    }
    return null;
  }
  function exampleHtml(m, engine, q) {
    const T = pickTerm(engine, q), res = engine.search(T), top = res[0];
    const gs = [...new Set(grams(T))];
    const chain = (g) => { let k = 0; for (let n = engine.index.get(g); n; n = n.next) k++; return k; };
    let sc = '', steps = [];
    const dsr = m.kind === 'ds' ? dsExample(m.id, engine, T, res, top, gs, chain) : null;
    if (dsr) { sc = dsr.sc; steps = dsr.steps; } else switch (m.id) {
      case 'hash': case 'ds-hash':
        sc = `학생이 “${esc(T)}”${jo(T, '을', '를')} 검색했어요.`;
        steps = [
          `검색어를 2글자 조각으로 나눠요: <b>${gs.map(esc).join(' · ')}</b>`,
          `조각마다 해시 번호를 계산해 그 칸만 열어요: ${gs.slice(0, 4).map((g) => `‘${esc(g)}’ → <b>${engine.index.hash(g)}번 칸</b>(문서 ${chain(g)}건)`).join(', ')}`,
          `전체 ${engine.docs.length}건을 처음부터 읽지 않고, 해당 칸의 문서만 모아 <b>${res.length}건</b>을 찾았어요.`];
        break;
      case 'ds-list': {
        const g = gs[0], nodes = []; for (let n = engine.index.get(g); n && nodes.length < 3; n = n.next) nodes.push(n);
        sc = `‘${esc(g)}’${jo(g, '이', '가')} 들어 있는 문서가 줄로 이어져 있어요.`;
        steps = [
          `‘${esc(g)}’ 칸의 연결 리스트 맨 앞 3개: ${nodes.map((n) => `#${n.doc} ${tt(engine.byId.get(n.doc), 18)}(점수 ${n.tf})`).join(' → ')}`,
          `제목에 있으면 3점, 본문·태그에 있으면 1점씩 들어 있어요.`,
          `검색하면 이 줄을 끝까지 따라가며 문서별 점수를 더해요.`];
        break;
      }
      case 'ds-array': {
        const w = words(T)[0] || T, pos = lowerBound(engine.dict, w);
        sc = `자동완성 사전과 검색 결과가 배열에 들어 있어요.`;
        steps = [`단어 사전: 가나다순 배열 <b>${engine.dict.length}개</b>, ‘${esc(w)}’${jo(w, '으로', '로')} 시작하는 첫 단어는 <b>${pos}번 칸</b>`,
          `“${esc(T)}” 검색 결과 <b>${res.length}건</b>이 점수 배열에 담겨 정렬돼요: [${res.slice(0, 4).map((r) => r.score.toFixed(1)).join(', ')}${res.length > 4 ? ', …' : ''}]`,
          `오타 교정에서는 글자 비교 결과를 담는 2차원 표(LCS 표)로도 써요.`];
        break;
      }
      case 'merge':
        sc = `“${esc(T)}” 검색 결과 ${res.length}건을 점수가 높은 순서로 보여줘야 해요.`;
        steps = [`결과 ${res.length}건을 절반씩 나눠 한 건이 될 때까지 쪼개요(약 ${Math.max(1, Math.ceil(Math.log2(Math.max(2, res.length))))}단계).`,
          `두 묶음을 점수 큰 쪽부터 하나씩 꺼내 합쳐요. 점수가 같으면 원래 순서를 지켜요.`,
          top ? `1위 <b>${tt(top.doc)}</b>(${top.score.toFixed(1)}점)` + (res[1] ? `, 2위 ${tt(res[1].doc)}(${res[1].score.toFixed(1)}점)` : '') : '결과가 없어요.',
          `‘최신순’을 누르면 같은 정렬에서 비교 기준만 날짜로 바뀌어요.`];
        break;
      case 'ds-queue': case 'bfs': case 'ds-graph': {
        const log = []; if (top) bfs(engine.adj, top.doc.id, 2, (type, node, queue) => log.push({ type, node, queue }));
        const rel = top ? engine.related(top.doc.id, 3) : [];
        sc = `학생이 “${esc(T)}” 1위 공지 <b>${top ? tt(top.doc) : '-'}</b>${top ? jo(top.doc.title.slice(0, 28), '을', '를') : '를'} 열었어요.`;
        steps = top ? [
          `이 공지의 태그: ${top.doc.tags.slice(0, 4).map(esc).join(', ') || '없음'} → 같은 태그를 가진 공지가 이웃(간선)이에요(이웃 ${(engine.adj.get(top.doc.id) || []).length}건).`,
          `큐에 시작 공지를 넣고, 꺼낼 때마다 아직 안 가본 이웃을 큐 뒤에 넣어요. 처음 ${Math.min(4, log.length)}번: ${log.slice(0, 4).map((l) => (l.type === 'visit' ? '꺼냄' : '넣음') + ' #' + l.node).join(' → ')}`,
          rel.length ? `가까운 순서로 <b>관련 문서 ${rel.length}건</b>: ${rel.map((d) => tt(d, 20)).join(' / ')}` : `이웃이 없어 관련 문서는 비어 있어요.`] : ['결과가 없어요.'];
        break;
      }
      case 'binary': {
        const ch = T.slice(0, 1); let cmp = 0; const pos = lowerBound(engine.dict, ch, () => cmp++);
        sc = `학생이 검색창에 “${esc(ch)}”까지 입력했어요.`;
        steps = [`단어 사전 ${engine.dict.length}개 중 가운데 단어와 비교해 범위를 절반씩 줄여요. <b>${cmp}번 비교</b>로 ‘${esc(ch)}’${jo(ch, '으로', '로')} 시작하는 첫 단어(${pos}번 칸)를 찾았어요. 처음부터 읽으면 최대 ${engine.dict.length}번이에요.`,
          `그 칸부터 이어서 읽어 추천 단어: <b>${engine.suggest(ch, 4).map(esc).join(' · ') || '없음'}</b>`];
        break;
      }
      case 'lcs': {
        let typo = (q && !engine.known(q) && engine.correct(q)) ? q : '장학굼', fix = engine.correct(typo);
        if (!fix) { const w = engine.topTerms(40).find((x) => x.length >= 3 && engine.known(x)) || ''; if (w) { typo = w.slice(0, -1) + '꿈'; fix = engine.correct(typo); } }
        const best = fix || '', len = best ? lcsTable(typo, best)[typo.length][best.length] : 0;
        sc = `학생이 “${esc(typo)}”${jo(typo, '으로', '로')} 잘못 입력했어요.`;
        steps = fix ? [`사전에 없는 단어라서 사전 단어와 하나씩 LCS(공통 글자 순서) 길이를 계산해요.`,
          `가장 비슷한 단어 <b>${esc(best)}</b>: 공통 ${len}글자 ÷ 긴 쪽 ${Math.max(typo.length, best.length)}글자 = 유사도 <b>${similarity(typo, best).toFixed(2)}</b> (0.66 이상이면 제안)`,
          `화면에 “혹시 <b>${esc(best)}</b>${jo(best, '을', '를')} 찾으셨나요?”가 나와요.`] : ['현재 데이터로는 예시를 만들 수 없어요.'];
        break;
      }
      default: return '';
    }
    return `<div class="ex"><h3>실제 사용 예시</h3><p class="sc">${sc}</p><ol class="flow">${steps.map((s, i) => `<li><span>${i + 1}</span><div>${s}</div></li>`).join('')}</ol></div>`;
  }

  window.renderAlgo = function (root, engine, p) {
    const q = p.get('q') || '';
    const all = [...DS.map((d) => ({ ...d, kind: 'ds' })), ...MODS.map((m) => ({ ...m, kind: 'al' }))];
    let cur = all.find((m) => m.id === p.get('m')) || all[0];
    const nameOf = (id) => (MODS.find((m) => m.id === id) || {}).name;
    root.innerHTML = `<div class="algo-head"><h1>알고리즘 보기</h1>
      <p>가천프라자가 쓰는 자료구조와 알고리즘이에요. 위에서 종류를 고른 뒤, 하나를 선택해 서비스에서 어떻게 쓰이는지 확인하세요.</p></div>
      <div class="algo"><div class="kinds" role="tablist" aria-label="종류">
        <button class="kindtab ds" role="tab" data-k="ds">자료구조 <span>${DS.length}</span></button>
        <button class="kindtab al" role="tab" data-k="al">알고리즘 <span>${MODS.length}</span></button></div>
      <div class="items" id="items" role="tablist" aria-label="항목"></div>
      <section class="panel" id="panel" role="tabpanel"></section></div>`;
    const drawItems = (kind) => {
      root.querySelectorAll('.kindtab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.k === kind)));
      root.querySelector('#items').innerHTML = all.filter((m) => m.kind === kind).map((m) => `<button class="mod ${kind}" role="tab" data-id="${m.id}"><b>${m.name}</b><small>${m.sub}</small></button>`).join('');
    };
    const show = (m) => {
      stopCurrent();
      cur = m;
      drawItems(m.kind);
      root.querySelectorAll('.mod').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.id === m.id)));
      const panel = root.querySelector('#panel');
      if (m.kind === 'ds') {
        panel.innerHTML = `<span class="kind ds">자료구조</span><h2>${m.name}</h2><p class="desc">${m.desc}</p>
          <div class="where"><span>서비스에서 쓰이는 곳: <b>${m.use}</b></span></div>
          <div class="uses">이 자료구조를 쓰는 알고리즘: ${m.algo.map((a) => `<button class="lnk" data-go="${a}">${nameOf(a)}</button>`).join(' ')}</div>
          <div id="ex-host"></div><div id="mod-host"></div>`;
      } else {
        panel.innerHTML = `<span class="kind al">알고리즘</span><h2>${m.name}</h2>
          <p class="desc">${m.desc}</p>
          <div class="where"><span>서비스에서 쓰이는 곳: <b>${m.fr}</b></span><a href="${m.try(encodeURIComponent(q || '장학금'))}">서비스에서 써보기</a></div>
          <div class="uses">이 알고리즘이 쓰는 자료구조: ${m.ds.map((d) => `<span class="badge ds">${d}</span>`).join(' ')}</div>
          <div id="ex-host"></div><div id="mod-host"></div>`;
      }
      try { history.replaceState(null, '', `#/algo?m=${m.id}${q ? '&q=' + encodeURIComponent(q) : ''}`); } catch (e) {}
      try { panel.querySelector('#ex-host').innerHTML = exampleHtml(m, engine, q); } catch (e) { /* 예시는 보조 정보라 실패해도 화면은 유지 */ }
      m.run(panel.querySelector('#mod-host'), engine, p);
    };
    root.addEventListener('click', (e) => {
      const k = e.target.closest('.kindtab');
      if (k) { if (k.dataset.k !== cur.kind) show(all.find((m) => m.kind === k.dataset.k)); return; }
      const b = e.target.closest('.mod, .lnk'); if (!b) return;
      const m = all.find((x) => x.id === (b.dataset.id || b.dataset.go)); if (m) show(m);
    });
    show(cur);
    document.title = '알고리즘 보기 - 가천프라자';
  };
})();
