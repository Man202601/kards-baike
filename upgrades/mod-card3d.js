/* 升级区块：卡牌 3D 倾斜 — 图鉴/构筑页卡片跟随鼠标立体倾斜 + 光泽 */
(function () {
  'use strict';
  if (window.__kup_card3d) return; window.__kup_card3d = 1;
  var css = `
  #grid .card,#deckPool .pcard,.deck-card,.card-in-deck{
    transform-style:preserve-3d; transform-origin:50% 50%;
    transition:transform .34s cubic-bezier(.2,.75,.3,1),box-shadow .34s ease;
    will-change:transform; position:relative;
  }
  #grid .card::after,#deckPool .pcard::after{
    content:'';position:absolute;inset:0;pointer-events:none;border-radius:inherit;
    background:linear-gradient(125deg,transparent 35%,rgba(255,238,196,.20) 50%,transparent 65%);
    transform:translateX(-130%) rotate(8deg);transition:transform .55s ease;
  }
  #grid .card:hover::after,#deckPool .pcard:hover::after{transform:translateX(130%) rotate(8deg)}
  .kup-card-shine{
    position:absolute;left:50%;top:50%;width:180%;height:180%;pointer-events:none;
    background:radial-gradient(circle at var(--mx,50%) var(--my,50%),rgba(255,240,200,.22),transparent 42%);
    transform:translate(-50%,-50%);opacity:0;transition:opacity .3s;mix-blend-mode:screen;
  }
  #grid .card:hover .kup-card-shine,#deckPool .pcard:hover .kup-card-shine{opacity:1}
  @media (prefers-reduced-motion:reduce){#grid .card:hover,#deckPool .pcard:hover{transform:none}}
  `;
  var st = document.createElement('style'); st.dataset.up = 'card3d'; st.textContent = css; document.head.appendChild(st);

  var sel = '#grid .card,#deckPool .pcard,.deck-card,.card-in-deck';
  function bind(el) {
    if (el.dataset.kupCard) return;
    el.dataset.kupCard = '1';
    var shine = document.createElement('span'); shine.className = 'kup-card-shine';
    try { el.appendChild(shine); } catch (e) { }
  }
  function scan() { document.querySelectorAll(sel).forEach(bind); }
  document.addEventListener('DOMContentLoaded', scan);
  /* 卡片异步渲染，用 MutationObserver 持续绑定 */
  var mo = new MutationObserver(function () { scan(); });
  mo.observe(document.documentElement, { childList: true, subtree: true });

  document.addEventListener('mousemove', function (e) {
    var el = e.target.closest && e.target.closest(sel);
    if (!el) return;
    var r = el.getBoundingClientRect();
    var dx = (e.clientX - r.left) / r.width - .5;
    var dy = (e.clientY - r.top) / r.height - .5;
    el.style.transform = 'perspective(700px) rotateY(' + (dx * 13).toFixed(1) + 'deg) rotateX(' + (-dy * 13).toFixed(1) + 'deg) translateZ(12px)';
    var sh = el.querySelector('.kup-card-shine');
    if (sh) { sh.style.setProperty('--mx', ((dx + .5) * 100).toFixed(0) + '%'); sh.style.setProperty('--my', ((dy + .5) * 100).toFixed(0) + '%'); }
  });
  document.addEventListener('mouseout', function (e) {
    var el = e.target.closest && e.target.closest(sel);
    if (el) el.style.transform = '';
  });
})();
