/* 升级区块：按钮 3D 反馈 — 按压回弹、高光扫过、悬停抬起 */
(function () {
  'use strict';
  if (window.__kup_btn3d) return; window.__kup_btn3d = 1;
  var css = `
  /* 只作用于站点自己的 UI 按钮，精准列举，不泛化到 position:fixed 的舰队场景按钮 */
  .primary,.ghost,.chip,.gtab,.side-toggle,.fc-buy,.kup-clickable,.btn,.btn-primary{
    position:relative;transform-style:preserve-3d;
    transition:transform .22s cubic-bezier(.2,.8,.3,1),box-shadow .22s ease,filter .22s;
    will-change:transform;overflow:hidden;
  }
  .primary:hover:not(:disabled),.ghost:hover:not(:disabled),.chip:hover:not(:disabled),.gtab:hover:not(:disabled),.fc-buy:hover:not(:disabled){transform:translateY(-2px) translateZ(10px);box-shadow:0 8px 18px rgba(0,0,0,.4)}
  .primary:active:not(:disabled),.ghost:active:not(:disabled),.chip:active:not(:disabled),.gtab:active:not(:disabled),.fc-buy:active:not(:disabled){transform:translateY(1px) translateZ(2px) scale(.985);box-shadow:0 2px 6px rgba(0,0,0,.5)}
  .primary::before,.ghost::before,.chip::before,.gtab::before,.fc-buy::before{
    content:'';position:absolute;inset:0;pointer-events:none;
    background:linear-gradient(100deg,transparent 34%,rgba(255,246,214,.26) 50%,transparent 66%);
    transform:translateX(-130%);transition:transform .55s ease;
  }
  .primary:hover::before,.ghost:hover::before,.chip:hover::before,.gtab:hover::before,.fc-buy:hover::before{transform:translateX(130%)}
  .primary:disabled,.ghost:disabled,.chip:disabled,.fc-buy:disabled{filter:saturate(.6)}
  `;
  var st = document.createElement('style'); st.dataset.up = 'btn3d'; st.textContent = css; document.head.appendChild(st);
})();
