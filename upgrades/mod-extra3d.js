/* 升级区块：重磅 3D 动画 — 大量切入/切出效果，独立作用域，可单独禁用 */
(function () {
  'use strict';
  if (window.__kup_extra3d) return; window.__kup_extra3d = 1;
  var css = `
  /* ---- 1. 整页载入：从深空推入 ---- */
  @keyframes kupDeepIn{
    0%{opacity:0;transform:translateZ(-620px) rotateY(-8deg) scale(.86);filter:blur(9px)}
    55%{opacity:1;filter:blur(0)}
    100%{opacity:1;transform:translateZ(0) rotateY(0) scale(1)}
  }
  body.kup-boot .page>main,body.kup-boot #mainView{animation:kupDeepIn .95s cubic-bezier(.16,.84,.25,1) both}

  /* ---- 2. 入口卡扇形展开 ---- */
  @keyframes kupFanIn{
    0%{opacity:0;transform:translateY(70px) rotateX(-38deg) rotateY(16deg) translateZ(-180px)}
    100%{opacity:1;transform:none}
  }
  .kup-fan>*{animation:kupFanIn .8s cubic-bezier(.2,.85,.3,1) both}
  .kup-fan>*:nth-child(1){animation-delay:.05s}
  .kup-fan>*:nth-child(2){animation-delay:.12s}
  .kup-fan>*:nth-child(3){animation-delay:.19s}
  .kup-fan>*:nth-child(4){animation-delay:.26s}
  .kup-fan>*:nth-child(5){animation-delay:.33s}
  .kup-fan>*:nth-child(n+6){animation-delay:.4s}

  /* ---- 3. 侧栏滑轨切入 ---- */
  @keyframes kupSlideIn{
    0%{opacity:0;transform:translateX(-90px) rotateY(22deg) translateZ(-100px)}
    100%{opacity:1;transform:none}
  }
  .sidebar{animation:kupSlideIn .72s cubic-bezier(.16,.84,.3,1) both;transform-origin:0 50%}
  @keyframes kupNavItem{
    0%{opacity:0;transform:translateX(-26px) translateZ(-60px)}
    100%{opacity:1;transform:none}
  }
  .side-nav a{animation:kupNavItem .5s cubic-bezier(.2,.8,.3,1) both}
  .side-nav a:nth-child(1){animation-delay:.18s}
  .side-nav a:nth-child(2){animation-delay:.24s}
  .side-nav a:nth-child(3){animation-delay:.3s}
  .side-nav a:nth-child(4){animation-delay:.36s}
  .side-nav a:nth-child(5){animation-delay:.42s}
  .side-nav a:nth-child(6){animation-delay:.48s}

  /* ---- 4. 卡片悬停：3D 抬升 + 光泽扫过 ---- */
  @keyframes kupSheen{0%{transform:translateX(-130%) skewX(-24deg)}100%{transform:translateX(240%) skewX(-24deg)}}
  .kup-glint{position:relative;overflow:hidden;transform-style:preserve-3d}
  .kup-glint:after{content:'';position:absolute;inset:0;pointer-events:none;
    background:linear-gradient(105deg,transparent 38%,rgba(255,235,180,.19) 50%,transparent 62%);
    transform:translateX(-130%) skewX(-24deg);opacity:0}
  .kup-glint:hover:after{animation:kupSheen .85s ease-out;opacity:1}

  /* ---- 5. 按钮涟漪 3D 按压 ---- */
  @keyframes kupRipple{0%{transform:scale(.35);opacity:.7}100%{transform:scale(2.6);opacity:0}}
  .kup-rip{position:relative;overflow:hidden;transform-style:preserve-3d;transition:transform .18s cubic-bezier(.2,.8,.3,1)}
  .kup-rip:active{transform:translateZ(-7px) scale(.97)}
  .kup-rip i.kup-rp{position:absolute;border-radius:50%;width:120px;height:120px;margin:-60px 0 0 -60px;
    background:radial-gradient(circle,rgba(232,194,90,.55),transparent 68%);pointer-events:none;animation:kupRipple .62s ease-out forwards}

  /* ---- 6. 弹窗 3D 翻转进出 ---- */
  @keyframes kupModalIn{
    0%{opacity:0;transform:perspective(1100px) rotateX(-24deg) translateY(46px) scale(.88)}
    100%{opacity:1;transform:perspective(1100px) rotateX(0) translateY(0) scale(1)}
  }
  @keyframes kupMaskIn{0%{opacity:0;backdrop-filter:blur(0)}100%{opacity:1;backdrop-filter:blur(4px)}}
  .modal:not([hidden]) .dialog{animation:kupModalIn .55s cubic-bezier(.16,.84,.3,1) both;transform-style:preserve-3d}
  .modal:not([hidden]) .mask{animation:kupMaskIn .4s ease both}

  /* ---- 7. 顶部滚动进度条 ---- */
  .kup-progress{position:fixed;left:0;top:0;height:3px;width:0;z-index:9998;pointer-events:none;
    background:linear-gradient(90deg,#8a6b2f,#e8c25a,#f6e0a0);box-shadow:0 0 12px rgba(232,194,90,.55);
    transition:width .12s linear;transform:translateZ(1px)}

  /* ---- 8. 标题描边切入 ---- */
  @keyframes kupTitleIn{
    0%{opacity:0;transform:translateY(22px) rotateX(20deg);filter:blur(5px);letter-spacing:8px}
    100%{opacity:1;transform:none;filter:blur(0);letter-spacing:normal}
  }
  .kup-title{animation:kupTitleIn .9s cubic-bezier(.2,.85,.3,1) both}

  /* ---- 9. 数字滚动高亮 ---- */
  @keyframes kupNumPop{0%{transform:translateY(14px) scale(.82);opacity:.3;color:#f6e0a0}100%{transform:none;opacity:1}}
  .kup-pop{display:inline-block;animation:kupNumPop .42s cubic-bezier(.2,.8,.3,1)}

  /* ---- 10. 列表条目交错切入 ---- */
  @keyframes kupRowIn{0%{opacity:0;transform:translateX(-24px) rotateY(9deg)}100%{opacity:1;transform:none}}
  .kup-rows>*{animation:kupRowIn .48s cubic-bezier(.2,.8,.3,1) both}
  .kup-rows>*:nth-child(1){animation-delay:.02s}
  .kup-rows>*:nth-child(2){animation-delay:.06s}
  .kup-rows>*:nth-child(3){animation-delay:.1s}
  .kup-rows>*:nth-child(4){animation-delay:.14s}
  .kup-rows>*:nth-child(n+5){animation-delay:.18s}

  /* ---- 11. 页脚淡入上浮 ---- */
  @keyframes kupFootIn{0%{opacity:0;transform:translateY(30px) rotateX(12deg)}100%{opacity:1;transform:none}}
  .side-foot{animation:kupFootIn .7s .5s cubic-bezier(.2,.8,.3,1) both}

  /* ---- 12. 3D 光照层（跟随鼠标，极轻） ---- */
  .kup-ambient{position:fixed;inset:0;z-index:0;pointer-events:none;opacity:.5;
    background:radial-gradient(620px circle at var(--kx,50%) var(--ky,30%),rgba(201,165,74,.10),transparent 62%);
    transform:translateZ(-1px);mix-blend-mode:screen}
  @media (max-width:760px){.kup-ambient{display:none}}
  @media (prefers-reduced-motion:reduce){
    .sidebar,.side-nav a,.side-foot,.kup-title,.kup-fan>*,
    body.kup-boot .page>main,body.kup-boot #mainView{animation:none!important}
    .kup-glint:after{display:none}
  }
  `;
  var st = document.createElement('style'); st.dataset.up = 'extra3d'; st.textContent = css; document.head.appendChild(st);

  /* 进度条 */
  var bar = document.createElement('div'); bar.className = 'kup-progress'; document.body.appendChild(bar);
  window.addEventListener('scroll', function () {
    var h = document.documentElement.scrollHeight - document.documentElement.clientHeight;
    bar.style.width = (h > 0 ? Math.min(100, window.scrollY / h * 100) : 0) + '%';
  }, { passive: true });

  /* 环境光跟随 */
  var amb = document.createElement('div'); amb.className = 'kup-ambient'; document.body.appendChild(amb);
  window.addEventListener('mousemove', function (e) {
    amb.style.setProperty('--kx', e.clientX + 'px');
    amb.style.setProperty('--ky', e.clientY + 'px');
  }, { passive: true });

  /* 给按钮加涟漪（不改动按钮 HTML 结构，只加 i 元素） */
  function wireRipples() {
    var btns = document.querySelectorAll('button,a.primary,a.ghost,.chip,.gtab,.side-nav a');
    btns.forEach(function (b) {
      if (b.dataset.kupRip) return;
      b.dataset.kupRip = '1'; b.classList.add('kup-rip');
      b.addEventListener('pointerdown', function (e) {
        var r = b.getBoundingClientRect();
        var i = document.createElement('i'); i.className = 'kup-rp';
        i.style.left = (e.clientX - r.left) + 'px'; i.style.top = (e.clientY - r.top) + 'px';
        b.appendChild(i);
        setTimeout(function () { if (i.parentNode) i.parentNode.removeChild(i); }, 650);
      });
    });
  }

  /* 给入口卡/列表打交错动画标记 */
  function wireGroups() {
    var fans = '.home-quick,.home-modules,.mod-grid,.nation-grid,.module-grid,#gamesGrid,.ggrid';
    document.querySelectorAll(fans).forEach(function (el) { if (!el.classList.contains('kup-fan')) el.classList.add('kup-fan'); });
    var rows = '.feed,.chatbox #msgs,.admin-grid,#feedFilters,.side-nav';
    document.querySelectorAll(rows).forEach(function (el) { if (!el.classList.contains('kup-rows')) el.classList.add('kup-rows'); });
  }
  function wireGlints() {
    document.querySelectorAll('.mod-card,.nation,.post,.pcard,.kcard,.game-card').forEach(function (el) {
      if (!el.classList.contains('kup-glint')) el.classList.add('kup-glint');
    });
  }
  function wireTitles() {
    document.querySelectorAll('.block-head h2,.home-hero h1,.hero h1').forEach(function (el) {
      if (!el.classList.contains('kup-title')) el.classList.add('kup-title');
    });
  }

  function boot() {
    document.body.classList.add('kup-boot');
    wireRipples(); wireGroups(); wireGlints(); wireTitles();
    setTimeout(function () { document.body.classList.remove('kup-boot'); }, 1200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  /* 动态内容（游戏 tab、搜索结果）延迟补挂 */
  setTimeout(function () { wireRipples(); wireGroups(); wireGlints(); }, 900);
  setTimeout(function () { wireRipples(); wireGroups(); wireGlints(); }, 2400);
  new MutationObserver(function () { wireRipples(); }).observe(document.documentElement, { childList: true, subtree: true });
})();
