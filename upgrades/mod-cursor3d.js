/* 升级区块：光标 3D 光晕 — 鼠标位置的柔和光晕跟随（低开销，默认关闭） */
(function () {
  'use strict';
  if (window.__kup_cursor3d) return; window.__kup_cursor3d = 1;
  var css = `
  .kup-glow{position:fixed;left:0;top:0;width:340px;height:340px;border-radius:50%;pointer-events:none;
    z-index:9998;transform:translate(-50%,-50%);mix-blend-mode:screen;
    background:radial-gradient(circle,rgba(180,147,85,.13),rgba(180,147,85,.04) 38%,transparent 70%);
    transition:opacity .4s;opacity:0}
  .kup-glow.show{opacity:1}
  @media (prefers-reduced-motion:reduce){.kup-glow{display:none}}
  `;
  var st = document.createElement('style'); st.dataset.up = 'cursor3d'; st.textContent = css; document.head.appendChild(st);
  var g = document.createElement('div'); g.className = 'kup-glow'; document.body.appendChild(g);
  var tx = 0, ty = 0, cx = 0, cy = 0, raf = null;
  function loop() {
    cx += (tx - cx) * .12; cy += (ty - cy) * .12;
    g.style.left = cx + 'px'; g.style.top = cy + 'px';
    raf = requestAnimationFrame(loop);
  }
  document.addEventListener('mousemove', function (e) {
    tx = e.clientX; ty = e.clientY; g.classList.add('show');
    if (!raf) loop();
  });
  document.addEventListener('mouseleave', function () { g.classList.remove('show'); });
})();
