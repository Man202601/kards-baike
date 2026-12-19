const API_URL = 'https://api.siliconflow.cn/v1/chat/completions';
const MODEL = 'deepseek-ai/DeepSeek-V4-Flash';
let KB = [], CARDS = [], busy = false;

fetch('knowledge.json').then(r => r.json()).then(d => { KB = d; }).catch(() => {});
fetch('cards.json').then(r => r.json()).then(d => { CARDS = d; }).catch(() => {});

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
  for (const w of words) {
    if (t.includes(w)) s += w.length * 2;
  }
  return s;
}

function retrieve(q, n = 14) {
  const pairs = [];
  for (const k of KB) {
    const s = score(k.title + ' ' + k.text.slice(0, 3000), q) + (k.title.includes(q) ? 30 : 0);
    if (s > 0) pairs.push([s, k]);
  }
  pairs.sort((a, b) => b[0] - a[0]);
  const out = pairs.slice(0, n).map(p => `【${p[1].title}】${p[1].text.slice(0, 900)}`);
  const cardHits = CARDS.filter(c => q.length > 1 && (c.name.includes(q) || c.desc.includes(q) || c.en.toLowerCase().includes(q.toLowerCase()))).slice(0, 8);
  for (const c of cardHits) out.push(`【卡牌·${c.name}】阵营:${c.faction} 类型:${c.type} 费用:${c.cost} 攻防:${c.attack}/${c.defense} 效果:${c.desc}`);
  return out.join('\n\n');
}

function addMsg(text, who) {
  const d = document.createElement('div');
  d.className = 'msg ' + who;
  d.textContent = text;
  document.getElementById('msgs').appendChild(d);
  document.getElementById('msgs').scrollTop = 1e9;
  return d;
}

const DEFAULT_KEY = 'pk-gtzekvwoarjaihsnaenbnhrfoysiwjwqkzhjhjyqasbvycxt';
function getKey() { return localStorage.getItem('sf_key') || DEFAULT_KEY; }

async function ask() {
  if (busy) return;
  const key = getKey();
  const input = document.getElementById('aiq');
  const q = input.value.trim();
  if (!q) return;
  input.value = '';
  busy = true;
  addMsg(q, 'user');
  if (!key) {
    addMsg(localAnswer(q) + '\n\n— 以上为本地知识库检索结果。填入 API Key 可获得 AI 生成的自然语言回答。', 'bot');
    busy = false;
    return;
  }
  const wait = addMsg('正在检索资料并思考…', 'bot');
  const context = retrieve(q);
  const local = localAnswer(q);
  const system = '你是 Kards（二战卡牌游戏）中文百科助手。必须严格依据下面提供的资料回答，不要编造资料里没有的内容。资料里没有就说“资料中没有相关记载”。回答简洁、用中文。\n\n资料：\n' + (context || '（未检索到相关资料）') + '\n\n本地检索结果：\n' + local;
  try {
    const r = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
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
    wait.textContent = ans;
  } catch (e) {
    wait.textContent = 'AI 调用失败，已改用本地知识库检索：\n\n' + localAnswer(q);
  }
  busy = false;
}

document.addEventListener('DOMContentLoaded', () => {
  const saved = localStorage.getItem('sf_key');
  if (saved) document.getElementById('apikey').value = saved;
  document.getElementById('keymsg').textContent = saved ? '已使用自定义 Key' : '已内置 Key，可直接使用';
  document.getElementById('savekey').onclick = () => {
    const v = document.getElementById('apikey').value.trim();
    if (v) { localStorage.setItem('sf_key', v); document.getElementById('keymsg').textContent = '已保存（仅存于此浏览器）'; }
  };
  document.getElementById('aisend').onclick = ask;
  document.getElementById('aiq').addEventListener('keydown', e => { if (e.key === 'Enter') ask(); });
});
