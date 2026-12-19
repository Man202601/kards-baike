const T={Faction:{Germany:'德国',Soviet:'苏联',USA:'美国',Britain:'英国',Japan:'日本',France:'法国',Italy:'意大利',Poland:'波兰',Finland:'芬兰',Anzac:'澳新军团',Neutral:'中立'},CardType:{Unit:'单位',Order:'指令',Countermeasure:'反制',Counter:'反制',Headquarters:'总部'},UnitType:{Infantry:'步兵',Fighter:'战斗机',Tank:'坦克',Bomber:'轰炸机',Artillery:'炮兵'},Rarity:{Standard:'普通',Limited:'限定',Special:'特殊',Elite:'精英'},CardSet:{Base:'基础',Basic:'基础',Allegiance:'忠诚',Expansion2019:'忠诚',TheatersOfWar:'战区',Campaign2020:'战区',Breakthrough:'突破',Legions:'军团',WorldAtWar:'世纪大战',BrothersInArms:'战友',WinterWar:'冬季战争',CovertOps:'秘密行动',CurrentExpansion:'秘密行动',BloodAndIron:'血与铁',NavalWarfare:'海战',Homefront:'国土阵线',OceaniaStorm:'澳新风暴',CallToArms:'战火号召',OnlySpawnable:'衍生牌',Special:'老兵'},Keywords:{alpine:'山地',ambush:'伏击',blitz:'闪击',bond:'协力',covert:'隐蔽',deployment:'部署',destruction:'亡计',fury:'奋战',guard:'守护',mobilize:'动员',pincer:'钳击',salvage:'收缴',shock:'冲击',smokescreen:'烟幕'}};
const tr=(f,v)=>T[f]&&T[f][v]?T[f][v]:v;
const esc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const kw=s=>String(s||'').split(/[;,，]/).map(x=>tr('Keywords',x.trim())).filter(Boolean).join('、');
const PER=24;
let cards=[],list=[],page=1,feed=[],feedCat='';

/* 数据加载：带重试与失败提示，避免偶发请求失败导致图鉴静默变空白。
   关键：fetch 若响应体传输中途卡住，Promise 会永久挂起（不成功也不失败），
   重试永远不会触发 → 图鉴静默空白。必须用 AbortController 加超时强制中断重试。 */
function loadJson(url,{tries=3,delay=600,timeout=10000,validate}={}){
  const attempt=n=>{
    const ctrl=new AbortController();
    const timer=setTimeout(()=>ctrl.abort(),timeout);
    return fetch(url,{cache:'no-cache',signal:ctrl.signal}).then(r=>{
      if(!r.ok)throw new Error('HTTP '+r.status);
      return r.json();
    }).then(d=>{
      if(validate&&!validate(d))throw new Error('数据格式异常');
      return d;
    }).catch(e=>{
      if(e&&e.name==='AbortError')e=new Error('响应超时（'+timeout+'ms），已中断重试');
      if(n<tries)return new Promise(res=>setTimeout(()=>res(attempt(n+1)),delay*n));
      throw e;
    }).finally(()=>clearTimeout(timer));
  };
  return attempt(1);
}
function showLoadError(name,retry){
  const box=document.getElementById('grid');
  if(!box)return;
  box.innerHTML='<div class="load-error"><b>'+name+'加载失败</b><span>网络或缓存暂时异常，已自动重试仍未成功。</span>'+
    '<button type="button" id="retryLoad">重新加载</button></div>';
  const btn=document.getElementById('retryLoad');
  if(btn)btn.onclick=retry;
}
/* 卡牌数据本地缓存：CDN 抖动/限速导致大文件传输极慢时（实测出现过 1.8MB 只能跑 35KB/s），
   fetch 长时间收不完 → 图鉴"消失"。只要成功加载过一次，之后每次打开页面先瞬时分拨缓存渲染，
   再后台刷新最新数据；刷新失败且有缓存时静默保留旧数据，卡牌永不消失。 */
const CARD_CACHE_KEY='kards_cards_cache_v3';
function loadCards(){
  /* ① 缓存兜底：立即渲染 */
  if(cards.length===0){
    try{
      const cached=JSON.parse(localStorage.getItem(CARD_CACHE_KEY)||'null');
      if(Array.isArray(cached)&&cached.length>0){cards=cached;initFilters();apply();}
    }catch(e){}
  }
  /* ② 后台刷新：带超时中断与重试（1.8MB 大文件，CDN 限速时放宽到 30s×3 次） */
  return loadJson('cards.json?v=3',{timeout:30000,tries:3,validate:d=>Array.isArray(d)&&d.length>0}).then(d=>{
    cards=d;
    try{localStorage.setItem(CARD_CACHE_KEY,JSON.stringify(d));}catch(e){}
    document.getElementById('grid').innerHTML='';initFilters();apply();
  }).catch(()=>{
    /* 加载失败：无缓存才显示错误框；有缓存则保留现有图鉴不打扰用户 */
    if(cards.length===0)showLoadError('卡牌图鉴',loadCards);
  });
}
function loadFeed(){
  return loadJson('feed.json?v=3',{validate:d=>Array.isArray(d)}).then(d=>{
    feed=d;initFeed();
  }).catch(()=>{const f=document.getElementById('feed');if(f)f.innerHTML='<div class="load-error">资讯加载失败，请刷新页面重试。</div>';});
}
loadCards();
loadFeed();

/* 兜底看门狗：极端时序/CDN 抖动下若图鉴仍为空且未报错，自动补拉（共 5 次，覆盖约 1 分钟） */
let cardGuard=0;
function guardCards(){
  if(cards.length>0)return;
  if(document.querySelector('#grid .load-error'))return;
  if(cardGuard>=5)return;
  cardGuard++;
  loadCards();
}
setTimeout(guardCards,3500);
setTimeout(guardCards,9000);
setTimeout(guardCards,20000);
setTimeout(guardCards,40000);
setTimeout(guardCards,60000);
/* 网络恢复或切回标签页时若图鉴仍为空，立即补拉 */
document.addEventListener('visibilitychange',()=>{if(!document.hidden)guardCards();});
window.addEventListener('online',()=>{if(navigator.onLine)guardCards();});

function initFilters(){
  const fill=(id,field)=>{
    const el=document.getElementById(id);
    /* 幂等：清除上次填充的选项，保留 HTML 里的「全部…」占位项，避免重复调用产生重复选项 */
    [...el.querySelectorAll('option:not([value=""])')].forEach(o=>o.remove());
    [...new Set(cards.map(c=>tr(field,c[field])).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh')).forEach(v=>{
      const o=document.createElement('option');o.value=v;o.textContent=v;el.appendChild(o);
    });
  };
  fill('faction','Faction');fill('type','CardType');fill('set','CardSet');
  ['q','faction','type','set','sort'].forEach(id=>document.getElementById(id).addEventListener('input',()=>{page=1;apply();}));
  document.getElementById('clear').onclick=()=>{['q','faction','type','set'].forEach(id=>document.getElementById(id).value='');page=1;apply();};
  const gotoPage=()=>document.getElementById('secCards').scrollIntoView({behavior:'smooth',block:'start'});
  document.getElementById('prevPage').onclick=()=>{if(page>1){page--;render();gotoPage();}};
  document.getElementById('nextPage').onclick=()=>{if(page<maxPage()){page++;render();gotoPage();}};
  document.getElementById('pageJump').onchange=e=>{page=+e.target.value;render();gotoPage();};
}
function maxPage(){return Math.max(1,Math.ceil(list.length/PER));}
function apply(){
  list=cards.filter(c=>{
    const q=document.getElementById('q').value.trim().toLowerCase();
    if(q&&!`${c.name} ${c.en} ${c.desc} ${c.keywords} ${kw(c.keywords)}`.toLowerCase().includes(q))return false;
    if(document.getElementById('faction').value&&tr('Faction',c.faction)!==document.getElementById('faction').value)return false;
    if(document.getElementById('type').value&&tr('CardType',c.type)!==document.getElementById('type').value)return false;
    if(document.getElementById('set').value&&tr('CardSet',c.set)!==document.getElementById('set').value)return false;
    return true;
  });
  const sort=document.getElementById('sort').value;
  list.sort((a,b)=>sort==='cost'?(parseInt(a.cost||99)-parseInt(b.cost||99))||a.name.localeCompare(b.name,'zh'):sort==='faction'?(tr('Faction',a.faction)||'').localeCompare(tr('Faction',b.faction)||'','zh')||a.name.localeCompare(b.name,'zh'):a.name.localeCompare(b.name,'zh'));
  document.getElementById('cardsTotal').textContent=`筛选结果 ${list.length} 张 / 共 ${cards.length} 张 · 每页 ${PER} 张`;
  page=1;
  const jump=document.getElementById('pageJump');
  jump.innerHTML='';
  const mp=maxPage();
  for(let i=1;i<=mp;i++){const o=document.createElement('option');o.value=i;o.textContent='第 '+i+' 页';jump.appendChild(o);}
  render();
}
function render(){
  if(page>maxPage())page=maxPage();
  const s=(page-1)*PER,arr=list.slice(s,s+PER);
  document.getElementById('grid').innerHTML=arr.map((c,i)=>`<div class="card" data-i="${s+i}"><img loading="lazy" src="${esc(c.img)}" alt=""><b>${esc(c.name)}</b><span>${esc(tr('Faction',c.faction))} · ${esc(tr('CardType',c.type))}${c.cost?' · '+esc(c.cost):''}</span></div>`).join('');
  document.querySelectorAll('.card').forEach(el=>el.onclick=()=>openCard(list[+el.dataset.i],+el.dataset.i));
  document.getElementById('pageInfo').textContent=`第 ${page} / ${maxPage()} 页 · 共 ${list.length} 张`;
  document.getElementById('pageJump').value=page;
  document.getElementById('prevPage').disabled=page<=1;
  document.getElementById('nextPage').disabled=page>=maxPage();
}
/* 弹窗开关：打开时锁定背景滚动，关闭时恢复，避免滚轮穿透到弹窗后面的页面 */
let modalCardIndex=-1;
function openModal(){
  document.getElementById('modal').hidden=false;
  document.body.classList.add('modal-open');
  const dlg=document.querySelector('#modal .dialog');
  if(dlg)dlg.scrollTop=0;
}
function closeModal(){
  document.getElementById('modal').hidden=true;
  document.body.classList.remove('modal-open');
  modalCardIndex=-1;
}
function openCard(c,idx){
  const row=(k,v)=>v?`<div class="row"><b>${k}</b>${window.richInline(v)}</div>`:'';
  if(typeof idx==='number')modalCardIndex=idx;
  const nav=(modalCardIndex>=0)?`<div class="detail-nav">
    <button id="cardPrev" ${modalCardIndex<=0?'disabled':''}>&larr; 上一张</button>
    <span>${modalCardIndex+1} / ${list.length}</span>
    <button id="cardNext" ${modalCardIndex>=list.length-1?'disabled':''}>下一张 &rarr;</button>
  </div>`:'';
  document.getElementById('detail').innerHTML=`<div class="detail"><img src="${esc(c.img)}"><div class="info"><h2>${esc(c.name)}</h2><div class="en">${esc(c.en)}</div>
  ${row('阵营',tr('Faction',c.faction))}${row('类型',[tr('CardType',c.type),tr('UnitType',c.unit)].filter(Boolean).join(' / '))}
  ${row('稀有度',tr('Rarity',c.rarity))}${row('套装',tr('CardSet',c.set))}
  ${row('数值',[c.cost?'指挥点 '+c.cost:'',c.attack||c.defense?'攻/防 '+c.attack+'/'+c.defense:'',c.range?'射程 '+c.range:''].filter(Boolean).join('　'))}
  ${row('关键词',kw(c.keywords))}${row('效果',c.desc)}
  ${row('来源','kards.miraheze.org/wiki/'+c.title)}</div></div>${nav}`;
  if(modalCardIndex>=0){
    const prev=document.getElementById('cardPrev'),next=document.getElementById('cardNext');
    if(prev)prev.onclick=()=>{if(modalCardIndex>0)openCard(list[modalCardIndex-1],modalCardIndex-1);};
    if(next)next.onclick=()=>{if(modalCardIndex<list.length-1)openCard(list[modalCardIndex+1],modalCardIndex+1);};
  }
  openModal();
}
function initFeed(){
  const cats=['全部',...new Set(feed.map(f=>f.cat))];
  document.getElementById('feedFilters').innerHTML=cats.map(c=>`<button class="chip${c==='全部'?' on':''}" data-c="${esc(c)}">${esc(c)}</button>`).join('');
  document.querySelectorAll('.chip').forEach(b=>b.onclick=()=>{
    document.querySelectorAll('.chip').forEach(x=>x.classList.remove('on'));
    b.classList.add('on');feedCat=b.dataset.c;renderFeed();
  });
  renderFeed();
}
function renderFeed(){
  const arr=feed.filter(f=>feedCat==='全部'||!feedCat||f.cat===feedCat);
  document.getElementById('feed').innerHTML=arr.map(f=>`<div class="post" data-id="${f.id}"><img class="cover" loading="lazy" src="${esc(f.img)}"><div class="pbody"><span class="tag">${esc(f.cat)}</span><h3>${esc(f.title)}</h3><p>${esc(window.richPlain(f.summary))}</p><div class="src">${esc(f.source)}</div></div></div>`).join('');
  document.querySelectorAll('.post').forEach(el=>el.onclick=()=>{
    const f=feed.find(x=>x.id==+el.dataset.id);
    modalCardIndex=-1;
    document.getElementById('detail').innerHTML=`<div class="info"><h2>${esc(f.title)}</h2><div class="en">${esc(f.cat)} · ${esc(f.source)}</div><div class="postbody">${window.richText(f.body)}</div></div>`;
    openModal();
  });
}
document.addEventListener('DOMContentLoaded',()=>{
  document.getElementById('close').onclick=closeModal;
  document.getElementById('mask').onclick=closeModal;
  document.addEventListener('keydown',e=>{
    if(document.getElementById('modal').hidden)return;
    if(e.key==='Escape'){closeModal();return;}
    if(modalCardIndex>=0&&e.key==='ArrowLeft'&&modalCardIndex>0)openCard(list[modalCardIndex-1],modalCardIndex-1);
    if(modalCardIndex>=0&&e.key==='ArrowRight'&&modalCardIndex<list.length-1)openCard(list[modalCardIndex+1],modalCardIndex+1);
  });
});
