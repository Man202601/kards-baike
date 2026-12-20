/* home.js — 主页展示区块：精选卡牌 / 阵营统计 / 最新资讯（依赖 common.js） */
(function(){
  'use strict';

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
    document.addEventListener('keydown',e=>{
      if(document.getElementById('modal').hidden)return;
      if(e.key==='Escape')closeModal();
    });
  }

  /* —— 精选卡牌：按英文名从卡牌库中挑出留名单位，缺失时用高费单位兜底 —— */
  var WANT=['T-34','Bismarck','Berlin','Stuka','Katyusha','Sherman','KV-1','Spitfire','Me 109','Flak 88','Tiger','Yamato'];
  function pickFeatured(cards){
    var picks=[];
    WANT.forEach(function(w){
      var hit=cards.find(c=>{
        var en=(c.en||'').toLowerCase();
        return en===w.toLowerCase()||en.indexOf(w.toLowerCase()+' ' )===0||en.indexOf(w.toLowerCase())===0;
      });
      if(hit&&!picks.some(p=>p.id===hit.id))picks.push(hit);
    });
    if(picks.length<8){
      cards.filter(c=>c.type==='Unit')
        .sort((a,b)=>(COST(b.cost)-COST(a.cost))||String(b.attack||'').localeCompare(String(a.attack||''),'zh'))
        .forEach(c=>{ if(picks.length<10&&!picks.some(p=>p.id===c.id))picks.push(c); });
    }
    return picks.slice(0,10);
  }
  function openHomeCard(c){
    var row=(k,v)=>v?`<div class="row"><b>${k}</b>${window.richInline?window.richInline(v):esc(v)}</div>`:'';
    document.getElementById('detail').innerHTML=`<div class="detail"><img src="${esc(c.img)}"><div class="info"><h2>${esc(c.name)}</h2><div class="en">${esc(c.en)}</div>
      ${row('阵营',tr('Faction',c.faction))}${row('类型',[tr('CardType',c.type),tr('UnitType',c.unit)].filter(Boolean).join(' / '))}
      ${row('稀有度',tr('Rarity',c.rarity))}${row('套装',tr('CardSet',c.set))}
      ${row('数值',[c.cost?'指挥点 '+c.cost:'',c.attack||c.defense?'攻/防 '+c.attack+'/'+c.defense:'',c.range?'射程 '+c.range:''].filter(Boolean).join('　'))}
      ${row('关键词',kw(c.keywords))}${row('效果',c.desc)}
      ${row('来源','kards.miraheze.org/wiki/'+c.title)}</div></div>`;
    openModal();
  }

  /* —— 阵营一览 —— */
  var NATIONS=[
    {key:'Germany',name:'德国',desc:'闪电战与装甲洪流，前期压制力最强。',major:true},
    {key:'Soviet',name:'苏联',desc:'用地人次换阵地，越打越多的大后方。',major:true},
    {key:'Britain',name:'英国',desc:'皇家空军与严整防线，稳守反击。',major:true},
    {key:'USA',name:'美国',desc:'工业产能与空中优势，后期发力。',major:true},
    {key:'Japan',name:'日本',desc:'海军航空兵与亡计，不惜代价的进攻。',major:true},
    {key:'France',name:'法国',desc:'小阵营：堑壕与要塞，慢而硬。',major:false},
    {key:'Italy',name:'意大利',desc:'小阵营：地中海舰队与快速机动。',major:false}
  ];
  function renderNations(cards){
    var el=document.getElementById('homeNations'); if(!el)return;
    var count={};
    cards.forEach(c=>{count[c.faction]=(count[c.faction]||0)+1;});
    el.innerHTML=NATIONS.map(n=>`
      <div class="nation ${n.major?'':'nation-minor'}">
        <div class="nation-flag nf-${n.key.toLowerCase()}">${esc(n.name)}</div>
        <b>${esc(n.name)}${n.major?'':' <i class="minor-tag">小阵营</i>'}</b>
        <span class="nation-count">${count[n.key]||0} 张卡牌</span>
        <p>${esc(n.desc)}</p>
      </div>`).join('');
  }

  /* —— 最新资讯：取 feed.json 前 3 条 —— */
  function renderNews(){
    var el=document.getElementById('homeNews'); if(!el)return;
    loadJson('feed.json?v=1',{tries:2,timeout:12000,validate:d=>Array.isArray(d)}).then(list=>{
      var top=list.slice(0,3);
      if(!top.length){el.innerHTML='<div class="pool-loading">暂无资讯。</div>';return;}
      el.innerHTML=top.map(p=>`
        <a class="post" href="news.html">
          <div class="pbody">
            <span class="tag">${esc(p.cat||'资讯')}</span>
            <h3>${esc(p.title)}</h3>
            <p>${esc((p.summary||'').slice(0,90))}…</p>
            <span class="src">点击前往资讯页阅读全文</span>
          </div>
        </a>`).join('');
    }).catch(()=>{
      el.innerHTML='<div class="pool-loading">资讯暂时加载失败，<a href="news.html">前往资讯页</a>重试。</div>';
    });
  }

  document.addEventListener('DOMContentLoaded',function(){
    if(document.body.dataset.page!=='index')return;
    bindModal();
    getCards().then(function(cards){
      var picks=pickFeatured(cards);
      var el=document.getElementById('homeCards');
      if(el&&picks.length){
        el.innerHTML=picks.map(c=>`
          <div class="hcard" data-cid="${esc(c.id)}">
            <img loading="lazy" src="${esc(c.img)}" alt="">
            <b>${esc(c.name)}</b>
            <span>${esc(tr('Faction',c.faction))} · ${esc(tr('CardType',c.type))}${c.cost?' · '+esc(c.cost)+' 费':''}</span>
          </div>`).join('');
        el.querySelectorAll('.hcard').forEach(node=>{
          node.onclick=function(){
            var c=picks.find(p=>String(p.id)===node.dataset.cid)||picks.find(p=>p.img===node.querySelector('img').src.split('/').pop());
            if(c)openHomeCard(c);
          };
        });
      }else if(el){
        el.innerHTML='<div class="pool-loading">卡牌暂时加载失败，请刷新重试。</div>';
      }
      renderNations(cards);
      var sc=document.getElementById('statCards');
      if(sc)sc.textContent=cards.length;
    }).catch(function(){});
    renderNews();
  });
})();
