import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
const manifest=JSON.parse(fs.readFileSync('migration/manifest.json','utf8'));
assert.equal(manifest.failures.length,0,'Asset downloads must succeed');
let checked=0;const errors=[];
const portfolioRoot='/portfolio-collections/my-portfolio/';
const projectFiles=fs.readdirSync('content/managed/portfolio').filter(f=>f.endsWith('.json'))
  .map(f=>JSON.parse(fs.readFileSync('content/managed/portfolio/'+f,'utf8'))).filter(p=>!p.draft);
const projectPaths=projectFiles.map(p=>portfolioRoot+p.slug+'/');
const credits=JSON.parse(fs.readFileSync('content/managed/project-collaborators.json','utf8'));
const moved=new Map(projectFiles.filter(p=>p.legacySlug).map(p=>[portfolioRoot+p.legacySlug+'/',portfolioRoot+p.slug+'/']));
const sitemap=fs.readFileSync('site/sitemap.xml','utf8');
for(const route of projectPaths)assert(sitemap.includes(route+'</loc>'),route);
assert(!sitemap.includes(portfolioRoot+'project-title-'));
function checkLocal(url,base,context){
  if(!url||/^(?:https?:|mailto:|data:|#|tel:)/.test(url))return;
  const resolved=new URL(url,'https://local.test'+base);let file=path.join('site',decodeURIComponent(resolved.pathname));
  if(resolved.pathname.endsWith('/'))file=path.join(file,'index.html');
  if(!fs.existsSync(file)){errors.push(`${context}: missing ${file}`);return;}
  if(resolved.hash&&file.endsWith('.html')){
    const {document:d}=parseHTML(fs.readFileSync(file,'utf8'));
    if(!d.getElementById(decodeURIComponent(resolved.hash.slice(1))))errors.push(`${context}: missing anchor ${resolved.hash}`);
  }
  checked++;
}
for(const page of manifest.pages)for(const mobile of [false,true]){
  const route=page.route;const file=path.join('site',mobile?'_mobile':'',route,'index.html');
  const {document:d}=parseHTML(fs.readFileSync(file,'utf8'));
  assert(d.querySelector('title')?.textContent,`Title required: ${file}`);
  if(moved.has(route)){
    const target=moved.get(route);
    assert.equal(d.querySelector('meta[http-equiv="refresh"]')?.getAttribute('content'),'0;url='+target,file);
    assert.equal(d.querySelector('link[rel="canonical"]')?.getAttribute('href'),'https://yixuan-siren.github.io'+target,file);
    assert.equal(d.querySelector('a')?.getAttribute('href'),target,file);
    assert(fs.existsSync(path.join('site',mobile?'_mobile':'',target,'index.html')),file);
    continue;
  }
  assert(d.querySelector('#contact'),`Contact anchor required: ${file}`);
  for(const el of d.querySelectorAll('[href],[src],[poster]')){
    for(const attr of ['href','src','poster'])if(el.hasAttribute(attr)){
      const url=el.getAttribute(attr);
      if(attr!=='href'&&/^https?:/.test(url))errors.push(`${file}: external ${attr} ${url}`);
      checkLocal(url,route,file);
    }
  }
  for(const el of d.querySelectorAll('[srcset],[srcSet]'))errors.push(`${file}: unresolved srcset`);
  for(const s of d.querySelectorAll('script'))if(!/^\/site\.js(?:\?v=[a-f0-9]+)?$/.test(s.getAttribute('src')||''))errors.push(`${file}: unexpected script`);
  const css=[...d.querySelectorAll('style,[style]')].map(el=>el.tagName==='STYLE'?el.textContent:el.getAttribute('style')).join('\n');
  for(const match of css.matchAll(/url\(['"]?([^)'"\s]+)['"]?\)/g))checkLocal(match[1],route,file);
}
// SIREN is a single responsive page outside the migrated desktop/mobile pairs.
const sirenRoute='/siren/';
const sirenFile='site/siren/index.html';
const siren=parseHTML(fs.readFileSync(sirenFile,'utf8')).document;
for(const el of siren.querySelectorAll('[href],[src]')){
  for(const attr of ['href','src'])if(el.hasAttribute(attr))checkLocal(el.getAttribute(attr),sirenRoute,sirenFile);
}
assert(siren.querySelector('meta[name="robots"]')?.getAttribute('content').split(/[,\s]+/).includes('noindex'));
for(const homeFile of ['site/index.html','site/_mobile/index.html']){
  const home=parseHTML(fs.readFileSync(homeFile,'utf8')).document;
  assert.equal(home.querySelectorAll('header .ed-links a[href="/siren/"]').length,1,`Missing SIREN navigation entry in ${homeFile}`);
}
for(const asset of manifest.assets){
  const file='site/assets/'+asset.file;assert(fs.statSync(file).size>0,`Empty asset ${file}`);
  if(file.endsWith('.pdf'))assert(fs.readFileSync(file).subarray(0,4).toString()==='%PDF','Invalid PDF');
}
for(const doc of manifest.documents||[]){const file=path.join('site',doc.file);assert(fs.readFileSync(file).subarray(0,4).toString()==='%PDF',`Invalid PDF ${file}`);}
if(errors.length){console.error(errors.join('\n'));process.exit(1)}
console.log(`Passed: ${manifest.pages.length} desktop pages, ${manifest.pages.length} mobile layouts, ${manifest.assets.length} assets, ${checked} internal references.`);
// The migration manifest covers the original routes. Also check managed posts,
// project details and the independent responsive pages.
function htmlFiles(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?htmlFiles(path.join(dir,e.name)):e.name.endsWith('.html')?[path.join(dir,e.name)]:[])}
const all=htmlFiles('site');
for(const file of all){
 const d=parseHTML(fs.readFileSync(file,'utf8')).document;
 const route=file.replace(/^site(?:\/_mobile)?/,'').replace(/index\.html$/,'');
 if(moved.has(route))continue;
 assert(!d.querySelector('a[href*="/my-portfolio/project-title-"]'),file);
 if(route.startsWith(portfolioRoot)){
  assert(projectPaths.includes(route),file);
  const article=d.querySelector('article.cruise-blog-post');
  assert(article?.querySelector('.cruise-blog-back[href="/portfolio/"]'),file);
  assert.equal(d.querySelector('link[rel="canonical"]')?.getAttribute('href'),'https://yixuan-siren.github.io'+route,file);
  const names=credits[route.split('/').at(-2)];
  assert.equal(article.querySelectorAll('.project-collaborators').length,names?.length?1:0,file);
  if(names)assert(article.querySelector('h1 + .project-collaborators')?.textContent.endsWith(names.join(', ')),file);
 }
 for(const s of ['.ed-links','.ed-menu nav']){
  const nav=[...d.querySelectorAll(s+' a')];
  assert.deepEqual(nav.map(a=>a.textContent),['Home','About','Updates','Publications','Portfolio','SIREN','CV'],file);
  assert.equal(nav.filter(a=>a.hasAttribute('aria-current')).length,route==='/artwork/'?0:1,file);
 }
 assert.equal(d.querySelectorAll('#contact').length,1,file);
 assert(!d.querySelector('[data-contact-form]'),file);
 assert(d.querySelector('footer a[href="/artwork/"]')&&d.querySelector('footer [data-current-year]'),file);
 for(const el of d.querySelectorAll('[href],[src],[poster]'))for(const attr of ['href','src','poster'])if(el.hasAttribute(attr)){
  const u=el.getAttribute(attr);if(u.startsWith('#')&&u.length>1)assert(d.getElementById(decodeURIComponent(u.slice(1))),file+' '+u);else checkLocal(u,route,file);
 }
 if(route==='/')assert.equal(d.querySelectorAll('main > .shore-banner img[src="/assets/paintings/northeaster.webp"]').length,1,file);
 if(route==='/publications/')assert.equal(d.querySelectorAll('main > .art-along-the-shore img[src="/assets/paintings/along-the-shore.webp"]').length,1,file);
 if(route==='/artwork/'){
  const destination=src=>d.querySelector('img[src$="/'+src+'.webp"]').closest('article').querySelector('.ed-kicker').getAttribute('href');
  assert.equal(destination('northeaster'),'/');assert.equal(destination('along-the-shore'),'/publications/');
 }
 if(route.startsWith('/research-blog/')){
  const archive=d.querySelector('main > .research-archive');
  assert(archive && d.querySelector('main > .sea-masthead h1'),file);
  assert.equal(archive.querySelectorAll('input[type="search"][aria-label]').length,1,file);
  assert.equal(archive.querySelectorAll('[data-blog-filter]').length,5,file);
  assert(archive.querySelector('details[open] > .blog-photo-gallery .blog-photo-strip img'),file);
  const categoryRoute=route.match(/^\/research-blog\/(categories|tags)\/([^/]+)\/$/);
  for(const a of archive.querySelectorAll('[data-blog-filter]'))assert.equal(a.getAttribute('href'),a.dataset.blogFilter==='all'?'/research-blog/':'/research-blog/categories/'+a.dataset.blogFilter+'/',file);
  if(categoryRoute){
   assert.equal(d.querySelector('link[rel=canonical]').getAttribute('href'),'https://yixuan-siren.github.io'+route,file);
   assert.equal(archive.dataset.archiveSlug,categoryRoute[2],file);
   assert(archive.querySelector('.archive-context h2'),file);
   if(categoryRoute[1]==='categories'){
    const index=parseHTML(fs.readFileSync(path.resolve(path.dirname(file),'../../index.html'),'utf8')).document;
    const urls=(root,sel)=>[...root.querySelectorAll(sel)].map(n=>n.getAttribute('href'));
    assert.deepEqual(urls(archive,'.blog-directory-card>a'),urls(index,'.blog-directory-card[data-blog-category="'+categoryRoute[2]+'"]>a'),file);
    assert.equal(archive.querySelector('[data-blog-filter][aria-current]').dataset.blogFilter,categoryRoute[2],file);
   }
  }
  const posts=[...archive.querySelectorAll('.blog-directory-card')];
  const links=posts.map(n=>n.querySelector('a')?.getAttribute('href'));
  assert(posts.length>0 && posts.every(n=>n.querySelector('h2')&&n.querySelector('.blog-directory-year')),file);
  assert(links.every(Boolean)&&new Set(links).size===links.length,file);
 }
 if(route==='/portfolio/'){
  const projects=[...d.querySelectorAll('a.item-link-wrapper[href^="/portfolio-collections/my-portfolio/"]')];
  assert.deepEqual(projects.map(a=>a.getAttribute('href')).sort(),[...projectPaths].sort(),file);
  assert.equal(new Set(projects.map(a=>a.getAttribute('href'))).size,projects.length,file);
  for(const project of projects){
   const labels=project.querySelectorAll('.ed-keywords');
   assert.equal(labels.length,1,project.getAttribute('href'));
   assert.equal(project.getAttribute('aria-describedby'),labels[0].id,file);
  }
 }
 if(route==='/about/'||route==='/')assert.equal(d.querySelectorAll('.art-cannon-rock').length,route==='/about/'?1:0);
}
if(errors.length){console.error(errors.join('\n'));process.exit(1)}
console.log('Validated shared navigation, footer and file references in '+all.length+' HTML layouts.');
