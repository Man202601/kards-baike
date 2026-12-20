/* games/credit.js — 指挥点算账 Kredit Math
   每轮给一个目标指挥点数，从 6 张卡里选出费用刚好等于目标的组合；限时心算挑战 */
(function () {
  'use strict';
  var KG = window.KG;
  var G = window.KG_GAMES = window.KG_GAMES || {};

  var ROUNDS = 5, TOTAL_TIME = 120;

  G.credit = {
    help: '规则：每轮给出一个<b>目标指挥点数</b>，桌上有 6 张 KARDS 卡牌，点击卡牌把费用<b>恰好凑成目标</b>。' +
      '凑满即过关进入下一轮（目标逐轮升高）。点错导致超出目标会被拒绝并<b>扣 3 秒</b>，' +
      '可用「提示」看一张必属答案的卡（扣 10 秒）。共 5 轮，剩余时间与过关数决定总分。',
    start: function (st, hud, say) {
      var round = 0, left = TOTAL_TIME, score = 0, picked = [], cards = [], tk = null, over = false, curTarget = 8;

      st.innerHTML =
        '<div class="timerbar" id="cTimer"><i style="width:100%"></i></div>' +
        '<div class="cm-target"><div class="cap">本轮目标指挥点</div><div class="big" id="cTarget">8</div></div>' +
        '<div class="cm-cards" id="cCards"></div>' +
        '<div class="cm-picked" id="cPicked"></div>' +
        '<div class="fl-actions">' +
        '<button class="ghost" id="cHint">提示（-10 秒）</button>' +
        '<button class="ghost" id="cUndo">撤回一张</button>' +
        '<button class="ghost" id="cClear">清空</button>' +
        '</div>' +
        '<div class="draft-score" id="cScore"></div>';

      var cardsEl = st.querySelector('#cCards');
      var pickedEl = st.querySelector('#cPicked');
      var targetEl = st.querySelector('#cTarget');
      var bar = st.querySelector('#cTimer i');

      function target() { return 8 + round; }
      function sum() { return picked.reduce(function (s, c) { return s + KG.cost(c); }, 0); }

      /* 生成一轮的 6 张牌：**先定出可行解，再把它与其余随机牌凑成 6 张**，
         这样每一轮都保证目标可达，不会出现"怎么点都凑不出"的死局。
         计划目标仍按 8→12 逐轮升高；若该目标在当前卡池下确实无解，
         自动退到邻近的可达目标，保证可通关。 */
      function buildRound() {
        var want = target(), pool = KG.pool();
        var sample = KG.pick(pool, Math.min(pool.length, 40));
        var sol = KG.subsetSum(sample, want), t = want, i;
        if (!sol) {
          for (var d = 1; d <= 3 && !sol; d++) {
            sol = KG.subsetSum(sample, want - d);
            if (sol) { t = want - d; break; }
            sol = KG.subsetSum(sample, want + d);
            if (sol) { t = want + d; break; }
          }
        }
        if (!sol || !sol.length) {              // 极端兜底：单张牌恰好等于目标
          var ones = sample.filter(function (c) { return KG.cost(c) > 0; });
          if (!ones.length) ones = sample;
          sol = [ones[0]]; t = KG.cost(sol[0]);
        }
        var cards = sol.slice(), used = {};
        cards.forEach(function (c) { used[c.id] = 1; });
        var extra = KG.shuffle(sample.filter(function (c) { return !used[c.id]; }));
        for (i = 0; i < extra.length && cards.length < 6; i++) cards.push(extra[i]);
        if (cards.length < 6) {
          var more = KG.shuffle(pool.filter(function (c) { return !used[c.id]; }));
          for (var j = 0; j < more.length && cards.length < 6; j++) cards.push(more[j]);
        }
        return { cards: KG.shuffle(cards), t: t };
      }

      function newRound() {
        round++;
        if (round > ROUNDS) { finish(); return; }
        picked = [];
        var r = buildRound();
        cards = r.cards;
        curTarget = r.t;
        targetEl.textContent = curTarget;
        draw();
        say('第 ' + round + ' 轮：凑出 ' + curTarget + ' 点指挥点。');
      }

      function draw() {
        cardsEl.innerHTML = '';
        cards.forEach(function (c) {
          var el = KG.cardEl(c, { playable: true });
          if (picked.some(function (p) { return p.id === c.id; })) el.classList.add('sel');
          el.addEventListener('click', function () { tap(c, el); });
          cardsEl.appendChild(el);
        });
        pickedEl.innerHTML = '';
        if (!picked.length) {
          var h = document.createElement('div');
          h.className = 'slot'; h.innerHTML = '<b>0</b>已选 0 张';
          pickedEl.appendChild(h);
        }
        picked.forEach(function (c) {
          var d = document.createElement('div');
          d.className = 'slot';
          d.innerHTML = '<b>' + KG.cost(c) + '</b>' + (c.name || '').slice(0, 6);
          pickedEl.appendChild(d);
        });
        st.querySelector('#cScore').innerHTML =
          '当前合计 <b>' + sum() + '</b> / ' + curTarget + '　已过关 <b>' + (round - 1) + '</b>/' + ROUNDS + '　得分 <b>' + score + '</b>';
      }

      function tap(c, el) {
        if (over) return;
        if (picked.some(function (p) { return p.id === c.id; })) return;
        if (sum() + KG.cost(c) > curTarget) {
          left = Math.max(0, left - 3);
          say('超出目标了（-' + 3 + ' 秒）', 'bad');
          return;
        }
        picked.push(c);
        el.classList.add('sel');
        draw();
        if (sum() === curTarget) {
          score += 100 + Math.max(0, Math.round(left / 3));
          say('过关！本轮 +' + (100 + Math.max(0, Math.round(left / 3))) + ' 分', 'good');
          setTimeout(function () { if (!over) newRound(); }, 700);
        }
      }

      function hint() {
        if (over) return;
        /* 用子集和求解器找一组可行解（本轮由生成逻辑保证必定有解） */
        var sol = KG.subsetSum(cards, curTarget);
        if (!sol || !sol.length) { say('这一轮似乎无解，换个思路试试', 'bad'); return; }
        left = Math.max(0, left - 10);
        var h = sol[0];
        say('提示：这张「' + (h.name || h.title) + '」是答案的一部分（-10 秒）');
        cards.forEach(function (c, i) {
          if (c.id === h.id) cardsEl.children[i].classList.add('sel');
        });
        draw();
      }

      function finish() {
        if (over) return;
        over = true;
        var stars = KG.stars(Math.max(0, Math.min(5, Math.round((round - 1) / ROUNDS * 5))));
        say('结算：过关 ' + (round - 1) + ' / ' + ROUNDS + ' 轮，得分 ' + score + '，评级 ' + stars, 'good');
        if (tk) KG.clearTimer(tk);
      }

      st.querySelector('#cHint').addEventListener('click', hint);
      st.querySelector('#cUndo').addEventListener('click', function () {
        if (!picked.length) return;
        picked.pop(); draw();
      });
      st.querySelector('#cClear').addEventListener('click', function () { picked = []; draw(); });

      newRound();
      KG.stopAll();
      tk = KG.setTimer(function () {
        left--;
        bar.style.width = (left / TOTAL_TIME * 100) + '%';
        hud().innerHTML = '剩余 <b>' + Math.max(0, left) + '</b> 秒　得分 <b>' + score + '</b>';
        if (left <= 0) finish();
      }, 1000);
    }
  };
})();
