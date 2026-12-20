/* games/arena.js — 竞技场选卡 Arena Draft
   官方竞技场同款：每次三选一，选满 40 张；最多只能使用两个阵营；
   结算费用曲线 / 稀有度 / 派系集中度，并可导出卡组代码导入构筑器 */
(function () {
  'use strict';
  var KG = window.KG;
  var G = window.KG_GAMES = window.KG_GAMES || {};

  var DECK_SIZE = 40, MAX_FACTIONS = 2;
  var RARITY_W = { Standard: 1, Restricted: 3, Elite: 6, Special: 10 };

  function rarityOf(c) {
    var r = (c.rarity || 'Standard');
    return RARITY_BONUS.hasOwnProperty(r) ? r : 'Standard';
  }
  var RARITY_BONUS = { Standard: 0, Restricted: 2, Elite: 4, Special: 6 };

  G.arena = {
    help: '规则：复刻官方<b>竞技场</b>选卡。每次从 3 张随机卡里挑 1 张，直到选满 <b>40 张</b>。' +
      '竞技场规则限制<b>最多只能使用两个阵营</b>（主国 + 副国），选到第三个阵营会被拒绝。' +
      '结算看<b>费用曲线</b>（2-3 费卡越多越稳）、<b>稀有度</b>与<b>派系集中度</b>，' +
      '完成后可一键复制<b>卡组代码</b>，到「卡组构筑器」里导入即可继续玩。',
    start: function (st, hud, say) {
      var deck = [], factions = {}, over = false;

      st.innerHTML =
        '<div class="draft-wrap">' +
        '<div style="flex:1 1 460px">' +
        '<div class="block-head" style="margin:2px 0 8px"><h2 id="aRound">第 1 选</h2><span>三选一 · 最多两个阵营</span></div>' +
        '<div class="draft-pool" id="aPool"></div>' +
        '<div class="draft-score" id="aInfo"></div>' +
        '</div>' +
        '<div class="draft-side">' +
        '<h4>竞技场卡组</h4>' +
        '<div class="draft-slots" id="aSlots" style="max-height:420px;overflow:auto"></div>' +
        '<div class="draft-score" id="aScore"></div>' +
        '<div class="fl-actions" style="justify-content:flex-start">' +
        '<button class="ghost" id="aCopy">复制卡组代码</button>' +
        '<button class="ghost" id="aReset">重开</button>' +
        '</div>' +
        '</div></div>';

      var poolEl = st.querySelector('#aPool');
      var slotsEl = st.querySelector('#aSlots');
      var scoreEl = st.querySelector('#aScore');
      var infoEl = st.querySelector('#aInfo');

      function fCount() { return Object.keys(factions).length; }
      function curve() {
        var c = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
        deck.forEach(function (x) { c[Math.min(9, KG.cost(x))]++; });
        return c;
      }
      function score() {
        var cw = curve(), low = cw[0] + cw[1] + cw[2], mid = cw[3] + cw[4], high = cw[5] + cw[6] + cw[7];
        var curveScore = Math.min(18, low * 1.2 + mid * 1.6 + high * 0.9);
        var rar = deck.reduce(function (s, x) { return s + (RARITY_W[rarityOf(x)] || 1); }, 0);
        var fac = 0, best = 0;
        Object.keys(factions).forEach(function (f) { if (factions[f] > best) best = factions[f]; });
        fac = best / DECK_SIZE * 12;
        return Math.round(curveScore + rar * 0.8 + fac);
      }
      function factionList() {
        return Object.keys(factions).map(function (f) { return (KG.FACTION[f] || f) + ' × ' + factions[f]; }).join('　') || '—';
      }

      function render() {
        slotsEl.innerHTML = '';
        deck.forEach(function (c, i) {
          var s = document.createElement('div');
          s.className = 'draft-slot filled';
          s.appendChild(KG.cardEl(c, { mini: true }));
          var t = document.createElement('div');
          t.className = 'slot-txt';
          t.innerHTML = (KG.FACTION[c.faction] || '') + ' ' + KG.cost(c) + '点<br>' + rarityOf(c);
          s.appendChild(t);
          slotsEl.appendChild(s);
        });
        var cw = curve();
        infoEl.innerHTML = '阵营：<b>' + factionList() + '</b>（' + fCount() + '/' + MAX_FACTIONS + '）<br>' +
          '费用曲线 0→9：' + cw.join(' ') + '<br>' +
          '已选 <b>' + deck.length + '</b> / ' + DECK_SIZE;
        scoreEl.innerHTML = '综合评分 <b>' + score() + '</b><br>评级 ' + KG.stars(Math.max(1, Math.min(5, Math.round(score() / 22))));
        hud().innerHTML = '已选 <b>' + deck.length + '</b>/' + DECK_SIZE + '　阵营 <b>' + fCount() + '</b>/' + MAX_FACTIONS;
      }

      function offer() {
        poolEl.innerHTML = '';
        st.querySelector('#aRound').textContent = '第 ' + (deck.length + 1) + ' 选';
        /* 优先给出与已有阵营相符的卡（官方竞技场会偏向主国），但保留一定随机性 */
        var owned = Object.keys(factions);
        var pool = KG.pool();
        var prefer = pool.filter(function (c) { return owned.indexOf(c.faction) >= 0; });
        var others = pool.filter(function (c) { return owned.indexOf(c.faction) < 0; });
        var opts = [];
        if (!owned.length) {
          /* 开局：给 3 张不同阵营的卡，让玩家定主国方向 */
          var seen = {}, out = [];
          var shuffled = KG.shuffle(pool.slice());
          for (var i = 0; i < shuffled.length && out.length < 3; i++) {
            if (seen[shuffled[i].faction]) continue;
            seen[shuffled[i].faction] = 1; out.push(shuffled[i]);
          }
          opts = out.length >= 3 ? out : KG.pick(pool, 3);
        } else if (prefer.length >= 3) {
          opts = KG.pick(prefer, 3);
        } else {
          opts = KG.pick(prefer, 2);
          opts.push(KG.pick(others, 1)[0] || KG.pick(pool, 1)[0]);
        }
        opts.forEach(function (c) {
          var el = KG.cardEl(c, { playable: true });
          var tag = document.createElement('span');
          tag.className = 'kc-tag';
          tag.style.left = '2px'; tag.style.right = 'auto'; tag.style.top = 'auto'; tag.style.bottom = '18px';
          tag.textContent = rarityOf(c);
          el.appendChild(tag);
          el.addEventListener('click', function () { pick(c, el); });
          poolEl.appendChild(el);
        });
      }

      function pick(c, el) {
        if (over) return;
        if (!factions[c.faction] && fCount() >= MAX_FACTIONS) {
          say('竞技场最多只能使用两个阵营（' + factionList() + '）', 'bad');
          return;
        }
        deck.push(c);
        factions[c.faction] = (factions[c.faction] || 0) + 1;
        el.classList.add('sel'); el.classList.remove('playable');
        render();
        if (deck.length >= DECK_SIZE) { finish(); return; }
        setTimeout(offer, 320);
      }

      function finish() {
        over = true;
        poolEl.innerHTML = '';
        var s = score();
        say('竞技场卡组完成！评分 ' + s + '，评级 ' + KG.stars(Math.max(1, Math.min(5, Math.round(s / 22)))) + '，可复制卡组代码到构筑器。', 'good');
      }

      st.querySelector('#aCopy').addEventListener('click', function () {
        var counts = {};
        deck.forEach(function (c) { counts[c.id] = (counts[c.id] || 0) + 1; });
        var fs = Object.keys(factions);
        var payload = { v: 1, n: '竞技场卡组', m: fs[0] || '', a: fs[1] || '', c: Object.entries(counts) };
        var code = 'KARDS1.' + btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
        var ta = document.createElement('textarea');
        ta.value = code; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); say('卡组代码已复制，可到「卡组构筑器」导入', 'good'); }
        catch (e) { say('复制失败，请手动选取下方代码', 'bad'); }
        document.body.appendChild(ta); ta.style.display = 'none';
        var box = st.querySelector('#aCode');
        if (!box) {
          box = document.createElement('textarea');
          box.id = 'aCode'; box.readOnly = true;
          box.style.cssText = 'width:100%;height:52px;margin-top:8px;font-size:11px;background:#111;color:#c9b98f;border:1px solid #6b5a32';
          st.querySelector('.draft-side').appendChild(box);
        }
        box.value = code;
        ta.remove();
      });
      st.querySelector('#aReset').addEventListener('click', function () { G.arena.start(st, hud, say); });

      render();
      offer();
      say('竞技场开始：三选一，最多两个阵营，选满 40 张。');
    }
  };
})();
