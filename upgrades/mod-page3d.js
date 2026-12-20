/* 升级区块：视图 3D 转场 — 登录/主页/管理后台切换时的景深翻转 */
(function () {
  'use strict';
  if (window.__kup_page3d) return; window.__kup_page3d = 1;
  var css = `
  /* 视图容器 3D 舞台 */
  body{ perspective:1400px; perspective-origin:50% 42%; }
  #loginView,#mainView,#adminView{ transform-style:preserve-3d; backface-visibility:hidden; }
  body[data-view-in] #loginView,
  body[data-view-in] #mainView,
  body[data-view-in] #adminView{ animation:kupViewIn .62s cubic-bezier(.16,.84,.3,1) both; }
  @keyframes kupViewIn{
    0%{opacity:0; transform:translateZ(-260px) rotateX(13deg) scale(.94); filter:blur(3px)}
    60%{opacity:1; filter:blur(0)}
    100%{opacity:1; transform:translateZ(0) rotateX(0) scale(1); filter:blur(0)}
  }
  /* 面板信息入场：错落翻入 */
  body[data-view-in] .paper-panel,
  body[data-view-in] .home-hero>*{ animation:kupRise .7s cubic-bezier(.2,.8,.3,1) both; }
  body[data-view-in] .paper-panel:nth-child(2){animation-delay:.07s}
  body[data-view-in] .paper-panel:nth-child(3){animation-delay:.14s}
  body[data-view-in] .home-hero>*:nth-child(2){animation-delay:.06s}
  body[data-view-in] .home-hero>*:nth-child(3){animation-delay:.12s}
  @keyframes kupRise{0%{opacity:0;transform:translateY(34px) rotateX(11deg)}100%{opacity:1;transform:none}}
  @media (prefers-reduced-motion:reduce){ body[data-view-in] *{animation:none!important} }
  `;
  var st = document.createElement('style'); st.dataset.up = 'page3d'; st.textContent = css; document.head.appendChild(st);

  /* show() 切换视图时打标记，触发一次转场动画 */
  var origShow = window.show;
  if (typeof origShow === 'function') {
    window.show = function (id) {
      origShow.apply(this, arguments);
      document.body.removeAttribute('data-view-in');
      void document.body.offsetWidth;           /* 强制重排以重启动画 */
      document.body.setAttribute('data-view-in', id || '1');
    };
  }
  /* 首次进入也给一次 */
  function first() {
    document.body.setAttribute('data-view-in', 'init');
    setTimeout(function () { document.body.removeAttribute('data-view-in'); }, 900);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', first);
  else first();
})();
