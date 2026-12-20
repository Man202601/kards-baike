/* games/memory.js — 记忆战场 Memory Match
   限时翻牌配对：连续配对形成连击加成，三档难度，统计步数 / 用时 / 最高连击 */
(function () {
  'use strict';
  var KG = window.KG;
  var G = window.KG_GAMES = window.KG_GAMES || {};

  var LEVELS = {
    easy: { pairs: 6, cols: 6, time: 90, name: '简单' },
    normal: { pairs: 8, cols: 8, time: 120, name: '普通' },
    hard: { pairs: 12, cols: 8, time: 150, name: '硬核' }
  };

  G.memory = {
    help: '规则：翻开两张牌，若<b>是同一张卡</b>即配对成功并留在场上；不同则翻回。' +
      '每局<b>限时</b>（简单 90 秒 / 普通 120 秒 / 硬核 150 秒），时间到结算。' +
      '<b>连续配对</b>会累积连击，连击越高每对得分越多；步数越接近满分（配对数 × 2）评级越高。' +
      '卡面全部取自 KARDS 真实卡图。',
    start: function (st, hud, say) {
      var level = 'normal';
      var timer = null, done = false, gen = 0;

      st.innerHTML =
        '<div class="timerbar" id="mBar"><i style="width:100%"></i></div>' +
        '<div class="mem-stat">' +
        '<span>难度：<b id="mDiff">普通</b></span>' +
        '<span>步数：<b id="mMove">0</b></span>' +
        '<span>连击：<b id="mCombo">0</b></span>' +
        '<span>最高连击：<b id="mBest">0</b></span>' +
        '<span>剩余：<b id="mTime">120</b> 秒</span>' +
        '<span>得分：<b id="mScore">0</b></span>' +
        '<span>' +
        '<button class="ghost small" data-lv="easy">简单</button> ' +
        '<button class="ghost small" data-lv="normal">普通</button> ' +
        '<button class="ghost small" data-lv="hard">硬核</button>' +
        '</span></div>' +
        '<div class="mem-grid" id="mGrid"></div>';

      var grid = st.querySelector('#mGrid');
      st.querySelectorAll('[data-lv]').forEach(function (b) {
        b.addEventListener('click', function () { level = b.dataset.lv; build(); });
      });

      function build() {
        KG.stopAll();
        if (timer) { KG.clearTimer(timer); timer = null; }
        done = false;
        var c = LEVELS[level];
        var picks = KG.pick(KG.pool(), c.pairs);
        grid.className = 'mem-grid' + (level === 'easy' ? ' easy' : level === 'hard' ? ' hard' : '');
        grid.innerHTML = '<div class="pool-loading">卡面加载中…</div>';
        /* 先把本局要翻的卡图全部预加载完，再开局 —— 否则翻开瞬间是空白卡面 */
        var myGen = ++gen;
        KG.preload(picks.map(function (k) { return k.img; }), function () {
          if (myGen !== gen) return;      /* 期间已切换难度，丢弃这次预加载 */
          startRound(c, picks);
        });
      }

      function startRound(c, picks) {
        var deck = picks.concat(picks);
        KG.shuffle(deck);
        grid.innerHTML = '';
        var open = [], matched = 0, moves = 0, combo = 0, best = 0, score = 0;
        var left = c.time;

        deck.forEach(function (card) {
          var cell = document.createElement('div');
          cell.className = 'mem-card';
          var back = document.createElement('div');
          back.className = 'mem-face mem-back'; back.textContent = 'K';
          var front = document.createElement('div');
          front.className = 'mem-face mem-front';
          var img = document.createElement('img');
          img.src = card.img; img.alt = card.name || ''; img.loading = 'eager';
          front.appendChild(img);
          cell.appendChild(back); cell.appendChild(front);
          cell.dataset.cid = card.id;
          cell.addEventListener('click', function () { flip(cell, card); });
          grid.appendChild(cell);
        });

        function stat() {
          st.querySelector('#mDiff').textContent = c.name;
          st.querySelector('#mMove').textContent = moves;
          st.querySelector('#mCombo').textContent = combo;
          st.querySelector('#mBest').textContent = best;
          st.querySelector('#mTime').textContent = left;
          st.querySelector('#mScore').textContent = score;
          hud().innerHTML = '剩余 <b>' + left + '</b> 秒　得分 <b>' + score + '</b>';
        }

        function flip(cell, card) {
          if (done) return;
          if (cell.classList.contains('flip') || cell.classList.contains('matched')) return;
          cell.classList.add('flip');
          open.push({ cell: cell, c: card });
          if (open.length < 2) { stat(); return; }
          moves++; stat();
          var a = open[0], b = open[1];
          open = [];                       /* 立刻释放，任何时候都能继续翻牌 */
          if (a.c.id === b.c.id) {
            a.cell.classList.add('matched');
            b.cell.classList.add('matched');
            matched++;
            combo++;
            best = Math.max(best, combo);
            score += 10 + combo * 5;
            stat();
            say('配对成功！连击 ' + combo + '（+' + (10 + combo * 5) + ' 分）', 'good');
            if (matched >= c.pairs) {
              var perfect = c.pairs * 2;
              var stars = KG.stars(Math.max(1, 5 - Math.floor((moves - perfect) / 2)));
              say('全部配对完成！' + moves + ' 步，用时 ' + (c.time - left) + ' 秒，最高连击 ' + best + '，得分 ' + score + '，评级 ' + stars, 'good');
              done = true;
              KG.clearTimer(timer); timer = null;
            }
          } else {
            combo = 0; stat();
            /* 不匹配的两张 0.55 秒后自动翻回；期间玩家可以接着翻别的牌 */
            setTimeout(function () {
              a.cell.classList.remove('flip');
              b.cell.classList.remove('flip');
            }, 550);
          }
        }

        stat();
        say('翻开两张相同的卡即可配对成功，连续配对有连击加成！');
        timer = KG.setTimer(function () {
          left--;
          var bar = st.querySelector('#mBar');
          if (left <= 10) bar.classList.add('low');
          bar.firstChild.style.width = (left / c.time * 100) + '%';
          stat();
          if (left <= 0 && !done) {
            done = true;
            var stars2 = KG.stars(Math.max(0, Math.min(5, Math.round(matched / c.pairs * 5))));
            say('时间到！配对 ' + matched + '/' + c.pairs + '，得分 ' + score + '，评级 ' + stars2, matched >= c.pairs ? 'good' : 'bad');
            KG.clearTimer(timer); timer = null;
          }
        }, 1000);
      }

      build();
    }
  };
})();
