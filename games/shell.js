/* games/shell.js — 小游戏路由与外壳 */
(function () {
  'use strict';
  var KG_GAMES = window.KG_GAMES = window.KG_GAMES || {};
  var cur = null;
  var timer = null;

  function stage() { return document.getElementById('gameStage'); }
  function hud() { return document.getElementById('gameHud'); }
  function help() { return document.getElementById('gameHelp'); }

  function stopTimer() { if (window.KG && window.KG.stopAll) window.KG.stopAll(); if (timer) { clearInterval(timer); timer = null; } }
  window.KG_STOP_TIMER = stopTimer;

  function mount(key) {
    stopTimer();
    var g = KG_GAMES[key];
    var st = stage();
    st.innerHTML = '';
    if (!g) { st.innerHTML = '<div class="pool-loading">该小游戏加载中…</div>'; return; }
    document.querySelectorAll('.gtab').forEach(function (b) {
      b.classList.toggle('on', b.dataset.g === key);
    });
    help().innerHTML = g.help || '';
    hud().innerHTML = '';
    window.KG_SAY = window.KG_SAY || function () {};
    g.start(st, hud, function (m, k) { KG.say(m, k); });
    cur = key;
  }
  window.KG_MOUNT = mount;

  document.addEventListener('DOMContentLoaded', function () {
    document.getElementById('gameTabs').addEventListener('click', function (e) {
      var b = e.target.closest('.gtab');
      if (!b) return;
      var key = b.dataset.g;
      try { history.replaceState(null, '', '?g=' + key); } catch (err) { }
      mount(key);
    });
    document.getElementById('gameRestart').addEventListener('click', function () {
      if (cur) mount(cur);
    });
    var m = location.search.match(/[?&]g=([a-z]+)/);
    var key = m ? m[1] : 'draft';
    if (!KG_GAMES[key]) key = 'draft';
    function ready() { mount(key); }
    if (window.KG && window.KG.ready) ready();
    else window.KG_ON_READY = ready;
  });
})();
