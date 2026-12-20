/* 升级区块：导航 3D 切入 — 顶栏/侧边栏/标签的立体切入切出 */
(function () {
  'use strict';
  if (window.__kup_nav3d) return; window.__kup_nav3d = 1;
  var css = `
  .sidebar,.topbar,.gtab,.side-toggle{
    transform-style:preserve-3d;will-change:transform;
  }
  .sidebar{animation:kupNavL .6s cubic-bezier(.2,.8,.3,1) both}
  .topbar{animation:kupNavT .6s cubic-bezier(.2,.8,.3,1) both}
  @keyframes kupNavL{0%{opacity:0;transform:translateX(-40px) rotateY(-16deg)}100%{opacity:1;transform:none}}
  @keyframes kupNavT{0%{opacity:0;transform:translateY(-26px) rotateX(-14deg)}100%{opacity:1;transform:none}}
  .gtab{transition:transform .3s cubic-bezier(.2,.75,.3,1),box-shadow .3s ease}
  .gtab:hover{transform:translateY(-3px) translateZ(12px) rotateX(6deg)}
  .gtab.on{transform:translateZ(16px);box-shadow:0 8px 20px rgba(0,0,0,.4)}
  /* 侧栏收起/展开 3D */
  body.side-collapsed .sidebar{transform:rotateY(-12deg);opacity:.92}
  .sidebar{transition:transform .42s cubic-bezier(.2,.8,.3,1),opacity .42s}
  @media (prefers-reduced-motion:reduce){.sidebar,.topbar{animation:none}.gtab:hover{transform:none}}
  `;
  var st = document.createElement('style'); st.dataset.up = 'nav3d'; st.textContent = css; document.head.appendChild(st);
})();
