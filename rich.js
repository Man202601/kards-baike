/* rich.js — KARDS 卡牌百科 富文本渲染器
 * 识别并还原站点数据里的三类"代码形式"编码：
 *  1) HTML 十进制数字实体：&#60; = '<' , &#62; = '>' , &#38; = '&'
 *     原始数据里写作 <bold>部署：</>（闭合标签省略标签名），cards.json 共 944 组
 *  2) MediaWiki wikitext：'''加粗'''、''斜体''、== 标题 ==、{| class="wikitable" 表格、[[链接|文字]]
 *  3) Markdown（AI 回答）：**加粗**、`行内代码`
 * 输出统一为语义化 HTML，配合 style.css 里的 --rt-* 变量实现可加粗 / 可加大。
 */
(function () {
  'use strict';

  var DEFAULT_STYLE = { size: 15, weight: 700, codeWeight: 700, codeSize: 1.04 };

  function readStyle() {
    try { return Object.assign({}, DEFAULT_STYLE, JSON.parse(localStorage.getItem('rt_style') || '{}')); }
    catch (e) { return Object.assign({}, DEFAULT_STYLE); }
  }

  function applyStyle(s) {
    var r = document.documentElement;
    r.style.setProperty('--rt-size', s.size + 'px');
    r.style.setProperty('--rt-weight', String(s.weight));
    r.style.setProperty('--rt-code-weight', String(s.codeWeight));
    r.style.setProperty('--rt-code-size', String(s.codeSize) + 'em');
  }

  window.getRtStyle = readStyle;
  window.setRtStyle = function (patch) {
    var s = Object.assign(readStyle(), patch || {});
    localStorage.setItem('rt_style', JSON.stringify(s));
    applyStyle(s);
    return s;
  };
  applyStyle(readStyle());

  /* ---------- 编码识别：数字字符引用 / 命名实体 ---------- */
  function decodeEntities(s) {
    return String(s == null ? '' : s)
      .replace(/&#(\d+);/g, function (m, d) { return String.fromCodePoint(parseInt(d, 10)); })
      .replace(/&#x([0-9a-f]+);/gi, function (m, h) { return String.fromCodePoint(parseInt(h, 16)); })
      .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, function (m, n) {
        return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' }[n.toLowerCase()];
      });
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  /* ---------- 行内标记 ---------- */
  function inline(raw) {
    var s = esc(decodeEntities(raw));

    // 1) <bold>关键词</> → 加粗（本站卡牌描述的核心编码）
    s = s.replace(/&lt;bold&gt;([\s\S]*?)&lt;\/&gt;/gi, '<strong class="rt-b">$1</strong>');
    // 兼容完整闭合写法与大小写
    s = s.replace(/&lt;bold&gt;([\s\S]*?)&lt;\/bold&gt;/gi, '<strong class="rt-b">$1</strong>');
    s = s.replace(/&lt;(\/?)(b|strong|i|em|code|span|br|small|big)\b[^&]*?&gt;/gi, function (m, close, tag) {
      if (close) return { b: '</strong>', strong: '</strong>', i: '</em>', em: '</em>', code: '</code>' }[tag.toLowerCase()] || '';
      if (tag.toLowerCase() === 'br') return '<br>';
      return { b: '<strong class="rt-b">', strong: '<strong class="rt-b">', i: '<em>', em: '<em>', code: '<code class="rt-c">' }[tag.toLowerCase()] || '';
    });
    // 其余残留标签一律剥离，绝不让原始 HTML 进入 DOM
    s = s.replace(/&lt;\/?[a-zA-Z][\s\S]*?&gt;/g, '');

    // 2) wikitext 内链 [[目标|显示文字]] / [[目标]]
    s = s.replace(/\[\[([^\]|]+)\|([^\]]*)\]\]/g, function (m, a, b) { return b || a; });
    s = s.replace(/\[\[([^\]]+)\]\]/g, '$1');

    // 3) 外链 [https://... 文字]
    s = s.replace(/\[(https?:\/\/[^\s\]]+)\s+([^\]]+)\]/g,
      '<a href="$1" target="_blank" rel="noopener noreferrer" class="rt-a">$2</a>');

    // 4) 加粗：'''...''' (wikitext) 与 **...** (Markdown)
    s = s.replace(/'''([^'\n]+)'''/g, '<strong class="rt-b">$1</strong>');
    s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong class="rt-b">$1</strong>');
    // 5) 斜体 ''...''
    s = s.replace(/''([^'\n]+)''/g, '<em class="rt-i">$1</em>');
    // 6) 行内代码 `...` —— 也纳入 --rt-code-weight / --rt-code-size 控制
    s = s.replace(/`([^`\n]+)`/g, '<code class="rt-c">$1</code>');
    // 7) 裸 URL
    s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer" class="rt-a">$2</a>');
    return s;
  }

  /* ---------- 块级：标题 / wikitext 表格 / 段落 ---------- */
  function render(src) {
    var lines = String(src == null ? '' : src).split('\n');
    var out = [], para = [], table = null, caption = '';

    function flushPara() {
      if (!para.length) return;
      var t = para.join('<br>').trim();
      if (t) out.push('<p class="rt-p">' + t + '</p>');
      para = [];
    }
    function cell(line) {
      // ! 表头 / | 单元格，!! 与 || 为同一行内的分隔
      var isHead = /^!/.test(line);
      var body = line.replace(/^[!|]+/, '').replace(/\s*\|\|\s*/g, '\u0001').replace(/\s*!!\s*/g, '\u0001');
      var parts = body.split('\u0001').map(function (x) {
        return x.replace(/^\s*[!|]+/, '').replace(/\s*(rowspan|colspan)="[^"]*"/gi, '').trim();
      });
      var tag = isHead ? 'th' : 'td';
      return parts.map(function (x) { return '<' + tag + '>' + inline(x) + '</' + tag + '>'; }).join('');
    }
    function flushTable() {
      if (!table) return;
      if (table.length && !/<\/tr>$/.test(table[table.length - 1])) table[table.length - 1] += '</tr>';
      out.push('<table class="rt-table">' + (caption ? '<caption>' + inline(caption) + '</caption>' : '') + table.join('') + '</table>');
      table = null; caption = '';
    }

    for (var i = 0; i < lines.length; i++) {
      var L = lines[i];
      if (/^\{\|/.test(L)) { flushPara(); flushTable(); table = []; continue; }        // 表格开始
      if (/^\|\}/.test(L)) { flushTable(); continue; }                                  // 表格结束
      if (table) {
        if (/^\|\+/.test(L)) { caption = L.replace(/^\|\+/, '').trim(); continue; }
        if (/^\|-/.test(L)) { if (table.length) table[table.length - 1] = table[table.length - 1].replace(/<\/tr>$/, '') + '</tr>'; table.push('<tr>'); continue; }
        if (/^[!|]/.test(L)) {
          if (!table.length) table.push('<tr>');
          table[table.length - 1] += cell(L);
          continue;
        }
      }
      var h = L.match(/^(={2,6})\s*(.*?)\s*=+$/);                                        // wiki 标题
      if (h) { flushPara(); out.push('<h4 class="rt-h">' + inline(h[2]) + '</h4>'); continue; }
      var md = L.match(/^#{1,4}\s+(.*)$/);                                               // markdown 标题
      if (md) { flushPara(); out.push('<h4 class="rt-h">' + inline(md[1]) + '</h4>'); continue; }
      if (!L.trim()) { flushPara(); continue; }
      para.push(inline(L));
    }
    flushPara(); flushTable();
    return '<div class="rt-text">' + out.join('') + '</div>';
  }

  /* 纯文本：解码 + 去标记，用于摘要、检索上下文、搜索索引 */
  function plain(src) {
    return decodeEntities(src)
      .replace(/<bold>|<\/>/gi, '')
      .replace(/<[^>]*>/g, '')
      .replace(/\[\[([^\]|]+)\|([^\]]*)\]\]/g, function (m, a, b) { return b || a; })
      .replace(/\[\[([^\]]+)\]\]/g, '$1')
      .replace(/\[(https?:\/\/[^\s\]]+)\s+([^\]]+)\]/g, '$2')
      .replace(/\{\|[^\n]*|\|\}|\|\+|^\|-.*$/gm, '')
      .replace(/^[!|]+\s?/gm, '')
      .replace(/={2,}|'''|''|\*\*|`/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  window.richText = render;
  window.richInline = inline;
  window.richPlain = plain;
  window.decodeEntities = decodeEntities;
})();
