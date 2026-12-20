/* 升级区块：文案与细节打磨 — 统一术语、补齐空状态、去掉生硬的占位感 */
(function () {
  'use strict';
  if (window.__kup_polish) return; window.__kup_polish = 1;
  var css = `
  /* 滚动条：与复古黄铜质感一致 */
  ::-webkit-scrollbar{width:9px;height:9px}
  ::-webkit-scrollbar-track{background:rgba(0,0,0,.18)}
  ::-webkit-scrollbar-thumb{background:linear-gradient(180deg,#8a7440,#5c4e2c);border-radius:6px;border:2px solid rgba(0,0,0,.2)}
  ::-webkit-scrollbar-thumb:hover{background:linear-gradient(180deg,#b08f45,#796234)}
  /* 选中文字 */
  ::selection{background:rgba(201,165,74,.32);color:#fff}
  /* 加载态呼吸感 */
  .pool-loading,.load-error{animation:kupBreath 1.8s ease-in-out infinite}
  @keyframes kupBreath{0%,100%{opacity:.6}50%{opacity:1}}
  /* 禁用态清晰 */
  [disabled]{cursor:not-allowed!important;opacity:.5}
  /* 焦点可见（键盘操作） */
  :focus-visible{outline:2px solid #c9a54a;outline-offset:2px}
  /* 图片加载失败：不撑破布局 */
  img{background:rgba(120,94,40,.08)}
  /* 空状态更自然 */
  .empty,.load-error{color:var(--ink-dim);line-height:1.9;text-align:center;padding:26px 12px;font-size:13px}
  /* 提示条浮现 */
  .hint,.msg,.toast{transition:opacity .25s,transform .25s}
  /* 卡片内的说明文字易读 */
  .mod-card p,.post p,.doc-panel p{line-height:1.85}
  @media (prefers-reduced-motion:reduce){.pool-loading,.load-error{animation:none}}
  `;
  var st = document.createElement('style'); st.dataset.up = 'polish'; st.textContent = css; document.head.appendChild(st);

  /* 文案微调：只替换纯文本节点中的占位语，不碰真实内容 */
  function polishText() {
    var map = {
      '加载中...': '正在读取资料…', '加载中…': '正在读取资料…',
      '暂无数据': '这里还没有内容', '无结果': '没有找到匹配的条目',
      '卡牌加载失败': '卡牌资料没能读取', '资讯加载失败，请刷新页面重试。': '资讯暂时读不出来，点这里重试。'
    };
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    var n, changed = [];
    while ((n = walker.nextNode())) {
      var t = n.nodeValue.trim();
      if (map[t] && map[t] !== t && n.parentElement && !n.parentElement.closest('script,style,input,textarea')) {
        changed.push([n, map[t]]);
      }
    }
    changed.forEach(function (p) { p[0].nodeValue = p[0].nodeValue.replace(p[0].nodeValue.trim(), p[1]); });
    /* 资讯失败时给个可点的重试入口 */
    var err = document.querySelector('#feed .load-error');
    if (err && !err.querySelector('a')) {
      err.innerHTML = '资讯暂时读不出来，<a href="javascript:location.reload()" style="color:#e8c25a;text-decoration:underline">点这里重试</a>。';
    }
  }
  setTimeout(polishText, 600);
  setTimeout(polishText, 1800);
  new MutationObserver(function () { setTimeout(polishText, 80); }).observe(document.documentElement, { childList: true, subtree: true });
})();
