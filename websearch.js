/* websearch.js — 实时联网检索 Kards Wiki
 * MediaWiki API 支持 origin=* 跨域，浏览器可直接请求。
 * 提问时先联网搜索并抓取最新正文，作为「实时资料」喂给 AI；失败则返回空，由本地资料库兜底。
 */
(function () {
  'use strict';
  var API = 'https://kards.miraheze.org/w/api.php';
  var BASE = 'https://kards.miraheze.org/wiki/';

  function stripTags(s) {
    return String(s || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }

  function getJson(url, timeout) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var timer = setTimeout(function () { if (!done) { done = true; reject(new Error('timeout')); } }, timeout || 9000);
      fetch(url).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (d) {
        if (!done) { done = true; clearTimeout(timer); resolve(d); }
      }).catch(function (e) {
        if (!done) { done = true; clearTimeout(timer); reject(e); }
      });
    });
  }

  function search(q) {
    var url = API + '?action=query&list=search&srsearch=' + encodeURIComponent(q) +
      '&srlimit=6&srnamespace=0&format=json&origin=*';
    return getJson(url).then(function (d) {
      var items = (d.query && d.query.search) || [];
      return items.map(function (it) {
        return { title: it.title, excerpt: stripTags(it.snippet), timestamp: it.timestamp || '' };
      });
    });
  }

  function extract(title) {
    var url = API + '?action=query&prop=extracts&explaintext=1&exintro=1&exsentences=6' +
      '&titles=' + encodeURIComponent(title) + '&format=json&origin=*';
    return getJson(url, 7000).then(function (d) {
      var pages = (d.query && d.query.pages) || {};
      var p = pages[Object.keys(pages)[0]] || {};
      return stripTags(p.extract || '').slice(0, 700);
    }).catch(function () { return ''; });
  }

  // 返回可注入 system 的文本块；无结果或失败返回 ''
  window.webSearch = function (q) {
    return search(q).then(function (hits) {
      if (!hits.length) return '';
      return Promise.all(hits.slice(0, 5).map(function (h) {
        return extract(h.title).then(function (body) { h.body = body; return h; });
      }));
    }).then(function (hits) {
      if (!hits || !hits.length) return '';
      var lines = ['【实时联网检索 · Kards Wiki（kards.miraheze.org）】'];
      hits.forEach(function (h, i) {
        var tail = [];
        if (h.timestamp) tail.push('更新 ' + h.timestamp.slice(0, 10));
        if (h.body) tail.push(h.body);
        else if (h.excerpt) tail.push(h.excerpt);
        tail.push('来源：' + BASE + encodeURIComponent(h.title.replace(/ /g, '_')));
        lines.push((i + 1) + '. 《' + h.title + '》\n   ' + tail.join('\n   '));
      });
      return lines.join('\n');
    }).catch(function () { return ''; });
  };
})();
