/* games/arena.js — 竞技场选卡 Arena Draft
   官方竞技场同款：玩家先自选**两个阵营**（主国 + 盟军，可任选），
   之后每次三选一、选满 40 张，卡池只出这两个阵营的牌；
   结算费用曲线 / 稀有度 / 派系集中度，并可导出卡组代码导入构筑器 */
(function () {
  'use strict';
  var KG = window.KG;
  var G = window.KG_GAMES = window.KG_GAMES || {};

  var DECK_SIZE = 40;
  /* 稀有度权重与加成（数据取值：Standard / Limited / Elite / Special） */
  var RARITY_W = { Standard: 1, Limited: 3, Elite: 6, Special: 10 };
  var RARITY_BONUS = { Standard: 0, Limited: 2, Elite: 4, Special: 6 };
  var FAC_ORDER = ['Germany', 'Soviet', 'Britain', 'USA', 'Japan', 'Poland', 'France', 'Italy', 'Finland', 'Anzac'];

  function rarityOf(c) {
    var r = (c.rarity || 'Standard');
    return RARITY_BONUS.hasOwnProperty(r) ? r : 'Standard';
  }

  G.arena = {
    help: '规则：复刻官方<b>竞技场</b>选卡。先在顶部<b>自选两个阵营</b>（主国 + 盟军，可任意组合），' +
      '之后每次从 3 张随机卡里挑 1 张，直到选满 <b>40 张</b>；卡池只出你选的两个阵营。' +
      '结算看<b>费用曲线</b>（2-3 费卡越多越稳）、<b>稀有度</b>与<b>派系集中度</b>，' +
      '完成后可一键复制<b>卡组代码</b>，到「卡组构筑器」里导入即可继续玩。',
    start: function (st, hud, say) {
      var deck = [], counts = {}, over = false;

      st.innerHTML =
        '<div class="ar-fac">' +
        '<span class="ar-fac-lb">选择阵营</span>' +
        '<label>主国 <select id="aMain"></select></label>' +
        '<label>盟军 <select id="aAlly"></select></label>' +
        '<button class="ghost small" id="aStart">重新选卡</button>' +
        '<span class="ar-fac-tip">只能选两个阵营，随时可换（换阵营会重开）</span>' +
        '</div>' +
        '<div class="draft-wrap">' +
        '<div style="flex:1 1 460px">' +
        '<div class="block-head" style="margin:2px 0 8px"><h2 id="aRound">第 1 选</h2><span>三选一 · 仅出所选阵营</span></div>' +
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
      var mainSel = st.querySelector('#aMain');
      var allySel = st.querySelector('#aAlly');

      /* 阵营下拉：列出卡池里真实存在的阵营 */
      var avail = FAC_ORDER.filter(function (f) {
        return KG.pool().some(function (c) { return c.faction === f; });
      });
      [mainSel, allySel].forEach(function (sel) {
        avail.forEach(function (f) {
          var o = document.createElement('option');
          o.value = f; o.textContent = KG.FACTION[f] || f;
          sel.appendChild(o);
        });
      });
      mainSel.value = 'Germany';
      allySel.value = 'Soviet';

      function curFactions() { return [mainSel.value, allySel.value]; }
      function curve() {
        var c = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
        deck.forEach(function (x) { c[Math.min(9, KG.cost(x))]++; });
        return c;
      }
      function score() {
        var cw = curve(), low = cw[0] + cw[1] + cw[2], mid = cw[3] + cw[4], high = cw[5] + cw[6] + cw[7];
        var curveScore = Math.min(18, low * 1.2 + mid * 1.6 + high * 0.9);
        var rar = deck.reduce(function (s, x) { return s + (RARITY_W[rarityOf(x)] || 1); }, 0);
        var best = 0;
        Object.keys(counts).forEach(function (f) { if (counts[f] > best) best = counts[f]; });
        var fac = best / DECK_SIZE * 12;
        return Math.round(curveScore + rar * 0.8 + fac);
      }
      function factionList() {
        var fs = curFactions();
        return fs.map(function (f) { return (KG.FACTION[f] || f) + ' × ' + (counts[f] || 0); }).join('　');
      }

      function render() {
        slotsEl.innerHTML = '';
        deck.forEach(function (c) {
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
        infoEl.innerHTML = '阵营：<b>' + factionList() + '</b><br>' +
          '费用曲线 0→9：' + cw.join(' ') + '<br>' +
          '已选 <b>' + deck.length + '</b> / ' + DECK_SIZE;
        scoreEl.innerHTML = '综合评分 <b>' + score() + '</b><br>评级 ' + KG.stars(Math.max(1, Math.min(5, Math.round(score() / 22))));
        hud().innerHTML = '已选 <b>' + deck.length + '</b>/' + DECK_SIZE + '　阵营 <b>' +
          (KG.FACTION[mainSel.value] || mainSel.value) + ' + ' + (KG.FACTION[allySel.value] || allySel.value);
      }

      /* 三个选项：主国 2 张 + 盟军 1 张（官方竞技场偏向主国），不足时互相补 */
      function offer() {
        poolEl.innerHTML = '';
        st.querySelector('#aRound').textContent = '第 ' + (deck.length + 1) + ' 选';
        var fs = curFactions();
        var pool = KG.pool().filter(function (c) { return fs.indexOf(c.faction) >= 0; });
        var mainPool = pool.filter(function (c) { return c.faction === fs[0]; });
        var allyPool = pool.filter(function (c) { return c.faction === fs[1]; });
        var opts = KG.pick(mainPool, 2).concat(KG.pick(allyPool, 1));
        if (opts.length < 3) {
          var rest = KG.shuffle(pool.filter(function (c) { return opts.indexOf(c) < 0; }));
          for (var i = 0; i < rest.length && opts.length < 3; i++) opts.push(rest[i]);
        }
        if (opts.length < 3) {                       /* 极端兜底：补任意卡 */
          var any = KG.pick(KG.pool(), 3);
          for (var j = 0; j < any.length && opts.length < 3; j++) if (opts.indexOf(any[j]) < 0) opts.push(any[j]);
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
        var fs = curFactions();
        if (fs.indexOf(c.faction) < 0) {
          say('只能使用所选的两个阵营（' + fs.map(function (f) { return KG.FACTION[f] || f; }).join(' + ') + '）', 'bad');
          return;
        }
        deck.push(c);
        counts[c.faction] = (counts[c.faction] || 0) + 1;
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

      function restart() {
        deck = []; counts = {}; over = false;
        render(); offer();
        say('已按「' + (KG.FACTION[mainSel.value] || mainSel.value) + ' + ' + (KG.FACTION[allySel.value] || allySel.value) + '」重新选卡。');
      }

      mainSel.addEventListener('change', restart);
      allySel.addEventListener('change', restart);
      st.querySelector('#aStart').addEventListener('click', restart);

      st.querySelector('#aCopy').addEventListener('click', function () {
        var cc = {};
        deck.forEach(function (c) { cc[c.id] = (cc[c.id] || 0) + 1; });
        var payload = { v: 1, n: '竞技场卡组', m: mainSel.value, a: allySel.value, c: Object.entries(cc) };
        var code = 'KARDS1.' + btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
        var ta = document.createElement('textarea');
        ta.value = code; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); say('卡组代码已复制，可到「卡组构筑器」导入', 'good'); }
        catch (e) { say('复制失败，请手动选取下方代码', 'bad'); }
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
      say('先选好主国与盟军，再开始三选一，选满 40 张。');
    }
  };
})();
