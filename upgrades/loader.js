/* upgrades/loader.js — 升级区块加载器（唯一入口，插在各页末尾）
 * 职责：读注册表 → 应用用户开关（localStorage）→ 按需动态注入各区块脚本。
 * 每个区块脚本都是独立文件、自执行、自带样式，删掉文件即彻底移除该升级。 */
(function () {
  'use strict';
  var KEY = 'kards_upgrades_v1';
  var reg = window.KUpReg || [];
  var overrides = {};
  try { overrides = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { overrides = {}; }

  /* 地址栏 ?up=page3d,card3d：临时只启用列出的区块（不写回开关） */
  var only = null;
  try {
    var m = location.search.match(/[?&]up=([a-z0-9,]+)/i);
    if (m) only = m[1].split(',').filter(Boolean);
  } catch (e) { }

  var loaded = {};

  function isOn(m) {
    if (only) return only.indexOf(m.id) >= 0;
    if (Object.prototype.hasOwnProperty.call(overrides, m.id)) return !!overrides[m.id];
    return !!m.on;
  }

  function inject(m) {
    if (loaded[m.id]) return;
    loaded[m.id] = true;
    var s = document.createElement('script');
    s.src = m.file + '?v=' + m.v;
    s.dataset.up = m.id;
    s.onerror = function () { console.warn('[KUp] 区块加载失败：' + m.id); };
    (document.head || document.body).appendChild(s);
  }

  function applyAll() {
    reg.forEach(function (m) { if (isOn(m)) inject(m); });
  }

  /* 对外 API：管理员面板与各页都可调用 */
  window.KUp = {
    list: function () {
      return reg.map(function (m) {
        return { id: m.id, name: m.name, desc: m.desc, kind: m.kind, on: isOn(m), loaded: !!loaded[m.id] };
      });
    },
    isOn: function (id) {
      var m = reg.filter(function (x) { return x.id === id; })[0];
      return m ? isOn(m) : false;
    },
    toggle: function (id, force) {
      var m = reg.filter(function (x) { return x.id === id; })[0];
      if (!m) return false;
      var next = (typeof force === 'boolean') ? force : !isOn(m);
      overrides[id] = next;
      try { localStorage.setItem(KEY, JSON.stringify(overrides)); } catch (e) { }
      if (next) inject(m);
      return next;
    },
    reset: function () {
      overrides = {};
      try { localStorage.removeItem(KEY); } catch (e) { }
      return true;
    },
    /* 热重载某区块：先移除其注入的样式/全局标记，再重新注入（simple reload 靠刷新更稳） */
    reload: function (id) {
      var m = reg.filter(function (x) { return x.id === id; })[0];
      if (!m) return false;
      try {
        document.querySelectorAll('style[data-up="' + id + '"]').forEach(function (n) { n.remove(); });
      } catch (e) { }
      delete loaded[m.id];
      inject(m);
      return true;
    }
  };

  /* 区块脚本可能需要等 DOM 就绪；loader 在页尾，DOM 已基本就绪，但保险起见延后到 DOMContentLoaded */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyAll);
  else applyAll();
})();
