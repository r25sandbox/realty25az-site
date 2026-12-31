const {chromium,webkit}=require('playwright');
const fs=require('fs'),path=require('path'),http=require('http');
const root=__dirname, repo=path.resolve(root,'../..'), tape=JSON.parse(fs.readFileSync(path.join(repo,'assets/data/market-tape.json')));
const mime={'.css':'text/css','.js':'application/javascript','.html':'text/html','.woff2':'font/woff2','.jpg':'image/jpeg','.png':'image/png'};
const serve=http.createServer((req,res)=>{let p=path.join(root,req.url.split('?')[0].replace(/^\//,''));if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);res.end();return}res.writeHead(200,{'Content-Type':mime[path.extname(p)]||'text/plain'});res.end(fs.readFileSync(p))});
const report=[];let engine='';
async function test(browser,width,mode='valid',js=true){
 const context=await browser.newContext({viewport:{width,height:850},javaScriptEnabled:js}); const page=await context.newPage();let errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!(mode==='unavailable'&&/503/.test(m.text())))errors.push(m.text())});
 await page.route('https://www.realty25az.com/**',route=>{const u=new URL(route.request().url());if(u.pathname==='/assets/data/market-tape.json'){
 const data=structuredClone(tape);if(mode==='invalid')data.areas[0].lean='X';if(mode==='flat'){data.rate.value=data.rate.prior;data.rate.direction='flat';data.rate.delta_pts=0}
 return route.fulfill({status:mode==='unavailable'?503:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(data)});}
 const p=path.join(repo,u.pathname);if(fs.existsSync(p))return route.fulfill({status:200,contentType:mime[path.extname(p)]||'application/octet-stream',headers:{'Access-Control-Allow-Origin':'*'},body:fs.readFileSync(p)});return route.fulfill({status:404,body:''});
 });
 await page.route('https://fonts.googleapis.com/**',route=>route.fulfill({status:200,contentType:'text/css',body:'/* external Archivo not available in isolated test */'}));
 await page.goto('http://127.0.0.1:'+serve.address().port+'/preview.html');
 if(js)await page.waitForFunction(()=>document.querySelector('#r25-tape .r25-tape-rate-val')!==null||document.querySelector('#r25-tape')?.innerText.includes('unavailable'));
 await page.evaluate(()=>document.fonts.ready);
 const measure=()=>page.evaluate(()=>({doc:document.documentElement.scrollWidth,viewport:innerWidth,overflow:[...document.querySelectorAll('[data-r25-chrome] *')].filter(e=>e.getClientRects().length&&getComputedStyle(e).position!=='fixed'&&!e.classList.contains('skip')).map(e=>({text:e.className?.toString(),left:Math.round(e.getBoundingClientRect().left),right:Math.round(e.getBoundingClientRect().right)})).filter(x=>x.right>innerWidth+1||x.left<-1).slice(0,12),tape:document.querySelector('#r25-tape').innerText,navVisible:getComputedStyle(document.querySelector('#nav')).display!=='none'}));
 const initial=await measure();const checks={initialNoOverflow:initial.doc<=width&&initial.overflow.length===0};
 if(js){checks.tapeCorrect=mode==='valid'?initial.tape.includes(tape.rate.value)&&initial.tape.includes(tape.week_label):mode==='flat'?initial.tape.includes(tape.rate.prior)&&initial.tape.includes('−'):initial.tape.includes('Market tape unavailable');if(width<=900){await page.locator('#burger').click();checks.menuOpened=(await page.locator('#burger').getAttribute('aria-expanded'))==='true';}
 await page.locator('.nav-drop-btn').click();checks.resourcesOpened=await page.locator('#resources-menu').isVisible();const expanded=await measure();checks.expandedNoOverflow=expanded.doc<=width&&expanded.overflow.length===0;
 await page.keyboard.press('Escape');checks.escapeDropdown=(await page.locator('.nav-drop-btn').getAttribute('aria-expanded'))==='false'&&await page.locator('.nav-drop-btn').evaluate(e=>document.activeElement===e);if(width<=900){await page.keyboard.press('Escape');checks.escapeNav=(await page.locator('#burger').getAttribute('aria-expanded'))==='false'&&await page.locator('#burger').evaluate(e=>document.activeElement===e);}
 report.push({engine,width,mode,js,checks,initial,expanded,errors});
 }else{checks.noJsNav=initial.navVisible&&await page.locator('#resources-menu').isVisible();report.push({engine,width,mode,js,checks,initial,errors});}
 await context.close();
}
(async()=>{await new Promise(r=>serve.listen(0,'127.0.0.1',r));try{for(const [name,kind] of [['chromium',chromium],['webkit',webkit]]){engine=name;const browser=await kind.launch({headless:true});try{for(const w of [320,390,901,1280])await test(browser,w);await test(browser,390,'invalid');await test(browser,390,'flat');await test(browser,390,'unavailable');await test(browser,320,'valid',false);await test(browser,1280,'valid',false);}finally{await browser.close()}}}finally{serve.close()}console.log(JSON.stringify(report,null,2));let failures=report.filter(r=>Object.values(r.checks).some(x=>!x)||r.errors.length);if(failures.length){console.error('FAIL: '+failures.length+' cases; see check details');process.exitCode=1}else{console.log('PASS: '+report.length+' isolated browser cases')}})().catch(e=>{console.error(e);serve.close();process.exitCode=1});
