/* 升级区块：滚动 3D 入场 — 内容进入视口时从景深处翻入，带轻微视差 */
(function () {
  'use strict';
  if (window.__kup_scroll3d) return; window.__kup_scroll3d = 1;
  var css = `
  .kup-reveal{opacity:0;transform:translateY(46px) rotateX(12deg) translateZ(-120px);
    transform-origin:50% 100%;transition:opacity .72s cubic-bezier(.2,.8,.3,1),transform .72s cubic-bezier(.2,.8,.3,1)}
  .kup-reveal.in{opacity:1;transform:none}
  @media (prefers-reduced-motion:reduce){.kup-reveal{opacity:1!important;transform:none!important}}
  `;
  var st = document.createElement('style'); st.dataset.up = 'scroll3d'; st.textContent = css; document.head.appendChild(st);

  var marked = [];
  function candidates() {
    /* 给主要区块打标记，避开已进入过的元素 */
    var sels = '.wrap>section,.content-card,.paper-panel,.admin-card,.game-panel,#gameStage>div,.home-section,.news-card,.doc-panel';
    var els = [];
    try { els = Array.prototype.slice.call(document.querySelectorAll(sels)); } catch (e) { }
    /* 视图容器本身不打，避免整页抖动 */
    return els.filter(function (el) {
      return el.id !== 'mainView' && el.id !== 'adminView' && el.id !== 'loginView' && !el.closest('#loginView');
    });
  }
  function setup() {
    candidates().forEach(function (el) {
      if (el.dataset.kupRev) return;
      el.dataset.kupRev = '1';
      el.classList.add('kup-reveal');
      marked.push(el);
    });
    observe();
  }
  var io = null;
  function observe() {
    if (io) return;
    if (!('IntersectionObserver' in window)) { marked.forEach(function (e) { e.classList.add('in'); }); return; }
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: .08, rootMargin: '0px 0px -6% 0px' });
    marked.forEach(function (el) { io.observe(el); });
  }
  function after() { setup(); setTimeout(setup, 400); setTimeout(setup, 1200); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', after);
  else after();
  new MutationObserver(function () { setup(); }).observe(document.documentElement, { childList: true, subtree: true });
})();
