// All interactions run locally; there are no Wix runtime or analytics requests.
(async()=>{
const archiveURL=new URL(location.href);
const category=archiveURL.searchParams.get('category');
if(archiveURL.pathname==='/research-blog/'&&['research','firmware','fun','others'].includes(category)){
  archiveURL.pathname+='categories/'+category+'/';archiveURL.searchParams.delete('category');
  location.replace(archiveURL.href);return;
}
if(matchMedia('(max-width: 767px)').matches&&document.body.dataset.variant==='desktop'){
  try{
    const response=await fetch('/_mobile'+location.pathname+(location.pathname.endsWith('/')?'index.html':'/index.html'),{cache:'no-cache'});
    if(!response.ok)throw Error('Mobile layout unavailable');
    const mobile=new DOMParser().parseFromString(await response.text(),'text/html');
    document.head.querySelectorAll('style,link[rel=stylesheet]').forEach(el=>el.remove());
    mobile.head.querySelectorAll('style,link[rel=stylesheet]').forEach(el=>document.head.append(document.importNode(el,true)));
    document.body.replaceWith(document.importNode(mobile.body,true));
    document.querySelector('meta[name=viewport]').content='width=320, user-scalable=yes';
  }catch(error){console.warn(error.message)}
}
document.querySelectorAll('[data-current-year]').forEach(el=>el.textContent=new Date().getFullYear());
const sizeLegacyGrid=()=>document.documentElement.style.setProperty('--ed-grid-scale', Math.min(1, document.documentElement.clientWidth/980));
sizeLegacyGrid();window.addEventListener('resize',sizeLegacyGrid);
const menu=document.querySelector('.ed-menu');
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&menu?.open){menu.open=false;menu.querySelector('summary').focus()}
});
document.addEventListener('click',event=>{if(menu?.open&&!menu.contains(event.target))menu.open=false});
function layoutPortfolio(){
  if(document.body.dataset.page!=='portfolio')return;
  document.querySelectorAll('.pro-gallery-margin-container').forEach(container=>{
    const width=container.clientWidth;const mobile=document.body.dataset.variant==='mobile';
    const cols=mobile?1:3;const gap=mobile?20:40;const size=(width-gap*(cols-1))/cols;
    const items=[...container.querySelectorAll('.gallery-item-container')];
    const height=Math.ceil(items.length/cols)*(size+gap)-gap;
    container.style.height=height+'px';container.parentElement.style.height=height+'px';
    items.forEach((item,i)=>{
      const link=item.closest('a.item-link-wrapper');
      const tile=link||item;
      Object.assign(tile.style,{position:'absolute',display:'block',width:size+'px',height:size+'px',left:(i%cols)*(size+gap)+'px',top:Math.floor(i/cols)*(size+gap)+'px'});
      if(link)Object.assign(item.style,{position:'relative',width:'100%',height:'100%',left:'0',top:'0'});
      item.querySelectorAll('.gallery-item-wrapper,.gallery-item-content,.item-hover-flex-container,.gallery-item-hover').forEach(el=>{el.style.width=size+'px';el.style.height=size+'px'});
    });
  });
}
layoutPortfolio();window.addEventListener('resize',layoutPortfolio);
// Mobile styles can finish loading after the replacement layout is inserted.
if(document.body.dataset.page==='portfolio'){
  document.querySelectorAll('.pro-gallery-margin-container').forEach(container=>{
    let lastWidth=container.clientWidth;
    new ResizeObserver(()=>{if(container.clientWidth!==lastWidth){lastWidth=container.clientWidth;layoutPortfolio()}}).observe(container);
  });
}
document.querySelectorAll('[data-go]').forEach(el=>el.addEventListener('click',()=>location.assign(el.dataset.go)));
// Restore image enlargement without a proprietary gallery service.
function openImage(img){
  const dialog=document.createElement('dialog');dialog.className='photo-dialog';const close=document.createElement('button');close.textContent='×';close.setAttribute('aria-label','Close image');const full=document.createElement('img');full.src=img.src;full.alt=img.alt;dialog.append(close,full);document.body.append(dialog);close.onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove());dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});dialog.showModal();
}
document.querySelectorAll('.gallery-item-container').forEach(item=>{
  if(document.body.dataset.page?.startsWith('project-')){
    item.classList.remove('clickable');
    item.querySelectorAll('.item-action').forEach(action=>{action.removeAttribute('role');action.removeAttribute('tabindex');action.setAttribute('aria-hidden','true')});
    return;
  }
  const img=item.querySelector('img[data-hook="gallery-item-image-img"],img');
  if(!img||item.closest('a')||item.querySelector('video'))return;
  item.tabIndex=0;item.setAttribute('role','button');item.setAttribute('aria-label',`Enlarge ${img.alt||'image'}`);
  item.addEventListener('click',()=>openImage(img));item.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openImage(img)}});
});
document.querySelectorAll('button[aria-label="Expand image"]').forEach(button=>button.addEventListener('click',()=>{const img=button.closest('[data-hook="image-viewer"]')?.querySelector('img');if(img)openImage(img)}));
const photoStrip=document.querySelector('.blog-photo-strip');
if(photoStrip){
  const controls=document.querySelector('.blog-photo-controls');
  const [previous,next]=controls.querySelectorAll('button');
  const updatePhotoControls=()=>{
    const end=photoStrip.scrollWidth-photoStrip.clientWidth;
    controls.hidden=end<1;
    previous.disabled=photoStrip.scrollLeft<1;
    next.disabled=photoStrip.scrollLeft>=end-1;
  };
  for(const button of [previous,next]){
    button.addEventListener('click',()=>{
      const step=photoStrip.children[1].offsetLeft-photoStrip.children[0].offsetLeft;
      const behavior=matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
      photoStrip.scrollBy({left:step*Number(button.dataset.photoDirection),behavior});
    });
  }
  photoStrip.addEventListener('scroll',updatePhotoControls,{passive:true});
  new ResizeObserver(updatePhotoControls).observe(photoStrip);
  updatePhotoControls();
}
// Filter directory cards by category, and combine the filter with search.
const archiveView=document.querySelector('.research-archive');
const selectedCategory=archiveView?.dataset.archiveView==='categories'?archiveView.dataset.archiveSlug:'all';
const archiveSearch=document.querySelector('.research-archive .local-search');
const applyBlogFilters=()=>{
  const q=(document.querySelector('.local-search')?.value||'').trim().toLowerCase();
  let shown=0;
  document.querySelectorAll('.blog-directory [data-hook="post"]').forEach(card=>{
    card.hidden=(selectedCategory!=='all'&&card.dataset.blogCategory!==selectedCategory)||!card.textContent.toLowerCase().includes(q);
    if(!card.hidden)shown++;
  });
  const empty=document.querySelector('.archive-empty');if(empty)empty.hidden=shown>0;
};
archiveSearch?.addEventListener('input',applyBlogFilters);
if(archiveSearch&&new URLSearchParams(location.search).has('search'))archiveSearch.focus();
document.querySelectorAll('[data-blog-filter]').forEach(link=>{if(archiveView?.dataset.archiveView!=='tags'&&link.dataset.blogFilter===selectedCategory)link.setAttribute('aria-current','page')});
applyBlogFilters();
// Search filters visible posts in the directory.
function openSearch(anchor){
  if(document.querySelector('.local-search'))return;
  const input=document.createElement('input');input.className='local-search';input.type='search';input.placeholder='Search posts';input.setAttribute('aria-label','Search posts');anchor.before(input);input.focus();
  input.addEventListener('input',()=>{if(document.querySelector('.blog-directory'))applyBlogFilters();else document.querySelectorAll('[data-hook="post"]').forEach(card=>card.hidden=!card.textContent.toLowerCase().includes(input.value.toLowerCase()))});
}
document.querySelectorAll('button[aria-label="Search"],[role="button"][aria-label="Search"]').forEach(button=>{
  button.addEventListener('click',()=>openSearch(button));
  if(button.tagName!=='BUTTON')button.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openSearch(button)}});
});
if(new URLSearchParams(location.search).has('search')){const list=document.querySelector('[data-hook="post-list"]');if(list)openSearch(list);}
document.querySelectorAll('button[aria-label="More actions"]').forEach(button=>button.addEventListener('click',()=>{
  const actions=button.closest('[data-hook="post"]')?.querySelector('[data-hook="post-main-actions-desktop"]')||document.querySelector('[data-hook="post-main-actions-desktop"]');
  if(!actions)return;
  const dialog=document.createElement('dialog');dialog.className='share-dialog';dialog.setAttribute('aria-label','Share this post');
  const close=document.createElement('button');close.textContent='Close';close.onclick=()=>dialog.close();
  const title=document.createElement('p');title.textContent='Share this post';dialog.append(title,actions.cloneNode(true),close);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove());dialog.showModal();
}));
document.addEventListener('click',async event=>{
  const button=event.target.closest('button[aria-label^="Share via"]');if(!button)return;
  const post=button.closest('[data-hook="post"]');
  const path=post?.querySelector('a[href*="/post/"]')?.getAttribute('href')||'/post/template-how-to-write-a-recipe-post-2/';
  const url=new URL(path,location.origin).href;const encoded=encodeURIComponent(url);const label=button.getAttribute('aria-label');
  if(label==='Share via link'){
    try{await navigator.clipboard.writeText(url);button.setAttribute('aria-label','Link copied');const status=document.createElement('span');status.setAttribute('role','status');status.textContent='Link copied';button.after(status)}catch{window.prompt('Copy this link',url)}
    return;
  }
  const destinations={'Share via Facebook':`https://www.facebook.com/sharer/sharer.php?u=${encoded}`,'Share via X (Twitter)':`https://twitter.com/intent/tweet?url=${encoded}`,'Share via LinkedIn':`https://www.linkedin.com/sharing/share-offsite/?url=${encoded}`};
  if(destinations[label])window.open(destinations[label],'_blank','noopener,noreferrer');
});
})();
