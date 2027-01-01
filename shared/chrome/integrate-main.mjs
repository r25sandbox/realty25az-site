import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import postcss from 'postcss';
import {execFileSync} from 'node:child_process';
const root=process.cwd(), out=path.join(root,'stage-root'), shared=path.join(root,'shared/chrome');
const read=p=>fs.readFileSync(p,'utf8'), sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const header=read(path.join(shared,'header.html')),footer=read(path.join(shared,'footer.html'));
const sitemap=read(path.join(root,'sitemap.xml'));
const routes=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]));
assert(routes.length>0&&routes.every(u=>u.origin==='https://www.realty25az.com'&&u.pathname.endsWith('/')));
const pages=[...routes.map(u=>u.pathname.slice(1)+'index.html'),'404.html'];
assert.equal(new Set(pages).size,pages.length,'duplicate sitemap route');
const redirect='resources/housing-signal/index.html';
// Build an isolated release candidate, never rewrite source pages or production workflow.
assert(!fs.existsSync(out),'stage-root already exists; use a fresh checkout');
fs.mkdirSync(out);fs.cpSync(path.join(root,'assets'),path.join(out,'assets'),{recursive:true});
const passthrough=['resources/rental-comp/app.html',redirect];
for(const rel of passthrough){const dest=path.join(out,rel);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(root,rel),dest);}
assert(read(path.join(root,redirect)).includes('url=https://signal.realty25az.com/'),'unexpected redirect target');
fs.mkdirSync(path.join(out,'shared/chrome'),{recursive:true});
const localCss=read(path.join(shared,'chrome.css')).replaceAll('https://www.realty25az.com/assets/fonts/','/assets/fonts/');
fs.writeFileSync(path.join(out,'shared/chrome/chrome.css'),localCss);
for(const f of ['navigation.js','market-tape.js'])fs.copyFileSync(path.join(shared,f),path.join(out,'shared/chrome',f));
// These selectors belong to the canonical chrome. Generic body .wrap/.btn and app quote styles remain.
const chromeSel=/\.(?:site-header|site-footer|header-inner|header-tools|header-text|brand-phone|brand|wordmark|nav(?:-drop(?:-btn|-panel)?)?|burger|footer-inner|footer-base|fcol|eho|skip|r25-tape(?:-[\w-]+)?|r25-area-name|r25-npre|r25-mood|r25-lean)(?![\w-])/;
const css=postcss.parse(read(path.join(root,'assets/css/site.css')));
css.walkRules(rule=>{const keep=rule.selectors.filter(s=>!chromeSel.test(s));if(!keep.length)rule.remove();else if(keep.length!==rule.selectors.length)rule.selectors=keep;});
fs.writeFileSync(path.join(out,'assets/css/site-body.css'),css.toString());
// Preserve original home-only quote and iOS markdown download implementations, extracting app-only code.
const banner=read(path.join(root,'assets/js/site-banner.js')), legacy=read(path.join(root,'assets/js/site.js'));
const slice=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert(i>=0&&j>i);return s.slice(i,j)};
const el=slice(banner,'  function el(','  function renderTape(');
const quote=slice(banner,'  function renderStrip(','  fetch(dataUrl)');
fs.writeFileSync(path.join(out,'assets/js/home-quote.js'),"(function(){\n  var stripSlot=document.querySelector('.home #r25-strip.hero-quote');if(!stripSlot)return;\n  var font=document.createElement('link');font.rel='stylesheet';font.href='https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400;1,6..72,500&display=swap';document.head.appendChild(font);\n"+el+quote+"\n  fetch('https://www.realty25az.com/assets/data/market-tape.json',{cache:'no-cache',credentials:'omit'}).then(function(r){if(!r.ok)throw Error('quote unavailable');return r.json();}).then(function(d){renderStrip(d.quotes||[]);}).catch(function(){});\n})();\n");
const iosAt=legacy.indexOf('  // iOS Safari');assert(iosAt>=0);
fs.writeFileSync(path.join(out,'assets/js/markdown-download.js'),'(function(){\n'+legacy.slice(iosAt));
// A staged pricing request must NEVER touch the real service. Preserve the modal and use a local test endpoint.
const modalPath=path.join(out,'assets/js/pricing-modal.js'), originalModal=read(modalPath);
const modal=originalModal.replace('var ENDPOINT="https://rentalcomp-proxy.alik-levin.workers.dev/inspection-request";','var ENDPOINT="/__r25_staging__/inspection-request";');
assert.notEqual(modal,originalModal);fs.writeFileSync(modalPath,modal);
const manifest={stage_only:true,passthrough:passthrough.map(p=>({path:p,sha256:sha(read(path.join(root,p)))})),canonical_commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),chrome_version:JSON.parse(read(path.join(shared,'manifest.json'))).version,chrome_files:{},pages:[]};
for(const f of ['header.html','footer.html','chrome.css','navigation.js','market-tape.js'])manifest.chrome_files[f]=sha(read(path.join(shared,f)));
for(const rel of pages.filter(p=>p!==redirect)){
 const src=read(path.join(root,rel));
 const a=src.indexOf('<a class="skip"'), hEnd=src.indexOf('</header>',a)+9;
 const fStart=src.indexOf('<footer class="site-footer">',hEnd),fEnd=src.indexOf('</footer>',fStart)+9;
 assert(a>=0&&hEnd>a&&fStart>hEnd&&fEnd>fStart,'unexpected template structure: '+rel);
 const oldHeader=src.slice(a,hEnd),originalBody=src.slice(hEnd,fStart),oldFooter=src.slice(fStart,fEnd);
 // GitHub Pages serves 404.html at the originally requested (possibly nested) URL.
 const body=rel==='404.html'?originalBody.replace('href="index.html"','href="/index.html"').replace('href="pricing/"','href="/pricing/"'):originalBody;
 assert.equal((oldHeader.match(/id="r25-tape"/g)||[]).length,1);
 const route=new URL(rel.replace(/index\.html$/,''),'https://www.realty25az.com/');
 const current=oldHeader.match(/href="([^"]+)"\s+aria-current="page"/);
 let newHeader=header;
 if(current){const exact=new URL(current[1],route).href;assert(newHeader.includes('href="'+exact+'"'),rel+' current nav missing');newHeader=newHeader.replace('href="'+exact+'"','href="'+exact+'" aria-current="page"');}
 const newFooter=footer.replace('https://www.realty25az.com/assets/img/EOH.jpg','/assets/img/EOH.jpg');
 let result=src.slice(0,a)+newHeader+body+newFooter+src.slice(fEnd);
 result=result.replace(/(<link rel="stylesheet" href="[^"]*)site\.css">/,'$1site-body.css">\n<link rel="stylesheet" href="/shared/chrome/chrome.css">');
 if(rel==='404.html')result=result.replaceAll('href="assets/','href="/assets/');
 result=result.replace('</head>','<meta name="robots" content="noindex,nofollow">\n</head>');
 result=result.replace(/<script src="[^"]*assets\/js\/site-banner\.js" defer><\/script>/,'<script src="/shared/chrome/market-tape.js" defer></script>'+(rel==='index.html'?'\n<script src="/assets/js/home-quote.js" defer></script>':''));
 result=result.replace(/<script src="[^"]*assets\/js\/site\.js" defer><\/script>/,'<script src="/shared/chrome/navigation.js" defer></script>\n<script src="/assets/js/markdown-download.js" defer></script>');
 assert(result.includes(body),'application markup changed: '+rel);assert(!result.includes('site-banner.js'));assert(!/src="[^"]*\/site\.js"/.test(result));
 const dest=path.join(out,rel);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,result);
 for(const m of body.matchAll(/href="([^"]+\.md)"/g)){const md=path.posix.normalize(path.posix.join(path.posix.dirname(rel),m[1]));assert(md.startsWith('library/')&&!md.includes('..'));fs.copyFileSync(path.join(root,md),path.join(out,md));}
 manifest.pages.push({path:rel,body_sha256:sha(originalBody),rendered_body_sha256:sha(body),old_header_sha256:sha(oldHeader),old_footer_sha256:sha(oldFooter),staged_sha256:sha(result)});
}
assert.equal(manifest.pages.length,pages.length-1);
for(const f of ['assets/css/site.css','assets/js/site.js','assets/js/site-banner.js'])fs.unlinkSync(path.join(out,f));
fs.writeFileSync(path.join(out,'robots.txt'),'User-agent: *\nDisallow: /\n');
fs.writeFileSync(path.join(out,'staging-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log('PASS: '+manifest.pages.length+' staged pages and one unchanged redirect, page body byte preservation, shared chrome hashes, local-only pricing endpoint, app-only scripts, no production source rewrite.');
