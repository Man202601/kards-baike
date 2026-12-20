/* 升级区块：标题 3D 视差 — 大标题随鼠标产生细微景深偏移 */
(function () {
  'use strict';
  if (window.__kup_text3d) return; window.__kup_text3d = 1;
  var css = `
  .login-brand,.brand,.home-hero h1,.home-hero .hero-title,h1{
    transform-style:preserve-3d;will-change:transform;
    transition:transform .3s cubic-bezier(.2,.7,.3,1);text-shadow:0 2px 0 rgba(0,0,0,.3);
  }
  @media (prefers-reduced-motion:reduce){.login-brand,.brand,h1{transform:none!important}}
  `;
  var st = document.createElement('style'); st.dataset.up = 'text3d'; st.textContent = css; document.head.appendChild(st);

  document.addEventListener('DOMContentLoaded', function () {
    var sel = '.login-brand,.brand,.home-hero h1,.home-hero .hero-title,h1';
    var tick = false;
    document.addEventListener('mousemove', function (e) {
      if (tick) return; tick = true;
      requestAnimationFrame(function () {
        tick = false;
        var dx = (e.clientX / window.innerWidth - .5) * 2;
        var dy = (e.clientY / window.innerHeight - .5) * 2;
        document.querySelectorAll(sel).forEach(function (el) {
          var r = el.getBoundingClientRect();
          if (r.bottom < 0 || r.top > window.innerHeight) return;
          el.style.transform = 'perspective(800px) translateZ(6px) rotateY(' + (dx * 4).toFixed(1) + 'deg) rotateX(' + (-dy * 3).toFixed(1) + 'deg)';
        });
      });
    });
  });
})();
