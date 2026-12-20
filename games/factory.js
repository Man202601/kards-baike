/* games/factory.js — 军工厂（增量 + 前线防守）
   玩法循环：
     军工厂（升级 → 产钢更快） → 钢铁 → 升级步兵营（步兵更强）→ 造步兵 → 步兵上前线杀敌
     敌人一波比一波多、越来越强；前线被打穿就会打到总部血量。
     军工厂负责"滚雪球"的节奏，前线战斗负责把产出花掉。
     支持离线收益、本地存档、重组（换永久荣誉）。 */
(function () {
  'use strict';
  var KG = window.KG;
  var G = window.KG_GAMES = window.KG_GAMES || {};
  var SAVE_KEY = 'kards_factory_v2';

  var HQ_HP = 40, SLOTS = 5, WAVE_GAP = 22, MAX_F = 60, MAX_B = 40, CLICK_CD = 150;

  /* 产速等小数值保留两位小数，避免 1.875/s 被显示成 1/s */
  function fmtRate(n) {
    if (n < 100) return (Math.round(n * 100) / 100).toString();
    return fmt(n);
  }

  function fmt(n) {
    n = Math.floor(n);
    if (n < 10000) return n.toString();
    if (n < 100000000) return (n / 10000).toFixed(n < 100000 ? 2 : 1) + ' 万';
    var u = ['亿', '兆', '京'], i = 0, v = n / 100000000;
    while (v >= 10000 && i < u.length - 1) { v /= 10000; i++; }
    return (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : Math.floor(v)) + ' ' + u[i];
  }

  /* 军工厂：等级 → 产钢速度；升级成本随等级指数上升 */
  function fRate(F, honor) { return (1.5 * Math.pow(1.25, F)) * (1 + honor * 0.02); }
  function fCost(F) { return Math.floor(25 * Math.pow(1.75, F)); }
  /* 步兵营：等级 → 步兵攻防；升级成本同样指数上升 */
  function bCost(B) { return Math.floor(20 * Math.pow(1.62, B)); }
  function unitCost(B) { return Math.floor(8 * Math.pow(1.30, B)); }
  function uAtk(B, honor) { return (2 + B) * (1 + honor * 0.05); }
  function uDef(B) { return Math.floor(B / 2); }
  function uHp(B) { return 18 + 8 * B; }
  /* 敌人：波次越高越多、越强 */
  function waveCount(w) { return Math.min(SLOTS, 1 + Math.floor(w / 3)); }
  function eAtk(w) { return 1 + w * 0.8; }
  function eDef(w) { return Math.floor(w / 4); }
  function eHp(w) { return 6 + 3 * w; }

  G.factory = {
    help: '玩法：这是以 KARDS 为背景的<b>增量 + 前线防守</b>游戏。' +
      '<b>军工厂</b>自动产钢（升级越快，产钢越快）；用钢<b>升级军工厂</b>提升产量、' +
      '<b>升级步兵营</b>提升步兵的攻防，再<b>造步兵</b>送上前线。' +
      '步兵会自动与敌人交战：伤害 = 攻 − 防，打不过就升级步兵营。' +
      '敌人一波比一波<b>多、越来越强</b>；前线被打穿，敌人会打到总部（30 点血）。' +
      '撑过更多波次得分越高；实在卡住时可以<b>重组</b>（清空进度换永久荣誉：每点 +2% 产钢、+5% 步兵攻击）。' +
      '进度自动保存，离开页面回来可领取<b>离线收益</b>（最多 8 小时）。',
    start: function (st, hud, say) {
      var S = load();
      var mine = [], foes = [], waveT = 0, wave = 0, kills = 0, over = false, siege = 0;

      function load() {
        try {
          var raw = localStorage.getItem(SAVE_KEY);
          if (raw) {
            var o = JSON.parse(raw);
            if (o && o.v === 2) {
              o.steel = o.steel || 0; o.total = o.total || 0;
              o.F = o.F || 1; o.B = o.B || 1; o.honor = o.honor || 0;
              o.best = o.best || 0; o.hp = (o.hp === undefined ? HQ_HP : o.hp);
              o.ts = Date.now();
              return o;
            }
          }
        } catch (e) { }
        return { v: 2, steel: 30, total: 0, F: 1, B: 1, honor: 0, best: 0, hp: HQ_HP, ts: Date.now() };
      }
      function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { } }

      /* 卡图：步兵营用步兵卡，敌人用坦克/火炮卡做红色调 */
      var artInf = null, artFoe = null;
      KG.pool().forEach(function (c) {
        if (!artInf && c.unit === 'Infantry' && c.img) artInf = c;
        if (!artFoe && (c.unit === 'Tank' || c.unit === 'Artillery') && c.img) artFoe = c;
      });

      st.innerHTML =
        '<div class="fc-top">' +
        '<div class="fc-res"><span>钢材</span><b id="fSteel">0</b></div>' +
        '<div class="fc-res"><span>产速</span><b id="fRate">0</b></div>' +
        '<div class="fc-res"><span>总部血量</span><b id="fHp">30</b></div>' +
        '<div class="fc-res"><span>波次</span><b id="fWave">0</b></div>' +
        '<div class="fc-res"><span>击杀</span><b id="fKill">0</b></div>' +
        '<div class="fc-res"><span>最高波次</span><b id="fBest">0</b></div>' +
        '</div>' +
        '<div class="fc-wrap">' +
        '<div class="fc-left">' +
        '<div class="fc-card"><div class="fc-card-h">军工厂 Lv.<b id="fFLv">1</b></div>' +
        '<div class="fc-card-s" id="fFInfo">产钢 0/秒</div>' +
        '<button class="fc-buy" id="fFUp">升级</button></div>' +
        '<div class="fc-card"><div class="fc-card-h">步兵营 Lv.<b id="fBLv">1</b></div>' +
        '<div class="fc-card-s" id="fBInfo">步兵 攻0 防0</div>' +
        '<button class="fc-buy" id="fBUp">升级</button></div>' +
        '<button class="fc-press" id="fPress"><span>造步兵</span><small id="fUCost">花费 12 钢</small></button>' +
        '<button class="ghost" id="fManual">手动产钢</button>' +
        '<button class="ghost" id="fPrestige">重组</button>' +
        '<div class="fc-next" id="fNext"></div>' +
        '</div>' +
        '<div class="fc-battle">' +
        '<div class="fc-lane"><div class="fc-lane-l">我方前线</div><div class="fc-slots" id="fMine"></div></div>' +
        '<div class="fc-lane foe"><div class="fc-lane-l">敌方</div><div class="fc-slots" id="fFoes"></div></div>' +
        '<div class="fc-log" id="fLog"></div>' +
        '</div>' +
        '</div>';

      var log = [];
      function L(txt, cls) {
        log.unshift('<div class="' + (cls || '') + '">' + txt + '</div>');
        if (log.length > 40) log.pop();
        st.querySelector('#fLog').innerHTML = log.join('');
      }

      function unitEl(u, foe) {
        var el = document.createElement('div');
        el.className = 'kcard small fl-unit fc-u' + (foe ? ' foe' : '');
        if (u.art) {
          var im = document.createElement('img');
          im.src = u.art; im.alt = ''; im.loading = 'eager';
          el.appendChild(im);
        }
        var hp = document.createElement('span');
        hp.className = 'hpbadge';
        hp.textContent = Math.max(0, Math.ceil(u.hp)) + '　' + (u.atk | 0) + '-' + (u.def | 0);
        el.appendChild(hp);
        return el;
      }

      function draw() {
        st.querySelector('#fSteel').textContent = fmt(S.steel);
        st.querySelector('#fRate').textContent = fmtRate(fRate(S.F, S.honor)) + '/s';
        st.querySelector('#fHp').textContent = Math.max(0, Math.round(S.hp));
        st.querySelector('#fWave').textContent = wave;
        st.querySelector('#fKill').textContent = kills;
        st.querySelector('#fBest').textContent = S.best;
        st.querySelector('#fFLv').textContent = S.F;
        st.querySelector('#fBLv').textContent = S.B;
        st.querySelector('#fFInfo').textContent = '产钢 ' + fmtRate(fRate(S.F, S.honor)) + '/秒';
        st.querySelector('#fBInfo').textContent = '步兵 攻' + (uAtk(S.B, S.honor)).toFixed(1) + ' 防' + uDef(S.B);
        st.querySelector('#fUCost').textContent = '花费 ' + fmt(unitCost(S.B)) + ' 钢';
        var bUp = st.querySelector('#fBUp'), fUp = st.querySelector('#fFUp');
        bUp.textContent = '升级 ' + fmt(bCost(S.B));
        bUp.disabled = S.steel < bCost(S.B) || S.B >= MAX_B;
        fUp.textContent = '升级 ' + fmt(fCost(S.F));
        fUp.disabled = S.steel < fCost(S.F) || S.F >= MAX_F;
        st.querySelector('#fPress').disabled = S.steel < unitCost(S.B) || mine.length >= SLOTS;
        var mineEl = st.querySelector('#fMine'), foeEl = st.querySelector('#fFoes');
        mineEl.innerHTML = ''; foeEl.innerHTML = '';
        mine.forEach(function (u) { mineEl.appendChild(unitEl(u, false)); });
        foes.forEach(function (u) { foeEl.appendChild(unitEl(u, true)); });
        var i;
        for (i = mine.length; i < SLOTS; i++) {
          var e = document.createElement('div'); e.className = 'fc-empty'; e.textContent = '空位';
          mineEl.appendChild(e);
        }
        for (i = foes.length; i < SLOTS; i++) {
          var e2 = document.createElement('div'); e2.className = 'fc-empty foe'; e2.textContent = '—';
          foeEl.appendChild(e2);
        }
        var nextWave = Math.max(0, Math.ceil(WAVE_GAP - waveT));
        st.querySelector('#fNext').innerHTML = over
          ? '<b style="color:#e08a6a">防线被突破</b>　最高波次 ' + S.best
          : '下一波敌人：<b>' + nextWave + '</b> 秒后　·　产钢 <b>' + fmtRate(fRate(S.F, S.honor)) + '/秒</b>';
        hud().innerHTML = '钢材 <b>' + fmt(S.steel) + '</b>　波次 <b>' + wave + '</b>　总部 <b>' + Math.max(0, Math.round(S.hp)) + '</b>';
      }

      function makeUnit() {
        if (mine.length >= SLOTS) { say('前线已满（' + SLOTS + ' 人）', 'bad'); return; }
        var c = unitCost(S.B);
        if (S.steel < c) { say('钢材不足（需要 ' + fmt(c) + '）', 'bad'); return; }
        S.steel -= c;
        mine.push({
          atk: uAtk(S.B, S.honor), def: uDef(S.B), hp: uHp(S.B), maxHp: uHp(S.B),
          art: artInf ? artInf.img : ''
        });
        draw();
      }

      function spawnWave() {
        wave++;
        var n = waveCount(wave);
        for (var i = 0; i < n && foes.length < SLOTS; i++) {
          foes.push({
            atk: eAtk(wave), def: eDef(wave), hp: eHp(wave), maxHp: eHp(wave),
            art: artFoe ? artFoe.img : ''
          });
        }
        L('第 ' + wave + ' 波来袭：' + n + ' 名敌人', 'foe');
        if (wave > S.best) { S.best = wave; save(); }
      }

      function combat() {
        var i, n = Math.min(mine.length, foes.length);
        for (i = 0; i < n; i++) {
          foes[i].hp -= Math.max(1, mine[i].atk - foes[i].def);
          mine[i].hp -= Math.max(1, foes[i].atk - mine[i].def);
        }
        var diedFoes = foes.filter(function (u) { return u.hp <= 0; }).length;
        var diedMine = mine.filter(function (u) { return u.hp <= 0; }).length;
        foes = foes.filter(function (u) { return u.hp > 0; });
        mine = mine.filter(function (u) { return u.hp > 0; });
        if (diedFoes) { kills += diedFoes; L('我方击毁 ' + diedFoes + ' 名敌人', 'hi'); }
        if (diedMine) L('我方阵亡 ' + diedMine + ' 名步兵', 'foe');
        /* 前线被突破：敌人围攻总部（每 3 秒结算一次伤害） */
        if (!mine.length && foes.length) {
          siege++;
          if (siege < 3) return;
          siege = 0;
          var d = Math.max(1, Math.round(foes[0].atk));
          S.hp -= d;
          L('敌人突破前线，总部 -' + d + '（剩 ' + Math.max(0, Math.round(S.hp)) + '）', 'foe');
          if (S.hp <= 0) {
            over = true;
            S.hp = 0;
            if (wave > S.best) S.best = wave;
            save();
            say('防线崩溃！坚持到第 ' + wave + ' 波，最高记录 ' + S.best + ' 波。', 'bad');
          }
        }
      }

      st.querySelector('#fPress').addEventListener('click', makeUnit);
      st.querySelector('#fFUp').addEventListener('click', function () {
        var c = fCost(S.F);
        if (S.F >= MAX_F) { say('军工厂已满级', 'bad'); return; }
        if (S.steel < c) { say('钢材不足（需要 ' + fmt(c) + '）', 'bad'); return; }
        S.steel -= c; S.F++;
        save(); draw();
        say('军工厂升级到 Lv.' + S.F + '，产钢更快了');
      });
      st.querySelector('#fBUp').addEventListener('click', function () {
        var c = bCost(S.B);
        if (S.B >= MAX_B) { say('步兵营已满级', 'bad'); return; }
        if (S.steel < c) { say('钢材不足（需要 ' + fmt(c) + '）', 'bad'); return; }
        S.steel -= c; S.B++;
        save(); draw();
        say('步兵营升级到 Lv.' + S.B + '，新造的步兵更强了');
      });
      var lastManual = 0;
      st.querySelector('#fManual').addEventListener('click', function () {
        var now = Date.now();
        if (now - lastManual < CLICK_CD) return;
        lastManual = now;
        var g = Math.max(1, fRate(S.F, S.honor) * 0.3);
        S.steel += g; S.total += g;
        draw();
      });
      st.querySelector('#fPrestige').addEventListener('click', function () {
        if (wave < 10) { say('至少撑过 10 波才能重组', 'bad'); return; }
        var h = Math.floor(Math.sqrt(S.total / 100000));
        if (h < 1) { say('累计产量还不够重组', 'bad'); return; }
        S.honor += h;
        S.steel = 0; S.total = 0; S.F = 1; S.B = 1; S.hp = HQ_HP;
        wave = 0; waveT = 0; kills = 0; mine = []; foes = []; over = false;
        save(); draw();
        say('重组完成！获得 ' + h + ' 点荣誉（永久 +' + (h * 2) + '% 产钢、+' + (h * 5) + '% 步兵攻击）', 'good');
      });

      /* 离线收益：按当前产速结算，最多 8 小时 */
      var away = Math.floor((Date.now() - (S.ts || Date.now())) / 1000);
      if (away > 60) {
        var gain = Math.min(away, OFFLINE_CAP) * fRate(S.F, S.honor);
        if (gain > 0) {
          S.steel += gain; S.total += gain;
          say('欢迎回来！离线 ' + Math.floor(Math.min(away, OFFLINE_CAP) / 60) + ' 分钟，领取钢材 ' + fmt(gain), 'good');
        }
      }
      S.ts = Date.now(); save();
      draw();
      say('军工厂开工！先升级军工厂提速产钢，再造步兵上前线。');

      /* 主循环：每秒结算产出与战斗 */
      var tk = KG.setTimer(function () {
        if (!over) {
          var r = fRate(S.F, S.honor);
          S.steel += r; S.total += r;
          waveT++;
          if (waveT >= WAVE_GAP) { waveT = 0; spawnWave(); }
          combat();
        }
        S.ts = Date.now();
        if (Math.random() < 0.2) save();
        draw();
      }, 1000);
    }
  };
})();
