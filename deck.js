/* deck.js — 卡组构筑器（依赖 common.js）
 * 官方规则简化版：恰好 40 张 · 单卡上限 4 张 · 总部限 1 张 ·
 * 可用卡池 = 主阵营 + 盟军阵营（主要国任选其一）+ 中立。
 * 卡组保存在 localStorage（kards_decks_v1），支持导入导出代码（KARDS1.<base64>）。 */

const PER=24;
const DECKS_KEY='kards_decks_v1';
let pool=[],plist=[],ppage=1;
let deck={id:null,name:'我的新卡组',main:'Germany',ally:'',cards:{}};   // cards: id->count

const $=id=>document.getElementById(id);
const byId={};
const cardsReady=getCards().then(cs=>{cs.forEach(c=>byId[c.id]=c);});

/* ---------- 官方卡组代码（%%）支持 ----------
 * 格式：%%<主国数字><盟国数字>|<1张的ID>;<2张的ID>;<3张的ID>;<4张的ID>
 * 国家：1=德国 2=英国 3=日本 4=苏联 5=美国 6=法国 7=意大利
 * 卡牌 2 字符短 ID → 本站卡牌 ID 对照来自 importmap.json（按英文卡名预生成）。
 * 官方代码不含总部（39 张 + 游戏内自选总部）。 */
const IMPORT_MAP={map:{},rev:{},ok:false};
const CODE_OF_NATION={'Germany':'1','Britain':'2','Japan':'3','Soviet':'4','USA':'5','France':'6','Italy':'7'};
function loadImportMap(){
  return loadJson('importmap.json?v=1',{tries:2,timeout:15000,validate:d=>d&&d.map&&d.nations})
    .then(d=>{
      IMPORT_MAP.map=d.map;
      IMPORT_MAP.rev={};
      for(const iid in d.map){const cid=d.map[iid];if(!(cid in IMPORT_MAP.rev))IMPORT_MAP.rev[cid]=iid;}
      IMPORT_MAP.ok=true;
    }).catch(()=>{});
}
function parseOfficialCode(raw){
  const code=String(raw||'').replace(/\s+/g,'');
  const m=code.match(/^%%(\d)(\d)\|([0-9A-Za-z;]*)$/);
  if(!m)throw new Error('官方代码格式异常');
  const mainF={1:'Germany',2:'Britain',3:'Japan',4:'Soviet',5:'USA',6:'France',7:'Italy'}[+m[1]];
  const allyF={1:'Germany',2:'Britain',3:'Japan',4:'Soviet',5:'USA',6:'France',7:'Italy'}[+m[2]]||'';
  if(!mainF)throw new Error('阵营编号无法识别');
  const cards={},unknown=[];
  m[3].split(';').forEach((seg,idx)=>{
    const mult=Math.min(idx+1,DECK_RULE.maxCopies);
    for(let j=0;j<seg.length;j+=2){
      const iid=seg.slice(j,j+2);
      const cid=IMPORT_MAP.map[iid];
      if(!cid){unknown.push(iid);continue;}
      cards[cid]=Math.max(cards[cid]||0,mult);
    }
  });
  return {name:'导入的卡组',main:DECK_RULE.majors.includes(mainF)?mainF:'Germany',ally:allyF,cards,unknown};
}
function officialCode(){
  if(!IMPORT_MAP.ok)return '';
  const regions=['','','',''];
  for(const id in deck.cards){
    const iid=IMPORT_MAP.rev[id];
    if(!iid)continue;
    const n=deck.cards[id];
    if(n>=1&&n<=4)regions[n-1]+=iid;
  }
  const main=CODE_OF_NATION[deck.main]||'5';
  const ally=deck.ally?(CODE_OF_NATION[deck.ally]||'0'):'0';
  return '%%'+main+ally+'|'+regions.join(';');
}

/* ---------- 卡组存取 ---------- */
function loadDecks(){ try{return JSON.parse(localStorage.getItem(DECKS_KEY)||'[]');}catch(e){return[];} }
function saveDecks(ds){ try{localStorage.setItem(DECKS_KEY,JSON.stringify(ds));}catch(e){} }
function deckSize(){ let n=0; for(const k in deck.cards)n+=deck.cards[k]; return n; }
function deckSizeOf(obj){ let n=0; for(const k in obj)n+=obj[k]; return n; }
function hqCount(){ let n=0; for(const id in deck.cards){const c=byId[id]; if(c&&tr('CardType',c.type)==='总部')n+=deck.cards[id];} return n; }
function allowedFactions(){ return new Set([deck.main,deck.ally,DECK_RULE.neutral].filter(Boolean)); }

/* 作弊模式：卡池含全部卡牌（含衍生牌），同一张牌可放超过 4 张（总部也可多张）；
   卡组总数仍受 40 张限制。 */
let cheat=false;
try{cheat=localStorage.getItem('kards_deck_cheat')==='1';}catch(e){}
function applyCheatUI(){
  const box=$('dcheat'); if(!box)return;
  box.checked=cheat;
  const note=$('dcheatNote'); if(note)note.hidden=!cheat;
  document.body.classList.toggle('cheat-on',cheat);
  const t=$('deckRules');
  if(t)t.textContent=cheat?'作弊模式：单张牌可放超过 4 张、可用衍生牌（卡组仍需 40 张）'
    :'官方规则：恰好 40 张 · 单卡上限 4 张 · 总部限 1 张 · 主阵营 + 盟军 + 中立';
}
function setCheat(on){
  cheat=!!on;
  try{localStorage.setItem('kards_deck_cheat',cheat?'1':'0');}catch(e){}
  applyCheatUI(); refreshPool();
  $('dmsg').textContent=cheat?'作弊模式已开启：同一张牌可放超过 4 张，也能使用衍生牌。':'作弊模式已关闭：恢复官方规则。';
}

function addCard(id){
  const c=byId[id]; if(!c)return;
  const msg=m=>{$('dmsg').textContent=m;setTimeout(()=>{if($('dmsg').textContent===m)$('dmsg').textContent='';},2500);};
  /* 卡组总张数始终受 40 张限制 */
  if(deckSize()>=DECK_RULE.size){msg('卡组已满 40 张。');return false;}
  if(!cheat){
    if(!allowedFactions().has(c.faction)){msg('这张牌不属于主阵营 / 盟军 / 中立，不能加入。');return false;}
    if(tr('CardType',c.type)==='总部'&&hqCount()>=DECK_RULE.maxHQ){msg('总部只能带 1 张。');return false;}
    if((deck.cards[id]||0)>=DECK_RULE.maxCopies){msg('单卡上限 4 张。');return false;}
  }
  deck.cards[id]=(deck.cards[id]||0)+1;
  renderDeck();renderPoolRow(id);
  return true;
}
function removeCard(id){
  if(!deck.cards[id])return;
  if(--deck.cards[id]<=0)delete deck.cards[id];
  renderDeck();renderPoolRow(id);
}

/* ---------- 池子浏览 ---------- */
function refreshPool(){
  const allowed=allowedFactions();
  const q=$('dq').value.trim().toLowerCase();
  const fSel=$('dfaction').value, tSel=$('dtype').value, cSel=$('dcost').value;
  pool=cards.filter(c=>{
    const ft=tr('Faction',c.faction), ct=tr('CardType',c.type);
    if(!cheat){
      /* 衍生牌（只能被生成）不能进卡组；作弊模式除外 */
      if(typeof isDerived==='function'&&isDerived(c))return false;
      if(!DECK_RULE.majors.includes(c.faction)&&c.faction!==DECK_RULE.neutral&&!(DECK_RULE.minors.includes(c.faction)&&allowed.has(c.faction)))return false;
      if(fSel==='allowed'&&!allowed.has(c.faction))return false;
      if(fSel==='main'&&c.faction!==deck.main)return false;
      if(fSel==='ally'&&(!deck.ally||c.faction!==deck.ally))return false;
      if(fSel==='Neutral'&&c.faction!==DECK_RULE.neutral)return false;
    }
    if(tSel==='总部'){if(ct!=='总部')return false;}
    else{if(ct==='总部')return false; if(tSel&&ct!==tSel)return false;}
    if(cSel&&(cSel==='8'?COST(c.cost)<8:COST(c.cost)!==+cSel))return false;
    if(q&&!`${c.name} ${c.en} ${c.desc} ${c.keywords} ${kw(c.keywords)}`.toLowerCase().includes(q))return false;
    return true;
  });
  const s=$('dsort').value;
  pool.sort((a,b)=>s==='cost'?(COST(a.cost)-COST(b.cost))||a.name.localeCompare(b.name,'zh'):a.name.localeCompare(b.name,'zh'));
  ppage=1;
  $('poolCount').textContent='可用卡牌 '+pool.length+' 张';
  renderPool();
}
function renderPool(){
  const box=$('deckPool');
  const mp=Math.max(1,Math.ceil(pool.length/PER));
  if(ppage>mp)ppage=mp;
  const s=(ppage-1)*PER,arr=pool.slice(s,s+PER);
  if(!pool.length){box.innerHTML='<div class="pool-loading">没有符合筛选的卡牌。</div>';}
  else box.innerHTML=arr.map(c=>{
    const n=deck.cards[c.id]||0;
    return `<div class="pcard${n?' in-deck':''}" data-id="${esc(c.id)}" title="点击加入卡组">
      <img loading="lazy" src="${esc(c.img)}" alt="${esc(c.name)}">
      <b class="pc-cost" title="指挥点">${esc(c.cost||'0')}</b>
      <span class="pc-badge">${n?'×'+n:''}</span>
      <button class="pinfo" data-info="${esc(c.id)}" title="查看详情">ⓘ</button>
      <b class="pc-name" title="${esc(c.name)}">${esc(c.name)}</b>
      <span class="pc-meta">${esc(tr('Faction',c.faction))} · ${esc(tr('CardType',c.type))}</span>
    </div>`;
  }).join('');
  $('dpage').textContent=`第 ${ppage} / ${mp} 页`;
  $('dprev').disabled=ppage<=1;
  $('dnext').disabled=ppage>=mp;
  box.querySelectorAll('.pcard').forEach(el=>el.onclick=e=>{
    if(e.target.classList.contains('pinfo'))return;
    addCard(el.dataset.id);
  });
  box.querySelectorAll('.pinfo').forEach(b=>b.onclick=()=>openCardDetail(byId[b.dataset.info]));
}
function renderPoolRow(id){
  const el=$('deckPool').querySelector(`.pcard[data-id="${CSS.escape(id)}"]`);
  if(!el)return;
  const n=deck.cards[id]||0;
  el.classList.toggle('in-deck',n>0);
  el.querySelector('.pc-badge').textContent=n?'×'+n:'';
}

/* ---------- 卡组面板渲染 ---------- */
function renderDeck(){
  $('dcount').textContent=deckSize();
  $('dname').value=deck.name;
  const msg=[];
  if(cheat)msg.push('作弊模式');
  if(deckSize()>DECK_RULE.size)msg.push('超出 '+ (deckSize()-DECK_RULE.size)+' 张');
  if(deckSize()===DECK_RULE.size)msg.push('已满 40 张');
  if(!cheat&&hqCount()>DECK_RULE.maxHQ)msg.push('总部超限');
  $('dcountMsg').textContent=msg.join(' · ');
  $('dcount').style.color=deckSize()===DECK_RULE.size&&hqCount()<=DECK_RULE.maxHQ?'#4a6b2f':(deckSize()>DECK_RULE.size?'#a03325':'#2a2419');

  /* 卡组内容列表（按费用再名称排序） */
  const ids=Object.keys(deck.cards).map(k=>byId[k]).filter(Boolean)
    .sort((a,b)=>(COST(a.cost)-COST(b.cost))||a.name.localeCompare(b.name,'zh'));
  $('dcards').innerHTML=ids.length?ids.map(c=>`
    <div class="dk-row" data-id="${esc(c.id)}">
      <img class="dk-thumb" loading="lazy" src="${esc(c.img)}" alt="" title="查看详情">
      <b class="pcost">${esc(c.cost||'0')}</b>
      <span class="pname" title="${esc(c.name)}">${esc(c.name)}</span>
      <span class="pmeta">${esc(tr('Faction',c.faction))} · ${esc(tr('CardType',c.type))}</span>
      <span class="dk-ctrl"><button class="minus" title="减一张">−</button><b>×${deck.cards[c.id]}</b><button class="plus" title="加一张">＋</button></span>
    </div>`).join(''):'<div class="pool-loading">还没有卡牌，点击左侧卡牌加入。</div>';
  $('dsum').textContent=ids.length?`（${ids.length} 种）`:'';
  $('dcards').querySelectorAll('.dk-row').forEach(r=>{
    const id=r.dataset.id;
    r.querySelector('.plus').onclick=()=>addCard(id);
    r.querySelector('.minus').onclick=()=>removeCard(id);
    r.querySelector('.pname').onclick=()=>openCardDetail(byId[id]);
    r.querySelector('.dk-thumb').onclick=()=>openCardDetail(byId[id]);
  });

  /* 费用曲线 */
  const buckets=[0,0,0,0,0,0,0,0];
  for(const id in deck.cards){const c=byId[id];const k=Math.min(7,COST(c.cost));buckets[k]+=deck.cards[id];}
  const max=Math.max(1,...buckets);
  $('dcurve').innerHTML=buckets.map((n,i)=>`
    <div class="cb" title="${i===7?'8+':i} 费 ×${n}"><i style="height:${n?Math.round(n/max*100):0}%"></i><span>${n||''}</span><b>${i===7?'8+':i}</b></div>`).join('');

  /* 类型分布 */
  const types={};
  for(const id in deck.cards){const c=byId[id];const t=tr('CardType',c.type);types[t]=(types[t]||0)+deck.cards[id];}
  const order=['单位','指令','反制','总部'];
  $('dtypes').innerHTML=order.filter(t=>types[t]).map(t=>`<span class="ttag">${t} ${types[t]}</span>`).join('')||'<span class="dim">—</span>';

  renderPoolCountInDeck();
}
function renderPoolCountInDeck(){
  $('deckPool').querySelectorAll('.pcard').forEach(el=>{
    const n=deck.cards[el.dataset.id]||0;
    el.classList.toggle('in-deck',n>0);
    el.querySelector('.pc-badge').textContent=n?'×'+n:'';
  });
}

/* ---------- 我的卡组列表 ---------- */
function renderSaved(){
  const ds=loadDecks();
  $('dlist').innerHTML=ds.length?ds.map(d=>{
    let n=0;for(const k in d.cards)n+=d.cards[k];
    return `<div class="sv-row" data-id="${esc(d.id)}">
      <span class="sv-name">${esc(d.name)}</span>
      <span class="sv-meta">${esc(tr('Faction',d.main))}${d.ally?' + '+esc(tr('Faction',d.ally)):''} · ${n}/40 张</span>
      <span class="sv-btns"><button class="sv-load">载入</button><button class="sv-del">删除</button></span>
    </div>`;
  }).join(''):'<div class="pool-loading">还没有保存的卡组。</div>';
  $('dlist').querySelectorAll('.sv-row').forEach(r=>{
    r.querySelector('.sv-load').onclick=()=>{
      const d=loadDecks().find(x=>x.id===r.dataset.id);if(!d)return;
      deck={id:d.id,name:d.name,main:d.main,ally:d.ally||'',cards:Object.assign({},d.cards)};
      syncFactionSelects();refreshPool();renderDeck();
      $('dmsg').textContent='已载入「'+d.name+'」';
    };
    r.querySelector('.sv-del').onclick=()=>{
      saveDecks(loadDecks().filter(x=>x.id!==r.dataset.id));renderSaved();
      $('dmsg').textContent='卡组已删除';
    };
  });
}

/* ---------- 导入导出 ---------- */
function deckCode(){
  const payload={v:1,n:deck.name,m:deck.main,a:deck.ally,c:Object.entries(deck.cards)};
  return 'KARDS1.'+btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
}
function parseDeckCode(code){
  code=String(code||'').trim();
  if(!code.startsWith('KARDS1.'))throw new Error('不是有效的卡组代码');
  const payload=JSON.parse(decodeURIComponent(escape(atob(code.slice(7)))));
  if(!payload||payload.v!==1||!Array.isArray(payload.c))throw new Error('代码内容异常');
  const cards={};
  payload.c.forEach(([id,n])=>{if(byId[id]&&n>0)cards[id]=Math.min(+n,DECK_RULE.maxCopies);});
  return {name:String(payload.n||'导入的卡组'),main:payload.m,ally:payload.a||'',cards};
}

/* ---------- 详情弹窗 ---------- */
function openModal(){
  $('modal').hidden=false;document.body.classList.add('modal-open');
  const dlg=document.querySelector('#modal .dialog');if(dlg)dlg.scrollTop=0;
}
function closeModal(){$('modal').hidden=true;document.body.classList.remove('modal-open');}
function openCardDetail(c){
  if(!c)return;
  const row=(k,v)=>v?`<div class="row"><b>${k}</b>${window.richInline(v)}</div>`:'';
  $('detail').innerHTML=`<div class="detail"><img src="${esc(c.img)}"><div class="info"><h2>${esc(c.name)}</h2><div class="en">${esc(c.en)}</div>
  ${row('阵营',tr('Faction',c.faction))}${row('类型',[tr('CardType',c.type),tr('UnitType',c.unit)].filter(Boolean).join(' / '))}
  ${row('稀有度',tr('Rarity',c.rarity))}${row('套装',tr('CardSet',c.set))}
  ${row('数值',[c.cost?'指挥点 '+c.cost:'',c.attack||c.defense?'攻/防 '+c.attack+'/'+c.defense:'',c.range?'射程 '+c.range:''].filter(Boolean).join('　'))}
  ${row('关键词',kw(c.keywords))}${row('效果',c.desc)}</div></div>`;
  openModal();
}

/* ---------- 阵营选择 ---------- */
function syncFactionSelects(){
  const cur=deck.main,curA=deck.ally;
  const majors=DECK_RULE.majors.map(f=>`<option value="${f}">${tr('Faction',f)}</option>`).join('');
  $('dmain').innerHTML=majors;
  $('dmain').value=DECK_RULE.majors.includes(cur)?cur:'Germany';
  /* 盟军：主要国任选；官方代码可能带来法国/意大利等次要国盟军，保留该选项 */
  const extra=(DECK_RULE.minors.includes(curA)&&curA!==$('dmain').value)?`<option value="${curA}">${tr('Faction',curA)}</option>`:'';
  $('dally').innerHTML='<option value="">无盟军</option>'+DECK_RULE.majors.filter(f=>f!==$('dmain').value).map(f=>`<option value="${f}">${tr('Faction',f)}</option>`).join('')+extra;
  $('dally').value=(DECK_RULE.majors.includes(curA)||DECK_RULE.minors.includes(curA))&&curA!==$('dmain').value?curA:'';
}

/* ---------- 初始化 ---------- */
document.addEventListener('DOMContentLoaded',()=>{
  $('close').onclick=closeModal;$('mask').onclick=closeModal;
  document.addEventListener('keydown',e=>{if(!$('modal').hidden&&e.key==='Escape')closeModal();});

  ['dprev','dnext'].forEach(id=>$(id).onclick=()=>{ppage+=id==='dprev'?-1:1;renderPool();});
  ['dq','dfaction','dtype','dcost','dsort'].forEach(id=>$(id).addEventListener('input',refreshPool));

  $('dmain').onchange=()=>{deck.main=$('dmain').value;if(deck.ally===deck.main)deck.ally='';syncFactionSelects();refreshPool();renderDeck();};
  $('dally').onchange=()=>{deck.ally=$('dally').value;refreshPool();renderDeck();};
  $('dname').addEventListener('input',()=>{deck.name=$('dname').value||'未命名卡组';});

  $('dsave').onclick=()=>{
    if(deckSize()!==DECK_RULE.size){$('dmsg').textContent='必须恰好 40 张才能保存（当前 '+deckSize()+' 张）。';return;}
    if(hqCount()>DECK_RULE.maxHQ){$('dmsg').textContent='总部超过 1 张，无法保存。';return;}
    const ds=loadDecks();
    if(!deck.id)deck.id='d'+Date.now().toString(36);
    deck.name=$('dname').value.trim()||'未命名卡组';
    const rec={id:deck.id,name:deck.name,main:deck.main,ally:deck.ally,cards:deck.cards,updated:new Date().toISOString()};
    const i=ds.findIndex(x=>x.id===deck.id);
    if(i>=0)ds[i]=rec;else ds.unshift(rec);
    saveDecks(ds);renderSaved();
    $('dmsg').textContent='已保存「'+deck.name+'」';
  };
  $('dsaveas').onclick=()=>{
    if(deckSize()!==DECK_RULE.size){$('dmsg').textContent='必须恰好 40 张才能保存（当前 '+deckSize()+' 张）。';return;}
    deck.id='d'+Date.now().toString(36);
    deck.name=($('dname').value.trim()||'未命名卡组')+' 副本';
    $('dname').value=deck.name;
    const ds=loadDecks();ds.unshift({id:deck.id,name:deck.name,main:deck.main,ally:deck.ally,cards:Object.assign({},deck.cards),updated:new Date().toISOString()});
    saveDecks(ds);renderSaved();
    $('dmsg').textContent='已另存为「'+deck.name+'」';
  };
  $('dexport').onclick=()=>{
    const ta=$('dcodeta');ta.hidden=false;
    const off=officialCode();
    ta.value=(off?'官方游戏代码（不含总部，游戏内导入后自选总部）：\n'+off+'\n\n':'')
      +'本站代码（含卡组名称）：\n'+deckCode();
    ta.select();
    $('dmsg').textContent='代码已生成：官方代码可导入 KARDS 游戏客户端，本站代码可在任何设备的本页导入。';
  };
  $('dimport').onclick=()=>{
    const ta=$('dcodeta');ta.hidden=false;
    const raw=ta.value||'';
    const lineOff=raw.split('\n').map(s=>s.trim()).find(s=>s.startsWith('%%'));
    const lineK1=raw.split('\n').map(s=>s.trim()).find(s=>s.startsWith('KARDS1.'));
    if(!raw.trim()||(!lineOff&&!lineK1)){
      $('dmsg').textContent=lineOff===undefined&&!raw.trim()
        ?'先把卡组代码粘贴到文本框里，再点一次「导入代码」。'
        :'未识别代码格式：支持官方游戏代码（%% 开头）或本站代码（KARDS1. 开头）。';
      if(!raw.trim())ta.focus();
      return;
    }
    try{
      let d,extra='';
      if(lineOff){
        if(!IMPORT_MAP.ok)throw new Error('卡牌 ID 对照表未加载，请刷新页面重试');
        d=parseOfficialCode(lineOff);
        const n=deckSizeOf(d.cards);
        extra=`（${n} 张，官方代码不含总部，请自行添加 1 张总部）`;
        if(d.unknown.length)extra+=`，${d.unknown.length} 个卡牌 ID 未识别已跳过`;
      }else{
        d=parseDeckCode(lineK1);
      }
      deck={id:null,name:d.name,main:DECK_RULE.majors.includes(d.main)?d.main:'Germany',ally:d.ally,cards:d.cards};
      syncFactionSelects();refreshPool();renderDeck();
      $('dmsg').textContent='导入成功：'+d.name+extra;
    }catch(e){$('dmsg').textContent='导入失败：'+e.message;}
  };
  $('dnew').onclick=()=>{deck={id:null,name:'我的新卡组',main:deck.main,ally:'',cards:{}};syncFactionSelects();refreshPool();renderDeck();$('dmsg').textContent='已新建卡组';};
  $('dclear').onclick=()=>{deck.cards={};renderDeck();$('dmsg').textContent='已清空当前卡组';};

  const cheatBox=$('dcheat');
  if(cheatBox)cheatBox.onchange=e=>setCheat(e.target.checked);
  applyCheatUI();

  cardsReady.then(()=>{
    syncFactionSelects();
    refreshPool();renderDeck();renderSaved();
    loadImportMap().then(()=>{ if(IMPORT_MAP.ok)$('dmsg').textContent=''; });
  }).catch(()=>{$('deckPool').innerHTML='<div class="pool-loading">卡牌数据加载失败，请刷新重试。</div>';});
});
