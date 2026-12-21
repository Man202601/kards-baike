/* 升级区块：弹窗 3D 翻转 — 详情弹窗从 3D 空间翻转进入，遮罩淡入
   修复：动画只在弹窗【显示后】通过 class 播放一次，绝不改 style.animation，
         避免自触发死循环 / opacity 停在 0 导致弹窗不可见。 */
(function () {
  'use strict';
  if (window.__kup_modal3d) return; window.__kup_modal3d = 1;
  var css = `
  .modal .mask{opacity:1}
  .modal.kup-in .mask{animation:kupMaskIn .34s ease both;backdrop-filter:blur(3px)}
  @keyframes kupMaskIn{from{opacity:0}to{opacity:1}}
  .modal .dialog{opacity:1;transform:none;transform-style:preserve-3d;transform-origin:50% 50%;perspective:1200px}
  .modal.kup-in .dialog{animation:kupDlgIn .52s cubic-bezier(.16,.84,.3,1) both}
  @keyframes kupDlgIn{
    0%{opacity:0;transform:rotateY(-14deg) rotateX(8deg) translateZ(-180px) scale(.9)}
    100%{opacity:1;transform:none}
  }
  .dialog .detail-card,.dialog img{transform-style:preserve-3d;transition:transform .4s cubic-bezier(.2,.75,.3,1)}
  .modal.kup-in .dialog:hover .detail-card{transform:translateZ(14px)}
  /* 兜底：任何情况下 dialog 都必须可见，动画只在 kup-in 期间短暂接管 */
  .dialog{visibility:visible!important}
  `;
  var st = document.createElement('style'); st.dataset.up = 'modal3d'; st.textContent = css; document.head.appendChild(st);

  function watch() {
    var m = document.getElementById('modal');
    if (!m || m.dataset.kupModal) return;
    m.dataset.kupModal = '1';
    var tid = null;
    var mo = new MutationObserver(function () {
      if (m.hidden) { m.classList.remove('kup-in'); return; }
      /* 显示后：重启入场动画（删 class → 重排 → 加 class），只 class、不碰 style */
      m.classList.remove('kup-in');
      void m.offsetWidth;
      m.classList.add('kup-in');
      clearTimeout(tid);
      tid = setTimeout(function () { m.classList.remove('kup-in'); }, 700);
    });
    mo.observe(m, { attributes: true, attributeFilter: ['hidden'] });
  }
  document.addEventListener('DOMContentLoaded', function () { watch(); setTimeout(watch, 800); });
  new MutationObserver(watch).observe(document.documentElement, { childList: true, subtree: true });
})();
