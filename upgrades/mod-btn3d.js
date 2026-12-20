/* 升级区块：按钮 3D 反馈 — 按压回弹、高光扫过、悬停抬起 */
(function () {
  'use strict';
  if (window.__kup_btn3d) return; window.__kup_btn3d = 1;
  var css = `
  button,.fc-buy,.kup-clickable{
    position:relative;transform-style:preserve-3d;
    transition:transform .22s cubic-bezier(.2,.8,.3,1),box-shadow .22s ease,filter .22s;
    will-change:transform;overflow:hidden;
  }
  button:hover:not(:disabled){transform:translateY(-2px) translateZ(10px);box-shadow:0 8px 18px rgba(0,0,0,.4)}
  button:active:not(:disabled){transform:translateY(1px) translateZ(2px) scale(.985);box-shadow:0 2px 6px rgba(0,0,0,.5)}
  button::before{
    content:'';position:absolute;inset:0;pointer-events:none;
    background:linear-gradient(100deg,transparent 34%,rgba(255,246,214,.26) 50%,transparent 66%);
    transform:translateX(-130%);transition:transform .55s ease;
  }
  button:hover::before{transform:translateX(130%)}
  button:disabled{filter:saturate(.6)}
  @media (prefers-reduced-motion:reduce){button:hover:not(:disabled),button:active:not(:disabled){transform:none}button::before{display:none}}
  `;
  var st = document.createElement('style'); st.dataset.up = 'btn3d'; st.textContent = css; document.head.appendChild(st);
})();
