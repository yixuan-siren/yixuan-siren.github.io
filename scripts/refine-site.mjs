// The managed-content build calls this last so generated pages share the same navigation.
import fs from 'node:fs';
import {parseHTML} from 'linkedom';
import path from 'node:path';
const home=JSON.parse(fs.readFileSync('content/home.json','utf8'));
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
const menu=[['Home','/'],['About','/about/'],['Updates','/research-blog/'],['Publications','/publications/'],['Portfolio','/portfolio/'],['SIREN','/siren/'],['CV','/documents/Yixuan-Song-CV.pdf']];
function shell(route,art){
 const active=route.startsWith('/post/')?'/research-blog/':route.startsWith('/portfolio-collections/')?'/portfolio/':route.startsWith('/research-blog/')?'/research-blog/':route;
 const links=menu.map(([label,url])=>`<a href="${url}"${active===url?' aria-current="page"':''}${label==='CV'?' class="nav-cv" aria-label="CV (PDF)"':''}>${label}</a>`).join('');
 const header=`<header id="SITE_HEADER" class="ed-header${art?' over-art':''}"><div class="ed-nav-inner"><a class="ed-name" href="/">Yixuan Song<span>, Ph.D.</span></a><nav class="ed-links" aria-label="Main navigation">${links}</nav><details class="ed-menu"><summary>Menu</summary><nav aria-label="Mobile navigation">${links}</nav></details></div></header>`;
 const profiles=[...home.profiles,{label:'GitHub',url:'https://github.com/EE-Shuan-Song'},{label:'Weibo',url:'https://weibo.com/u/2009934663'}];
 const copyright = `© <time data-current-year>${new Date().getFullYear()}</time> Yixuan Song`;
 const colophon = route === '/publications/'
  ? `<a href="https://dash.cloudflare.com/4ae45a1395066b82a04a05b42b4d14e8/web-analytics/overview?siteTag~in=2467e0d7653844e69ac586fae53aee09&amp;excludeBots=Yes" rel="noreferrer" aria-label="Website analytics (Cloudflare)" title="Website analytics" style="text-decoration:none">${copyright}</a>`
  : `<span>${copyright}</span>`;
 const footer=`<footer id="SITE_FOOTER" class="ed-footer"><div id="contact" class="ed-foot-inner"><div><p class="ed-signature">Yixuan Song</p><p>Graduate School of Oceanography<br>University of Rhode Island</p></div><div class="ed-contact"><a href="mailto:${esc(home.contactEmail)}">${esc(home.contactEmail)}</a><div class="ed-profiles">${profiles.map(x=>`<a href="${esc(x.url)}">${esc(x.label)}</a>`).join('')}</div></div><div class="ed-colophon">${colophon}<a href="/artwork/">Artwork &amp; Credits</a></div></div></footer>`;
 return {header,footer};
}
const keywords={
 'prana-2027':['prana 2027','MATLAB','PIV and PTV'],
 'gelcam':['Sediment traps','Time-lapse imaging','Carbon flux'],
 'minion':['Lagrangian floats','Autonomous observation','Particle imaging'],
 'first-research-cruise':['North Atlantic','Instrument deployment','Particle breakup'],
 'disaggregation-tank':['Marine aggregates','Oscillating flow','High-speed imaging'],
 'lake-tahoe':['Lake Tahoe','Field sampling','Particle fragmentation'],
 'stokes-second-problem':['Oscillatory flow','Analytical solution','Particle image velocimetry']
};
const projectRoot='/portfolio-collections/my-portfolio/';
const publishedProjects=fs.readdirSync('content/managed/portfolio').filter(f=>f.endsWith('.json'))
 .map(f=>JSON.parse(fs.readFileSync('content/managed/portfolio/'+f,'utf8'))).filter(p=>!p.draft);
const redirects=new Map();
for(const p of publishedProjects){
 if(!p.legacySlug)continue;
 if(!/^project-title-[1356]$/.test(p.legacySlug)||redirects.has(p.legacySlug)||!/^[-a-z0-9]+$/.test(p.slug)) throw Error('Invalid project alias for '+p.slug);
 redirects.set(p.legacySlug,projectRoot+p.slug+'/');
}
const focus=[['Ocean Instrumentation','Autonomous observing systems and underwater sensing.'],['Particle Dynamics','Experiments on particle deformation, breakup, and settling.'],['Ocean Processes','Particle transport, episodic export, and ocean carbon cycling.']];
const files=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(dir,e.name)):e.name.endsWith('.html')?[path.join(dir,e.name)]:[]);
for(const file of files('site')){
 const route=file.replace(/^site(?:\/_mobile)?/,'').replace(/index\.html$/,'');
 let s=fs.readFileSync(file,'utf8');const before=s;
 const legacy=route.startsWith(projectRoot) && route.slice(projectRoot.length,-1);
 if(redirects.has(legacy)){
  const target=redirects.get(legacy);
  const link=esc(target);
  const redirect='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Project moved | Yixuan Song</title><link rel="canonical" href="https://yixuan-siren.github.io'+link+'"><meta http-equiv="refresh" content="0;url='+link+'"></head><body><a href="'+link+'">Continue to the project</a></body></html>';
  if(s!==redirect)fs.writeFileSync(file,redirect);
  continue;
 }
 for(const [slug,target] of redirects)s=s.replaceAll(projectRoot+slug+'/',target);
 const paint=['/','/siren/','/about/','/publications/','/portfolio/','/research-blog/'].includes(route);
 const {header,footer}=shell(route,paint);
 // Match only the website header/footer. Posts also contain article-level headers.
 s=s.replace(/<header\b(?=[^>]*\bid="SITE_HEADER")[^>]*>[\s\S]*?<\/header>/,()=>header)
    .replace(/<footer\b(?=[^>]*\bid="SITE_FOOTER")[^>]*>[\s\S]*?<\/footer>/,()=>footer);
 if(['/siren/','/artwork/'].includes(route)&&!s.includes('class="ed-nav-inner"'))s=s.replace(/<header\b[^>]*>[\s\S]*?<\/header>/,()=>header).replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/,()=>footer);
 if(!s.includes('href="/editorial.css'))s=s.replace('</head>','<link rel="stylesheet" href="/editorial.css"></head>');
 s=s.replace('<div id="contact"></div>',''); // legacy mid-page duplicate anchor
 if(['/siren/','/artwork/'].includes(route)&&!s.includes('src="/site.js'))s=s.replace('</head>','<script src="/site.js" defer></script></head>');
 if(route==='/siren/'){
  if(!s.includes('class="proposal-note"'))s=s.replace('<h1 id="siren-title">','<p class="proposal-note"><img src="./mark.svg" alt="">Proposed laboratory</p><h1 id="siren-title">');
 }
 if(route==='/'){
  const banner="<figure class=\"shore-banner\"><img src=\"/assets/paintings/northeaster.webp\" width=\"1920\" height=\"1316\" alt=\"White spray rises where blue-green waves break against dark rocks.\" fetchpriority=\"high\"><figcaption>Winslow Homer, <cite>Northeaster</cite> (1895, reworked by 1901). The Metropolitan Museum of Art, New York. <a href=\"https://www.metmuseum.org/art/collection/search/11130\">Image source · The Met</a></figcaption></figure>";
  if(s.includes('class="shore-banner"'))s=s.replace(/<figure class="shore-banner">[\s\S]*?<\/figure>/,()=>banner);
  else s=s.replace(/<main\b[^>]*\bid="PAGES_CONTAINER"[^>]*>/,m=>m+banner);
  s=s.replace('>Yixuan Song, PhD<','>Yixuan Song, Ph.D.<');
  if(!s.includes('class="ed-affiliation"'))s=s.replace(/(>Postdoctoral Research Fellow<\/span><\/span><\/p>)/,'$1<p class="ed-affiliation">Graduate School of Oceanography<br>University of Rhode Island</p>');
  if(!s.includes('class="ed-focus"'))s=s.replace(/(<div id="comp-kgrz2xr0"[^>]*>[\s\S]*?<\/p>)/,m=>m+'<dl class="ed-focus">'+focus.map(([n,t])=>`<div><dt>${n}</dt><dd>${t}</dd></div>`).join('')+'</dl>');
 }
 if(route==='/research-blog/'){
  const d=parseHTML(s).document;
  const take=selector=>{const el=d.querySelector('main '+selector);if(!el)throw Error('Missing '+selector+' in '+file);return el.outerHTML};
  const banner=take('.sea-masthead'),categories=take('.blog-category-nav'),gallery=take('.blog-photo-gallery');
  const directory=take('.blog-directory').replace(/(<span class="blog-directory-year">)([\s\S]*?)(<\/span>)/g,(_,open,html,close)=>{
   const label=html.replace(/<\/?small\b[^>]*>/g,'');
   const [date,note]=label.split(' · ');
   const normalized=date.replace(/^(\d{4})-(\d{2})-(\d{2})$/,(_,y,m,day)=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(+y,+m-1,+day))));
   const compact=normalized.replace(/^([A-Za-z]+)(?= \d{1,2},)/,month=>month.slice(0,3));
   return open+compact+(note?' <small class="archive-status">· '+note+'</small>':'')+close;
  });
  const archive='<section class="research-archive" aria-label="Research updates"><div class="archive-tools">'+categories+'<input class="local-search" type="search" aria-label="Search updates" placeholder="Search updates"></div><details class="archive-photos" open><summary>Field and lab photos</summary>'+gallery+'</details>'+directory+'<p class="archive-empty" role="status" hidden>No updates match your search.</p></section>';
  s=s.replace(/(<main\b[^>]*>)[\s\S]*?<\/main>/,(_m,opening)=>opening+banner+archive+'</main>');
 }
 if(route==='/portfolio/'){
  const intro='<p class="portfolio-intro">I study how particles move through water, from experiments in an oscillating tank to observations with cameras and drifting floats at sea.</p>';
  // Replace the migrated welcome paragraph on both layouts when building from the archived source.
  s=s.replace(/<div id="[^"]*_comp-l2ra0yve"[^>]*>\s*<p\b[^>]*><span[^>]*>Welcome to my portfolio\.[^<]*<\/span><\/p><\/div>|<p class="portfolio-intro">[^<]*<\/p>/,()=>intro);

  // Leave gallery link wrappers and the managed-content insertion markers untouched.
  s=s.replace(/<a\b[^>]*href="\/portfolio-collections\/my-portfolio\/([^/"]+)\/"[^>]*>\s*<div class="gallery-item-container[^>]*>/g,(m,slug,offset)=>{
   if(!keywords[slug]||s.slice(offset+m.length).startsWith('<span class="ed-keywords"'))return m;
   const id='keywords-'+slug;
   return m.replace('<a ','<a aria-describedby="'+id+'" ').replace(/( aria-describedby="[^"]*"){2}/,' aria-describedby="'+id+'"')+`<span class="ed-keywords" id="${id}">${keywords[slug].map(esc).join(' · ')}</span>`;
  });
 }
 s=s.replace(/href="\/research-blog\/\?category=(research|firmware|fun|others)"/g,'href="/research-blog/categories/$1/"');
 if(!s.includes('data-current-year')||!s.includes('class="ed-nav-inner"'))throw Error('Unrecognized layout '+file);
 if(s!==before)fs.writeFileSync(file,s);
}

// Render addressable archives from the same finished index, including without JavaScript.
for (const root of ['site','site/_mobile']) {
 const index=fs.readFileSync(root+'/research-blog/index.html','utf8');
 const d=parseHTML(index).document;
 const cards=[...d.querySelectorAll('.blog-directory-card')];
 const categories=[...d.querySelectorAll('[data-blog-filter]')].filter(n=>n.dataset.blogFilter!=='all');
 const collections=categories.map(n=>({slug:n.dataset.blogFilter,label:n.textContent,group:'categories',cards:cards.filter(c=>c.dataset.blogCategory===n.dataset.blogFilter)}));
 const tags=new Map();
 for(const card of cards){
  const route=card.querySelector('a').getAttribute('href');
  const article=parseHTML(fs.readFileSync(path.join(root,route,'index.html'),'utf8')).document;
  for(const a of article.querySelectorAll('main a[href^="/research-blog/tags/"]')){
   const slug=a.getAttribute('href').split('/')[3],label=a.textContent.trim();
   if(!slug||!label)continue;
   if(!tags.has(slug))tags.set(slug,{slug,label,group:'tags',cards:[]});
   if(!tags.get(slug).cards.includes(card))tags.get(slug).cards.push(card);
  }
 }
 for(const {group,slug,label,cards:items} of [...collections,...tags.values()]){
  const route='/research-blog/'+group+'/'+slug+'/';
  const nav=d.querySelector('.blog-category-nav').cloneNode(true);
  for(const link of nav.querySelectorAll('[data-blog-filter]')){
   link.removeAttribute('aria-current');
   if(group==='categories'&&link.dataset.blogFilter===slug)link.setAttribute('aria-current','page');
  }
  const title=esc(label),context='<div class="archive-context"><h2>'+title+'</h2><span>'+items.length+' '+(items.length===1?'post':'posts')+'</span></div>';
  const page=index.replace(/<title>[\s\S]*?<\/title>/,()=>'<title>'+title+' | Research &amp; Updates | Yixuan Song</title>')
   .replace(/(<link\b[^>]*href="https:\/\/yixuan-siren\.github\.io)\/research-blog\/("[^>]*rel="canonical")/,'$1'+route+'$2')
   .replace(d.querySelector('.blog-category-nav').outerHTML,()=>nav.outerHTML)
   .replace('<section class="research-archive"', '<section data-archive-view="'+group+'" data-archive-slug="'+slug+'" class="research-archive"')
   .replace(d.querySelector('.blog-directory').outerHTML,()=>context+'<div class="blog-directory">'+items.map(c=>c.outerHTML).join('')+'</div>');
  const folder=path.join(root,route);fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,'index.html'),page);
 }
}

// Only the canonical project pages belong in the sitemap.
const sitemapFile='site/sitemap.xml';
const sitemap=fs.readFileSync(sitemapFile,'utf8').replace(/<url><loc>https:\/\/yixuan-siren\.github\.io\/portfolio-collections\/my-portfolio\/[^<]*<\/loc><\/url>/g,'');
const projectLinks=publishedProjects.map(p=>'<url><loc>https://yixuan-siren.github.io'+projectRoot+p.slug+'/</loc></url>').join('');
fs.writeFileSync(sitemapFile,sitemap.replace('</urlset>',projectLinks+'</urlset>'));
