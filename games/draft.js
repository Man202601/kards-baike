/* games/draft.js — 闪电构筑 Lightning Draft
   三轮选一：每轮从 3 张中挑 1 张，8 张卡牌组成卡组；总费用 ≤ 24 指挥点，
   稀有度与派系加成计入战力，90 秒倒计时 */
(function () {
  'use strict';
  var KG = window.KG;
  var G = window.KG_GAMES = window.KG_GAMES || {};

  var LIMIT_TIME = 90, MAX_CARDS = 8, BUDGET = 24, ROUNDS = 3;
  /* 数据里的稀有度取值是 Standard / Limited / Elite / Special（不是 Restricted！） */
  var RARITY_BONUS = { Standard: 0, Limited: 2, Elite: 4, Special: 6 };

  function rarityOf(c) {
    var r = (c.rarity || 'Standard');
    if (r === 'Special' || r === 'Elite' || r === 'Limited') return r;
    return 'Standard';
  }

  G.draft = {
    help: '规则：<b>90 秒</b>内完成 <b>3 轮</b>选牌，每轮从 3 张里挑 1 张，共选 <b>8 张</b>成卡组。' +
      '卡组总费用不得超过 <b>24 指挥点</b>。评分 = Σ(攻+防) + 稀有度加成（限定+2 / 精英+4 / 特殊+6）' +
      '+ 派系加成（同派系 ≥3 张 +3，≥5 张 +6），按星评级结算。',
    start: function (st, hud, say) {
      var deck = [], round = 0, left = LIMIT_TIME, over = false, tk = null;

      st.innerHTML =
        '<div class="timerbar" id="dTimer"><i style="width:100%"></i></div>' +
        '<div class="draft-wrap">' +
        '<div style="flex:1 1 420px">' +
        '<div class="block-head" style="margin:2px 0 8px"><h2 id="dRound">第 1 轮</h2><span>从 3 张中选 1 张</span></div>' +
        '<div class="draft-pool" id="dPool"></div>' +
        '</div>' +
        '<div class="draft-side">' +
        '<h4>我的卡组</h4>' +
        '<div class="draft-slots" id="dSlots"></div>' +
        '<div class="draft-score" id="dScore"></div>' +
        '</div></div>';

      var poolEl = st.querySelector('#dPool');
      var slotsEl = st.querySelector('#dSlots');
      var scoreEl = st.querySelector('#dScore');
      var bar = st.querySelector('#dTimer i');

      function cost() { return deck.reduce(function (s, c) { return s + KG.cost(c); }, 0); }
      function power() { return deck.reduce(function (s, c) { return s + KG.atk(c) + KG.def(c); }, 0); }
      function raritySum() { return deck.reduce(function (s, c) { return s + (RARITY_BONUS[rarityOf(c)] || 0); }, 0); }
      function factionBonus() {
        var cnt = {};
        deck.forEach(function (c) { cnt[c.faction] = (cnt[c.faction] || 0) + 1; });
        var best = 0;
        Object.keys(cnt).forEach(function (f) { if (cnt[f] > best) best = cnt[f]; });
        return best >= 5 ? 6 : best >= 3 ? 3 : 0;
      }
      function arche() {
        var cnt = {}, kinds = {};
        deck.forEach(function (c) { cnt[c.faction] = (cnt[c.faction] || 0) + 1; kinds[c.unit] = (kinds[c.unit] || 0) + 1; });
        var f = '', bn = 0;
        Object.keys(cnt).forEach(function (k) { if (cnt[k] > bn) { bn = cnt[k]; f = k; } });
        if (bn >= 3) return (KG.FACTION[f] || f) + '主力';
        var un = '', un2 = 0;
        Object.keys(kinds).forEach(function (k) { if (kinds[k] > un2) { un2 = kinds[k]; un = k; } });
        return un2 >= 3 ? ({ Tank: '钢铁洪流', Artillery: '炮火压制', Fighter: '制空权', Bomber: '战略轰炸', Infantry: '步兵推进' }[un] || '特种部队') : '多路混合';
      }
      function total() { return power() + raritySum() + factionBonus(); }

      function showOptions(n) {
        poolEl.innerHTML = '';
        /* 优先给出剩余预算付得起的牌，避免出现"三张都买不起"的死局 */
        var remain = BUDGET - cost();
        var fit = [], rest = [];
        KG.pool().forEach(function (c) { (KG.cost(c) <= remain ? fit : rest).push(c); });
        var opts = KG.pick(fit, n);
        if (opts.length < n) {
          rest.sort(function (a, b) { return KG.cost(a) - KG.cost(b); });
          opts = opts.concat(rest.slice(0, n - opts.length));
        }
        opts.forEach(function (c) {
          var el = KG.cardEl(c, { playable: true });
          var tag = document.createElement('span');
          tag.className = 'kc-tag';
          tag.style.left = '2px'; tag.style.right = 'auto'; tag.style.top = 'auto'; tag.style.bottom = '18px';
          tag.textContent = rarityOf(c);
          el.appendChild(tag);
          el.addEventListener('click', function () { take(c, el); });
          poolEl.appendChild(el);
        });
      }

      function take(c, el) {
        if (over) return;
        if (deck.length >= MAX_CARDS) { say('卡组已满（' + MAX_CARDS + ' 张）', 'bad'); return; }
        if (cost() + KG.cost(c) > BUDGET) { say('指挥点不足：再加这张会超过 ' + BUDGET + ' 点', 'bad'); return; }
        deck.push(c);
        el.classList.add('sel'); el.classList.remove('playable');
        say('已收入 ' + (c.name || c.title) + '（' + KG.cost(c) + ' 点）', 'good');
        render();
        setTimeout(function () {
          if (over) return;
          if (deck.length >= MAX_CARDS) { finish(); return; }
          if (round < ROUNDS) { round++; st.querySelector('#dRound').textContent = '第 ' + round + ' 轮'; showOptions(3); }
          else { say('三轮结束，可继续补牌至 8 张。'); showOptions(3); }
        }, 380);
      }

      function render() {
        slotsEl.innerHTML = '';
        for (var i = 0; i < MAX_CARDS; i++) {
          var s = document.createElement('div');
          s.className = 'draft-slot' + (deck[i] ? ' filled' : '');
          if (deck[i]) {
            s.appendChild(KG.cardEl(deck[i], { mini: true }));
            var t = document.createElement('div');
            t.className = 'slot-txt';
            t.innerHTML = (KG.FACTION[deck[i].faction] || '') + '<br>' + rarityOf(deck[i]) + ' · 战 ' + (KG.atk(deck[i]) + KG.def(deck[i]));
            s.appendChild(t);
          } else {
            var e = document.createElement('div'); e.className = 'slot-txt'; e.textContent = '空位 ' + (i + 1);
            s.appendChild(e);
          }
          slotsEl.appendChild(s);
        }
        scoreEl.innerHTML =
          '费用 <b>' + cost() + '</b> / ' + BUDGET + '<br>' +
          '战力 <b>' + power() + '</b>　稀有度 <b>+' + raritySum() + '</b>　派系 <b>+' + factionBonus() + '</b><br>' +
          '总分 <b>' + total() + '</b>　流派：' + arche() + '<br>' +
          '评级 ' + KG.stars(Math.min(5, Math.round(total() / 16)));
        hud().innerHTML = '剩余 <b>' + left + '</b> 秒　已选 <b>' + deck.length + '</b>/' + MAX_CARDS;
      }

      function finish() {
        if (over) return;
        over = true;
        var stars = KG.stars(Math.min(5, Math.round(total() / 16)));
        say('构筑完成！总分 ' + total() + '（战力 ' + power() + ' + 稀有 ' + raritySum() + ' + 派系 ' + factionBonus() + '），评级 ' + stars, 'good');
        poolEl.innerHTML = '';
        if (tk) KG.clearTimer(tk);
      }

      render();
      showOptions(3);
      say('第一轮开始！从 3 张里挑 1 张，凑满 8 张、费用不超 ' + BUDGET + ' 点。');
      KG.stopAll();
      tk = KG.setTimer(function () {
        left--;
        bar.style.width = (left / LIMIT_TIME * 100) + '%';
        if (left <= 10) st.querySelector('#dTimer').classList.add('low');
        hud().innerHTML = '剩余 <b>' + Math.max(0, left) + '</b> 秒　已选 <b>' + deck.length + '</b>/' + MAX_CARDS;
        if (left <= 0) finish();
      }, 1000);
    }
  };
})();
