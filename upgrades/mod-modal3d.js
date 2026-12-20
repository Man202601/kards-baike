/* 升级区块：弹窗 3D 翻转 — 详情弹窗从 3D 空间翻转进入，遮罩淡入 */
(function () {
  'use strict';
  if (window.__kup_modal3d) return; window.__kup_modal3d = 1;
  var css = `
  .mask{animation:kupMaskIn .34s ease both;backdrop-filter:blur(3px)}
  @keyframes kupMaskIn{from{opacity:0}to{opacity:1}}
  .dialog{
    transform-style:preserve-3d;transform-origin:50% 50%;perspective:1200px;
    animation:kupDlgIn .52s cubic-bezier(.16,.84,.3,1) both;
  }
  @keyframes kupDlgIn{
    0%{opacity:0;transform:rotateY(-14deg) rotateX(8deg) translateZ(-180px) scale(.9)}
    100%{opacity:1;transform:none}
  }
  .dialog .detail-card,.dialog img{transform-style:preserve-3d;transition:transform .4s cubic-bezier(.2,.75,.3,1)}
  .dialog:hover .detail-card{transform:translateZ(14px)}
  @media (prefers-reduced-motion:reduce){.dialog,.mask{animation:none}}
  `;
  var st = document.createElement('style'); st.dataset.up = 'modal3d'; st.textContent = css; document.head.appendChild(st);

  /* 每次弹窗显示（hidden 移除 / display 变化）时重启动画 */
  function watch() {
    var d = document.querySelector('.dialog');
    if (!d || d.dataset.kupModal) return;
    d.dataset.kupModal = '1';
    var mo = new MutationObserver(function () {
      var vis = getComputedStyle(d).display !== 'none' && !d.hidden;
      if (vis && d.parentElement && getComputedStyle(d.parentElement).display !== 'none') {
        d.style.animation = 'none'; void d.offsetWidth; d.style.animation = '';
      }
    });
    mo.observe(d, { attributes: true, attributeFilter: ['style', 'hidden', 'class'] });
  }
  document.addEventListener('DOMContentLoaded', function () { watch(); setTimeout(watch, 800); });
  new MutationObserver(watch).observe(document.documentElement, { childList: true, subtree: true });
})();
