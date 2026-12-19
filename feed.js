/* feed.js — 资讯动态页：分类筛选 + 文章弹窗（依赖 common.js） */
let feed=[],feedCat='';
loadJson('feed.json?v=3',{validate:d=>Array.isArray(d)}).then(d=>{feed=d;initFeed();})
  .catch(()=>{const f=document.getElementById('feed');if(f)f.innerHTML='<div class="load-error">资讯加载失败，请刷新页面重试。</div>';});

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
    document.getElementById('detail').innerHTML=`<div class="info"><h2>${esc(f.title)}</h2><div class="en">${esc(f.cat)} · ${esc(f.source)}</div><div class="postbody">${window.richText(f.body)}</div></div>`;
    openModal();
  });
}
function openModal(){
  document.getElementById('modal').hidden=false;
  document.body.classList.add('modal-open');
  const dlg=document.querySelector('#modal .dialog');
  if(dlg)dlg.scrollTop=0;
}
function closeModal(){
  document.getElementById('modal').hidden=true;
  document.body.classList.remove('modal-open');
}
document.addEventListener('DOMContentLoaded',()=>{
  document.getElementById('close').onclick=closeModal;
  document.getElementById('mask').onclick=closeModal;
  document.addEventListener('keydown',e=>{
    if(document.getElementById('modal').hidden)return;
    if(e.key==='Escape')closeModal();
  });
});
