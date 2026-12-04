// 가천프라자 - 자료구조/알고리즘 구현 (외부 라이브러리 없음)
// 이 파일의 코드가 실제 검색에 쓰이고, 같은 코드가 "알고리즘 보기" 화면에서 시각화됩니다.
(function () {
  'use strict';

  // ===== 자료구조: 해시 테이블 (체이닝) + 연결 리스트 =====
  // 각 버킷은 연결 리스트의 head 노드({key,val,next})를 가리킵니다.
  class HashTable {
    constructor(size = 211) {
      this.size = size;
      this.buckets = new Array(size).fill(null);
      this.count = 0;
    }
    hash(key) {
      let h = 0;
      for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) % this.size;
      return h;
    }
    put(key, val) {
      const i = this.hash(key);
      for (let n = this.buckets[i]; n; n = n.next) {
        if (n.key === key) { n.val = val; return; }
      }
      this.buckets[i] = { key, val, next: this.buckets[i] };
      this.count++;
    }
    // 알고리즘: 해시 검색 (해시값 계산 -> 버킷 -> 연결 리스트 순회)
    get(key) {
      for (let n = this.buckets[this.hash(key)]; n; n = n.next) {
        if (n.key === key) return n.val;
      }
      return undefined;
    }
    entries() {
      const out = [];
      for (const head of this.buckets) for (let n = head; n; n = n.next) out.push([n.key, n.val]);
      return out;
    }
  }

  // ===== 알고리즘: 병합 정렬 (분할 정복, 안정 정렬) =====
  // trace(snapshot, l, m, r): 병합이 끝날 때마다 호출 (시각화용)
  function mergeSort(arr, cmp, trace) {
    const a = arr.slice();
    const tmp = new Array(a.length);
    (function sort(l, r) {
      if (r - l <= 1) return;
      const m = (l + r) >> 1;
      sort(l, m);
      sort(m, r);
      let i = l, j = m, k = l;
      while (i < m && j < r) tmp[k++] = cmp(a[i], a[j]) <= 0 ? a[i++] : a[j++];
      while (i < m) tmp[k++] = a[i++];
      while (j < r) tmp[k++] = a[j++];
      for (k = l; k < r; k++) a[k] = tmp[k];
      if (trace) trace(a.slice(), l, m, r);
    })(0, a.length);
    return a;
  }

  // ===== 알고리즘: 이진 검색 (lower bound) =====
  // 정렬된 배열에서 key 이상인 첫 위치를 찾습니다. trace(lo, mid, hi, goRight)
  function lowerBound(arr, key, trace) {
    let lo = 0, hi = arr.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      const goRight = arr[mid] < key;
      if (trace) trace(lo, mid, hi, goRight);
      if (goRight) lo = mid + 1; else hi = mid;
    }
    return lo;
  }

  // ===== 알고리즘: LCS (동적 계획법) - 오타 교정 =====
  // 자료구조: 2차원 배열(DP 테이블)
  function lcsTable(a, b) {
    const t = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        t[i][j] = a[i - 1] === b[j - 1] ? t[i - 1][j - 1] + 1 : Math.max(t[i - 1][j], t[i][j - 1]);
      }
    }
    return t;
  }
  function lcsPath(a, b, t) {
    const path = [];
    let i = a.length, j = b.length;
    while (i > 0 && j > 0) {
      if (a[i - 1] === b[j - 1]) { path.push([i, j]); i--; j--; }
      else if (t[i - 1][j] >= t[i][j - 1]) i--;
      else j--;
    }
    return path.reverse();
  }
  function similarity(a, b) {
    if (!a.length || !b.length) return 0;
    return lcsTable(a, b)[a.length][b.length] / Math.max(a.length, b.length); // 공통 순서 길이 ÷ 더 긴 단어 길이
  }

  // ===== 자료구조: 그래프(인접 리스트) + 큐 / 알고리즘: BFS =====
  // trace(type, node, queueSnapshot)
  function bfs(adj, start, maxDepth, trace) {
    const dist = new Map([[start, 0]]);
    const queue = [start];
    const order = [];
    let head = 0; // 큐의 front
    while (head < queue.length) {
      const u = queue[head++];
      order.push(u);
      if (trace) trace('visit', u, queue.slice(head));
      if (dist.get(u) >= maxDepth) continue;
      for (const v of adj.get(u) || []) {
        if (!dist.has(v)) {
          dist.set(v, dist.get(u) + 1);
          queue.push(v);
          if (trace) trace('enqueue', v, queue.slice(head));
        }
      }
    }
    return { order, dist };
  }

  // ===== 텍스트 전처리: 2-gram =====
  function words(text) {
    return text.toLowerCase().replace(/[^0-9a-z가-힣\s]/g, ' ').split(/\s+/).filter(Boolean);
  }
  function grams(text) {
    const out = [];
    for (const w of words(text)) {
      if (w.length < 2) { out.push(w); continue; }
      for (let i = 0; i < w.length - 1; i++) out.push(w.slice(i, i + 2));
    }
    return out;
  }

  // ===== 검색 엔진 =====
  class Engine {
    constructor(docs) {
      this.docs = docs;
      this.byId = new Map(docs.map((d) => [d.id, d]));
      this.index = new HashTable(211);   // 역색인: 2-gram -> 포스팅 리스트(연결 리스트)
      this.df = new HashTable(211);      // 2-gram -> 문서 수
      const dict = new Set();
      for (const d of docs) {
        const tf = {};
        for (const g of grams(d.title)) tf[g] = (tf[g] || 0) + 3;            // 제목 가중치
        for (const g of grams(d.body + ' ' + d.tags.join(' '))) tf[g] = (tf[g] || 0) + 1;
        for (const g in tf) {
          this.index.put(g, { doc: d.id, tf: tf[g], next: this.index.get(g) || null });
          this.df.put(g, (this.df.get(g) || 0) + 1);
        }
        for (const w of words(d.title + ' ' + d.tags.join(' '))) if (w.length >= 2) dict.add(w);
      }
      // 기본 어휘(학교 용어, 학과·대학 이름)도 사전에 넣어, 공지에 아직 없는 단어도 교정·자동완성이 되게 합니다
      const extra = [...(window.VOCAB || []), ...(window.DEPTS || []).flatMap((x) => [x.name, x.college])];
      for (const e of extra) for (const w of words(e)) if (w.length >= 2) dict.add(w);
      this.dict = [...dict].sort();      // 정렬된 배열 (이진 검색 대상)
      // 관련 문서 그래프(인접 리스트): 공통 태그가 있으면 간선 ('신청'은 너무 흔해서 제외)
      const STOP = new Set(['신청', '공지사항', '공지']);
      this.adj = new Map(docs.map((d) => [d.id, []]));
      for (let i = 0; i < docs.length; i++) {
        for (let j = i + 1; j < docs.length; j++) {
          if (docs[i].tags.some((t) => !STOP.has(t) && docs[j].tags.includes(t))) {
            this.adj.get(docs[i].id).push(docs[j].id);
            this.adj.get(docs[j].id).push(docs[i].id);
          }
        }
      }
    }

    // FR-01, FR-02: 해시 검색 + TF-IDF 점수 + 병합 정렬
    search(q, opt = {}) {
      const qg = [...new Set(grams(q))];
      const score = new Map(), hit = new Map();
      for (const g of qg) {
        const df = this.df.get(g);
        if (!df) continue;
        const idf = Math.log(1 + this.docs.length / df);
        for (let n = this.index.get(g); n; n = n.next) {
          score.set(n.doc, (score.get(n.doc) || 0) + n.tf * idf);
          hit.set(n.doc, (hit.get(n.doc) || 0) + 1);
        }
      }
      const need = Math.max(1, Math.ceil(qg.length / 2));
      let list = [];
      for (const [id, s] of score) {
        if (hit.get(id) >= need) list.push({ doc: this.byId.get(id), score: s });
      }
      if (opt.cat && opt.cat !== '전체') list = list.filter((r) => r.doc.cat === opt.cat);
      const cmp = opt.sort === 'recent'
        ? (a, b) => (a.doc.date < b.doc.date ? 1 : a.doc.date > b.doc.date ? -1 : b.score - a.score)
        : (a, b) => b.score - a.score;
      return mergeSort(list, cmp);
    }

    // 사전에 prefix로 시작하는 단어가 있는지 (이진 검색)
    known(word) {
      const i = lowerBound(this.dict, word);
      return i < this.dict.length && this.dict[i].startsWith(word);
    }

    // FR-03: 자동완성 (이진 검색)
    suggest(prefix, max = 6) {
      const p = prefix.trim().toLowerCase();
      if (!p) return [];
      const last = p.split(/\s+/).pop();
      const head = p.slice(0, p.length - last.length);
      const out = [];
      for (let i = lowerBound(this.dict, last); i < this.dict.length && this.dict[i].startsWith(last) && out.length < max; i++) {
        out.push(head + this.dict[i]);
      }
      return out;
    }

    // FR-04: 오타 교정 (LCS 유사도)
    correct(q) {
      let changed = false;
      const fixed = words(q).map((w) => {
        if (w.length < 2 || this.known(w)) return w;
        let best = null, bestSim = 0;
        for (const d of this.dict) {
          const s = similarity(w, d);
          // 유사도가 같으면 길이가 더 비슷한 단어를 고릅니다 (오타는 보통 글자 수가 같음)
          if (s > bestSim || (s === bestSim && best && Math.abs(d.length - w.length) < Math.abs(best.length - w.length))) { bestSim = s; best = d; }
        }
        if (best && bestSim >= 0.66) { changed = true; return best; }
        return w;
      });
      return changed ? fixed.join(' ') : null;
    }

    // FR-05: 관련 문서 (그래프 BFS, 깊이 2)
    related(docId, max = 5) {
      const { order } = bfs(this.adj, docId, 2);
      return order.slice(1, 1 + max).map((id) => this.byId.get(id));
    }

    topTerms(n) {
      return this.index.entries().map(([k]) => [k, this.df.get(k)])
        .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n).map((x) => x[0]);
    }
  }

  window.ALG = { HashTable, mergeSort, lowerBound, lcsTable, lcsPath, similarity, bfs, words, grams, Engine };
})();
