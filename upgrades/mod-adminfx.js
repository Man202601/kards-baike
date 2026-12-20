/* 升级区块：管理员·升级管理 — 在管理后台集中开关所有升级区块 */
(function () {
  'use strict';
  if (window.__kup_adminfx) return; window.__kup_adminfx = 1;
  var css = `
  .ufx-wrap{grid-column:1/-1;border:1px solid var(--line-2);background:rgba(0,0,0,.24);padding:14px;margin-top:4px}
  .ufx-wrap h3{margin:0 0 4px;color:var(--brass);letter-spacing:2px}
  .ufx-note{font-size:12px;color:var(--ink-dim);margin:0 0 12px;line-height:1.7}
  .ufx-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:8px}
  .ufx-item{display:flex;align-items:center;gap:10px;padding:9px 11px;border:1px solid var(--line-2);background:rgba(0,0,0,.2)}
  .ufx-item.off{opacity:.55}
  .ufx-sw{position:relative;width:40px;height:22px;flex:0 0 auto;cursor:pointer}
  .ufx-sw input{opacity:0;width:0;height:0}
  .ufx-track{position:absolute;inset:0;background:#3a3d3a;border:1px solid var(--line-2);border-radius:12px;transition:background .25s}
  .ufx-track::after{content:'';position:absolute;left:2px;top:2px;width:16px;height:16px;border-radius:50%;
    background:#b9b6ac;transition:transform .25s}
  .ufx-sw input:checked + .ufx-track{background:#5d6e3f;border-color:var(--olive)}
  .ufx-sw input:checked + .ufx-track::after{transform:translateX(18px);background:#e8d9a6}
  .ufx-info{flex:1;min-width:0}
  .ufx-info b{display:block;font-size:13px;color:var(--ink)}
  .ufx-info small{display:block;font-size:11px;color:var(--ink-dim);margin-top:2px;line-height:1.4}
  .ufx-kind{font-size:10px;padding:1px 6px;border:1px solid var(--brass-dim);color:var(--brass);border-radius:3px}
  .ufx-foot{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;align-items:center}
  .ufx-msg{font-size:12px;color:var(--brass)}
  `;
  var st = document.createElement('style'); st.dataset.up = 'adminfx'; st.textContent = css; document.head.appendChild(st);

  function build() {
    if (document.getElementById('ufxPanel')) return;
    var grid = document.querySelector('#adminView .admin-grid');
    if (!grid || !window.KUp) return;
    var p = document.createElement('section');
    p.className = 'ufx-wrap paper-panel'; p.id = 'ufxPanel';
    p.innerHTML = '<h3>升级管理</h3>' +
      '<p class="ufx-note">每个升级都是独立区块，可随时开关。关闭只停止加载，不会改动网站原有文件；想彻底移除某个升级，删掉 <code>upgrades/</code> 里对应文件即可。</p>' +
      '<div class="ufx-grid" id="ufxGrid"></div>' +
      '<div class="ufx-foot"><button id="ufxReset" class="ghost">恢复默认</button>' +
      '<button id="ufxReload" class="ghost">刷新页面应用</button><span class="ufx-msg" id="ufxMsg"></span></div>';
    grid.appendChild(p);
    render();
    document.getElementById('ufxReset').onclick = function () {
      if (!confirm('恢复所有升级区块的默认开关？')) return;
      window.KUp.reset(); render(); document.getElementById('ufxMsg').textContent = '已恢复默认，刷新页面后生效';
    };
    document.getElementById('ufxReload').onclick = function () { location.reload(); };
    function render() {
      var list = window.KUp.list();
      document.getElementById('ufxGrid').innerHTML = list.map(function (m) {
        return '<div class="ufx-item' + (m.on ? '' : ' off') + '">' +
          '<label class="ufx-sw"><input type="checkbox" data-id="' + m.id + '"' + (m.on ? ' checked' : '') + '><span class="ufx-track"></span></label>' +
          '<div class="ufx-info"><b>' + esc(m.name) + '</b><small>' + esc(m.desc) + '</small></div>' +
          '<span class="ufx-kind">' + (m.kind === 'fx' ? '3D' : '功能') + '</span></div>';
      }).join('');
      document.querySelectorAll('#ufxGrid input').forEach(function (cb) {
        cb.onchange = function () {
          window.KUp.toggle(cb.dataset.id, cb.checked);
          cb.closest('.ufx-item').classList.toggle('off', !cb.checked);
          document.getElementById('ufxMsg').textContent = (cb.checked ? '已开启' : '已关闭') + '：' + cb.dataset.id + '（刷新页面后生效）';
        };
      });
    }
    var mo = new MutationObserver(function () { if (!document.getElementById('adminView').hidden) build(); });
    var av = document.getElementById('adminView');
    if (av) mo.observe(av, { attributes: true, attributeFilter: ['hidden'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
