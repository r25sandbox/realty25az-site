import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
const root=process.cwd(), release=path.join(root,'release-root'), stage=path.join(root,'stage-root');
const lockPath='shared/chrome/release-lock.json', read=p=>fs.readFileSync(path.join(root,p)), sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const proof=JSON.parse(read(lockPath)), shared='shared/chrome/';
assert.equal(proof.kind,'unpublished-static-overlay');
const base=process.env.R25_BASE_SHA;
assert(/^[0-9a-f]{40}$/.test(base||''),'PR base SHA required for cutover check');
const existsAt=(p)=>{try{execFileSync('git',['cat-file','-e',base+':'+p],{stdio:'ignore'});return true}catch{return false}};
const exact=!existsAt(lockPath)||!execFileSync('git',['show',base+':'+lockPath]).equals(read(lockPath));
for(const [name,digest] of Object.entries(proof.package_hashes))assert.equal(sha(read(shared+name)),digest,'unreviewed package content '+name);
const version=JSON.parse(read(shared+'manifest.json')).version;
assert.equal(version,proof.chrome_version);
const paths=[...read('sitemap.xml').toString().matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1])).filter(u=>u.origin==='https://www.realty25az.com').map(u=>u.pathname.slice(1)+'index.html').filter(p=>p!=='resources/housing-signal/index.html');
paths.push('404.html');assert.equal(new Set(paths).size,paths.length);
const header=read(shared+'header.html').toString(),footer=read(shared+'footer.html').toString().replace('https://www.realty25az.com/assets/img/EOH.jpg','/assets/img/EOH.jpg');
for(const rel of paths){
 const s=read(rel).toString();
 assert.equal((s.match(/data-r25-region="header"/g)||[]).length,1,rel+' header');
 assert.equal((s.match(/data-r25-region="footer"/g)||[]).length,1,rel+' footer');
 const normalized=s.replace(/(<a href="[^"]+") aria-current="page"/g,'$1');
 assert(normalized.includes(header)&&normalized.includes(footer),rel+' canonical template drift');
 for(const ref of ['/shared/chrome/chrome.css','/shared/chrome/navigation.js','/shared/chrome/market-tape.js'])assert(s.includes(ref),rel+' required asset missing '+ref);
 assert(!s.includes('/__r25_staging__/inspection-request')&&!s.includes('content="noindex,nofollow"'),rel+' staging guard leakage');
}
const excluded=execFileSync('git',['ls-files','-z','--','*.html'],{encoding:'utf8'}).split('\0').filter(Boolean).filter(p=>!p.startsWith(shared)&&!paths.includes(p));
for(const rel of excluded)assert(!/id="r25-tape"|class="site-header"|data-r25-region="header"/.test(read(rel).toString()),'unregistered chrome consumer '+rel);
if(exact){
 assert.equal(proof.changed_files.length,38,'unexpected cutover scope');
 for(const f of proof.changed_files){
  assert.equal(sha(read(f.path)),f.after_sha256,'approved postimage differs '+f.path);
  if(f.before_sha256===null)assert(!existsAt(f.path),'new file already exists '+f.path);
  else assert.equal(sha(execFileSync('git',['show',base+':'+f.path])),f.before_sha256,'approved preimage differs '+f.path);
 }
 for(const f of proof.unchanged_passthrough)assert.equal(sha(read(f.path)),f.sha256,'protected passthrough differs '+f.path);
 for(const rel of ['CNAME','robots.txt','sitemap.xml','assets/data/market-tape.json','assets/js/pricing-modal.js','assets/css/site.css','assets/js/site.js','assets/js/site-banner.js']){
  assert(existsAt(rel),'missing protected base '+rel);
  assert(read(rel).equals(execFileSync('git',['show',base+':'+rel])),'non-chrome file changed: '+rel);
 }
 console.log('PASS: approved cutover exact pre/postimage, 38 files, protected production source and canonical package.');
}
assert(read('assets/js/pricing-modal.js').includes('https://rentalcomp-proxy.alik-levin.workers.dev/inspection-request')&&!read('assets/js/pricing-modal.js').includes('/__r25_staging__/inspection-request'));
assert(!fs.existsSync(stage)&&!fs.existsSync(release),'QA directories must not preexist');
fs.mkdirSync(stage);fs.mkdirSync(release);
const copy=rel=>{const target=path.join(release,rel);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(path.join(root,rel),target)};
fs.cpSync(path.join(root,'assets'),path.join(release,'assets'),{recursive:true});
for(const rel of [...paths,'resources/housing-signal/index.html','resources/rental-comp/app.html',...Object.keys(proof.package_hashes).map(p=>shared+p)])copy(rel);
for(const rel of execFileSync('git',['ls-files','-z','--','library/*.md'],{encoding:'utf8'}).split('\0').filter(Boolean))copy(rel);
fs.writeFileSync(path.join(stage,'staging-manifest.json'),JSON.stringify({pages:paths.map(p=>({path:p}))}));
console.log('PASS: canonical markup/asset and consumer inventory gate; browser QA assembled from actual committed static pages.');
