/* home.js v3 — 主页：顶部四小入口 + 往下翻功能详情（每块配卡图扇，可点开档案）+ 逐块 3D 浮现 */
(function(){
  'use strict';

  /* —— 往下翻 3D 浮现 —— */
  function revealOnScroll(){
    var targets=document.querySelectorAll('.rv:not(.in),.home-quick .mod-card,.feat .feat-text,.feat .fan,.home-cta');
    targets.forEach(function(el){el.classList.add('rv');});
    var io=new IntersectionObserver(function(es){
      es.forEach(function(x){
        if(x.isIntersecting){ x.target.classList.add('in'); io.unobserve(x.target); }
      });
    },{threshold:.12,rootMargin:'0px 0px -6% 0px'});
    targets.forEach(function(el){
      if(el.dataset.rvBound)return; el.dataset.rvBound='1';
      var sibs=el.parentElement?[].filter.call(el.parentElement.children,function(c){return c.classList&&c.classList.contains('rv');}):[];
      el.style.transitionDelay=Math.min(sibs.indexOf(el)*80,480)+'ms';
      io.observe(el);
    });
  }

  function openModal(){
    var m=document.getElementById('modal'); if(!m) return;
    m.hidden=false; document.body.classList.add('modal-open');
    var dlg=m.querySelector('.dialog'); if(dlg) dlg.scrollTop=0;
  }
  function closeModal(){
    var m=document.getElementById('modal'); if(!m) return;
    m.hidden=true; document.body.classList.remove('modal-open');
  }
  function bindModal(){
    var m=document.getElementById('modal'); if(!m) return;
    var c=document.getElementById('close'), k=document.getElementById('mask');
    if(c) c.onclick=closeModal;
    if(k) k.onclick=closeModal;
    document.addEventListener('keydown',function(e){
      if(document.getElementById('modal').hidden)return;
      if(e.key==='Escape')closeModal();
    });
  }

  function openHomeCard(c){
    var row=function(k,v){return v?`<div class="row"><b>${k}</b>${window.richInline?window.richInline(v):esc(v)}</div>`:'';};
    document.getElementById('detail').innerHTML=`<div class="detail"><img src="${esc(c.img)}"><div class="info"><h2>${esc(c.name)}</h2><div class="en">${esc(c.en)}</div>
      ${row('阵营',tr('Faction',c.faction))}${row('类型',[tr('CardType',c.type),tr('UnitType',c.unit)].filter(Boolean).join(' / '))}
      ${row('稀有度',tr('Rarity',c.rarity))}${row('套装',tr('CardSet',c.set))}
      ${row('数值',[c.cost?'指挥点 '+c.cost:'',c.attack||c.defense?'攻/防 '+c.attack+'/'+c.defense:'',c.range?'射程 '+c.range:''].filter(Boolean).join('　'))}
      ${row('关键词',kw(c.keywords))}${row('效果',c.desc)}
      ${row('来源','kards.miraheze.org/wiki/'+c.title)}</div></div>`;
    openModal();
  }

  /* —— 卡图扇渲染 —— */
  var WANT=['T-34','Bismarck','Berlin','Stuka','Katyusha','Sherman','KV-1','Spitfire','Me 109','Flak 88','Tiger','Yamato'];
  function pickFamous(cards){
    var picks=[];
    WANT.forEach(function(w){
      var hit=cards.find(function(c){
        var en=(c.en||'').toLowerCase();
        return en===w.toLowerCase()||en.indexOf(w.toLowerCase())===0;
      });
      if(hit&&!picks.some(function(p){return p.id===hit.id;}))picks.push(hit);
    });
    return picks.slice(0,4);
  }
  function pickFaction(cards,faction,n){
    return cards.filter(function(c){return c.faction===faction&&c.type==='Unit'&&c.img;})
      .sort(function(a,b){return (COST(b.cost)-COST(a.cost))||(b.attack||0)-(a.attack||0);})
      .slice(0,n);
  }
  function renderFan(id,list){
    var el=document.getElementById(id); if(!el)return;
    if(!list.length){el.innerHTML='<div class="pool-loading">卡牌加载失败</div>';return;}
    var mid=(list.length-1)/2;
    el.innerHTML=list.map(function(c,i){
      var off=i-mid;
      return `<img loading="lazy" src="${esc(c.img)}" alt="${esc(c.name)}" title="${esc(c.name)}"
        style="--r:${(off*7).toFixed(1)}deg;--x:${(off*15).toFixed(0)}%;margin-left:${(-off*3).toFixed(0)}px" data-cid="${esc(c.id)}">`;
    }).join('');
    el.querySelectorAll('img').forEach(function(node){
      node.onclick=function(){
        var c=list.find(function(p){return String(p.id)===node.dataset.cid;});
        if(c)openHomeCard(c);
      };
    });
  }

  /* —— 入口卡 3D 悬浮倾斜（跟随鼠标，顺滑回弹）—— */
  function bindTilt(){
    if(window.matchMedia('(pointer:coarse)').matches)return;
    document.querySelectorAll('.home-quick .mod-card,.home-cta').forEach(function(el){
      el.addEventListener('pointermove',function(e){
        var r=el.getBoundingClientRect();
        var dx=(e.clientX-r.left)/r.width-.5, dy=(e.clientY-r.top)/r.height-.5;
        el.classList.add('tilting'); el.style.transitionDelay='0ms';
        el.style.transform='translateY(-5px) rotateY('+(dx*10).toFixed(2)+'deg) rotateX('+(-dy*8).toFixed(2)+'deg)';
      });
      el.addEventListener('pointerleave',function(){
        el.classList.remove('tilting'); el.style.transform='';
      });
    });
  }

  document.addEventListener('DOMContentLoaded',function(){
    if(document.body.dataset.page!=='index')return;
    bindModal(); bindTilt();
    var u=document.getElementById('htUser');
    try{ var s=JSON.parse(sessionStorage.getItem('kards_session')||'null'); if(u&&s) u.textContent=s.type==='admin'?'管理员':'指挥官 '+s.username; }catch(e){}
    getCards().then(function(cards){
      renderFan('fanGallery',pickFamous(cards).concat(pickFaction(cards,'Britain',1)).slice(0,4));
      renderFan('fanBuilder',pickFaction(cards,'Soviet',4));
      renderFan('fanAI',pickFaction(cards,'Germany',4));
      renderFan('fanNews',pickFaction(cards,'USA',4));
      var sc=document.getElementById('statCards');
      if(sc)sc.textContent=cards.length;
      revealOnScroll();
    }).catch(function(){
      ['fanGallery','fanBuilder','fanAI','fanNews'].forEach(function(id){
        var el=document.getElementById(id);
        if(el)el.innerHTML='<div class="pool-loading">卡牌暂时加载失败，请刷新重试。</div>';
      });
    });
    revealOnScroll(); /* 首屏元素（入口卡/hero）先挂浮现 */
  });
})();
