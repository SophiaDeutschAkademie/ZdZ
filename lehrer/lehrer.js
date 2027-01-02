/* Zwischen den Zeilen 선생님용. 형식과 고치는 방법은 README의 「선생님용」에 있습니다.
 *
 * - 학습 포탈 관리자 화면의 「SODA 선생님용 · ZdZ」 버튼이 목차를 ?lehrer=1로 엽니다. 각 페이지의 짧은 스크립트(zl-boot)가 그 표시를
 *   이 탭(sessionStorage 'zdz:lehrer')에 남기고, 표시가 있을 때만 이 파일을 불러옵니다. 학생 화면은 이 파일을 받지 않습니다.
 * - 관리자에게만 보입니다. 선생님 통과 로그인(localStorage 'soda-portal:session'의 t:1)이 없는 브라우저에서는 주소에 ?lehrer=1을 붙여도 아무것도 하지 않습니다.
 *   관리자가 로그아웃하거나 그 브라우저에서 학생이 로그인하면 열려 있던 선생님용 화면도 바로 학생용으로 바뀝니다.
 * - 자료(lehrer/<텍스트 이름>.bin)는 잠겨 있습니다. 열쇠는 관리자 화면이 선생님 통과 로그인에 넣어 두는 zk입니다.
 *   로그인한 지 12시간이 지났거나 열쇠가 맞지 않으면 학생용과 같은 화면에 「선생님 확인 안 됨」만 보입니다.
 * - 텍스트 페이지에는 Text 다음에 Explikation 화면이 하나 더 생깁니다. 문장마다 독일어(빈칸에는 정답) · 직역 · 번역 세 줄이고,
 *   밑줄이 있는 말에 마우스를 올리면 학생에게 전할 설명이 나옵니다. Text · Aufgaben · Grammatik은 학생용 그대로입니다. */
(function () {
  'use strict';
  var D = document, B = D.body, ZL = window.ZL || (window.ZL = {});
  if (ZL.run) return; ZL.run = 1;
  var HERE = (D.currentScript && D.currentScript.src || '').replace(/[^\/]*$/, '');
  function $(s, r) { return (r || D).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || D).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) {} return null; }

  /* ---------- 선생님 확인과 자료 열기 ---------- */
  function login() { /* 이 브라우저에 남은 선생님 통과 로그인(시간이 지난 것도). 학생 로그인이거나 로그인이 없으면 null */
    try { var s = JSON.parse(localStorage.getItem('soda-portal:session') || 'null'); return s && s.v === 1 && s.t === 1 ? s : null; } catch (e) { return null; }
  }
  function key() { var s = login(); return s && s.exp > Date.now() && typeof s.zk === 'string' ? s.zk : ''; }
  function bytes(b) { var s = atob(b), u = new Uint8Array(s.length), i; for (i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  var KEY = null; /* 연 열쇠. 화면을 열어 둔 채 로그인 시간이 지나도 이 텍스트의 PDF는 받을 수 있습니다 */
  async function unlock(file, aad, prog) { /* 잠긴 파일 = iv(12) + AES-256-GCM. prog에는 받은 정도를 0 ~ 99로 알립니다 */
    KEY = KEY || await crypto.subtle.importKey('raw', bytes(key()), 'AES-GCM', false, ['decrypt']);
    var r = await fetch(HERE + file, { cache: 'no-cache' });
    if (!r.ok) throw new Error('http ' + r.status);
    var n = +r.headers.get('content-length') || 0, f;
    if (prog && n && r.body && r.body.getReader) {
      var rd = r.body.getReader(), L = [], got = 0, x, at = 0;
      while (!(x = await rd.read()).done) { L.push(x.value); got += x.value.length; prog(Math.min(99, Math.round(100 * got / n))); }
      f = new Uint8Array(got); L.forEach(function (a) { f.set(a, at); at += a.length; });
    } else f = new Uint8Array(await r.arrayBuffer());
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: f.subarray(0, 12), additionalData: new TextEncoder().encode(aad) }, KEY, f.subarray(12));
  }
  async function load(name) {
    var p = await unlock(name + '.bin', 'zdz-lehrer|' + name);
    return JSON.parse(await new Response(new Blob([p]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  }
  function badge(ok, tip) {
    var b = $('.le-badge') || D.createElement('em');
    b.className = 'le-badge' + (ok ? '' : ' x'); b.textContent = ok ? '선생님용' : '선생님 확인 안 됨'; b.title = tip;
    if (!b.parentNode) $('.brand').appendChild(b);
  }
  var FAIL = '학생용 화면입니다. 학습 포탈 관리자 화면의 「SODA 선생님용」에 있는 ZdZ 버튼으로 다시 여십시오.';
  var style = null;
  function css() {
    return style = style || new Promise(function (go) {
      var l = D.createElement('link'); l.rel = 'stylesheet'; l.href = HERE + 'lehrer.css?v=20270102'; l.onload = l.onerror = go; D.head.appendChild(l);
    });
  }

  /* ---------- 문장 한 줄 만들기 ---------- */
  var LET = /[A-Za-zÀ-ÖØ-öø-ÿ0-9]/, T = null, GAP = window.DATA && window.DATA.t1 || {}, ABC = 'abcdefgh';
  /* 낱말 자리 찾기: 떨어져 있는 말은 'warte … auf'처럼 ' … '로 잇고, 같은 말이 여러 번 나오면 'die#2'처럼 몇 번째인지 적습니다. 못 찾으면 null */
  function spots(de, pat) {
    var out = [], from = 0, ok = String(pat).split(' … ').every(function (p) {
      var m = /^([\s\S]*?)(?:#(\d+))?$/.exec(p), w = m[1], k = m[2] ? +m[2] : 1, at = m[2] ? -1 : from - 1;
      if (!w) return false;
      while (k > 0) {
        at = de.indexOf(w, at + 1);
        if (at < 0) return false;
        if ((at && LET.test(de.charAt(at - 1)) && LET.test(w.charAt(0))) || (LET.test(de.charAt(at + w.length)) && LET.test(w.charAt(w.length - 1)))) continue;
        k--;
      }
      out.push([at, at + w.length]); from = at + w.length;
      return true;
    });
    return ok ? out : null;
  }
  /* 핵심 낱말: 동의어와 뉘앙스 차이가 있는 설명 */
  function kern(w) { return !!((w[3] && w[3].length) || (w[4] && w[4].length) || w[5] || (w[6] && w[6].length)); }
  /* 본문의 낱말이 전치사 p 인지: für, fürs, dafür, wofür, füreinander */
  var ZUS = { am: 'an', im: 'in', beim: 'bei', vom: 'von', zur: 'zu' };
  function praep(t, p) { return ZUS[t.toLowerCase()] === p || new RegExp('^((da|wo|hier)r?)?' + p + '([msn]|r?einander)?$', 'i').test(t); }
  /* 결합(x.c)에서 글자 색을 달리할 자리: NVV는 자리 모두, 나머지는 전치사만. zu gehören 의 zu 는 전치사가 아닙니다 */
  function farbe(d, y, r) {
    if (y[0] === 'n') return [r];
    var out = [], t = d.slice(r[0], r[1]), re = /[A-Za-zÀ-ÖØ-öø-ÿ]+/g, m;
    while ((m = re.exec(t))) if (praep(m[0], y[3]) && !(m[0].toLowerCase() === 'zu' && re.lastIndex < t.length)) out.push([r[0] + m.index, r[0] + re.lastIndex]);
    return out;
  }
  /* 독일어 줄: 설명이 있는 말(.le-w)과 빈칸의 정답(.le-g)을 표시합니다. 둘이 겹치면 겹친 자리는 두 표시를 함께 가집니다. 분리전철(.le-v)과 전치사 결합 · NVV(.le-kb)는 글자 색만 다릅니다.
     결합의 자리와 겹치는 말에는 결합 설명을 함께 달고(data-c), 다른 설명이 없는 자리에는 밑줄을 새로 긋습니다(.le-w.c) */
  function german(x) {
    var d = x.d, at = [], out = '', col = {}, i, j, c, K = (x.c || []).map(function (y) { return spots(d, y[y.length - 1]) || []; });
    function farbig(r, k) { for (var i = r[0]; i < r[1]; i++) col[i] = k; } /* 글자마다 색: 결합과 그 위에 분리전철 */
    K.forEach(function (R, k) { R.forEach(function (r) { farbe(d, x.c[k], r).forEach(function (f) { farbig(f, 'le-kb'); }); }); });
    (x.w || []).forEach(function (w) { (w[11] || []).forEach(function (v) { if (!v[8]) farbig(v[10], 'le-v'); }); });
    function txt(a, b) {
      var o = '', i = a, k, t;
      for (; i < b; i = k) {
        for (k = i + 1; k < b && col[k] === col[i];) k++;
        t = esc(d.slice(i, k)); o += col[i] ? '<span class="' + col[i] + '">' + t + '</span>' : t;
      }
      return o;
    }
    function cards(a, b, da) { /* a ~ b 에 걸친 결합의 번호. da = 이미 달린 번호 */
      return K.map(function (R, k) { return R.some(function (r) { return r[0] < b && a < r[1]; }) || da && da.indexOf(String(k)) >= 0 ? k : ''; }).filter(function (k) { return k !== ''; }).join(' ');
    }
    for (i = 0; i <= d.length; i++) at.push(null);
    (x.w || []).forEach(function (w, n) { (spots(d, w[1]) || []).forEach(function (r) { var k = cards(r[0], r[1]); for (i = r[0]; i < r[1]; i++) at[i] = [n, 0, k]; }); });
    (x.g || []).forEach(function (g) { for (i = g[1]; i < g[2]; i++) at[i] = [at[i] ? at[i][0] : -1, g[0], cards(g[1], g[2], at[i] && at[i][2].split(' '))]; });
    K.forEach(function (R, k) {
      R.forEach(function (r) {
        for (i = r[0]; i < r[1]; i = j) {
          for (j = i + 1; j < r[1] && !at[i] === !at[j];) j++;
          if (at[i]) continue;
          var a = i, b = j;
          while (a < b && !LET.test(d.charAt(a))) a++;
          while (a < b && !LET.test(d.charAt(b - 1))) b--;
          for (; a < b; a++) at[a] = [-1, 0, String(k)];
        }
      });
    });
    function same(a, b) { return a === b || (a && b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2]); }
    for (i = 0; i < d.length; i = j) {
      c = at[i]; for (j = i + 1; j < d.length && same(at[j], c);) j++;
      if (!c) { out += txt(i, j); continue; }
      out += '<span class="' + (c[0] >= 0 ? 'le-w ' + (x.w[c[0]][0] === 'n' ? 'n' : 'g') + (kern(x.w[c[0]]) ? ' k' : '') : c[1] ? '' : 'le-w c') + (c[1] ? ' le-g' + (j - i < 24 ? ' nb' : '') : '') + '" tabindex="0"' + (c[0] >= 0 ? ' data-w="' + c[0] + '"' : '') + (c[1] ? ' data-g="' + c[1] + '"' : '') + (c[2] ? ' data-c="' + c[2] + '"' : '') + '>' +
        (c[1] ? '<i aria-hidden="true">' + c[1] + '</i>' : '') + txt(i, j) + '</span>';
    }
    return out;
  }
  /* 직역: 묶음 사이의 빗금과 [완료] 같은 표시를 흐리게 */
  function literal(t) {
    return esc(t).replace(/~/g, '~\u2060').replace(/(\S)\(/g, '$1\u2060(').replace(/\[[^\]]+\]/g, '<span class="le-m">$&</span>').replace(/ \/ /g, '\u00a0<span class="le-sl">/</span> ');
  }
  function two(x) {
    return '<p class="le-ln le-l"><b>직역</b><span class="le-tx">' + literal(x.l) + '</span></p><p class="le-ln le-k"><b>번역</b><span class="le-tx">' + esc(x.k) + '</span></p>';
  }
  var notes = {};
  function chips(m) {
    m = m.filter(function (n) { return notes[n]; });
    return m.length ? '<p class="le-gr"><b>문법 해설</b>' + m.map(function (n) {
      return '<button type="button" class="' + notes[n].className + '" data-n="' + n + '" title="' + esc($('b', notes[n]).textContent) + '" aria-label="문법 해설 ' + n + '번 보기">' + n + '</button>';
    }).join('') + '</p>' : '';
  }
  /* ---------- 지금 본문에 맞추기 ----------
     화면은 자료가 아니라 지금 본문을 따라갑니다. 본문에 글자 그대로 있는 문장은 자료의 직역 · 번역 · 설명을 쓰고, 본문을 고친 뒤 자료를 아직 고치지 않은 문장은
     독일어만 보이고 알림을 붙입니다. 본문에서 빠진 문장은 보이지 않습니다. 빈칸과 문법 해설 번호도 지금 본문의 표시에서 찾습니다(해설 번호가 바뀌어도 맞습니다).
     글을 읽는 방법과 문장을 나누는 방법은 SODA-LERNPORTAL tools/zdz-lehrer.py의 plain() · cut()과 같습니다 */
  function absatz(p) { /* 문단 → 글(빈칸에는 정답)과 빈칸 · 문법 표시의 자리 [번호, 시작, 끝] */
    var t = '', g = [], m = [];
    function add(s) { s.split('').forEach(function (c) { if (!/\s/.test(c) || c === '\u00a0') t += c; else if (t && t.slice(-1) !== ' ') t += ' '; }); }
    (function walk(el) {
      [].forEach.call(el.childNodes, function (k) {
        var a = t.length;
        if (k.nodeType === 3) add(k.data);
        else if (k.nodeType !== 1) return;
        else if (k.classList.contains('gap')) { t += $('.ga', k).textContent.trim(); g.push([+$('.gn', k).textContent, a, t.length]); }
        else { walk(k); if (k.tagName === 'MARK') m.push([+k.dataset.n, a, t.length]); }
      });
    })(p);
    return { q: p.classList.contains('q'), t: t.replace(/ $/, ''), g: g, m: m };
  }
  var AB = ['z. B.', 'd. h.', 'u. a.', 'Dr.', 'Prof.', 'bzw.', 'usw.', 'ca.', 'Nr.', 'St.', 'Mio.', 'Mrd.', 'v. Chr.', 'n. Chr.', 'i. A.'],
    ORD = /^(Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember|Jahrhundert|Stock|Klasse|Lebensjahr|Geburtstag|Längengrad|\d)/;
  function cut(t) { /* 문장 나누기 → [[시작, 끝], …] */
    var out = [], a = 0, re = /[.!?…]+[“”"»)]*(?=\s)/g, m;
    while ((m = re.exec(t))) {
      var e = re.lastIndex, nx = t.slice(e).replace(/^\s+/, ''), le = t.slice(0, e);
      if (!nx) break;
      if (/(^|[^\d])\d{1,2}\.$/.test(le) && ORD.test(nx) || AB.some(function (x) { return le.slice(-x.length) === x; }) || / i\.$/.test(le) && /^A\./.test(nx) ||
        /^– [A-Z]\.$/.test(t.slice(a, e)) || /^[a-zäöü]/.test(nx)) continue;
      out.push([a, e]); a = t.length - nx.length;
    }
    if (t.slice(a).trim()) out.push([a, t.length]);
    return out;
  }
  var STAND = { neu: 0, weg: 0 }; /* 직역이 아직 없는 문장과 본문에서 빠진 문장의 수 */
  function plan() { /* 문단마다 { q: 질문 줄, r: [{ n: T.s의 자리, m: 문법 해설 번호, neu: 자료가 없는 문장 }, …] } */
    var all = [], used = {}, last = 0, out;
    T.p.forEach(function (p) { for (var n = p[1]; n <= p[2]; n++) all.push(n); });
    function nb(s) { return s.replace(/\u00a0/g, ' '); }
    function hit(t, i) { /* 본문의 i 자리에서 시작하는 자료 문장(아직 쓰지 않은 것 가운데 앞 문장 다음부터) */
      var H = all.filter(function (n) { var d = nb(T.s[n].d); return !used[n] && t.substr(i, d.length) === d && (i + d.length === t.length || t.charAt(i + d.length) === ' '); });
      return H.filter(function (n) { return n > last; })[0] || H[0] || 0;
    }
    out = $$('#v2 .body p').map(function (p) {
      var A = absatz(p), t = nb(A.t), R = [], i = 0, j, n;
      function put(key, a, e, neu) {
        var x = T.s[key], g = A.g.filter(function (y) { return a <= y[1] && y[2] <= e; }).map(function (y) { return [y[0], y[1] - a, y[2] - a]; }), m = [];
        A.m.forEach(function (y) { if (y[1] < e && y[2] > a && m.indexOf(y[0]) < 0) m.push(y[0]); });
        x.g = g; R.push({ n: key, m: m.sort(function (b, c) { return b - c; }), neu: neu });
      }
      while (i < t.length) {
        if ((n = hit(t, i))) { j = i + T.s[n].d.length; used[n] = 1; last = n; put(n, i, j); }
        else {
          for (j = i + 1; j < t.length && !(t.charAt(j - 1) === ' ' && hit(t, j));) j++;
          cut(A.t.slice(i, j)).forEach(function (c) { var k = 'neu' + (++STAND.neu); T.s[k] = { d: A.t.slice(i + c[0], i + c[1]).trim(), l: '', k: '' }; put(k, i + c[0], i + c[1], 1); });
        }
        for (i = j; t.charAt(i) === ' ';) i++;
      }
      return { q: A.q, r: R };
    });
    all.forEach(function (n) { if (!used[n]) { STAND.weg++; delete T.s[n]; } });
    return out;
  }
  var no = 0;
  function row(r) {
    var x = T.s[r.n];
    return '<article class="le-s" data-n="' + r.n + '"><div class="le-no" aria-hidden="true">' + (++no) + '</div><div class="le-bd"><p class="le-de" lang="de">' + german(x) + '</p>' +
      (r.neu ? '<p class="le-old">본문에서 바뀐 문장입니다. 직역과 번역은 아직 없습니다.</p>' : two(x)) + chips(r.m) + '</div></article>';
  }

  /* 「직역에 쓴 표시」: 이 텍스트의 직역에 나오는 표시만 설명합니다 */
  function legend() {
    var t = Object.keys(T.s).map(function (n) { return T.s[n].l; }).join(' '), pre = [], par = [], out = [];
    function has(m) { return t.indexOf(m) >= 0; }
    (t.match(/\[[a-zäöüß]+\]/g) || []).forEach(function (m) {
      if (m === '[es]' || m === '[sich]') return;
      var to = /^\[(ja|doch|mal|eben|halt|denn|bloß|etwa|ruhig|aber|vielleicht|wohl|schon|eigentlich|nur|auch|nun)\]$/.test(m) ? par : pre;
      if (to.indexOf(m) < 0) to.push(m);
    });
    function list(x) { return x.slice(0, 4).join(' ') + (x.length > 4 ? ' 등' : ''); }
    [['[완료]', 'haben 또는 sein의 자리입니다. 뜻은 과거분사에 담았습니다.'],
     ['[수동]', 'werden의 자리입니다. ‘~되다’라는 뜻은 과거분사에 담았습니다.'],
     ['[미래]', 'werden의 자리입니다. 뜻은 뒤의 부정사에 담았습니다.'],
     ['[추측]', 'werden의 자리입니다. ‘아마 ~일 것이다’라는 뜻은 뒤의 부정사에 담았습니다.'],
     ['[가정]', 'würde의 자리입니다. 뜻은 뒤의 부정사에 담았습니다.'],
     ['[가정·완료]', 'hätte 또는 wäre의 자리입니다. 일어나지 않은 지난 일을 가정합니다.'],
     ['(가정)', '접속법 2식 동사입니다.'],
     ['(간접화법)', '남의 말이나 생각을 전하는 접속법 동사입니다.'],
     ['[부정]', 'kein의 자리입니다. 뒤의 명사를 부정합니다.'],
     ['(안)', 'nichts, niemand, kaum, nie처럼 그 자체로 부정하는 말입니다.'],
     [['[sich]', '[es]'].filter(has).join(' '), '따로 옮길 뜻이 없는 말입니다.', 1],
     ['[Sie]', '명령문의 주어입니다. 우리말로는 옮기지 않습니다.'],
     [list(pre), '동사에서 떨어져 나간 말입니다. 뜻은 앞의 동사에 담았습니다.', 1],
     [list(par), '말하는 사람의 느낌을 더하는 말입니다. 느낌은 낱말 설명에 적었습니다.', 1],
     ['(여성)', '여성을 가리키는 명사입니다.']
    ].forEach(function (x) { if (x[0] && (x[2] || has(x[0]))) out.push('<dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd>'); });
    return out.join('');
  }

  /* ---------- 화면 ---------- */
  var V, tab;
  function build() {
    var t = T.s[0] || { d: $('#v2 h2').textContent, l: '', k: '' }, P = plan(), z = STAND;
    V.innerHTML = '<div class="le-s le-hd" data-n="0"><h2 class="le-de" lang="de">' + german(t) + '</h2>' + (t.l ? two(t) : '') +
      '<div class="le-dl"><button type="button" title="이 텍스트의 설명을 모은 수업 노트를 PDF로 내려받습니다"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v9.2M6.2 8.6 10 12.4l3.8-3.8M4 16.2h12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg><span>수업 노트 PDF</span></button><p role="status"></p></div></div>' +
      '<div class="le-bar"><p class="le-key"><span class="le-w n k">핵심 낱말</span><span class="le-w g">문법</span><span class="le-w n">낱말</span><span class="le-v">분리전철</span><span class="le-kb">전치사 결합 · NVV</span><span class="le-g"><i>1</i>빈칸 정답</span></p>' +
      '<div class="le-tg" role="group" aria-label="줄 가리기"><button type="button" data-m="l" aria-pressed="false">직역 가리기</button><button type="button" data-m="k" aria-pressed="false">번역 가리기</button></div>' +
      '<p class="le-hint">' + (window.matchMedia && matchMedia('(hover: none)').matches ? '밑줄이 있는 말을 누르면 설명이 나옵니다.' : '밑줄이 있는 말에 마우스를 올리면 설명이 나옵니다. 누르면 설명이 그대로 남아 있습니다.') + ' 색을 칠한 핵심 낱말에는 동의어와 뉘앙스 차이가, 분리동사에는 다른 전철이 붙었을 때의 뜻이, 전치사 결합과 NVV에는 다른 전치사 · 동사와 쓸 때의 차이가 나옵니다.<span hidden> 가린 줄을 누르면 그 줄만 보입니다.</span></p></div>' +
      (z.neu || z.weg ? '<p class="le-stand">' + (z.neu ? '본문을 고친 뒤 아직 맞추지 않은 자료입니다. 바뀐 문장 ' + z.neu + '개에는 직역 · 번역 · 낱말 설명이 없습니다. ' : '') + '수업 노트 PDF는 본문을 고치기 전에 만든 것입니다.</p>' : '') +
      P.map(function (p) { return '<div class="le-p' + (p.q ? ' q' : '') + '">' + p.r.map(row).join('') + '</div>'; }).join('') +
      '<div class="le-note"><h3>직역에 쓴 표시</h3><p>직역은 독일어 단어 순서를 그대로 따랐고, 낱말 묶음을 / 로 나눴습니다. 주문장의 동사는 ‘~습니다’로, 부문장 끝의 동사와 부정사는 기본형 ‘~다’로 적었습니다.</p><dl>' + legend() + '</dl></div>';
  }
  function show() {
    $$('.view').forEach(function (v) { v.hidden = v !== V; });
    $$('.vtabs button').forEach(function (b) { b.setAttribute('aria-selected', String(b === tab)); });
    B.classList.add('le-on'); var p = $('#prt'); if (p) p.title = '이 화면의 독일어 · 직역 · 번역을 인쇄합니다. 가린 줄은 빠집니다';
    try { history.replaceState(null, '', '#ve'); } catch (e) {}
  }
  var PRT = $('#prt') ? $('#prt').title : '';
  function tabs() {
    var nav = $('.vtabs'), at = $('.vtabs [data-v="v2"]');
    tab = D.createElement('button'); tab.type = 'button'; tab.lang = 'de'; tab.dataset.v = 've'; tab.textContent = 'Explikation'; tab.setAttribute('aria-selected', 'false');
    nav.insertBefore(tab, at.nextSibling); nav.classList.add('le-tabs');
    V = D.createElement('section'); V.className = 'view le'; V.id = 've'; V.hidden = true;
    $('#v2').parentNode.insertBefore(V, $('#v2').nextSibling);
    nav.addEventListener('click', function (e) { /* 다른 탭은 페이지의 스크립트가 엽니다. 여기서는 Explikation을 열고 닫기만 합니다 */
      var b = e.target.closest('button'); if (!b) return;
      if (b === tab) { show(); window.scrollTo(0, 0); return; }
      V.hidden = true; tab.setAttribute('aria-selected', 'false'); B.classList.remove('le-on'); if ($('#prt')) $('#prt').title = PRT;
    });
  }

  /* 직역 · 번역 가리기: 이 탭에서 다른 텍스트로 옮겨도 그대로 둡니다 */
  function mask(k, on) {
    V.classList.toggle('no-' + k, on);
    var b = $('.le-tg [data-m="' + k + '"]', V);
    b.setAttribute('aria-pressed', String(on)); b.textContent = (k === 'l' ? '직역' : '번역') + (on ? ' 보이기' : ' 가리기');
    $$('.le-' + k + '.open', V).forEach(function (p) { p.classList.remove('open'); });
    $('.le-hint span', V).hidden = !(V.classList.contains('no-l') || V.classList.contains('no-k'));
    ss('zdz:le-' + k, on ? '1' : '');
  }

  /* 문법 해설 번호: Grammatik 화면의 해설을 Text에서처럼 아래쪽 상자로 보여 줍니다 */
  function noteBox() {
    var box = D.createElement('div'), cur = 0;
    box.hidden = true; box.setAttribute('role', 'dialog'); B.appendChild(box);
    function close() { box.hidden = true; cur = 0; }
    V.addEventListener('click', function (e) {
      var b = e.target.closest('.le-gr button'); if (!b) return;
      if (cur === b) { close(); return; }
      var li = notes[b.dataset.n];
      box.className = 'pop note ' + li.className; box.setAttribute('aria-label', '문법 해설 ' + b.dataset.n);
      box.innerHTML = '<button type="button" class="x" aria-label="닫기">×</button><p class="ph">문법 ' + b.dataset.n + '</p>' + li.innerHTML;
      box.hidden = false; box.scrollTop = 0; cur = b;
    });
    D.addEventListener('click', function (e) {
      if (box.hidden || !e.target.closest) return;
      if (e.target.closest('.x') && box.contains(e.target)) { close(); return; }
      if (!box.contains(e.target) && !e.target.closest('.le-gr button')) close();
    });
    D.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }

  /* 설명 상자: 낱말 위에(자리가 없으면 아래에) 뜹니다. 떨어져 있는 말은 함께 표시합니다. 위아래로 넘치면 두 단으로 놓고, 그래도 넘치면 글씨를 줄입니다.
     그래도 넘치면 마우스를 올렸을 때는 화면 안으로 옮기고(낱말을 가릴 수 있습니다), 눌렀을 때는 넘친 만큼 화면을 내립니다 */
  function tips() {
    var pop = D.createElement('div'), at = null, pin = false, timer = 0;
    pop.className = 'le-pop'; pop.id = 'le-pop'; pop.setAttribute('role', 'tooltip'); pop.hidden = true; B.appendChild(pop);
    function word(t) { return t && t.closest ? t.closest('.le-de .le-w, .le-de .le-g') : null; }
    function mates(w) { /* 같은 설명의 자리와, 같은 결합에 드는 자리 */
      var c = w.dataset.c ? w.dataset.c.split(' ') : [];
      return $$('.le-w, .le-g', w.closest('.le-de')).filter(function (y) {
        return y === w || w.dataset.w != null && y.dataset.w === w.dataset.w || c.some(function (k) { return (' ' + (y.dataset.c || '') + ' ').indexOf(' ' + k + ' ') >= 0; });
      });
    }
    function hide() {
      clearTimeout(timer);
      if (at) mates(at).forEach(function (x) { x.classList.remove('on'); x.removeAttribute('aria-describedby'); });
      at = null; pin = false; pop.hidden = true; pop.classList.remove('pin');
    }
    function place(w, px, down) {
      var rs = w.getClientRects(), r = rs[0], i;
      if (px) for (i = 0; i < rs.length; i++) if (px.x >= rs[i].left - 2 && px.x <= rs[i].right + 2 && px.y >= rs[i].top - 4 && px.y <= rs[i].bottom + 4) r = rs[i];
      var top = Math.max(0, $('.top').getBoundingClientRect().bottom), W = D.documentElement.clientWidth, H = window.innerHeight;
      var up, y, over = 0;
      pop.classList.remove('two', 'tight', 'over');
      var room = Math.max(r.top - 12 - top, H - r.bottom - 14);
      if (W >= 820 && pop.offsetHeight > room && $('.le-c+.le-c, .le-va+.le-vb', pop)) pop.classList.add('two');
      if (W >= 820 && pop.offsetHeight > room) pop.classList.add('tight');
      var pw = pop.offsetWidth, ph = pop.offsetHeight, cx = r.left + r.width / 2, x = Math.max(10, Math.min(cx - pw / 2, W - pw - 10));
      up = r.top - ph - 12 >= top; y = up ? r.top - ph - 11 : r.bottom + 11;
      if (!up && y + ph > H - 6) {
        if (down) over = Math.max(0, Math.min(y + ph - H + 10, r.top - top - 12)); /* 낱말은 화면에 남게 */
        else { y = Math.max(top + 8, H - ph - 8); pop.classList.add('over'); }
      }
      pop.classList.toggle('below', !up);
      pop.style.left = x + window.pageXOffset + 'px';
      pop.style.top = y + window.pageYOffset + 'px';
      pop.style.setProperty('--ax', Math.max(14, Math.min(cx - x, pw - 14)) + 'px');
      return over;
    }
    /* 설명 하나 = [종류, 낱말, 설명, 동의어, 반의어, 뉘앙스 차이, 딸린 핵심 낱말, 틀리기 쉬운 문장, 기본형, 낱말 예문, 품사, 전철]. 예문은 [독일어, 한국어] 또는 [틀린 문장, 맞는 문장, 1] */
    function exs(L) {
      return (L || []).map(function (y) {
        return y[2] ? '<p class="le-ex no"><span lang="de"><i class="le-sr">틀린 문장 </i>' + esc(y[0]) + '</span><span lang="de"><i class="le-sr">맞는 문장 </i>' + esc(y[1]) + '</span></p>'
          : '<p class="le-ex"><span lang="de">' + esc(y[0]) + '</span> <span>' + esc(y[1]) + '</span></p>';
      }).join('');
    }
    function head(w, base, kind, wa) {
      return '<p class="le-ph"><b lang="de">' + esc(w) + '</b>' + (base ? '<i lang="de">' + esc(base) + '</i>' : '') + (wa ? '<em>' + esc(wa) + '</em>' : '') + '<span class="' + kind + '</span></p>';
    }
    function mark(s) { return esc(s).replace(/[A-Za-zÄÖÜäöüß][A-Za-zÄÖÜäöüß-]*(?: [A-Za-zÄÖÜäöüß][A-Za-zÄÖÜäöüß-]*)*/g, '<b lang="de">$&</b>\u2060'); } /* 한국어 글 속의 독일어 낱말. 뒤의 조사와 줄이 나뉘지 않게 */
    function part(syn, ant, nu, ex) {
      var a = syn && syn.length ? '<div class="le-syn"><h4>동의어</h4>' + syn.map(function (y) { return '<div class="le-it"><p><b lang="de">' + esc(y[0]) + '</b> ' + esc(y[1]) + '</p>' + exs(y[2]) + '</div>'; }).join('') + '</div>' : '';
      var b = (nu ? '<div class="le-nu"><h4>뉘앙스 차이</h4><p>' + mark(nu) + '</p>' + exs(ex) + '</div>' : '') +
        (ant && ant.length ? '<p class="le-ant"><span>반의어</span>' + ant.map(function (y) { return '<b lang="de">' + esc(y[0]) + '</b> ' + esc(y[1]); }).join(', ') + '</p>' : '');
      return a || b ? '<div class="le-cols">' + (a ? '<div class="le-c">' + a + '</div>' : '') + (b ? '<div class="le-c">' + b + '</div>' : '') + '</div>' : '';
    }
    /* 동사에서 전철만 색을 달리합니다. 전철은 뒤에서부터 찾습니다: sich einlassen auf, es geht … zu */
    function vb(t, v) {
      var L = t.split(' '), i = L.length - 1;
      while (i > 0 && L[i].toLowerCase().indexOf(v) !== 0) i--;
      return '<b lang="de">' + L.map(function (y, j) { return j === i && y.toLowerCase().indexOf(v) === 0 ? '<u>' + esc(y.slice(0, v.length)) + '</u>' + esc(y.slice(v.length)) : esc(y); }).join(' ') + '</b>';
    }
    /* 전철 하나 = [전철, 느낌, 전철의 뜻, 바탕, 바탕 뜻, 동사, 뜻, 덧붙임, 비분리 1, [[전철, 느낌, 동사, 뜻, 비분리 1], …], 자리] */
    function pre(L) {
      return (L || []).map(function (y) {
        var ein = y[9].length && y[9].every(function (z) { return z[0] === y[0]; }); /* 바탕 동사에 다른 전철이 붙지 않는 말은 전철이 같은 동사를 보입니다 */
        return '<div class="le-vs"><div class="le-va"><h4>전철의 뜻</h4><p><b lang="de"><u>' + esc(y[0]) + '-</u></b> ' + mark(y[2]) + '</p>' +
          '<p class="le-vq">' + (y[3] === '-' ? '' : '<span><b lang="de"><u>' + esc(y[0]) + '-</u> + ' + esc(y[3]) + '</b>' + (y[4] ? ' ' + esc(y[4]) : '') + '</span> <span>→ ') + vb(y[5], y[0]) + ' ' + esc(y[6]) + (y[3] === '-' ? '' : '</span>') + '</p>' +
          (y[7] ? '<p>' + mark(y[7]) + '</p>' : '') + '</div>' +
          (y[9].length ? '<div class="le-vb"><h4>' + (ein ? '같은 전철이 붙은 동사' : '다른 전철이 붙으면') + '</h4><div class="le-vt">' + y[9].map(function (z) {
            return '<p>' + vb(z[2], z[0]) + '<i>' + (z[4] ? '비분리' : esc(z[1])) + '</i><span>' + esc(z[3]) + '</span></p>';
          }).join('') + '</div></div>' : '') + '</div>';
      }).join('');
    }
    /* 결합 하나 = ['p', 표현, 종류, 전치사, 격, 느낌, 전치사의 뜻, 뜻, 예, [[견줄 표현, 전치사, 격, 느낌, 뜻, 예, 본문 말의 대비어, 견줄 말의 대비어]], 뉘앙스, 본문, 자리]
       또는 명사 + 동사 = ['n', 표현, 뜻, 한 낱말, 설명, [[견줄 표현, 뜻, 본문 말의 대비어, 견줄 말의 대비어]], 뉘앙스, 본문, 자리]
       본문의 말과 견줄 말 하나를 나란히 놓고, 위의 대비어와 아래의 뉘앙스 한 줄로 차이를 한눈에 보입니다. 전치사의 뜻과 설명은 자료에만 두고 상자에는 적지 않습니다.
       SODA 과정의 kurs/kapitel.js 에 있는 ltComb 와 같은 모양입니다 */
    function comb(y) {
      var p = y[0] === 'p', R = y[p ? 9 : 5], z = R[0] || [], ART = /^(der|die|das|den|dem|des|ein|eine|einen|einem|einer)$/;
      /* 수업 노트의 글(nz) {표현=뜻: [이럴 때, 쓰임, 예문, 번역]}. NVV의 쓰임과 예문은 여기에서 가져옵니다 */
      var nz = ((T.nz && T.nz.x || {})[[y[1] + '=' + y[p ? 7 : 2]].concat(R.map(function (r) { return r[0] + '=' + r[p ? 4 : 1]; })).sort().join('|')] || {}).w || {};
      function wort(t, pr, k, m, b, g) {
        var e = /^(.*?)((?: \+ (?:\d격|부정사))+)$/.exec(t), q = nz[t + '=' + m] || [], w = e ? e[1] : t, c = k || (e ? e[2].slice(1) : p ? '' : (q[1] || '').replace(new RegExp('^' + w.split(' ').pop() + ' (?=\\+)'), ''));
        return { T: w.split(' '), p: pr, k: c, m: m, b: b || q[2] || '', g: g || q[0] || '' };
      }
      var a = wort(y[1], p ? y[3] : '', p ? y[4] : '', y[p ? 7 : 2], p ? y[8] : '', z[p ? 6 : 2]), b = z.length ? wort(z[0], p ? z[1] : '', p ? z[2] : '', z[p ? 4 : 1], p ? z[5] : '', z[p ? 7 : 3]) : null;
      /* 전치사와, 두 표현에서 서로 다른 낱말의 색을 달리합니다(eine Chance nutzen · eine Chance verpassen). 관사는 그것만 다를 때 */
      function nur(x, o) { return x.T.filter(function (t) { return o.T.indexOf(t) < 0 && t !== x.p; }); }
      var gl = b && a.T.some(function (t) { return t !== a.p && !ART.test(t) && b.T.indexOf(t) >= 0; }), ua = gl ? nur(a, b) : [], ub = gl ? nur(b, a) : [], viel = ua.concat(ub).some(function (t) { return !ART.test(t); });
      function karte(x, u, ist) {
        var at = x.p ? x.T.lastIndexOf(x.p) : -1;
        return '<div class="le-kc' + (ist ? ' ist' : '') + '"><p class="le-kl"><strong>' + esc(x.g) + '</strong>' + (ist ? '<i>본문</i>' : '') + '</p><p class="le-ke"><b lang="de">' +
          x.T.map(function (t, i) { return i === at || u.indexOf(t) >= 0 && !(viel && ART.test(t)) ? '<u>' + esc(t) + '</u>' : esc(t); }).join(' ') + '</b>' + (x.k ? '<em' + (p && !x.p ? ' class="x"' : '') + '>' + esc(x.k).replace(/\+ /g, '+\u00a0') + '</em>' : '') + '</p><p class="le-km">' + esc(x.m).replace(/\)(?=[가-힣])/g, ')\u2060') + '</p>' +
          (ist && !p && y[3] ? '<p class="le-k1">= <b lang="de">' + esc(y[3]) + '</b></p>' : '') + (x.b ? '<p class="le-kx" lang="de">' + esc(x.b) + '</p>' : '') + '</div>';
      }
      var nu = y[p ? 10 : 6], hier = y[p ? 11 : 7];
      return '<div class="le-ks"><p class="le-ph"><span class="c">' + (p ? esc(y[2]) : '명사 + 동사 (NVV)') + '</span></p><div class="le-k2">' + karte(a, ua, true) + (b ? karte(b, ub) : '') + '</div>' +
        (nu ? '<p class="le-kn">' + mark(nu) + '</p>' : '') + (hier ? '<p class="le-kh">' + mark(hier) + '</p>' : '') + '</div>';
    }
    /* 결합 상자가 이미 말하는 뜻풀이(sich ärgern über + 4격은 ‘…’입니다.)뿐인 설명인지. 그런 설명은 상자 위에 되풀이하지 않습니다 */
    function doppelt(x, C) {
      var m = !kern(x) && !(x[9] && x[9].length) && !(x[11] && x[11].length) && /^(.+?)(?: \+ \d격)?[은는] ‘[^’]*’이?입니다\.$/.exec(x[2] || '');
      return !!m && C.some(function (y) { return y[1] === m[1]; });
    }
    function html(w) {
      var h = '', g = GAP[w.dataset.g], S = T.s[w.closest('.le-s').dataset.n], x = w.dataset.w == null ? null : S.w[+w.dataset.w], K = w.dataset.c ? w.dataset.c.split(' ').map(function (k) { return S.c[+k]; }) : [];
      if (g) h += '<div class="le-pg"><p class="le-ph"><b lang="de">' + ABC[g.a] + ') ' + esc(g.o[g.a]) + '</b><span class="gp">빈칸 ' + w.dataset.g + ' 정답</span></p><p>' + esc(g.e) + '</p><p class="le-op" lang="de">' + g.o.map(function (o, i) { return i === g.a ? '' : '<span>' + ABC[i] + ') ' + esc(o) + '</span>'; }).join('') + '</p></div>';
      if (x && !doppelt(x, K)) {
        var c = part(x[3], x[4], x[5], x[7]), n = x[0] === 'n', v = x[11] && x[11].length;
        h += '<div>' + head(x[1].replace(/#\d+/g, ''), x[8], n && c ? 'k">핵심 낱말' : n && v ? 'v">' + (x[11][0][8] ? '비분리동사' : '분리동사') : n ? 'n">낱말' : 'g">문법', x[10]) +
          (x[2] ? '<p>' + esc(x[2]) + '</p>' : '') + exs(x[9]) + c + (x[6] || []).map(function (y) {
            return '<div class="le-sub">' + head(y[0], '', 'k">핵심 낱말', y[7]) + '<p>' + esc(y[1]) + '</p>' + exs(y[6]) + part(y[2], y[3], y[4], y[5]) + '</div>';
          }).join('') + pre(x[11]) + '</div>';
      }
      return h + K.map(comb).join('');
    }
    function open(w, px, down) {
      clearTimeout(timer);
      if (at !== w) {
        hide(); pop.innerHTML = html(w).replace(/’(?=[가-힣])/g, '’\u2060'); pop.hidden = false; at = w; /* ‘뜻’ 과 ‘입니다’ 사이에서 줄이 나뉘지 않게 */
        mates(w).forEach(function (y) { y.classList.add('on'); y.setAttribute('aria-describedby', 'le-pop'); });
      }
      return place(w, px, down);
    }
    function hold(w, px) { /* 눌러서 연 설명: 다른 곳을 누를 때까지 남고, 아래로 넘치면 그만큼 화면을 내립니다 */
      var over = open(w, px, true); pin = true; pop.classList.add('pin');
      if (over > 0) window.scrollBy({ top: over, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
    V.addEventListener('mouseover', function (e) { var w = word(e.target); if (w && !pin) open(w, { x: e.clientX, y: e.clientY }); });
    V.addEventListener('mouseout', function (e) { if (!word(e.target) || pin) return; clearTimeout(timer); timer = setTimeout(function () { if (!pin) hide(); }, 90); });
    V.addEventListener('focusin', function (e) { var w = word(e.target); if (w && !pin && w.matches(':focus-visible')) open(w); });
    V.addEventListener('focusout', function (e) { if (!pin && at && e.target === at) hide(); });
    D.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('.le-pop')) return;
      var w = word(e.target);
      if (!w) { hide(); return; }
      if (pin && at && mates(at).indexOf(w) >= 0) { hide(); return; }
      hold(w, { x: e.clientX, y: e.clientY });
    });
    D.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') hide();
      else if ((e.key === 'Enter' || e.key === ' ') && word(e.target) === e.target) { e.preventDefault(); if (pin) hide(); else hold(e.target); }
    });
    window.addEventListener('resize', function () { if (at) place(at, null, pin); });
  }

  /* ---------- 수업 노트 PDF ----------
     텍스트마다 설명을 모아 둔 PDF(lehrer/<텍스트 이름>.notiz.bin, 자료와 같은 열쇠로 잠금)를 누를 때만 받아 저장합니다. 만드는 방법은 README의 「수업 노트 PDF」 */
  function notiz(name) {
    var b = $('.le-dl button', V), s = $('span', b), st = $('.le-dl p', V), url = '', busy = false;
    var file = ('수업 노트 ZdZ ' + (/^b2-/.test(name) ? 'B2 ' : 'A2-B1 ') + name.replace(/^b2-/, '').slice(0, 2) + ' ' + $('#v2 h2').textContent).replace(/[^\p{L}\p{N} .\-]/gu, ' ').replace(/\s+/g, ' ').replace(/[ .]+$/, '') + '.pdf';
    b.addEventListener('click', async function () {
      if (busy) return;
      busy = true; b.setAttribute('aria-busy', 'true'); st.textContent = ''; st.className = ''; if (!url) s.textContent = '받는 중…';
      try {
        url = url || URL.createObjectURL(new Blob([await unlock(name + '.notiz.bin', 'zdz-notiz|' + name, function (p) { s.textContent = '받는 중 ' + p + '%'; })], { type: 'application/pdf' }));
        var a = D.createElement('a'); a.href = url; a.download = file; B.appendChild(a); a.click(); B.removeChild(a);
        st.textContent = /KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|FB_IAB|Line\/|DaumApps/i.test(navigator.userAgent) ? '앱 안의 화면에서는 저장되지 않을 수 있습니다. 그때는 다른 브라우저로 여십시오.' : '내려받기를 시작했습니다.';
      } catch (e) { st.className = 'x'; st.textContent = /^http 404/.test(e && e.message) ? '이 텍스트의 수업 노트가 아직 없습니다.' : '받지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주십시오.'; }
      busy = false; b.removeAttribute('aria-busy'); s.textContent = '수업 노트 PDF';
    });
  }

  /* ---------- 시작 ---------- */
  async function text() {
    var name = location.pathname.replace(/^.*\//, '').replace(/\.html$/, '');
    try { if (!key()) throw 0; var r = await Promise.all([load(name), css()]); T = r[0]; } catch (e) { await css(); badge(false, FAIL); return; }
    $$('#v4 .notes li').forEach(function (li) { notes[li.dataset.n] = li; });
    badge(true, '선생님용 화면입니다. Explikation에 직역 · 번역 · 낱말 설명이 있습니다.');
    tabs(); build(); tips(); noteBox(); notiz(name);
    V.addEventListener('click', function (e) {
      var b = e.target.closest('.le-tg button'); if (b) { mask(b.dataset.m, b.getAttribute('aria-pressed') !== 'true'); return; }
      var p = e.target.closest('.no-l .le-l, .no-k .le-k'); if (p) p.classList.toggle('open');
    });
    ['l', 'k'].forEach(function (k) { if (ss('zdz:le-' + k)) mask(k, true); });
    if (ZL.h === '#ve') show();
  }
  function start() {
    if (!login()) { try { sessionStorage.removeItem('zdz:lehrer'); } catch (e) {} return; }
    window.addEventListener('storage', function (e) { if ((e.key === 'soda-portal:session' || e.key === null) && !login()) location.reload(); });
    if ($('#v2')) text();
    else css().then(function () { badge(!!key(), key() ? '선생님용 화면입니다. 텍스트를 열면 Explikation에 직역 · 번역 · 낱말 설명이 있습니다.' : FAIL); });
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})();
