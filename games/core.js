/* games/core.js — KARDS 小游戏公共核心：卡池、卡牌 DOM、工具函数 */
(function () {
  'use strict';

  var KG = window.KG = {
    cards: [],
    ready: false,
    /* 玩法可选的卡池：常驻卡（Permanent），有图 */
    pool: function () {
      return KG.cards.filter(function (c) {
        return c && c.img && (c.pool === 'Permanent' || !c.pool) && c.type !== 'Headquarters';
      });
    },
    shuffle: function (arr) {
      for (var i = arr.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      return arr;
    },
    pick: function (arr, n) {
      return KG.shuffle(arr.slice()).slice(0, n);
    },
    rand: function (a, b) { return a + Math.floor(Math.random() * (b - a + 1)); },
    cost: function (c) { return Math.max(0, parseInt(c.cost, 10) || 0); },
    atk: function (c) { return Math.max(0, parseInt(c.attack, 10) || 0); },
    def: function (c) { return Math.max(0, parseInt(c.defense, 10) || 0); },
    /* 阵营中文 */
    FACTION: {
      Germany: '德国', Soviet: '苏联', Britain: '英国', USA: '美国',
      Japan: '日本', France: '法国', Italy: '意大利'
    },
    UNIT: {
      Infantry: '步兵', Tank: '坦克', Artillery: '火炮', Fighter: '战斗机',
      Bomber: '轰炸机', HQ: '总部', Order: '指令', Upgrade: '对策'
    },
    /* 卡牌 DOM：opts {mini, small, playable, cost, badge} */
    cardEl: function (c, opts) {
      opts = opts || {};
      var el = document.createElement('div');
      el.className = 'kcard' + (opts.mini ? ' mini' : '') + (opts.small ? ' small' : '') + (opts.playable ? ' playable' : '');
      var img = document.createElement('img');
      img.src = c.img; img.alt = c.name || c.title || ''; img.loading = 'lazy';
      el.appendChild(img);
      var cost = document.createElement('span');
      cost.className = 'kc-cost'; cost.textContent = KG.cost(c);
      el.appendChild(cost);
      if (c.unit) {
        var t = document.createElement('span');
        t.className = 'kc-tag'; t.textContent = KG.UNIT[c.unit] || c.unit;
        el.appendChild(t);
      }
      var nm = document.createElement('span');
      nm.className = 'kc-name'; nm.textContent = c.name || c.title || '';
      el.appendChild(nm);
      if (opts.playable) {
        el.tabIndex = 0;
        el.dataset.cid = c.id;
      }
      return el;
    },
    /* 统一计时器管理（避免各模块互相污染） */
    timers: [],
    setTimer: function (fn, ms) { var t = setInterval(fn, ms); KG.timers.push(t); return t; },
    clearTimer: function (t) { clearInterval(t); KG.timers = KG.timers.filter(function (x) { return x !== t; }); },
    stopAll: function () { KG.timers.forEach(function (t) { clearInterval(t); }); KG.timers = []; },
    /* 顶部提示条 */
    say: function (msg, kind) {
      var box = document.getElementById('gameMsg');
      if (!box) return;
      box.textContent = msg;
      box.className = 'game-msg' + (kind ? ' ' + kind : '');
    },
    /* 分数星级（1-5） */
    stars: function (v, max) {
      max = max || 5;
      var n = Math.max(0, Math.min(max, Math.round(v)));
      var s = '';
      for (var i = 0; i < max; i++) s += i < n ? '★' : '☆';
      return s;
    }
  };

  /* 卡池加载（复用全站 getCards，带兜底） */
  function boot() {
    var done = function () { KG.ready = true; if (window.KG_ON_READY) window.KG_ON_READY(); };
    if (window.getCards) {
      window.getCards().then(function (cards) {
        KG.cards = cards || [];
        done();
      }).catch(function () { done(); });
    } else {
      fetch('cards.json').then(function (r) { return r.json(); }).then(function (cards) {
        KG.cards = cards || [];
        done();
      }).catch(done);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
