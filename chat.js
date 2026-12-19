const API_URL = 'https://api.siliconflow.cn/v1/chat/completions';
const MODEL = 'deepseek-ai/DeepSeek-V4-Flash';
const DEFAULT_KEY = 'pk-gtzekvwoarjaihsnaenbnhrfoysiwjwqkzhjhjyqasbvycxt';
let KB = [], CARDS = [], busy = false;

function fetchRetry(url, tries = 3) {
  // 与 app.js loadJson 一致：超时强制中断（响应体卡住时 fetch 会永久挂起，必须 abort 重试）
  const go = n => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000);
    return fetch(url, { cache: 'no-cache', signal: ctrl.signal }).then(r => {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).catch(e => {
      if (n < tries) return new Promise(res => setTimeout(() => res(go(n + 1)), 600 * n));
      throw e;
    }).finally(() => clearTimeout(timer));
  };
  return go(1);
}
fetchRetry('knowledge.json?v=3').then(d => { KB = d; }).catch(() => {});
/* 卡牌知识同源缓存：网络劣化时先用 localStorage 里的数据，保证 AI 问答不缺卡牌知识 */
try{
  const c=JSON.parse(localStorage.getItem('kards_cards_cache_v3')||'null');
  if(Array.isArray(c)&&c.length>0)CARDS=c;
}catch(e){}
fetchRetry('cards.json?v=3').then(d => {
  CARDS = d;
  try{localStorage.setItem('kards_cards_cache_v3', JSON.stringify(d));}catch(e){}
}).catch(() => {});

window.getApiKey = function () { return localStorage.getItem('sf_key') || DEFAULT_KEY; };

function score(text, q) {
  const t = text.toLowerCase();
  const clean = q.toLowerCase().replace(/[，。？！、,.?!：:；;「」《》""''\s]/g, '')
    .replace(/什么是|是什么|什么意思|请解释|介绍一下|有哪些|列出|告诉我|关于|请问|的|吗|呢/g, '');
  const words = new Set();
  if (clean.length > 1) words.add(clean);
  const han = clean.replace(/[^\u4e00-\u9fa5]/g, '');
  for (let n = 2; n <= 4; n++) {
    for (let i = 0; i + n <= han.length; i++) words.add(han.slice(i, i + n));
  }
  let s = 0;
  for (const w of words) if (t.includes(w)) s += w.length * 2;
  return s;
}

function retrieve(q, n = 14) {
  const pairs = [];
  for (const k of KB) {
    const s = score(k.title + ' ' + k.text.slice(0, 3000), q) + (k.title.includes(q) ? 30 : 0);
    if (s > 0) pairs.push([s, k]);
  }
  pairs.sort((a, b) => b[0] - a[0]);
  const out = pairs.slice(0, n).map(p => `【${p[1].title}】${window.richPlain(p[1].text.slice(0, 900))}`);
  const hits = CARDS.filter(c => q.length > 1 && (c.name.includes(q) || c.desc.includes(q) || c.en.toLowerCase().includes(q.toLowerCase()))).slice(0, 8);
  for (const c of hits) out.push(`【卡牌·${c.name}】阵营:${c.faction} 类型:${c.type} 费用:${c.cost} 攻防:${c.attack}/${c.defense} 效果:${window.richPlain(c.desc)}`);
  return out.join('\n\n');
}

function addMsg(text, who) {
  const d = document.createElement('div');
  d.className = 'msg ' + who;
  d.innerHTML = window.richText(text);
  document.getElementById('msgs').appendChild(d);
  document.getElementById('msgs').scrollTop = 1e9;
  return d;
}

async function ask() {
  if (busy) return;
  const input = document.getElementById('aiq');
  const q = input.value.trim();
  if (!q) return;
  input.value = '';
  busy = true;
  addMsg(q, 'user');
  const wait = addMsg('正在联网检索 Kards Wiki 并思考…', 'bot');
  const live = window.webSearch ? await window.webSearch(q) : '';
  const context = retrieve(q);
  let local = window.localAnswer ? window.localAnswer(q) : '';
  if (local.startsWith('资料里没有找到')) local = '';
  const system = [
    '你是 Kards（二战卡牌游戏）中文百科助手。用中文、简洁回答，并遵守以下规则：',
    '',
    '【一、资料优先级】',
    '资料优先级由高到低：①下方【实时联网检索】（本次提问时从 Kards Wiki 实时抓取，含更新日期，为最新资料）→ ②【资料库】→ ③【检索结果】。有记载时以最高优先级的资料为准回答，并标注相应来源。',
    '实时联网检索里的日期代表该页面最后更新时间，请据此判断时效性；若你自身知识与资料冲突，一律以资料为准，并简要指出差异。',
    '',
    '【二、资料库没有时允许补充，但必须辨真伪】',
    '资料库查不到时，可以用你已有的知识回答，但必须做到：',
    '1. 开头明确写「⚠️ 资料库未收录，以下为 AI 知识推断，请核对」，不得假装是资料库内容；',
    '2. 区分「较有把握的常识」与「不确定的推测」，不确定的地方直说不确定；',
    '3. 严禁把具体数字、年份、日期、卡牌数值、费用、攻防、版本内容、官方公告原文当作确定事实输出；若必须提及，须同时注明「该数字无法核实」，不得臆造；',
    '4. 结尾给出核实建议与方向：1939 Games 官方公告 / Kards Wiki / 玩家社区，并提醒网上信息真假混杂，需交叉验证；',
    '5. 如果连你也没有可靠把握，直接说明「无法给出可靠回答」，不要硬凑。',
    '',
    '【实时联网检索 · 最新】',
    live || '（本次联网检索无结果，请使用下方本地资料）',
    '',
    '【资料库】',
    context || '（本次未检索到相关资料）',
    '',
    '【检索结果】',
    local || '（无）'
  ].join('\n');
  try {
    const r = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + window.getApiKey() },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: 'system', content: system }, { role: 'user', content: q }],
        max_tokens: 900,
        temperature: 0.3
      })
    });
    const d = await r.json();
    let ans = d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content;
    if (!ans) ans = '调用失败：' + JSON.stringify(d).slice(0, 300);
    wait.innerHTML = window.richText(ans);
    if (ans.includes('⚠️')) wait.classList.add('unverified');
    else if (ans.includes('来源：Kards Wiki 资料库')) wait.classList.add('verified');
  } catch (e) {
    wait.innerHTML = window.richText('AI 调用失败，已改用本地知识库检索：\n\n' + local);
  }
  busy = false;
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('aisend').onclick = ask;
  document.getElementById('aiq').addEventListener('keydown', e => { if (e.key === 'Enter') ask(); });
});
