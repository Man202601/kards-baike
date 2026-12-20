/* cards.js — 全卡牌图鉴页：筛选 / 搜索 / 分页 / 详情弹窗（依赖 common.js） */
const PER=24;
let list=[],page=1,cardReady=false;

getCards().then(()=>{initFilters();apply();}).catch(()=>showLoadError('卡牌图鉴',()=>getCards().then(()=>{initFilters();apply();})));
/* 兜底看门狗：图鉴仍为空且未报错时自动补拉（共 5 次，覆盖约 1 分钟） */
let guard=0;
function guardCards(){
  if(cardReady)return;
  if(document.querySelector('#grid .load-error'))return;
  if(guard>=5)return;
  guard++;
  getCards().then(()=>{if(!cardReady){initFilters();apply();}}).catch(()=>{});
}
setTimeout(guardCards,3500);setTimeout(guardCards,9000);setTimeout(guardCards,20000);
setTimeout(guardCards,40000);setTimeout(guardCards,60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)guardCards();});
window.addEventListener('online',()=>{if(navigator.onLine)guardCards();});

function initFilters(){
  /* 数据键是小写（faction/type/set），翻译表键是首字母大写（Faction/CardType/CardSet），需映射 */
  const KEYS={Faction:'faction',CardType:'type',CardSet:'set'};
  const fill=(id,field)=>{
    const el=document.getElementById(id);
    [...el.querySelectorAll('option:not([value=""])')].forEach(o=>o.remove());
    [...new Set(cards.map(c=>tr(field,c[KEYS[field]]||c[field])).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh')).forEach(v=>{
      const o=document.createElement('option');o.value=v;o.textContent=v;el.appendChild(o);
    });
  };
  fill('faction','Faction');fill('type','CardType');fill('set','CardSet');
  /* 主页阵营入口：cards.html?faction=Germany 预筛选 */
  try{
    const qp=new URLSearchParams(location.search).get('faction');
    if(qp){const v=tr('Faction',qp);if(v)document.getElementById('faction').value=v;}
  }catch(e){}
  ['q','faction','type','set','sort'].forEach(id=>document.getElementById(id).addEventListener('input',()=>{page=1;apply();}));
  document.getElementById('clear').onclick=()=>{['q','faction','type','set'].forEach(id=>document.getElementById(id).value='');page=1;apply();};
  document.getElementById('prevPage').onclick=()=>{if(page>1){page--;render();}};
  document.getElementById('nextPage').onclick=()=>{if(page<maxPage()){page++;render();}};
  document.getElementById('pageJump').onchange=e=>{page=+e.target.value;render();};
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
  list.sort((a,b)=>sort==='cost'?(COST(a.cost)-COST(b.cost))||a.name.localeCompare(b.name,'zh'):sort==='faction'?(tr('Faction',a.faction)||'').localeCompare(tr('Faction',b.faction)||'','zh')||a.name.localeCompare(b.name,'zh'):a.name.localeCompare(b.name,'zh'));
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
  cardReady=true;
}
/* 弹窗开关：打开时锁定背景滚动 */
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
