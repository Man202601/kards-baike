/* games/frontline.js — 前线对决 Frontline Duel
   还原 KARDS 核心机制：指挥点槽、三条战线、前线争夺、溢出伤害、直扑总部 */
(function () {
  'use strict';
  var KG = window.KG;
  var G = window.KG_GAMES = window.KG_GAMES || {};

  var HQ_HP = 30, MAX_SLOTS = 8, HAND_MAX = 9, SUPPORT_SLOTS = 4, FRONT_SLOTS = 3;

  G.frontline = {
    help: '规则：还原 KARDS 的<b>前线</b>机制。' +
      '你与 AI 各有 30 点血量的<b>总部</b>、两条支援线和一条前线。每回合获得<b>指挥点槽</b>（最多 8），' +
      '指挥点 = 槽数。行动：<b>出牌</b>（手牌 → 你的支援线/前线空位，费用即指挥点）、' +
      '<b>前进</b>（支援线单位 → 前线，花 1 点）、<b>攻击</b>（前线单位打敌方前线单位，' +
      '伤害 = 攻 − 防，溢出伤害打到总部；敌方前线为空则直击总部）。' +
      '每回合抽 1 张牌，牌库抽空后每次抽牌对自己的总部造成递增疲劳伤害。摧毁敌方总部即获胜。',
    start: function (st, hud, say) {
      var units = KG.pool().filter(function (c) { return c.type === 'Unit'; });
      var P = {
        hq: HQ_HP, slots: 1, kredits: 1, deck: KG.shuffle(KG.pick(units, 34)),
        hand: [], support: [[], []], front: [], fatigue: 0, sel: null, selType: ''
      };
      var A = {
        hq: HQ_HP, slots: 1, kredits: 1, deck: KG.shuffle(KG.pick(units, 34)),
        hand: [], support: [[], []], front: [], fatigue: 0
      };
      var myTurn = true, over = false, log = [];

      st.innerHTML =
        '<div class="fl-wrap">' +
        '<div class="fl-row foe"><div class="fl-label">敌方总部</div><div class="fl-hq"><span class="hq-hp" id="aHq">30</span></div><div class="fl-slots" id="aHand"></div></div>' +
        '<div class="fl-row foe"><div class="fl-label">敌方支援</div><div class="fl-slots" id="aSup"></div></div>' +
        '<div class="fl-row front"><div class="fl-label">前线</div><div class="fl-slots" id="pFront"></div><div class="fl-div"></div><div class="fl-slots" id="aFront"></div></div>' +
        '<div class="fl-row mine"><div class="fl-label">我方支援</div><div class="fl-slots" id="pSup"></div></div>' +
        '<div class="fl-row mine"><div class="fl-label">我方总部</div><div class="fl-hq"><span class="hq-hp" id="pHq">30</span></div><div class="fl-slots" id="pHand"></div></div>' +
        '</div>' +
        '<div class="fl-actions" id="pActs"></div>' +
        '<div class="fl-log" id="pLog"></div>';

      var els = {
        aHq: st.querySelector('#aHq'), pHq: st.querySelector('#pHq'),
        aHand: st.querySelector('#aHand'), pHand: st.querySelector('#pHand'),
        aSup: st.querySelector('#aSup'), pSup: st.querySelector('#pSup'),
        aFront: st.querySelector('#aFront'), pFront: st.querySelector('#pFront'),
        acts: st.querySelector('#pActs'), log: st.querySelector('#pLog')
      };

      function L(txt, cls) {
        log.unshift('<div class="' + (cls || '') + '">' + txt + '</div>');
        if (log.length > 60) log.pop();
        els.log.innerHTML = log.join('');
      }
      function drawCard(side) {
        if (!side.deck.length) {
          side.fatigue++;
          side.hq -= side.fatigue;
          L((side === P ? '我方' : '敌方') + '牌库耗尽，疲劳伤害 ' + side.fatigue + '（总部 -' + side.fatigue + '）', 'foe');
          return null;
        }
        if (side.hand.length >= HAND_MAX) { L((side === P ? '我方' : '敌方') + '手牌已满，弃掉一张', ''); side.hand.shift(); }
        var c = side.deck.shift();
        side.hand.push(c);
        return c;
      }
      function dmg(side, n, from) {
        side.hq -= n;
        L((from || '') + '对' + (side === P ? '我方' : '敌方') + '总部造成 ' + n + ' 点伤害', side === P ? 'foe' : 'hi');
      }
      function checkEnd() {
        if (A.hq <= 0) { over = true; say('敌方总部被摧毁，你赢了！', 'good'); return true; }
        if (P.hq <= 0) { over = true; say('我方总部陷落，防线崩溃……', 'bad'); return true; }
        return false;
      }

      function unitEl(c, side, idx, where) {
        var el = KG.cardEl(c, { playable: true, small: true });
        el.classList.add('fl-unit');
        var hp = document.createElement('span');
        hp.className = 'hpbadge'; hp.textContent = (KG.atk(c) || 0) + '/' + (KG.def(c) || 0);
        el.appendChild(hp);
        if (side === 'me') {
          el.addEventListener('click', function () {
            if (!myTurn || over) return;
            P.sel = { c: c, idx: idx, where: where };
            P.selType = where;
            draw();
          });
        }
        return el;
      }

      function draw() {
        els.aHq.textContent = Math.max(0, A.hq);
        els.pHq.textContent = Math.max(0, P.hq);
        els.aHq.className = 'hq-hp' + (A.hq <= 10 ? ' low' : '');
        els.pHq.className = 'hq-hp' + (P.hq <= 10 ? ' low' : '');
        els.aHand.innerHTML = '';
        els.pHand.innerHTML = '';
        A.hand.forEach(function (c) { els.aHand.appendChild(unitEl(c, 'ai', 0, 'hand')); });
        P.hand.forEach(function (c) { els.pHand.appendChild(unitEl(c, 'me', 0, 'hand')); });
        els.aSup.innerHTML = ''; els.pSup.innerHTML = '';
        [0, 1].forEach(function (i) {
          A.support[i].forEach(function (c, j) { els.aSup.appendChild(unitEl(c, 'ai', j, 'sup')); });
          P.support[i].forEach(function (c, j) { els.pSup.appendChild(unitEl(c, 'me', j, 'sup')); });
        });
        els.aFront.innerHTML = ''; els.pFront.innerHTML = '';
        A.front.forEach(function (c, j) { els.aFront.appendChild(unitEl(c, 'ai', j, 'front')); });
        P.front.forEach(function (c, j) { els.pFront.appendChild(unitEl(c, 'me', j, 'front')); });

        /* 行动按钮 */
        els.acts.innerHTML = '';
        function act(label, fn, cls) {
          var b = document.createElement('button');
          b.className = cls || 'ghost'; b.textContent = label;
          b.onclick = fn; els.acts.appendChild(b);
        }
        if (myTurn && !over) {
          if (P.sel && P.selType === 'hand') {
            var c = P.sel.c;
            var canFront = P.front.length < FRONT_SLOTS;
            act('出牌到支援线 1', function () { play(c, 0); });
            act('出牌到支援线 2', function () { play(c, 1); });
            if (canFront) act('直接上前线', function () { playFront(c); });
          }
          if (P.sel && P.selType === 'sup') {
            act('前进至前线（1 指挥点）', function () { advance(); });
          }
          if (P.sel && P.selType === 'front') {
            act('攻击敌方', function () { attack(); });
          }
          act('结束回合', function () { endTurn(); }, 'go');
        } else if (!over) {
          els.acts.innerHTML = '<span style="color:var(--ink-dim)">敌方行动中…</span>';
        }
        hud().innerHTML = '指挥点 <b>' + P.kredits + '</b>（槽 ' + P.slots + '）　手牌 <b>' + P.hand.length + '</b>　' +
          '总部 我 <b>' + Math.max(0, P.hq) + '</b> / 敌 <b>' + Math.max(0, A.hq) + '</b>';
      }

      function play(c, line) {
        if (P.kredits < KG.cost(c)) { say('指挥点不足（需要 ' + KG.cost(c) + ' 点）', 'bad'); return; }
        P.kredits -= KG.cost(c);
        P.hand.splice(P.hand.indexOf(c), 1);
        P.support[line].push(c);
        L('我方打出 ' + (c.name || c.title) + '（' + KG.cost(c) + ' 点）', 'hi');
        P.sel = null; P.selType = '';
        draw();
      }
      function playFront(c) {
        if (P.kredits < KG.cost(c)) { say('指挥点不足', 'bad'); return; }
        if (P.front.length >= FRONT_SLOTS) { say('前线已满', 'bad'); return; }
        P.kredits -= KG.cost(c);
        P.hand.splice(P.hand.indexOf(c), 1);
        P.front.push(c);
        L('我方 ' + (c.name || c.title) + ' 直接部署到前线', 'hi');
        P.sel = null; P.selType = '';
        draw();
      }
      function advance() {
        if (!P.sel || P.selType !== 'sup') return;
        if (P.kredits < 1) { say('指挥点不足（需 1 点前进）', 'bad'); return; }
        if (P.front.length >= FRONT_SLOTS) { say('前线已满', 'bad'); return; }
        var c = P.sel.c, line = P.sel.idx;
        var arr = P.support[line];
        arr.splice(arr.indexOf(c), 1);
        P.front.push(c);
        P.kredits -= 1;
        L('我方 ' + (c.name || c.title) + ' 推进到前线', 'hi');
        P.sel = null; P.selType = '';
        draw();
      }
      function attack() {
        if (!P.sel || P.selType !== 'front') return;
        var c = P.sel.c, a = KG.atk(c), d = KG.def(c);
        if (A.front.length) {
          var tgt = A.front[0], td = KG.def(tgt);
          var over = Math.max(0, a - td);
          A.front[0] = tgt;
          A.front[0].hp = (A.front[0].hp === undefined ? td : A.front[0].hp) - a;
          if (A.front[0].hp <= 0) {
            A.front.shift();
            if (over > 0) { A.hq -= over; L('溢出伤害 ' + over + ' 直击敌方总部！', 'hi'); }
            else L('我方 ' + (c.name || c.title) + ' 击毁敌方 ' + (tgt.name || tgt.title), 'hi');
          } else {
            L('我方 ' + (c.name || c.title) + ' 攻击敌方 ' + (tgt.name || tgt.title) + '（' + a + ' 伤害）', 'hi');
          }
        } else {
          A.hq -= a;
          L('我方 ' + (c.name || c.title) + ' 直击敌方总部（' + a + ' 点）', 'hi');
        }
        P.sel = null; P.selType = '';
        draw();
        checkEnd();
      }
      function endTurn() {
        myTurn = false; P.sel = null; P.selType = '';
        draw();
        setTimeout(aiTurn, 450);
      }
      function aiTurn() {
        if (over) return;
        A.slots = Math.min(MAX_SLOTS, A.slots + 1);
        A.kredits = A.slots;
        drawCard(A);
        /* AI：出最贵可负担的牌 → 单位上前线 → 攻击 */
        var guard = 0;
        while (guard++ < 12) {
          var best = null;
          A.hand.forEach(function (c) { if (KG.cost(c) <= A.kredits && (!best || KG.cost(c) > KG.cost(best))) best = c; });
          if (best) {
            A.kredits -= KG.cost(best);
            A.hand.splice(A.hand.indexOf(best), 1);
            if (A.front.length < FRONT_SLOTS && Math.random() < 0.35) A.front.push(best);
            else A.support[A.support[0].length < SUPPORT_SLOTS ? 0 : 1].push(best);
            L('敌方打出 ' + (best.name || best.title), 'foe');
            continue;
          }
          if (A.kredits >= 1 && A.front.length < FRONT_SLOTS) {
            var from = -1;
            for (var i = 0; i < 2; i++) if (A.support[i].length && from < 0) from = i;
            if (from >= 0) {
              var u = A.support[from].shift();
              A.front.push(u); A.kredits -= 1;
              L('敌方 ' + (u.name || u.title) + ' 推进到前线', 'foe');
              continue;
            }
          }
          break;
        }
        /* AI 攻击 */
        if (A.front.length) {
          var atk = KG.atk(A.front[0]);
          if (P.front.length) {
            var t = P.front[0];
            P.front[0].hp = (P.front[0].hp === undefined ? KG.def(t) : P.front[0].hp) - atk;
            if (P.front[0].hp <= 0) {
              P.front.shift();
              L('敌方 ' + (A.front[0] ? '' : '') + '击毁我方 ' + (t.name || t.title), 'foe');
            } else L('敌方 ' + (A.front[0].name || A.front[0].title) + ' 攻击我方 ' + (t.name || t.title), 'foe');
          } else {
            P.hq -= atk;
            L('敌方直击我方总部（' + atk + ' 点）', 'foe');
          }
        }
        draw();
        if (checkEnd()) return;
        /* 玩家新回合 */
        P.slots = Math.min(MAX_SLOTS, P.slots + 1);
        P.kredits = P.slots;
        drawCard(P);
        myTurn = true;
        draw();
        say('你的回合：指挥点 ' + P.kredits + '（槽 ' + P.slots + '）');
      }

      /* 开局 */
      drawCard(P); drawCard(P); drawCard(A); drawCard(A);
      L('战斗开始：摧毁敌方总部（30 点）', 'hi');
      say('你的回合！先点手牌，再点按钮出牌；点支援线单位可推进，点前线单位可攻击。');
      draw();
    }
  };
})();
