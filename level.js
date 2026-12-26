/* 어느 레벨을 먼저 열지 정합니다(README 「레벨에 맞는 첫 화면」). 표지(index.html)와 목차(inhalt.html)가 <head>에서 부릅니다.
   1) 주소에 레벨이 있으면(#a2-b1, #b2) 그 레벨
   2) 학습 포탈에 로그인한 학생이면 선생님이 등록한 레벨 · 반(localStorage 'soda-portal:session'의 level)
   3) 로그인하지 않았으면 이 브라우저에서 고른 레벨(localStorage 'zdz-level')
   4) 모두 없으면 빈 값: 목차가 목록 대신 레벨부터 고르게 합니다
   레벨 묶음을 더하면 L과 of()를 고칩니다. 포탈의 레벨 · 반 이름은 SODA-LERNPORTAL admin.js의 LEVELS에 있습니다 */
(function () {
  var L = { 'a2-b1': 1, 'b2': 1 }, own = '', last = '', s;
  function ok(k) { k = k === 'b2-c1' ? 'b2' : k; return L[k] ? k : ''; }
  /* 포탈의 레벨 · 반 → 묶음. SNU처럼 레벨을 알 수 없는 반은 빈 값입니다 */
  function of(v) {
    v = String(v || '');
    if (/^GRAMMATIK/.test(v) || /\b(A1|A2|B1)\b/.test(v)) return 'a2-b1';
    return /\b(B2|C1|C2)\b/.test(v) ? 'b2' : '';
  }
  try {
    s = JSON.parse(localStorage.getItem('soda-portal:session') || 'null');
    if (s && s.v === 1 && s.sid && !s.t && s.exp > Date.now()) own = of(s.level); /* t: 선생님 통과 로그인(레벨 없음) */
  } catch (e) {}
  try { last = ok(localStorage.getItem('zdz-level')); } catch (e) {}
  window.ZLV = {
    own: own, ok: ok,
    first: own || last,
    /* 로그인한 학생은 다른 레벨을 둘러보아도 다음에 다시 자기 레벨로 열립니다 */
    keep: function (k) { try { localStorage.setItem('zdz-level', own || k); } catch (e) {} }
  };
  s = document.documentElement;
  s.setAttribute('data-lv', ok(location.hash.slice(1)) || own || last);
  if (own) s.setAttribute('data-own', own);
})();
