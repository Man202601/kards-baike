let cards=[], shown=0, list=[];
const T={Faction:{Germany:'德国',Soviet:'苏联',USA:'美国',Britain:'英国',Japan:'日本',France:'法国',Italy:'意大利',Poland:'波兰',Finland:'芬兰',Anzac:'澳新军团',Neutral:'中立'},CardType:{Unit:'单位',Order:'指令',Countermeasure:'反制',Counter:'反制',Headquarters:'总部'},UnitType:{Infantry:'步兵',Fighter:'战斗机',Tank:'坦克',Bomber:'轰炸机',Artillery:'炮兵'},Rarity:{Standard:'普通',Limited:'限定',Special:'特殊',Elite:'精英'},CardSet:{Base:'基础',Basic:'基础',Allegiance:'忠诚',Expansion2019:'忠诚',TheatersOfWar:'战区',Campaign2020:'战区',Breakthrough:'突破',Legions:'军团',WorldAtWar:'世纪大战',BrothersInArms:'战友',WinterWar:'冬季战争',CovertOps:'秘密行动',CurrentExpansion:'秘密行动',BloodAndIron:'血与铁',NavalWarfare:'海战',Homefront:'国土阵线',OceaniaStorm:'澳新风暴',CallToArms:'战火号召',OnlySpawnable:'衍生牌',Special:'老兵'},Pool:{Permanent:'常备',Reserve:'预备',Reserved:'预备',Both:'常备/预备'},Keywords:{alpine:'山地',ambush:'伏击',blitz:'闪击',bond:'协力',covert:'隐蔽',deployment:'部署',destruction:'亡计',fury:'奋战',guard:'守护',mobilize:'动员',pincer:'钳击',salvage:'收缴',shock:'冲击',smokescreen:'烟幕'}};
const tr=(f,v)=>T[f]&&T[f][v]?T[f][v]:v;
const esc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const kw=s=>String(s||'').split(/[;,，]/).map(x=>tr('Keywords',x.trim())).filter(Boolean).join('、');

fetch('cards.json').then(r=>r.json()).then(d=>{
  cards=d;
  const fill=(id,field)=>{
    const el=document.getElementById(id);
    const vals=[...new Set(cards.map(c=>tr(field,c[field])).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh'));
    vals.forEach(v=>{const o=document.createElement('option');o.value=v;o.textContent=v;el.appendChild(o)});
  };
  fill('faction','Faction');fill('type','CardType');fill('set','CardSet');
  ['q','faction','type','set','sort'].forEach(id=>document.getElementById(id).addEventListener('input',apply));
  document.getElementById('clear').onclick=()=>{['q','faction','type','set'].forEach(id=>document.getElementById(id).value='');apply()};
  document.getElementById('moreBtn').onclick=render;
  document.getElementById('close').onclick=close;document.getElementById('mask').onclick=close;
  document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
  apply();
});

function apply(){list=cards.filter(c=>{
  const q=document.getElementById('q').value.trim().toLowerCase();
  if(q&&!`${c.name} ${c.en} ${c.desc} ${c.keywords} ${kw(c.keywords)}`.toLowerCase().includes(q))return false;
  if(document.getElementById('faction').value&&tr('Faction',c.faction)!==document.getElementById('faction').value)return false;
  if(document.getElementById('type').value&&tr('CardType',c.type)!==document.getElementById('type').value)return false;
  if(document.getElementById('set').value&&tr('CardSet',c.set)!==document.getElementById('set').value)return false;
  return true;
});
const sort=document.getElementById('sort').value;
list.sort((a,b)=>sort==='cost'?(parseInt(a.cost||99)-parseInt(b.cost||99))||a.name.localeCompare(b.name,'zh'):sort==='faction'?(tr('Faction',a.faction)||'').localeCompare(tr('Faction',b.faction)||'','zh')||a.name.localeCompare(b.name,'zh'):a.name.localeCompare(b.name,'zh'));
document.getElementById('count').textContent=`共 ${list.length} 张卡牌`;
document.getElementById('grid').innerHTML='';shown=0;render();
}

function render(){
  const end=Math.min(shown+120,list.length);
  const html=list.slice(shown,end).map((c,i)=>`<div class="card" data-i="${shown+i}"><img loading="lazy" src="${esc(c.img)}" alt=""><b>${esc(c.name)}</b><span>${esc(tr('Faction',c.faction))} · ${esc(tr('CardType',c.type))}${c.cost?' · '+esc(c.cost):''}</span></div>`).join('');
  document.getElementById('grid').insertAdjacentHTML('beforeend',html);
  shown=end;
  document.getElementById('more').style.display=shown<list.length?'block':'none';
  document.querySelectorAll('.card').forEach(el=>el.onclick=()=>open(list[+el.dataset.i]));
}

function open(c){
  const row=(k,v)=>v?`<div class="row"><b>${k}</b>${esc(v)}</div>`:'';
  const body=`<div class="detail"><img src="${esc(c.img)}"><div class="info"><h2>${esc(c.name)}</h2><div class="en">${esc(c.en)}</div>
  ${row('阵营',tr('Faction',c.faction))}${row('类型',[tr('CardType',c.type),tr('UnitType',c.unit)].filter(Boolean).join(' / '))}
  ${row('稀有度',tr('Rarity',c.rarity))}${row('套装',tr('CardSet',c.set))}${row('卡池',tr('Pool',c.pool))}
  ${row('数值',[c.cost?'指挥点 '+c.cost:'',c.attack||c.defense?'攻/防 '+c.attack+'/'+c.defense:'',c.range?'射程 '+c.range:''].filter(Boolean).join('　'))}
  ${row('关键词',kw(c.keywords))}${row('效果',c.desc)}${row('背景',c.history)}
  ${row('来源','kards.miraheze.org/wiki/'+c.title)}</div></div>`;
  document.getElementById('detail').innerHTML=body;
  document.getElementById('modal').hidden=false;
}
function close(){document.getElementById('modal').hidden=true}
