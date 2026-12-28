/* Zwischen den Zeilen 메모장(학생용, 2026-12-28)
   글 오른쪽에 고정된 긴 메모장입니다(SODA A2 · B1 · B2 · C1 의 Explikation 메모장과 같은 모양). 텍스트마다 하나이고, Text · Aufgaben · Grammatik 에서 그대로 남습니다. 표지에는 없습니다.
   - 스크롤해도 화면 높이만큼 길게 옆에 남습니다. 글은 양쪽 정렬이고, 「가」 두 개로 메모 글씨 크기를 바꿉니다.
   - 창 폭이 960px보다 좁으면 옆 자리가 없어, 오른쪽 아래 「메모」 버튼으로 화면 위쪽에 열고 닫습니다(자판이 아래를 가리므로).
   - 해설 · 빈칸 창(.pop)은 메모장을 가리지 않게 글 아래에만 뜨고, 메모장을 눌러도 닫히지 않습니다. 해설을 보면서 적을 수 있습니다.
   - 저장: localStorage 'zdz-memo:텍스트 파일 이름' = {v:1, t 글, f 글씨 크기(px, 16이면 없음)}. 학습 포탈에 로그인한 학생의 값은 학습 저장(SODA-LERNPORTAL/sync.js)이 서버에 올려 다른 기기에서도 보입니다.
   - 선생님용(ZL.t)과 인쇄에는 나오지 않습니다. */
(function () {
  'use strict';
  if (window.ZL && window.ZL.t) return;
  var B = document.body, R = document.documentElement, M = document.querySelector('main'), CV = document.getElementById('vc');
  if (!M || document.getElementById('memo')) return;
  var MK = 'zdz-memo:' + location.pathname.replace(/^.*\//, '').replace(/\.html$/, '');
  var IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
  var FZ = [12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36, 42, 48], LOW = IOS ? 4 : 0, size = 16, timer = 0, dirty = false;
  function svg(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>'; }

  var css = document.createElement('style'); css.id = 'memo-css';
  css.textContent = [
    '.memo{display:flex;flex-direction:column;min-width:0;background:#fff;border:1px solid #C3CCD6;border-radius:12px;overflow:hidden;color:var(--ink);font:400 16px/1.75 var(--sans)}',
    '.memo:focus-within{border-color:var(--accent)}',
    '.memo-h{flex:none;display:flex;align-items:center;height:42px;padding:0 6px 0 16px;border-bottom:1px solid #E3E7EC;background:#F4F6F9}',
    '.memo-h b{font:700 14.5px/1 var(--sans);color:var(--accent)}',
    '.memo-h small{flex:1;min-width:0;margin-left:9px;font:400 12px/1 var(--sans);color:#6B7682;white-space:nowrap;overflow:hidden}',
    '.memo-f,.memo-x{flex:none;width:34px;height:32px;padding:0;border:0;border-radius:7px;background:none;color:#46525F;font:600 12.5px/1 var(--sans);display:grid;place-items:center;cursor:pointer}',
    '.memo-f.up{font-size:18px}.memo-x{display:none}.memo-x svg{width:17px;height:17px}',
    '@media (hover:hover){.memo-f:hover,.memo-x:hover{color:var(--ink);background:rgba(40,74,112,.09)}}',
    '.memo-f:disabled{opacity:.35;background:none;cursor:default}',
    '.memo-t{flex:1;min-height:0;width:100%;margin:0;padding:14px 18px 18px;border:0;border-radius:0;background:transparent;font:400 var(--tf,16px)/1.75 var(--sans);text-align:justify;text-justify:inter-word;color:var(--ink);resize:none;overflow:auto;overscroll-behavior:contain;outline:0;-webkit-appearance:none;appearance:none;white-space:pre-wrap;word-break:normal;overflow-wrap:anywhere}',
    '.memo-t::placeholder{color:#98A3AE}',
    '.memo-b{display:none}',
    '@media screen and (min-width:960px){',
    'body.memo-on main{display:grid;grid-template-columns:minmax(0,calc(var(--fs)*38)) clamp(290px,27vw,480px);column-gap:clamp(24px,2.8vw,48px);justify-content:center;align-items:start;padding:0 clamp(20px,2.4vw,40px)}',
    'body.memo-on main>.view{grid-column:1;width:100%;max-width:none;margin:0}',
    '.memo{grid-column:2;grid-row:1;position:sticky;top:calc(var(--hh) + 14px);height:calc(100vh - var(--hh) - 28px);min-height:260px;margin:14px 0}',
    'body.memo-on .pop{left:var(--pl,50%);width:min(var(--pw,94vw),1150px)}}',
    '@media screen and (max-width:959.98px){',
    '.memo{display:none;position:fixed;z-index:31;left:10px;right:10px;top:calc(var(--hh) + 8px);height:40vh;min-height:200px;box-shadow:0 14px 34px rgba(20,35,55,.26),0 2px 6px rgba(20,35,55,.12)}',
    '.memo.open{display:flex}.memo-h{height:46px}.memo-f,.memo-x{width:44px;height:42px}.memo-f{font-size:13.5px}.memo-f.up{font-size:20px}.memo-x{display:grid}.memo-t{padding:12px 15px 15px}',
    '.memo-b{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:29;display:inline-flex;align-items:center;gap:7px;min-height:48px;padding:0 18px 0 14px;border:0;border-radius:99px;background:var(--accent);color:#fff;font:700 15px/1 var(--sans);box-shadow:0 6px 18px rgba(20,35,55,.3);cursor:pointer}',
    '.memo-b svg{width:20px;height:20px;flex:none}body.memo-open .memo-b{display:none}',
    'body.memo-on main{padding-bottom:64px}}',
    'body:not(.memo-on) .memo,body:not(.memo-on) .memo-b{display:none!important}',
    '@media print{.memo,.memo-b{display:none!important}}'
  ].join('\n');
  document.head.appendChild(css);

  var box = document.createElement('aside'), btn = document.createElement('button');
  box.className = 'memo'; box.id = 'memo'; box.setAttribute('aria-label', '메모장');
  box.innerHTML = '<div class="memo-h"><b>메모</b><small>자동 저장</small>' +
    '<button type="button" class="memo-f" data-f="-1" aria-label="메모 글씨 작게" title="글씨 작게">가</button><button type="button" class="memo-f up" data-f="1" aria-label="메모 글씨 크게" title="글씨 크게">가</button>' +
    '<button type="button" class="memo-x" aria-label="메모장 닫기" title="닫기">' + svg('<path d="M6 6l12 12M18 6L6 18"/>') + '</button></div>' +
    '<textarea class="memo-t" placeholder="여기에 적으세요" aria-label="메모" spellcheck="false" autocomplete="off"></textarea>';
  btn.type = 'button'; btn.className = 'memo-b'; btn.setAttribute('aria-controls', 'memo'); btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = svg('<path d="M4 20l4.2-1L19 8.2a2.1 2.1 0 0 0-3-3L5.2 16z"/>') + '<span>메모</span>';
  M.appendChild(box); B.appendChild(btn);
  var tx = box.querySelector('.memo-t'), minus = box.querySelector('[data-f="-1"]'), plus = box.querySelector('[data-f="1"]');

  function save() {
    clearTimeout(timer); timer = 0; if (!dirty) return; dirty = false;
    var o = { v: 1, t: tx.value }; if (size !== 16) o.f = size;
    try { localStorage.setItem(MK, JSON.stringify(o)); } catch (e) {}
  }
  function later() { dirty = true; clearTimeout(timer); timer = setTimeout(save, 400); }
  /* 아이폰 · 아이패드는 16px보다 작은 칸에 적으려 하면 화면을 확대하므로 16px 아래로는 줄이지 않습니다 */
  function font() {
    if (FZ.indexOf(size) < 0) size = 16;
    tx.style.setProperty('--tf', (IOS ? Math.max(16, size) : size) + 'px');
    minus.disabled = FZ.indexOf(size) <= LOW; plus.disabled = FZ.indexOf(size) >= FZ.length - 1;
  }
  try { var o = JSON.parse(localStorage.getItem(MK) || 'null'); if (o && typeof o.t === 'string') { tx.value = o.t; size = +o.f || 16; } } catch (e) {}
  font();

  [minus, plus].forEach(function (f) {
    f.addEventListener('pointerdown', function (e) { e.preventDefault(); }); /* 적던 자리를 그대로 둡니다(핸드폰 자판도 닫히지 않게) */
    f.addEventListener('click', function () { size = FZ[Math.max(LOW, Math.min(FZ.length - 1, FZ.indexOf(size) + +f.dataset.f))]; font(); later(); });
  });
  tx.addEventListener('input', later); tx.addEventListener('blur', save);
  document.addEventListener('visibilitychange', function () { if (document.hidden) save(); });
  window.addEventListener('pagehide', save);

  function open(on) { save(); box.classList.toggle('open', on); B.classList.toggle('memo-open', on); btn.setAttribute('aria-expanded', on ? 'true' : 'false'); if (!on) { tx.blur(); btn.focus({ preventScroll: true }); } }
  btn.addEventListener('click', function (e) { e.stopPropagation(); open(!box.classList.contains('open')); });
  box.querySelector('.memo-x').addEventListener('click', function () { open(false); });
  box.addEventListener('keydown', function (e) { if (e.key === 'Escape' && box.classList.contains('open')) { e.stopPropagation(); open(false); } });
  box.addEventListener('click', function (e) { e.stopPropagation(); }); /* 메모장을 눌러도 해설 창이 닫히지 않게 */

  /* 표지에서는 숨기고, 해설 창의 자리를 글의 너비에 맞춥니다 */
  function fit() {
    var v = M.querySelector('.view:not([hidden])'), r = v && v.getBoundingClientRect();
    if (r && r.width) { R.style.setProperty('--pl', r.left + r.width / 2 + 'px'); R.style.setProperty('--pw', r.width + 'px'); }
  }
  function view() { save(); B.classList.toggle('memo-on', !CV || CV.hidden); fit(); }
  view();
  if (CV && window.MutationObserver) new MutationObserver(view).observe(CV, { attributes: true, attributeFilter: ['hidden'] });
  if (window.ResizeObserver) new ResizeObserver(fit).observe(M); else window.addEventListener('resize', fit);
})();
