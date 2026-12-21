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
  .kup-peek .kp-img{flex:0 1 132px;width:132px;min-width:82px;height:185px;object-fit:cover;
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

  var map = null, byImg = null, loading = null;
  function data(cb) {
    if (map && Object.keys(map).length) { cb(map); return; }
    /* 首次加载失败时清空缓存，下次悬浮重试，避免线上偶发网络慢导致永久空数据 */
    if (!loading || loadFailed) {
      loadFailed = false;
      loading = fetch('cards.json?v=' + Date.now()).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (d) {
        if (!d || !d.length) throw new Error('empty data');
        map = {}; byImg = {};
        d.forEach(function (c) {
          if (c && c.id) map[c.id] = c;
          /* 图鉴卡只有 data-i 索引、没有 data-id：用卡图文件名反查 */
          if (c && c.img) byImg[imgKey(c.img)] = c;
        });
        return map;
      }).catch(function () {
        map = null; byImg = null; loadFailed = true;
        return {};
      });
    }
    loading.then(cb);
  }
  var loadFailed = false;
  function imgKey(src) {
    if (!src) return '';
    return src.split('/').pop().split('?')[0]; // 只留文件名，兼容相对/绝对/带版本号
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
  /* 计算左右两根贯穿竖管的内缘，弹窗只在该走廊内摆放。
     只读取竖管几何，不改动管道任何 DOM/CSS（遵守“不动舰队管道”约定）。
     窄屏管道隐藏时回退到视口边界。 */
  function corridor() {
    var L = 12, R = innerWidth - 12;
    var scene = document.querySelector('.fleet-scene');
    if (scene && getComputedStyle(scene).display !== 'none' && innerWidth >= 1340) {
      var mid = innerWidth / 2, leftIn = -Infinity, rightIn = Infinity;
      var pipes = scene.querySelectorAll('.pipe3');
      for (var i = 0; i < pipes.length; i++) {
        var b = pipes[i].getBoundingClientRect();
        /* 竖管段：宽约 36~70、高 > 100；弯管/卡箍/横管被排除 */
        if (b.width < 36 || b.width > 72 || b.height < 100) continue;
        var cx = (b.left + b.right) / 2;
        if (cx < mid) leftIn = Math.max(leftIn, b.right);    // 左管内缘取最靠右者
        else rightIn = Math.min(rightIn, b.left);            // 右管内缘取最靠左者
      }
      if (leftIn > -Infinity && rightIn < Infinity && rightIn - leftIn > 400) {
        L = leftIn + 10; R = rightIn - 10;
      }
    }
    return { L: L, R: R };
  }
  function place(e) {
    var c = corridor();
    var avail = Math.max(220, c.R - c.L);
    /* 走廊不够宽时按比例缩小弹窗（最低 220px） */
    var natural = 340;
    var scale = avail < natural ? Math.max(0.62, avail / natural) : 1;
    peek.style.width = Math.round(natural * scale) + 'px';
    var w = peek.offsetWidth || natural, h = peek.offsetHeight || 220;
    var x = e.clientX + 18, y = e.clientY + 16;
    if (x + w > c.R) x = e.clientX - w - 18;      // 右侧放不下翻到鼠标左边
    if (x < c.L) x = c.L + 6;                      // 不越过左管内缘
    if (x + w > c.R) x = Math.max(c.L + 6, c.R - w - 6); // 不越过右管内缘
    if (y + h > innerHeight - 10) y = Math.max(8, innerHeight - h - 10);
    peek.style.left = Math.max(c.L + 6, Math.round(x)) + 'px';
    peek.style.top = Math.max(8, Math.round(y)) + 'px';
  }
  function hide() { peek.classList.remove('show'); cur = null; }

  /* 卡池缩略图：.pcard；卡组里的卡：.card-in-deck；图鉴卡：#grid .card */
  var sel = '#deckPool .pcard,#dcards .card-in-deck,#grid .card,.deck-card';
  document.addEventListener('mouseover', function (e) {
    var el = e.target.closest && e.target.closest(sel);
    if (!el) return;
    /* 优先用 data-id；图鉴卡只有 data-i，退而用卡图文件名反查 */
    var id = el.dataset.id || el.dataset.cid;
    var img = el.querySelector && el.querySelector('img');
    var key = id || (img ? imgKey(img.getAttribute('src')) : '');
    if (!key || cur === key) return;
    clearTimeout(hideTimer);
    cur = key;
    data(function (m) {
      if (cur !== key) return;
      var card = m[key] || (byImg && byImg[key]);
      if (!card) return;
      fill(card); place(e); peek.classList.add('show');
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
