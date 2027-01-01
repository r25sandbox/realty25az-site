import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
// Build the static cutover diff, never overwrite tracked source or deploy.
const root=process.cwd(),stage=path.join(root,'stage-root'),release=path.join(root,'release-root'),overlay=path.join(root,'release-overlay');
const read=(dir,rel)=>fs.readFileSync(path.join(dir,rel));
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const put=(dir,rel,bytes)=>{const dest=path.join(dir,rel);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,bytes)};
const exists=(dir,rel)=>fs.existsSync(path.join(dir,rel));
const manifest=JSON.parse(read(stage,'staging-manifest.json'));
assert(manifest.stage_only&&manifest.pages.length===35);
assert.equal(manifest.canonical_commit,execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim());
assert(!exists(root,'release-root')&&!exists(root,'release-overlay'));
fs.cpSync(stage,release,{recursive:true});
fs.mkdirSync(overlay);
const changes=[];
const write=(rel,bytes)=>{const before=exists(root,rel)?read(root,rel):null;assert(!before||!before.equals(bytes),'unexpected unchanged overlay entry: '+rel);put(overlay,rel,bytes);put(release,rel,bytes);changes.push({path:rel,before_sha256:before?sha(before):null,after_sha256:sha(bytes)});};
for(const p of manifest.pages){
 const original=read(root,p.path).toString('utf8'),staged=read(stage,p.path).toString('utf8');
 assert.equal(sha(Buffer.from(staged)),p.staged_sha256);
 const injected='<meta name="robots" content="noindex,nofollow">\n</head>';
 assert(staged.includes(injected),'missing staging indexing guard: '+p.path);
 const candidate=staged.replace(injected,'</head>');
 // All original head metadata remains identical except the approved stylesheet links.
 const originalHead=original.slice(0,original.indexOf('</head>'));
 const releaseHead=candidate.slice(0,candidate.indexOf('</head>'));
 let expectedHead=originalHead.replace(/(<link rel="stylesheet" href="[^"]*)site\.css">/,'$1site-body.css">\n<link rel="stylesheet" href="/shared/chrome/chrome.css">');
 if(p.path==='404.html')expectedHead=expectedHead.replaceAll('href="assets/','href="/assets/');
 assert.equal(releaseHead,expectedHead,'unexpected SEO/head change: '+p.path);
 const a=original.indexOf('</header>')+9,b=original.indexOf('<footer class="site-footer">',a);
 assert.equal(sha(Buffer.from(original.slice(a,b))),p.body_sha256);
 const body=p.path==='404.html'?original.slice(a,b).replace('href="index.html"','href="/index.html"').replace('href="pricing/"','href="/pricing/"'):original.slice(a,b);
 assert.equal(sha(Buffer.from(body)),p.rendered_body_sha256);
 assert(candidate.includes(body),'body lost: '+p.path);
 assert(!candidate.includes('/__r25_staging__/inspection-request'));
 write(p.path,Buffer.from(candidate));
}
for(const rel of ['assets/css/site-body.css','assets/js/home-quote.js','assets/js/markdown-download.js'])write(rel,read(stage,rel));
// The package's actual canonical CSS and JS, original pricing modal, existing legacy files and data are left in source untouched.
for(const rel of ['shared/chrome/chrome.css','shared/chrome/navigation.js','shared/chrome/market-tape.js','assets/js/pricing-modal.js','assets/css/site.css','assets/js/site.js','assets/js/site-banner.js','assets/data/market-tape.json','CNAME','robots.txt','sitemap.xml']){
 if(exists(root,rel))put(release,rel,read(root,rel));
 else if(exists(release,rel))fs.unlinkSync(path.join(release,rel));
 assert(!exists(root,rel)||read(release,rel).equals(read(root,rel)));
}
assert(!read(release,'assets/js/pricing-modal.js').includes('/__r25_staging__/inspection-request'));
assert(read(release,'assets/js/pricing-modal.js').includes('https://rentalcomp-proxy.alik-levin.workers.dev/inspection-request'));
fs.unlinkSync(path.join(release,'staging-manifest.json'));
for(const p of manifest.passthrough)assert.equal(sha(read(release,p.path)),p.sha256);
const migrated=new Set(manifest.pages.map(p=>p.path));
const inventory=execFileSync('git',['ls-files','-z','--','*.html'],{encoding:'utf8'}).split('\0').filter(Boolean).filter(p=>!p.startsWith('shared/chrome/')).filter(p=>!migrated.has(p)).map(p=>({path:p,legacyChrome:/id="r25-tape"|class="site-header"/.test(read(root,p).toString('utf8'))}));
console.log('Non-sitemap HTML inventory: '+JSON.stringify(inventory));
assert(!inventory.some(p=>p.legacyChrome),'unmigrated page uses legacy chrome');
assert.equal(changes.length,38);
assert(changes.every(p=>!['CNAME','robots.txt','sitemap.xml','assets/data/market-tape.json','assets/js/pricing-modal.js','resources/rental-comp/app.html','resources/housing-signal/index.html'].includes(p.path)));
const proof={kind:'unpublished-static-overlay',source_commit:manifest.canonical_commit,chrome_version:manifest.chrome_version,package_hashes:manifest.chrome_files,changed_files:changes,unchanged_passthrough:manifest.passthrough,other_html:inventory,rollback:'No deploy yet. After approval, merge only reviewed static overlay and package; revert the resulting merge PR with Alik approval if necessary.'};
fs.writeFileSync(path.join(root,'release-manifest.json'),JSON.stringify(proof,null,2)+'\n');
console.log('PASS: 38-file static overlay, original indexing/head settings, app body checksums, original pricing endpoint, tape/DNS/redirect/iframe untouched. No tracked source rewritten.');
