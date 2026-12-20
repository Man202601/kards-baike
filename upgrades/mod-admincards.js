/* 升级区块：管理员·卡牌编辑
 * 在管理后台新增「卡牌编辑」面板：检索 → 编辑/新建 → 保存，改动写入本地卡牌缓存，
 * 图鉴/构筑器/游戏立即使用改动后的数据。支持导出 JSON、导入、一键还原。 */
(function () {
  'use strict';
  if (window.__kup_admincards) return; window.__kup_admincards = 1;

  var CACHE = 'kards_cards_cache_v3';       /* 与 common.js 一致 */
  var OVERRIDE = 'kards_cards_override_v1'; /* 仅记录被改过的卡牌，便于导出/还原 */

  var css = `
  .ac-wrap{grid-column:1/-1;border:1px solid var(--line-2);background:rgba(0,0,0,.24);padding:14px;margin-top:4px}
  .ac-wrap h3{margin:0 0 4px;color:var(--brass);letter-spacing:2px}
  .ac-note{font-size:12px;color:var(--ink-dim);margin:0 0 12px;line-height:1.7}
  .ac-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px}
  .ac-bar input{flex:1;min-width:200px;padding:7px 10px;background:#1d201c;color:var(--ink);border:1px solid var(--line-2)}
  .ac-bar button{padding:7px 13px;font-size:12.5px;white-space:nowrap}
  .ac-results{max-height:210px;overflow:auto;border:1px solid var(--line-2);background:rgba(0,0,0,.2);margin-bottom:12px}
  .ac-row{display:flex;align-items:center;gap:10px;padding:7px 10px;border-bottom:1px solid rgba(110,114,111,.22);cursor:pointer;font-size:13px}
  .ac-row:hover{background:rgba(180,147,85,.12)}
  .ac-row.sel{background:rgba(180,147,85,.2);box-shadow:inset 3px 0 0 var(--brass)}
  .ac-row img{width:26px;height:36px;object-fit:cover;border:1px solid #6d6246;flex:0 0 auto;background:#222}
  .ac-row .nm{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ac-row .id{font-size:11px;color:var(--ink-dim);max-width:190px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ac-row .tag{font-size:10.5px;color:var(--brass);border:1px solid var(--brass-dim);padding:1px 5px;border-radius:3px}
  .ac-form{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px 14px}
  .ac-f{display:flex;flex-direction:column;gap:4px}
  .ac-f label{font-size:11px;color:var(--ink-dim);letter-spacing:1px}
  .ac-f input,.ac-f select,.ac-f textarea{padding:6px 9px;background:#1d201c;color:var(--ink);border:1px solid var(--line-2);font-size:13px;width:100%}
  .ac-f textarea{min-height:74px;resize:vertical;line-height:1.6}
  .ac-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;align-items:center}
  .ac-msg{font-size:12px;color:var(--brass);min-height:18px}
  .ac-empty{font-size:12px;color:var(--ink-dim);opacity:.7}
  `;
  var st = document.createElement('style'); st.dataset.up = 'admincards'; st.textContent = css; document.head.appendChild(st);

  var FIELDS = [
    ['name', '中文名', 'input'], ['en', '英文名', 'input'],
    ['cost', '指挥点(费用)', 'input'], ['attack', '攻击', 'input'], ['defense', '防御', 'input'], ['range', '射程', 'input'],
    ['faction', '阵营', 'select', ['Germany','Soviet','USA','Britain','Japan','France','Italy','Poland','Finland','Anzac','Neutral']],
    ['type', '类型', 'select', ['Unit','Order','Countermeasure','Headquarters']],
    ['unit', '兵种', 'select', ['','Infantry','Tank','Fighter','Bomber','Artillery']],
    ['rarity', '稀有度', 'select', ['Standard','Limited','Special','Elite','Derived']],
    ['set', '套装', 'input'], ['pool', '卡池', 'input'], ['img', '图片地址', 'input'],
    ['keywords', '关键词(逗号分隔)', 'input']
  ];

  var ACC = { users: [], adminPassword: '' };
  function readCards() { try { return JSON.parse(localStorage.getItem(CACHE) || '[]'); } catch (e) { return []; } }
  function writeCards(a) { localStorage.setItem(CACHE, JSON.stringify(a)); }
  function readOv() { try { return JSON.parse(localStorage.getItem(OVERRIDE) || '{}'); } catch (e) { return {}; } }
  function writeOv(o) { localStorage.setItem(OVERRIDE, JSON.stringify(o)); }

  function buildPanel() {
    if (document.getElementById('acPanel')) return;
    var grid = document.querySelector('#adminView .admin-grid');
    if (!grid) return;
    var panel = document.createElement('section');
    panel.className = 'ac-wrap paper-panel'; panel.id = 'acPanel';
    panel.innerHTML =
      '<h3>卡牌编辑</h3>' +
      '<p class="ac-note">检索并修改卡牌数据，保存后图鉴、卡组构筑器与游戏会立即使用改动后的版本。改动只保存在本机浏览器，可导出 JSON 备份。</p>' +
      '<div class="ac-bar">' +
        '<input id="acQ" placeholder="搜索名称 / 英文名 / ID（支持中英文）">' +
        '<button id="acNew">新建卡牌</button>' +
        '<button id="acExport">导出改动</button>' +
        '<button id="acImport">导入改动</button>' +
        '<button id="acRestore" class="ghost">还原全部</button>' +
      '</div>' +
      '<div class="ac-results" id="acResults"></div>' +
      '<div class="ac-form" id="acForm"></div>' +
      '<div class="ac-actions">' +
        '<button id="acSave" class="primary">保存这张卡</button>' +
        '<button id="acDelete" class="ghost">从缓存移除</button>' +
        '<span class="ac-msg" id="acMsg"></span>' +
      '</div>' +
      '<input type="file" id="acFile" accept="application/json" hidden>';
    grid.appendChild(panel);
    bind();
  }

  var cur = null;
  function msg(t) { document.getElementById('acMsg').textContent = t || ''; }

  function renderResults(list) {
    var box = document.getElementById('acResults');
    if (!list.length) { box.innerHTML = '<div class="ac-empty">没有匹配的卡牌，换个关键词试试。</div>'; return; }
    box.innerHTML = list.slice(0, 120).map(function (c) {
      var changed = !!readOv()[c.id];
      return '<div class="ac-row' + (cur && cur.id === c.id ? ' sel' : '') + '" data-id="' + esc(c.id) + '">' +
        (c.img ? '<img src="' + esc(c.img) + '" alt="">' : '') +
        '<span class="nm">' + esc(c.name || c.title || c.en || '') + '</span>' +
        '<span class="id">' + esc(c.id) + '</span>' +
        (changed ? '<span class="tag">已改</span>' : '') + '</div>';
    }).join('');
    if (list.length > 120) box.innerHTML += '<div class="ac-empty">仅显示前 120 条，输入更精确的关键词缩小范围。</div>';
    box.querySelectorAll('.ac-row').forEach(function (row) {
      row.onclick = function () {
        var c = readCards().filter(function (x) { return x.id === row.dataset.id; })[0];
        if (c) select(c);
      };
    });
  }

  function select(c) {
    cur = JSON.parse(JSON.stringify(c));
    var form = document.getElementById('acForm');
    form.innerHTML = FIELDS.map(function (f) {
      var key = f[0], label = f[1], type = f[2], opts = f[3];
      var val = c[key] === undefined || c[key] === null ? '' : String(c[key]);
      var input;
      if (type === 'select') {
        input = '<select data-k="' + key + '">' + opts.map(function (o) {
          return '<option value="' + esc(o) + '"' + (o === val ? ' selected' : '') + '>' + esc(o || '（无）') + '</option>';
        }).join('') + '</select>';
      } else if (key === 'desc' || key === 'history') {
        input = '<textarea data-k="' + key + '">' + esc(val) + '</textarea>';
      } else {
        input = '<input data-k="' + key + '" value="' + esc(val).replace(/"/g, '&quot;') + '">';
      }
      return '<div class="ac-f"><label>' + label + '</label>' + input + '</div>';
    }).join('');
    /* 描述与历史另起整行，方便编辑长文本 */
    form.insertAdjacentHTML('beforeend',
      '<div class="ac-f" style="grid-column:1/-1"><label>描述（支持 &lt;bold&gt; 与 `代码` 标记）</label><textarea data-k="desc">' + esc(c.desc || '') + '</textarea></div>' +
      '<div class="ac-f" style="grid-column:1/-1"><label>历史 / 背景</label><textarea data-k="history">' + esc(c.history || '') + '</textarea></div>');
    renderResults(readCards().filter(function (x) {
      var q = document.getElementById('acQ').value.trim().toLowerCase();
      return !q || (x.name + ' ' + (x.en || '') + ' ' + x.id).toLowerCase().indexOf(q) >= 0;
    }));
    msg('已选中：' + (c.name || c.id));
  }

  function search() {
    var q = document.getElementById('acQ').value.trim().toLowerCase();
    var all = readCards();
    var list = !q ? [] : all.filter(function (c) {
      return (c.name + ' ' + (c.en || '') + ' ' + c.id + ' ' + (c.title || '')).toLowerCase().indexOf(q) >= 0;
    });
    renderResults(list);
  }

  function save() {
    if (!cur) { msg('请先从上方结果里选择一张卡牌，或点「新建卡牌」。'); return; }
    var form = document.getElementById('acForm');
    var patch = {};
    form.querySelectorAll('[data-k]').forEach(function (el) { patch[el.dataset.k] = el.value; });
    /* 校验数值字段 */
    ['cost','attack','defense','range'].forEach(function (k) {
      if (patch[k] !== '' && !/^\d+$/.test(patch[k])) { msg(k + ' 只能填非负整数'); return; }
    });
    var all = readCards();
    var idx = -1;
    all.forEach(function (c, i) { if (c.id === cur.id) idx = i; });
    var merged = idx >= 0 ? all[idx] : { id: cur.id };
    Object.keys(patch).forEach(function (k) { merged[k] = patch[k]; });
    if (!merged.img) merged.img = '';
    if (idx >= 0) all[idx] = merged; else all.unshift(merged);
    writeCards(all);
    var ov = readOv(); ov[cur.id] = merged; writeOv(ov);
    cur = merged;
    /* 通知其它页面：数据已变更（同标签页内无需刷新，跨页读同一缓存） */
    msg('已保存：' + (merged.name || merged.id) + '（本机生效）');
    search();
  }

  function remove() {
    if (!cur) { msg('请先选择卡牌'); return; }
    if (!confirm('从本机缓存移除「' + (cur.name || cur.id) + '」？可用「还原全部」找回原始数据。')) return;
    var id = cur.id;
    writeCards(readCards().filter(function (c) { return c.id !== id; }));
    var ov = readOv(); delete ov[id]; writeOv(ov);
    cur = null; document.getElementById('acForm').innerHTML = '';
    msg('已移除，可点「还原全部」恢复原始数据'); search();
  }

  function restore() {
    if (!confirm('还原全部卡牌到服务器原始数据？本机所有编辑将丢失。')) return;
    localStorage.removeItem(OVERRIDE);
    /* 重新拉取原始 cards.json 覆盖缓存 */
    fetch('cards.json?v=' + Date.now()).then(function (r) { return r.json(); }).then(function (d) {
      writeCards(d); cur = null; document.getElementById('acForm').innerHTML = '';
      msg('已还原 ' + d.length + ' 张原始卡牌'); search();
    }).catch(function () { msg('还原失败：无法读取 cards.json'); });
  }

  function exportChanges() {
    var ov = readOv();
    var n = Object.keys(ov).length;
    if (!n) { msg('当前没有改动可导出'); return; }
    var blob = new Blob([JSON.stringify(ov, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'kards-card-edits-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click(); URL.revokeObjectURL(a.href);
    msg('已导出 ' + n + ' 张改动卡牌');
  }

  function importChanges(file) {
    if (!file) return;
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var ov = JSON.parse(fr.result);
        var all = readCards(); var add = [];
        Object.keys(ov).forEach(function (id) {
          var c = ov[id]; var found = false;
          all.forEach(function (x, i) { if (x.id === id) { all[i] = c; found = true; } });
          if (!found) add.push(c);
        });
        writeCards(all.concat(add));
        var curOv = readOv(); Object.keys(ov).forEach(function (id) { curOv[id] = ov[id]; }); writeOv(curOv);
        msg('已导入 ' + Object.keys(ov).length + ' 张改动卡牌');
      } catch (e) { msg('导入失败：JSON 格式不正确'); }
    };
    fr.readAsText(file);
  }

  function bind() {
    document.getElementById('acQ').addEventListener('input', search);
    document.getElementById('acSave').onclick = save;
    document.getElementById('acDelete').onclick = remove;
    document.getElementById('acRestore').onclick = restore;
    document.getElementById('acExport').onclick = exportChanges;
    document.getElementById('acImport').onclick = function () { document.getElementById('acFile').click(); };
    document.getElementById('acFile').onchange = function (e) { importChanges(e.target.files[0]); e.target.value = ''; };
    document.getElementById('acNew').onclick = function () {
      cur = { id: 'custom_' + Date.now(), name: '新卡牌', en: '', cost: '1', attack: '1', defense: '1',
              range: '1', faction: 'Neutral', type: 'Unit', unit: 'Infantry', rarity: 'Standard',
              set: 'Base', pool: 'Permanent', img: '', keywords: '', desc: '', history: '' };
      document.getElementById('acQ').value = '';
      select(cur); document.getElementById('acForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
      msg('已创建草稿，填写后点「保存这张卡」');
    };
    /* 若服务器数据尚未进缓存，先拉一次填充，保证有卡可编辑 */
    if (!readCards().length) {
      fetch('cards.json?v=' + Date.now()).then(function (r) { return r.json(); })
        .then(function (d) { writeCards(d); search(); }).catch(function () { msg('卡牌数据加载失败，请刷新重试'); });
    }
  }

  function init() {
    buildPanel();
    /* 进入管理后台时再确保面板存在（视图可能后显示） */
    var mo = new MutationObserver(function () {
      if (!document.getElementById('adminView').hidden) buildPanel();
    });
    var av = document.getElementById('adminView');
    if (av) mo.observe(av, { attributes: true, attributeFilter: ['hidden'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
