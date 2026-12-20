/* auth.js — 登录与多页导航守卫（index.html = 登录/主界面/管理后台；子页面未登录则跳回主页） */
let ACC = { adminPassword: '', users: [] };
let accReady = false;

function loadAcc() {
  return fetch('accounts.json').then(r => r.json()).then(base => {
    const override = localStorage.getItem('kards_accounts');
    const users = override ? JSON.parse(override) : base.users;
    const adminPassword = localStorage.getItem('kards_admin_pass') || base.adminPassword;
    ACC = { users, adminPassword };
    accReady = true;
    return ACC;
  }).catch(() => { ACC = { adminPassword: '', users: [] }; accReady = true; });
}
function saveUsers() { localStorage.setItem('kards_accounts', JSON.stringify(ACC.users)); }
function session() { try { return JSON.parse(sessionStorage.getItem('kards_session') || 'null'); } catch (e) { return null; } }
function setSession(v) { sessionStorage.setItem('kards_session', JSON.stringify(v)); }
function show(id) {
  ['loginView', 'mainView', 'adminView'].forEach(x => { const el = document.getElementById(x); if (el) el.hidden = (x !== id); });
  if (window.__updateSideToggle) window.__updateSideToggle(id === 'mainView');
  setTimeout(() => window.dispatchEvent(new Event('resize')), 160); // 视图切换后按新布局重建 3D 场景
}

/* ---------- 侧边栏伸缩：固定小按钮，点击弹出/收回，偏好存 localStorage ---------- */
function initSideToggle() {
  if (!document.querySelector('.sidebar') || document.getElementById('sideToggle')) return;
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'side-toggle'; btn.id = 'sideToggle';
  btn.title = '展开/收起侧边栏'; btn.setAttribute('aria-label', '展开或收起侧边栏');
  document.body.appendChild(btn);
  const apply = on => {
    document.body.classList.toggle('side-collapsed', on);
    btn.textContent = on ? '›' : '‹';
    btn.title = on ? '展开侧边栏' : '收起侧边栏';
  };
  const collapsed = () => document.body.classList.contains('side-collapsed');
  apply(localStorage.getItem('kards_side_hidden') !== '0'); // 默认收起，除非用户上次明确展开
  btn.onclick = () => {
    apply(!collapsed());
    localStorage.setItem('kards_side_hidden', collapsed() ? '1' : '0');
    window.dispatchEvent(new Event('resize')); // 立即重建 3D 场景
    setTimeout(() => window.dispatchEvent(new Event('resize')), 260); // 伸缩动画结束后按最终宽度再重建
  };
  window.__updateSideToggle = vis => { btn.hidden = !vis; };
  window.__updateSideToggle(PAGE !== 'index');
}

function enterMain(s) {
  show('mainView');
  const w = document.getElementById('whoami');
  if (w) w.textContent = s.type === 'admin' ? '管理员' : s.username;
}
function renderUsers() {
  document.getElementById('userList').innerHTML = ACC.users.map((u, i) =>
    `<tr><td>${esc(u.username)}</td><td>${esc(u.password)}</td><td><button data-i="${i}">删除</button></td></tr>`).join('');
  document.querySelectorAll('#userList button').forEach(b => b.onclick = () => {
    ACC.users.splice(+b.dataset.i, 1);
    saveUsers(); renderUsers();
    document.getElementById('adminMsg').textContent = '账号已删除';
  });
}
function renderDebug() {
  const k = window.getApiKey ? window.getApiKey() : '';
  const custom = localStorage.getItem('sf_key');
  document.getElementById('debugInfo').textContent =
    '当前登录：' + (session() ? JSON.stringify(session()) : '无') + '\n' +
    '账号数量：' + ACC.users.length + '\n' +
    '账号数据来源：' + (localStorage.getItem('kards_accounts') ? '本地覆盖库（明文）' : 'accounts.json（明文）') + '\n' +
    'API Key：' + (custom ? '自定义 ' + custom.slice(0, 8) + '…' : '内置 ' + k.slice(0, 8) + '…') + '\n' +
    'API 端点：' + (typeof API_URL !== 'undefined' ? API_URL : '未加载') + '\n' +
    '模型：' + (typeof MODEL !== 'undefined' ? MODEL : '未加载') + '\n' +
    '知识库：' + (typeof KB !== 'undefined' ? KB.length + ' 条' : '加载中') + '\n' +
    '卡牌：' + (typeof CARDS !== 'undefined' ? CARDS.length + ' 张' : '加载中') + '\n' +
    '部署方式：GitHub Pages 纯静态';
}
let rtBound = false;
function initRtSettings() {
  const s = window.getRtStyle();
  const map = { rtSize: 'size', rtWeight: 'weight', rtCodeWeight: 'codeWeight', rtCodeSize: 'codeSize' };
  Object.keys(map).forEach(id => { document.getElementById(id).value = String(s[map[id]]); });
  const preview = () => {
    document.getElementById('rtPreview').innerHTML = window.richText(
      '&#60;bold&#62;部署：&#60;/&#62;对敌方总部造成 2 点伤害。\n词条 `bug` 与 **闪击** 同样会加粗。');
  };
  preview();
  if (rtBound) return;
  rtBound = true;
  Object.keys(map).forEach(id => document.getElementById(id).addEventListener('change', () => {
    const v = document.getElementById(id).value;
    const p = {}; p[map[id]] = id === 'rtCodeSize' ? parseFloat(v) : parseInt(v, 10);
    window.setRtStyle(p); preview();
    document.getElementById('rtMsg').textContent = '排版已更新，全站即时生效';
  }));
}
function enterAdmin() {
  show('adminView');
  renderUsers(); renderDebug(); initRtSettings();
  document.getElementById('apiKeyInput').value = localStorage.getItem('sf_key') || '';
}

/* ---------- 子页面（cards/deckbuilder/ai/news）：守卫 + 侧边栏用户区 ---------- */
const PAGE = document.body.dataset.page || 'index';
function logout() { sessionStorage.removeItem('kards_session'); location.href = 'index.html'; }

document.addEventListener('DOMContentLoaded', () => {
  initSideToggle();
  if (PAGE !== 'index') {
    loadAcc().then(() => {
      const s = session();
      /* 小游戏页无需登录即可游玩 */
      if (!s && PAGE !== 'games') { location.replace('index.html'); return; }
      const w = document.getElementById('whoami');
      if (w) w.textContent = s ? (s.type === 'admin' ? '管理员' : s.username) : '游客';
      const lb = document.getElementById('logoutBtn');
      if (lb) {
        if (s) lb.onclick = logout;
        else lb.style.display = 'none';
      }
    });
    return;
  }
  /* ---------- index.html：登录 / 主界面 / 管理后台 ---------- */
  loadAcc().then(() => {
    const s = session();
    if (s && s.type === 'admin') enterAdmin();
    else if (s) enterMain(s);
    else show('loginView');
  });

  document.getElementById('loginBtn').onclick = () => {
    if (!accReady) { document.getElementById('loginMsg').textContent = '正在加载账号库，请稍候再点一次'; return; }
    const u = document.getElementById('loginUser').value.trim();
    const p = document.getElementById('loginPass').value;
    const hit = ACC.users.find(x => x.username === u && x.password === p);
    if (!hit) { document.getElementById('loginMsg').textContent = '用户名或密码不正确'; return; }
    document.getElementById('loginMsg').textContent = '';
    const s = { type: 'user', username: u };
    setSession(s); enterMain(s);
  };
  document.getElementById('loginPass').addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('loginBtn').click(); });

  document.getElementById('adminEntry').onclick = () => { document.getElementById('adminGate').hidden = false; document.getElementById('adminPass').focus(); };
  document.getElementById('adminCancel').onclick = () => { document.getElementById('adminGate').hidden = true; document.getElementById('adminGateMsg').textContent = ''; };
  document.getElementById('adminGo').onclick = () => {
    if (!accReady) { document.getElementById('adminGateMsg').textContent = '正在加载账号库，请稍候再点一次'; return; }
    if (document.getElementById('adminPass').value === ACC.adminPassword) {
      const s = { type: 'admin', username: 'admin' };
      setSession(s); document.getElementById('adminGate').hidden = true; enterAdmin();
    } else document.getElementById('adminGateMsg').textContent = '管理员密码不正确';
  };
  document.getElementById('adminPass').addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('adminGo').click(); });

  document.getElementById('logoutBtn').onclick = logout;
  document.getElementById('adminBack').onclick = () => enterMain({ type: 'admin', username: 'admin' });
  document.getElementById('adminExit').onclick = logout;

  document.getElementById('addUser').onclick = () => {
    const u = document.getElementById('newUser').value.trim();
    const p = document.getElementById('newPass').value;
    if (!u || !p) { document.getElementById('adminMsg').textContent = '用户名和密码都要填'; return; }
    if (ACC.users.some(x => x.username === u)) { document.getElementById('adminMsg').textContent = '该用户名已存在'; return; }
    ACC.users.push({ username: u, password: p, role: 'user', created: new Date().toISOString().slice(0, 10) });
    saveUsers(); renderUsers(); renderDebug();
    document.getElementById('newUser').value = ''; document.getElementById('newPass').value = '';
    document.getElementById('adminMsg').textContent = '账号已创建：' + u;
  };
  document.getElementById('saveApiKey').onclick = () => {
    const v = document.getElementById('apiKeyInput').value.trim();
    if (v) localStorage.setItem('sf_key', v); else localStorage.removeItem('sf_key');
    document.getElementById('apiMsg').textContent = v ? '自定义 Key 已保存' : '已恢复内置 Key';
    renderDebug();
  };
  document.getElementById('resetApi').onclick = () => {
    localStorage.removeItem('sf_key'); document.getElementById('apiKeyInput').value = '';
    document.getElementById('apiMsg').textContent = '已恢复内置 Key'; renderDebug();
  };
  document.getElementById('testApi').onclick = async () => {
    const m = document.getElementById('apiMsg');
    m.textContent = '测试中…';
    try {
      const r = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + window.getApiKey() },
        body: JSON.stringify({ model: MODEL, messages: [{ role: 'user', content: '回复OK' }], max_tokens: 10 })
      });
      const d = await r.json();
      m.textContent = r.ok ? '连接成功：' + (d.choices ? d.choices[0].message.content : 'OK') : '失败 ' + r.status + ' ' + JSON.stringify(d).slice(0, 120);
    } catch (e) { m.textContent = '网络错误：' + e.message; }
  };
  document.getElementById('saveAdminPass').onclick = () => {
    const v = document.getElementById('newAdminPass').value.trim();
    if (!v) return;
    localStorage.setItem('kards_admin_pass', v); ACC.adminPassword = v;
    document.getElementById('newAdminPass').value = '';
    document.getElementById('apiMsg').textContent = '管理员密码已修改';
  };
  document.getElementById('clearLocal').onclick = () => {
    localStorage.removeItem('kards_accounts'); localStorage.removeItem('kards_admin_pass');
    loadAcc().then(() => { renderUsers(); renderDebug(); document.getElementById('apiMsg').textContent = '已恢复初始账号库'; });
  };
});
