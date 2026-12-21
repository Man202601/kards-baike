/* 升级区块：卡牌悬浮预览 — 鼠标停在缩略图上时，旁边浮出完整大卡图 + 详细数值。
   不弹窗、不拦截点击；纯独立区块，删掉文件即从注册表移除。 */
(function () {
  'use strict';
  if (window.__kup_hoverpeek) return; window.__kup_hoverpeek = 1;
  var css = `
  .kup-peek{position:fixed;z-index:40;width:340px;pointer-events:none;opacity:0;
    transform:translateY(8px) scale(.97);transition:opacity .18s ease,transform .18s ease;
    background:var(--paper);background-image:var(--tex-paper);background-blend-mode:multiply;
    border:1px solid var(--brass-dim);border-top:3px solid var(--brass);
    box-shadow:0 18px 44px rgba(0,0,0,.62);padding:12px;color:var(--paper-ink);
    display:flex;gap:12px;max-height:78vh;overflow:hidden}
  .kup-peek.show{opacity:1;transform:none}
  .kup-peek .kp-img{flex:0 0 132px;width:132px;height:185px;object-fit:cover;
    border:1px solid #a8977a;box-shadow:0 4px 12px rgba(0,0,0,.3)}
  .kup-peek .kp-body{flex:1;min-width:0;font-size:12px;line-height:1.65;overflow:hidden}
  .kup-peek .kp-name{margin:0 0 2px;font-size:15px;color:var(--paper-ink);letter-spacing:.5px}
  .kup-peek .kp-en{font-size:10.5px;opacity:.7;margin-bottom:6px;word-break:break-word}
  .kup-peek .kp-row{padding:2px 0;border-top:1px dashed rgba(120,95,55,.35)}
  .kup-peek .kp-row b{color:#7a5a24}
  .kup-peek .kp-kw{color:#8a5a2e}
  .kup-peek .kp-desc{margin-top:5px;font-size:11.5px;opacity:.9;max-height:74px;overflow:hidden}
  @media (max-width:900px),(hover:none){.kup-peek{display:none}}
  `;
  var st = document.createElement('style'); st.dataset.up = 'hoverpeek'; st.textContent = css; document.head.appendChild(st);

  var map = null, loading = null;
  function data(cb) {
    if (map) { cb(map); return; }
    if (!loading) {
      loading = fetch('cards.json?v=' + Date.now()).then(function (r) { return r.json(); })
        .then(function (d) {
          map = {}; (d || []).forEach(function (c) { if (c && c.id) map[c.id] = c; });
          return map;
        }).catch(function () { map = {}; return map; });
    }
    loading.then(cb);
  }
  function trField(f, v) {
    try { return (window.T && T[f] && T[f][v]) || v; } catch (e) { return v; }
  }

  var peek = document.createElement('div'); peek.className = 'kup-peek';
  document.body.appendChild(peek);
  var cur = null, hideTimer = null;

  function fill(c) {
    var cost = c.cost == null ? '—' : c.cost;
    var atk = c.attack == null ? '—' : c.attack;
    var def = c.defense == null ? '—' : c.defense;
    var rng = c.range == null ? '—' : c.range;
    var kw = c.keywords ? String(c.keywords).split(/[;,，]/).map(function (x) {
      return trField('Keywords', x.trim());
    }).filter(Boolean).join('、') : '';
    peek.innerHTML =
      '<img class="kp-img" src="' + (c.img || '') + '" alt="">' +
      '<div class="kp-body">' +
      '<h4 class="kp-name">' + esc(c.name || c.title || '') + '</h4>' +
      '<div class="kp-en">' + esc(c.en || '') + '</div>' +
      '<div class="kp-row"><b>阵营</b> ' + esc(trField('Faction', c.faction)) + '　<b>类型</b> ' + esc(trField('CardType', c.type)) + '</div>' +
      '<div class="kp-row"><b>稀有度</b> ' + esc(trField('Rarity', c.rarity)) + '　<b>套装</b> ' + esc(trField('CardSet', c.set)) + '</div>' +
      '<div class="kp-row"><b>指挥点</b> ' + esc(String(cost)) + '　<b>攻/防</b> ' + esc(String(atk)) + '/' + esc(String(def)) + '　<b>射程</b> ' + esc(String(rng)) + '</div>' +
      (kw ? '<div class="kp-row kp-kw"><b>关键词</b> ' + esc(kw) + '</div>' : '') +
      (c.desc ? '<div class="kp-desc">' + esc(c.desc) + '</div>' : '') +
      '</div>';
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function place(e) {
    var w = peek.offsetWidth || 340, h = peek.offsetHeight || 220;
    var x = e.clientX + 18, y = e.clientY + 16;
    if (x + w > innerWidth - 10) x = e.clientX - w - 18;
    if (y + h > innerHeight - 10) y = Math.max(8, innerHeight - h - 10);
    peek.style.left = Math.max(8, x) + 'px';
    peek.style.top = Math.max(8, y) + 'px';
  }
  function hide() { peek.classList.remove('show'); cur = null; }

  /* 卡池缩略图：.pcard；卡组里的卡：.card-in-deck；图鉴卡：#grid .card */
  var sel = '#deckPool .pcard,#dcards .card-in-deck,#grid .card,.deck-card';
  document.addEventListener('mouseover', function (e) {
    var el = e.target.closest && e.target.closest(sel);
    if (!el) return;
    var id = el.dataset.id || el.dataset.cid;
    if (!id || cur === id) return;
    clearTimeout(hideTimer);
    cur = id;
    data(function (m) {
      if (cur !== id || !m[id]) return;
      fill(m[id]); place(e); peek.classList.add('show');
    });
  });
  document.addEventListener('mousemove', function (e) {
    if (peek.classList.contains('show')) place(e);
  });
  document.addEventListener('mouseout', function (e) {
    var el = e.target.closest && e.target.closest(sel);
    if (!el) return;
    hideTimer = setTimeout(hide, 90);
  });
  /* 页面切换/滚动时收起 */
  window.addEventListener('scroll', hide, { passive: true });
})();
