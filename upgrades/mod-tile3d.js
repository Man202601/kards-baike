/* 升级区块：入口卡 3D 翻牌 — 主页模块卡与阵营入口的立体悬浮 */
(function () {
  'use strict';
  if (window.__kup_tile3d) return; window.__kup_tile3d = 1;
  var css = `
  .mod-card,.nation,.home-cta,.home-quick .qcard{
    transform-style:preserve-3d; transform-origin:50% 50%;
    transition:transform .42s cubic-bezier(.2,.75,.3,1),box-shadow .42s ease;
    will-change:transform;
  }
  .mod-card:hover,.nation:hover,.home-cta:hover,.home-quick .qcard:hover{
    transform:translateY(-8px) translateZ(26px) rotateX(5deg);
    box-shadow:0 20px 38px rgba(0,0,0,.5),0 0 0 1px rgba(180,147,85,.45);
    z-index:2;
  }
  /* 光泽扫过 */
  .mod-card::after,.nation::after{
    content:''; position:absolute; inset:0; pointer-events:none; border-radius:inherit;
    background:linear-gradient(115deg,transparent 30%,rgba(255,240,200,.16) 48%,transparent 62%);
    transform:translateX(-120%); transition:transform .6s ease;
  }
  .mod-card:hover::after,.nation:hover::after{ transform:translateX(120%); }
  @media (prefers-reduced-motion:reduce){ .mod-card:hover,.nation:hover,.home-cta:hover{transform:none} }
  `;
  var st = document.createElement('style'); st.dataset.up = 'tile3d'; st.textContent = css; document.head.appendChild(st);

  /* 鼠标跟随倾斜（轻量，仅对可见卡片） */
  document.addEventListener('DOMContentLoaded', function () {
    var sel = '.mod-card,.nation,.home-cta';
    document.addEventListener('mousemove', function (e) {
      var el = e.target.closest && e.target.closest(sel);
      if (!el) return;
      var r = el.getBoundingClientRect();
      var dx = (e.clientX - r.left) / r.width - .5;
      var dy = (e.clientY - r.top) / r.height - .5;
      el.style.transform = 'translateY(-6px) translateZ(22px) rotateY(' + (dx * 11).toFixed(1) + 'deg) rotateX(' + (-dy * 11).toFixed(1) + 'deg)';
    });
    document.addEventListener('mouseout', function (e) {
      var el = e.target.closest && e.target.closest(sel);
      if (el) el.style.transform = '';
    });
  });
})();
