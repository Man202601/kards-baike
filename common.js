/* common.js — 全站共享：翻译表 / 工具函数 / 数据加载（带超时中断、重试与本地缓存兜底）
 * 背景：GitHub Pages CDN 对大文件（cards.json 1.8MB）出现过严重限速，fetch 响应体
 * 传输中途卡住时 Promise 会永久挂起（不成功也不失败）→ 必须用 AbortController 超时中断；
 * 只要成功加载过一次就写入 localStorage，之后每次打开先用缓存瞬时渲染，再后台刷新。 */

const T={Faction:{Germany:'德国',Soviet:'苏联',USA:'美国',Britain:'英国',Japan:'日本',France:'法国',Italy:'意大利',Poland:'波兰',Finland:'芬兰',Anzac:'澳新军团',Neutral:'中立'},CardType:{Unit:'单位',Order:'指令',Countermeasure:'反制',Counter:'反制',Headquarters:'总部'},UnitType:{Infantry:'步兵',Fighter:'战斗机',Tank:'坦克',Bomber:'轰炸机',Artillery:'炮兵'},Rarity:{Standard:'普通',Limited:'限定',Special:'特殊',Elite:'精英',Derived:'衍生牌'},CardSet:{Base:'基础',Basic:'基础',Allegiance:'忠诚',Expansion2019:'忠诚',TheatersOfWar:'战区',Campaign2020:'战区',Breakthrough:'突破',Legions:'军团',WorldAtWar:'世纪大战',BrothersInArms:'战友',WinterWar:'冬季战争',CovertOps:'秘密行动',CurrentExpansion:'秘密行动',BloodAndIron:'血与铁',NavalWarfare:'海战',Homefront:'国土阵线',OceaniaStorm:'澳新风暴',CallToArms:'战火号召',OnlySpawnable:'衍生牌',Special:'老兵'},Keywords:{alpine:'山地',ambush:'伏击',blitz:'闪击',bond:'协力',covert:'隐蔽',deployment:'部署',destruction:'亡计',fury:'奋战',guard:'守护',mobilize:'动员',pincer:'钳击',salvage:'收缴',shock:'冲击',smokescreen:'烟幕'}};
const tr=(f,v)=>T[f]&&T[f][v]?T[f][v]:v;
const esc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const kw=s=>String(s||'').split(/[;,，]/).map(x=>tr('Keywords',x.trim())).filter(Boolean).join('、');
const COST=n=>parseInt(n||0,10)||0;

/* 衍生牌（Derived）：只能由其它卡牌生成，**不能进牌组**，也**不参与游戏/竞技场选卡**，
   但要完整收录在全卡牌图鉴里。
   判定依据（与官方 OnlySpawnable 套装一致）：
     ① 套装为 OnlySpawnable —— 中立卫兵 / 中立营 / 军团 / 卫戍 / 坦克牌 / 惩戒 等 18 张
     ② 不属于任何卡池（pool 为空）—— 原始标记牌 legacy_*（7075 铝、天气、标准弹药…）
   注意：带关键词 OnlySpawnable 的 41 张**基础卡**（关键词描述"变老兵"，老兵卡本身不在库中）
        仍是可以正常进牌组的普通卡，不可误排除。 */
const isDerived=c=>!!(c&&(c.set==='OnlySpawnable'||!c.pool));

/* 数据加载：带重试与失败提示，避免偶发请求失败导致页面静默空白 */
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

/* 卡牌数据：缓存兜底 + 后台刷新 + 失败静默保留 */
const CARD_CACHE_KEY='kards_cards_cache_v3';
let cards=[];
const cardWaiters=[];
function getCards(){
  if(cards.length>0)return Promise.resolve(cards);
  /* ① 缓存兜底：立即返回 */
  try{
    const cached=JSON.parse(localStorage.getItem(CARD_CACHE_KEY)||'null');
    if(Array.isArray(cached)&&cached.length>0){cards=cached;cardWaiters.splice(0).forEach(f=>f(cards));return Promise.resolve(cards);}
  }catch(e){}
  /* ② 网络：1.8MB 大文件，CDN 限速时放宽到 30s×3 次 */
  return loadJson('cards.json?v=3',{timeout:30000,tries:3,validate:d=>Array.isArray(d)&&d.length>0}).then(d=>{
    cards=d;
    try{localStorage.setItem(CARD_CACHE_KEY,JSON.stringify(d));}catch(e){}
    cardWaiters.splice(0).forEach(f=>f(cards));
    return cards;
  });
}
function onCards(fn){ if(cards.length>0)fn(cards); else cardWaiters.push(fn); }

function showLoadError(name,retry){
  const box=document.getElementById('grid');
  if(!box)return;
  box.innerHTML='<div class="load-error"><b>'+name+'加载失败</b><span>网络或缓存暂时异常，已自动重试仍未成功。</span>'+
    '<button type="button" id="retryLoad">重新加载</button></div>';
  const btn=document.getElementById('retryLoad');
  if(btn)btn.onclick=retry;
}

/* 卡组构筑规则（KARDS 官方规则简化版） */
const DECK_RULE={size:40,maxCopies:4,maxHQ:1,neutral:'Neutral',
  majors:['Germany','Soviet','USA','Britain','Japan'],
  minors:['France','Italy','Poland','Finland','Anzac']};
