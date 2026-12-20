/* games/factory.js — 军工厂（卡牌增量游戏）
   点击产钢 → 购买卡牌生产线 → 自动产出 → 里程碑解锁新卡 → 重组换永久加成；支持离线收益 */
(function () {
  'use strict';
  var KG = window.KG;
  var G = window.KG_GAMES = window.KG_GAMES || {};
  var SAVE_KEY = 'kards_factory_v1';

  /* 产线卡牌：按 KARDS 单位类型建厂，真实卡图 + 真实数值做产量 */
  var LINES = [
    { key: 'Infantry', name: '步兵营', base: 1, mult: 1.0, unit: '步兵', unlock: 0 },
    { key: 'Artillery', name: '炮兵营', base: 12, mult: 1.9, unit: '火炮', unlock: 120 },
    { key: 'Tank', name: '坦克厂', base: 90, mult: 3.1, unit: '坦克', unlock: 700 },
    { key: 'Fighter', name: '战斗机联队', base: 900, mult: 5.2, unit: '战斗机', unlock: 4000 },
    { key: 'Bomber', name: '轰炸机团', base: 12000, mult: 8.6, unit: '轰炸机', unlock: 22000 }
  ];
  var MAX_LV = 25, OFFLINE_CAP = 8 * 3600;

  function fmt(n) {
    if (n < 1000) return Math.floor(n).toString();
    var u = ['K', 'M', 'B', 'T', 'Qa', 'Qi'], i = 0;
    n /= 1000;
    while (n >= 1000 && i < u.length - 1) { n /= 1000; i++; }
    return (n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : Math.floor(n)) + u[i];
  }

  G.factory = {
    help: '玩法：这是以 KARDS 卡牌为「生产线」的<b>增量游戏</b>。点「生产线」手动产钢材；' +
      '钢材用来<b>购买与升级卡牌生产线</b>（步兵营 → 炮兵营 → 坦克厂 → 战斗机联队 → 轰炸机团），' +
      '每条线每自动产出钢材。累计产量达到门槛会<b>解锁新卡牌</b>。' +
      '产量停滞时可<b>重组</b>：清空钢材与产线，换取永久「荣誉」加成（每点 +5% 全局产量）。' +
      '进度自动保存，关闭页面后回来可领取<b>离线收益</b>（最多 8 小时）。',
    start: function (st, hud, say) {
      var S = load();
      function load() {
        try {
          var raw = localStorage.getItem(SAVE_KEY);
          if (raw) {
            var o = JSON.parse(raw);
            if (o && o.v === 1) {
              o.lv = o.lv || {}; o.total = o.total || 0; o.steel = o.steel || 0;
              o.honor = o.honor || 0; o.ts = Date.now();
              return o;
            }
          }
        } catch (e) { }
        return { v: 1, steel: 0, total: 0, honor: 0, lv: {}, ts: Date.now(), plays: 0 };
      }
      function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { } }

      /* 选一张代表卡（每种产线取一张真实卡图） */
      var art = {};
      KG.pool().forEach(function (c) {
        if (!art[c.unit] && c.img) art[c.unit] = c;
      });

      function rate() {
        var mult = 1 + S.honor * 0.05;
        var r = 0;
        LINES.forEach(function (L) {
          var lv = S.lv[L.key] || 0;
          if (lv > 0) r += L.base * Math.pow(L.mult, lv - 1) * lv;
        });
        return r * mult;
      }
      function cost(L, lv) {
        var base = L.base * Math.pow(L.mult, lv) * 1.55;
        return base * (1 + lv * 0.18);
      }
      function unlocked(L) { return S.total >= L.unlock; }

      st.innerHTML =
        '<div class="fc-top">' +
        '<div class="fc-res"><span>钢材</span><b id="fSteel">0</b></div>' +
        '<div class="fc-res"><span>每秒</span><b id="fRate">0</b></div>' +
        '<div class="fc-res"><span>累计产量</span><b id="fTotal">0</b></div>' +
        '<div class="fc-res"><span>荣誉</span><b id="fHonor">0</b></div>' +
        '</div>' +
        '<div class="fc-wrap">' +
        '<div class="fc-left">' +
        '<button class="fc-press" id="fPress"><span>生产线</span><small>点击产钢</small></button>' +
        '<div class="fc-next" id="fNext"></div>' +
        '<button class="ghost" id="fPrestige">重组（清空换荣誉）</button>' +
        '</div>' +
        '<div class="fc-lines" id="fLines"></div>' +
        '</div>';

      var pressEl = st.querySelector('#fPress');

      function render(hudFn) {
        st.querySelector('#fSteel').textContent = fmt(S.steel);
        st.querySelector('#fRate').textContent = fmt(rate());
        st.querySelector('#fTotal').textContent = fmt(S.total);
        st.querySelector('#fHonor').textContent = S.honor;
        var linesEl = st.querySelector('#fLines');
        linesEl.innerHTML = '';
        LINES.forEach(function (L) {
          var lv = S.lv[L.key] || 0;
          var c = cost(L, lv);
          var per = lv > 0 ? L.base * Math.pow(L.mult, lv - 1) * lv : L.base;
          var row = document.createElement('div');
          row.className = 'fc-line' + (unlocked(L) ? '' : ' locked');
          var art_ = art[L.unit];
          if (art_) {
            var im = document.createElement('img');
            im.src = art_.img; im.alt = L.name; im.loading = 'lazy';
            row.appendChild(im);
          }
          var info = document.createElement('div');
          info.className = 'fc-info';
          info.innerHTML = '<b>' + L.name + '</b><span>' + L.unit + '产线 · 等级 ' + lv + '/' + MAX_LV +
            '　产出 ' + fmt(per * (1 + S.honor * 0.05)) + '/秒</span>' +
            (unlocked(L) ? '' : '<span class="dim">累计产出 ' + fmt(L.unlock) + ' 解锁</span>');
          row.appendChild(info);
          var btn = document.createElement('button');
          btn.className = 'fc-buy';
          if (!unlocked(L)) { btn.textContent = '未解锁'; btn.disabled = true; }
          else if (lv >= MAX_LV) { btn.textContent = '已满级'; btn.disabled = true; }
          else {
            btn.textContent = (lv === 0 ? '建造 ' : '升级 ') + fmt(c);
            btn.disabled = S.steel < c;
            btn.onclick = function () {
              if (S.steel < c) return;
              S.steel -= c;
              S.lv[L.key] = lv + 1;
              save(); render();
              say('建造/升级 ' + L.name + ' → Lv.' + (lv + 1));
            };
          }
          row.appendChild(btn);
          linesEl.appendChild(row);
        });
        /* 下一里程碑 */
        var next = LINES.filter(function (L) { return !unlocked(L); })[0];
        st.querySelector('#fNext').innerHTML = next
          ? '下一张卡牌解锁：<b>' + next.name + '</b>（累计产量 ' + fmt(next.unlock) + '）'
          : '全部卡牌已解锁';
        pressEl.style.setProperty('--p', (S.steel / Math.max(50, cost(LINES[0], S.lv[LINES[0].key] || 0) * 4) * 100).toFixed(1) + '%');
        if (hud) hud().innerHTML = '钢材 <b>' + fmt(S.steel) + '</b>　产速 <b>' + fmt(rate()) + '/秒</b>　累计 <b>' + fmt(S.total) + '</b>';
      }

      pressEl.addEventListener('click', function () {
        var g = (1 + S.honor * 0.05) * (1 + (S.lv.Infantry || 0) * 0.1);
        S.steel += g; S.total += g; S.plays++;
        render();
      });
      st.querySelector('#fPrestige').addEventListener('click', function () {
        if (S.total < 1000) { say('累计产量达到 1000 才能重组', 'bad'); return; }
        var h = Math.floor(Math.sqrt(S.total / 100));
        if (!confirm) { }
        S.honor += h;
        S.steel = 0; S.total = 0; S.lv = {};
        save(); render();
        say('重组完成！获得 ' + h + ' 点荣誉（永久 +' + (h * 5) + '% 产量）', 'good');
      });

      /* 离线收益 */
      var away = Math.floor((Date.now() - (S.ts || Date.now())) / 1000);
      if (away > 60) {
        var gain = Math.min(away, OFFLINE_CAP) * rate();
        if (gain > 0) {
          S.steel += gain; S.total += gain;
          say('欢迎回来！离线 ' + Math.floor(Math.min(away, OFFLINE_CAP) / 60) + ' 分钟，领取钢材 ' + fmt(gain), 'good');
        }
      }
      S.ts = Date.now(); save();
      render(hud);
      say('军工厂开工！点击生产线产钢，钢材用来买卡牌产线。');

      /* 主循环：每秒结算产出 */
      var tk = KG.setTimer(function () {
        var r = rate();
        if (r > 0) { S.steel += r; S.total += r; }
        S.ts = Date.now();
        if (Math.random() < 0.2) save();
        render(hud);
      }, 1000);
      window.addEventListener('beforeunload', save);
    }
  };
})();
