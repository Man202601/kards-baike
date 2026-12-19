(function(){
const F = { Germany:'德国', Soviet:'苏联', USA:'美国', Britain:'英国', Japan:'日本', France:'法国',
  Italy:'意大利', Poland:'波兰', Finland:'芬兰', Anzac:'澳新军团', Neutral:'中立' };
const CT = { Unit:'单位', Order:'指令', Countermeasure:'反制', Counter:'反制', Headquarters:'总部' };
const UT = { Infantry:'步兵', Fighter:'战斗机', Tank:'坦克', Bomber:'轰炸机', Artillery:'炮兵' };
const RA = { Standard:'普通', Limited:'限定', Special:'特殊', Elite:'精英' };
const CS = { Base:'基础', Basic:'基础', Allegiance:'忠诚', Expansion2019:'忠诚', TheatersOfWar:'战区',
  Campaign2020:'战区', Breakthrough:'突破', Legions:'军团', WorldAtWar:'世纪大战', BrothersInArms:'战友',
  WinterWar:'冬季战争', CovertOps:'秘密行动', CurrentExpansion:'秘密行动', BloodAndIron:'血与铁',
  NavalWarfare:'海战', Homefront:'国土阵线', OceaniaStorm:'澳新风暴', CallToArms:'战火号召',
  OnlySpawnable:'衍生牌', Special:'老兵' };
const KW = { alpine:'山地', ambush:'伏击', blitz:'闪击', bond:'协力', covert:'隐蔽', deployment:'部署',
  destruction:'亡计', fury:'奋战', guard:'守护', mobilize:'动员', pincer:'钳击', salvage:'收缴',
  shock:'冲击', smokescreen:'烟幕' };
const tr = (m, v) => (m && m[v]) || v || '';
const kwc = s => String(s || '').split(/[;,，]/).map(x => tr(KW, x.trim())).filter(Boolean).join('、');

const QWORDS = ['什么','哪些','有什么','是','的','吗','呢','请','问','一下','关于','介绍','解释',
  '意思','怎么','如何','多少','列举','列出','所有','给我','告诉','我想','知道','卡牌','卡片',
  'kards','游戏','里','有','和','与','或','及','怎样','啥','呗','啊','嘛','？','?'];

function cleanLine(s) {
  let x = String(s || '');
  x = x.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
       .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
       .replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  x = x.replace(/<[^>]+>/g, '').replace(/={2,}/g, '').replace(/\[\[|\]\]/g, '');
  return x.replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}
function paras(text) {
  return String(text || '').split(/\n+/).map(cleanLine).filter(x => x && x.length > 8);
}
function brief(text, n = 260) {
  const p = paras(text).join(' ');
  return p.slice(0, n) + (p.length > n ? '…' : '');
}
function terms(q) {
  const raw = String(q).toLowerCase().replace(/[，。？！、,.?!：:；;「」《》""''\s]+/g, ' ');
  return raw.split(/\s+/).filter(x => x.length > 1 && !QWORDS.includes(x));
}
function overlap(q, text) {
  const t = String(text || '').toLowerCase();
  const ts = terms(q);
  let s = 0;
  for (const w of ts) if (t.includes(w)) s += w.length * 2;
  return s;
}
function cardLine(c) {
  const bits = [tr(F, c.faction), tr(CT, c.type)];
  if (c.unit) bits.push(tr(UT, c.unit));
  if (c.cost) bits.push(c.cost + ' 费');
  if (c.attack || c.defense) bits.push(c.attack + '/' + c.defense);
  return '· ' + c.name + '（' + bits.join(' · ') + '）' + (c.desc ? '：' + cleanLine(c.desc).slice(0, 90) : '');
}
function cardFull(c) {
  const L = [];
  L.push(c.name + (c.en ? '（' + c.en + '）' : ''));
  L.push('阵营：' + (tr(F, c.faction) || '—') + '　类型：' + [tr(CT, c.type), tr(UT, c.unit)].filter(Boolean).join('/') || '—');
  L.push('稀有度：' + (tr(RA, c.rarity) || '—') + '　套装：' + (tr(CS, c.set) || '—'));
  const num = [];
  if (c.cost) num.push('指挥点 ' + c.cost);
  if (c.attack || c.defense) num.push('攻击/防御 ' + (c.attack || '—') + '/' + (c.defense || '—'));
  if (c.range) num.push('射程 ' + c.range);
  if (num.length) L.push(num.join('　'));
  if (c.keywords) L.push('关键词：' + kwc(c.keywords));
  if (c.desc) L.push('效果：' + cleanLine(c.desc));
  return L.join('\n');
}

function localAnswer(q) {
  const ql = String(q).toLowerCase();
  const isWhat = /什么|是什么|什么意思|解释|含义|介绍|定义/.test(q);
  const isList = /哪些|有哪些|列出|列举|所有|全部|都有|推荐/.test(q);
  const exactTitle = KB.filter(k => k.type === 'article' && ql.includes(k.title.toLowerCase()));
  const exactCard = CARDS.filter(c => c.name.length > 1 && ql.includes(c.name.toLowerCase()));

  if (isWhat && exactTitle.length) {
    const k = exactTitle.sort((a, b) => b.title.length - a.title.length)[0];
    return '根据 Kards Wiki「' + k.title + '」条目：\n\n' + brief(k.text, 700) +
      '\n\n（资料来源：kards.miraheze.org/wiki/' + k.title + '）';
  }

  if (isWhat) {
    const core = String(q).replace(/什么是|是什么|什么意思|解释|含义|介绍|定义|请问|的|？|\?|吗|呢/g, '').trim();
    if (core.length > 1) {
      const found = [];
      for (const k of KB) {
        if (k.type !== 'article') continue;
        for (const p of paras(k.text)) {
          if (p.toLowerCase().includes(core.toLowerCase()) && p.length < 600) found.push([k.title, p]);
          if (found.length >= 4) break;
        }
        if (found.length >= 4) break;
      }
      if (found.length) {
        return '关于「' + core + '」，Kards Wiki 资料中的说明：\n\n' +
          found.map(([t, p]) => '【' + t + '】' + p.slice(0, 320)).join('\n\n') +
          '\n\n（资料来源：kards.miraheze.org）';
      }
    }
  }

  if (exactCard.length && !isList) {
    const c = exactCard.sort((a, b) => b.name.length - a.name.length)[0];
    return '找到卡牌「' + c.name + '」：\n\n' + cardFull(c) +
      '\n\n（资料来源：kards.miraheze.org/wiki/' + c.title + '；可在上方搜索框输入名称查看卡图）';
  }

  const factions = Object.entries(F).filter(([en, cn]) => ql.includes(cn)).map(([en]) => en);
  const types = Object.entries(CT).filter(([en, cn]) => ql.includes(cn)).map(([en]) => en);
  const units = Object.entries(UT).filter(([en, cn]) => ql.includes(cn)).map(([en]) => en);
  let pool = CARDS;
  if (factions.length) pool = pool.filter(c => factions.includes(c.faction));
  if (types.length) pool = pool.filter(c => types.includes(c.type));
  if (units.length) pool = pool.filter(c => units.includes(c.unit));
  const wordHits = [];
  for (const [en, cn] of Object.entries(KW)) if (ql.includes(cn)) wordHits.push(en);
  const freeWords = terms(q).filter(w => !Object.values(F).concat(Object.values(CT), Object.values(UT)).some(cn => cn.includes(w)));
  if (wordHits.length || freeWords.length) {
    const f = pool.filter(c => {
      const hay = (c.name + ' ' + c.desc + ' ' + c.keywords + ' ' + kwc(c.keywords)).toLowerCase();
      return wordHits.some(w => (c.keywords || '').toLowerCase().includes(w)) || freeWords.some(w => hay.includes(w));
    });
    if (f.length) pool = f;
  }
  if (isList && (factions.length || types.length || units.length || wordHits.length || freeWords.length) && pool.length < CARDS.length) {
    return '从 1678 张卡牌中筛选，共 ' + pool.length + ' 张符合条件：\n\n' +
      pool.slice(0, 25).map(cardLine).join('\n') +
      (pool.length > 25 ? '\n· …另有 ' + (pool.length - 25) + ' 张，可用上方筛选器查看全部' : '');
  }

  const ranked = KB.map(k => [overlap(q, k.title) * 4 + overlap(q, k.text.slice(0, 1200)) + (ql.includes(k.title.toLowerCase()) ? 60 : 0), k])
    .filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, 4);
  if (ranked.length) {
    return '根据 Kards Wiki 资料，找到以下最相关内容：\n\n' +
      ranked.map(([s, k]) => '【' + k.title + '】\n' + brief(k.text, 220)).join('\n\n') +
      '\n\n（可换个更具体的问法，或在上方搜索框按卡牌名查询）';
  }
  return '资料里没有找到与「' + q + '」相关的内容。可以试试：\n· 「什么是闪击」\n· 「德国有哪些坦克」\n· 直接输入卡牌名，如「T-34 1942」';
}

window.localAnswer = localAnswer;
})();
