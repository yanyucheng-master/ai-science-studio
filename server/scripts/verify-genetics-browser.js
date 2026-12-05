// Local-only smoke and state checks. No profiles, credentials or AI providers.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=fileURLToPath(new URL('../../',import.meta.url)),web=resolve(root,'web'),out=process.env.GENETICS_QA_OUTPUT||resolve(root,'artifacts/genetics-textbook-v2/browser');await mkdir(out,{recursive:true});
const server=createServer(async(req,res)=>{
 const pathname=new URL(req.url,'http://local').pathname;
 if(pathname.startsWith('/api/')){report.api.push(pathname);res.writeHead(503);res.end();return;}
 if(pathname==='/health'){res.setHeader('Content-Type','application/json');res.end('{"ok":true,"aiConfigured":false}');return;}
 if(pathname==='/away'){res.setHeader('Content-Type','text/html');res.end('<title>Local away</title>BFCache navigation');return;}
 const p=resolve(web,pathname.slice(1)||'index.html');if(!p.startsWith(web+sep)){res.writeHead(400);res.end();return;}
 try{
  let data=await readFile(p);
  if(extname(p)==='.html')data=data.toString().replace(/<link\b[^>]*href="https:\/\/fonts\.(?:googleapis|gstatic)\.com[^"]*"[^>]*>/g,'');
  if(extname(p)==='.css')data=data.toString().replace(/@import\s+url\([^)]*fonts\.googleapis\.com[^)]*\);?/g,'');
  res.writeHead(200,{'Content-Type':({'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'})[extname(p)]||'application/octet-stream','Content-Security-Policy':"default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; font-src 'self'"});res.end(data);
 }catch{res.writeHead(404);res.end();}
});
server.listen(0,'127.0.0.1');await once(server,'listening');const base=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true,ignoreDefaultArgs:['--disable-back-forward-cache']}),report={sourceSHA:process.env.GENETICS_SOURCE_SHA||'uncommitted',browser:browser.version(),checks:[],errors:[],api:[],screenshots:[],layouts:[]};
let secondary;const contexts=[];
const check=(v,s)=>{assert.ok(v,s);report.checks.push(s);console.log('PASS',s);};
async function context(width=1366,height=1000,{engine=browser,routing=true}={}){const c=await engine.newContext({viewport:{width,height},hasTouch:width<=844,isMobile:width<=844,reducedMotion:'reduce'});contexts.push(c);if(routing)await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.pathname.startsWith('/api/')){report.api.push(u.pathname);return r.fulfill({status:503,body:''});}return u.origin===base?r.continue():r.fulfill({status:204,body:''});});await c.addInitScript(base=>{window.MASTER_LAB_API_URL=base;window.MASTER_LAB_SHORT_SHARE_API='';window.__copies=[];Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.__copies.push(text)}});window.addEventListener('pageshow',e=>window.__persisted=e.persisted);},base);c.on('page',p=>{p.on('pageerror',e=>report.errors.push(e.message));p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});});return c;}
async function generate(page,q){await page.locator('#questionInput').fill(q);await page.locator('#generateButton').click();await page.waitForFunction(q=>state.hasGenerated&&state.generatedQuestion===q&&!document.querySelector('#generationOverlay').classList.contains('show'),q);await page.evaluate(()=>{clearDemoTimers();clearReasoningTimers();});}
async function mathText(locator){return locator.evaluate(e=>{const c=e.cloneNode(true);c.querySelectorAll('[data-math-source]').forEach(n=>n.replaceWith(n.dataset.mathSource));return c.textContent;});}
async function settle(page){await page.waitForFunction(()=>!document.querySelector('#generationOverlay').classList.contains('show'));await page.evaluate(()=>{clearDemoTimers();clearReasoningTimers();});}
async function load(page,id){const q=await page.evaluate(id=>{const d=MasterLabGeneticsData.byId[id];return MasterLabGeneticsQuestions.question(id,...d.defaults);},id);await generate(page,q);return q;}
async function seek(page,i){await page.locator(`[data-gg-step="${i}"]`).click();try{await page.waitForFunction(i=>document.querySelector('[data-gg-count]').dataset.stepIndex===String(i),i,{timeout:4000});}catch(e){console.log(await page.evaluate(()=>({time:state.time,d:duration(),manual:activeGenericTemplate().manualSteps,count:document.querySelector('[data-gg-count]').textContent,step:state.reasonStep,progress:valuesAt(state.time).progress})));throw e;}}
async function copyLink(page){const before=await page.evaluate(()=>window.__copies.length);await page.locator('#shareButton').click();await page.waitForFunction(n=>window.__copies.length>n,before);return page.evaluate(()=>window.__copies.at(-1));}
async function geometry(page,label){
 const g=await page.evaluate(()=>{const lab=document.querySelector('.genetics-lab'),r=lab.getBoundingClientRect(),scene=document.querySelector('#scene').getBoundingClientRect(),tableParents=[...lab.querySelectorAll('table')].every(t=>t.closest('.gg-table-scroll'));return {pageWidth:document.documentElement.scrollWidth,viewport:innerWidth,lab:r.toJSON(),scene:scene.toJSON(),tableCount:lab.querySelectorAll('table').length,tablesScrollable:tableParents,labelHeights:[...lab.querySelectorAll('.gg-id')].map(e=>e.getBoundingClientRect().height),bad:[...lab.querySelectorAll('button,select,.gg-explanation,p')].filter(e=>e.checkVisibility()&&!e.closest('.gg-modules')&&!e.closest('.gg-table-scroll')).filter(e=>{const a=e.getBoundingClientRect();return a.left<r.left-1||a.right>r.right+1}).map(e=>e.outerHTML.slice(0,160)),targets:[...lab.querySelectorAll('[data-gg-person] .gg-hit')].map(e=>e.getBoundingClientRect().width)};});
 report.layouts.push({label,...g});check(g.pageWidth<=g.viewport+1&&g.bad.length===0,label+': no page overflow or clipped controls');if(g.tableCount)check(g.tablesScrollable,label+': wide tables have local scrolling');if(g.targets.length){check(g.targets.every(w=>w>=44),label+': family targets >=44 CSS px');check(g.labelHeights.every(h=>h>=12),label+': member labels >=12 CSS px high');}
}
async function shot(page,name){await page.waitForFunction(()=>!document.querySelector('.toast.show'),null,{timeout:6000});const path=resolve(out,name+'.png');await page.locator('.genetics-lab').screenshot({path,animations:'disabled'});report.screenshots.push(path);}
try{
 for(const [width,height]of [[1366,1000],[820,1000],[390,844],[360,844],[844,390]]){
  const c=await context(width,height),page=await c.newPage();await page.goto(base);await page.waitForFunction(()=>!!window.MasterLabGeneticsTemplates);
  await load(page,'geneticsFamily');check(await page.locator('[data-gg-person]').count()===20,width+': p35 all twenty members');await geometry(page,width+' family');
  if(width===360||width===390){
   await page.locator('.gg-viewport').evaluate(e=>e.scrollLeft=e.scrollWidth);const before=await page.locator('.gg-viewport').evaluate(e=>e.scrollLeft);
   await page.locator('[data-gg-person="III-12"]').tap();await page.locator('[data-gg-next]').tap();
   check(await page.locator('[data-gg-count]').getAttribute('data-step-index')==='1',width+': far member normal next button reaches step2');
   check(await page.locator('.gg-viewport').evaluate(e=>e.scrollLeft)===before,width+': far member horizontal position retained');
   check(await page.locator('[data-gg-person="III-12"]').evaluate(e=>{const r=e.querySelector('.gg-glyph').getBoundingClientRect(),p=e.closest('.gg-viewport').getBoundingClientRect();return e.getAttribute('aria-pressed')==='true'&&r.left>=p.left&&r.right<=p.right;}),width+': far member visible and selected');
   await seek(page,0);check(await page.locator('.gg-viewport').evaluate(e=>e.scrollLeft)===before,width+': numbered reverse step retains pan');
   await page.locator('[data-experiment-reset]').click();check(await page.locator('.gg-viewport').evaluate(e=>e.scrollLeft)<before,width+': reset centers primary branch');
   await page.locator('[data-gg-person="II-3"]').tap();await page.locator('[data-gg-next]').tap();
   const same=await page.evaluate(()=>{const a=document.querySelector('[data-gg-person="II-3"] .gg-glyph').getBoundingClientRect(),b=document.querySelector('[data-gg-explanation]').getBoundingClientRect();return a.top>=0&&b.bottom<=innerHeight;});check(same,width+': default branch and step2 explanation same screen');
   await shot(page,'family-'+width);
  }
  await seek(page,3);check((await mathText(page.locator('[data-gg-explanation]'))).includes('Ⅱ–3'),width+': four-step family explanation');
  for(const id of ['geneticsXR','geneticsAuto','geneticsXD','geneticsPeas','geneticsCombined']){
   await page.locator(`[data-genetics-module="${id}"]`).click();await settle(page);check(await page.evaluate(id=>activeGenericId()===id,id),width+': normal module switch '+id);
   await seek(page,2);check(await page.locator('.gg-punnett').count()===1,width+': computed Punnett '+id);await geometry(page,width+' '+id);
  }
  if(width===360||width===390){
   await seek(page,0);await page.locator('[data-gg-person="I-2"]').tap();await page.locator('[data-gg-next]').tap();
   check(await page.evaluate(()=>{const a=document.querySelector('[data-gg-person="I-2"] .gg-glyph').getBoundingClientRect(),b=document.querySelector('[data-gg-explanation]').getBoundingClientRect();return a.top>=0&&b.bottom<=innerHeight;}),width+': p38 mother and conclusion same screen');await shot(page,'combined-'+width);
  }
  await seek(page,3);check((await mathText(page.locator('[data-gg-explanation]'))).includes('X'),width+': combined conclusion visible');
  const options=[['neither','9/16','全部子代'],['albino','3/16','全部子代'],['colorblind','3/16','全部子代'],['both','1/16','全部子代'],['boyBoth','1/8','男孩']];
  for(const [ask,value,denom]of options){await page.locator('[data-genetics-ask]').selectOption(ask);await settle(page);await seek(page,3);const text=await mathText(page.locator('[data-gg-explanation]'));check(text.includes(value)&&text.includes(denom),width+': '+ask+' independent expected '+value);}
  await page.locator('#fullscreenButton').click();await geometry(page,width+' fullscreen');await page.locator('.gg-model summary').scrollIntoViewIfNeeded();check(await page.locator('.gg-model summary').isVisible(),width+': fullscreen bottom reachable');await page.locator('#fullscreenButton').click();
  if(width===1366||width===820||width===844)await shot(page,'combined-'+width);
  await c.close();
 }
 const c=await context(),page=await c.newPage();await page.goto(base);await page.waitForFunction(()=>!!window.MasterLabGeneticsTemplates);const familyQ=await load(page,'geneticsFamily');
 await page.locator('.reason-step[data-step="2"]').click();check(await page.locator('[data-gg-count]').getAttribute('data-step-index')==='1','right reasoning path seeks shared scene timeline');await seek(page,0);check(await page.locator('.reason-step.active').getAttribute('data-step')==='1','scene seeks right reasoning path');
 await page.locator('[data-gg-person="II-3"]').focus();await page.keyboard.press('Enter');check(await page.locator('[data-gg-person="II-3"]').getAttribute('aria-pressed')==='true','keyboard Enter selects member');await page.keyboard.press('Space');check((await page.locator('[data-gg-member]').textContent()).includes('Ⅱ–3'),'keyboard Space updates member line');
 await page.locator('[data-gg-prediction] input[value="XBXb"]').check();await page.locator('[data-gg-check]').click();check((await page.locator('[data-gg-feedback]').textContent()).startsWith('预测一致'),'prediction compares against parental transmission');await page.locator('[data-experiment-reset]').click();check(await page.locator('[data-gg-prediction] input:checked').count()===0,'reset clears transient prediction');
 await load(page,'geneticsAuto');for(const [letter,expected]of [['A',2],['B',4],['C',1],['D',4]]){await page.locator('[data-genetics-case]').selectOption(letter);await settle(page);await seek(page,1);check(await page.locator('[data-gg-candidate]').filter({hasText:'可行'}).count()===expected,'p38 '+letter+' feasible mode count');}
 await page.locator('[data-genetics-case]').selectOption('C');await settle(page);await page.locator('[data-genetics-ask]').selectOption('carrier');await settle(page);await seek(page,3);check((await mathText(page.locator('[data-gg-explanation]'))).includes('2/3'),'Aa×Aa unaffected denominator carrier=2/3');
 await page.locator('[data-genetics-case]').selectOption('cross');await settle(page);await page.locator('[data-genetics-mode]').selectOption('ad');await settle(page);check(!(await page.locator('[data-genetics-ask]').textContent()).includes('携带者'),'dominant disease does not offer normal carrier probability');
 await load(page,'geneticsXR');check(await page.locator('[data-gg-explore]').count()===5,'all five XR genotypes inspectable');await page.locator('[data-gg-explore="1"]').click();check((await page.locator('[data-gg-explore-info]').textContent()).includes('正常携带者'),'heterozygous XR female carrier');
 for(const [ask,expected]of [['son','1/2'],['boy','1/4']]){await page.locator('[data-genetics-ask]').selectOption(ask);await settle(page);await seek(page,3);check((await mathText(page.locator('[data-gg-explanation]'))).includes(expected),'XR '+ask+'='+expected);}
 // A selected current parent is a comparison value; reset restores the original.
 await load(page,'geneticsXR');await page.locator('.parameter-choice').first().selectOption('2');await page.waitForFunction(()=>state.p1===2);const oldQ=await page.locator('#questionInput').inputValue();check(oldQ.includes('XᴮXᵇ'),'comparison keeps original question');check((await page.evaluate(()=>buildMasterLabAIContext())).deterministicResult.metrics.includes('XᵇXᵇ'),'tutor sees current comparison parent');
 await page.locator('[data-experiment-reset]').click();check(await page.evaluate(()=>state.p1===1),'reset restores question parent');
 // Every legal pair via actual select controls, independent heterozygosity counts.
 let pairs=0;
 for(const [id,modes]of [['geneticsAuto',['ar','ad']],['geneticsXR',['xr']],['geneticsXD',['xd']],['geneticsPeas',['two']],['geneticsCombined',['mixed']]])for(const mode of modes){
  const config=await page.evaluate(({id,mode})=>{const f={...MasterLabGeneticsQuestions.defaults(id),case:'cross',mode,ask:id==='geneticsCombined'?'genotypes':'distribution'},list=MasterLabGenetics.parents(mode);return {q:MasterLabGeneticsQuestions.question(id,0,0,f),m:list.mother,f:list.father};},{id,mode});await generate(page,config.q);
  for(let a=0;a<config.m.length;a++)for(let b=0;b<config.f.length;b++){
   await page.locator('.parameter-choice').nth(0).selectOption(String(a));await page.locator('.parameter-choice').nth(1).selectOption(String(b));await seek(page,2);
   const count=(key,role)=>{const auto=(key.includes('Aa')?2:1)*(key.includes('Bb')?2:1);return auto*(key.includes('X')?(role==='father'?2:key.includes('XBXb')?2:1):1);};
   check(await page.evaluate(({id,a,b})=>activeGenericId()===id&&state.p1===a&&state.p2===b,{id,a,b})&&await page.locator('.gg-punnett tbody tr').count()===count(config.m[a],'mother')&&await page.locator('.gg-punnett thead th').count()-1===count(config.f[b],'father'),`${mode} actual parent controls ${a},${b}`);pairs++;
  }
 }
 check(pairs===165,'all 165 mode evaluations reachable with actual controls');
 // Normal rejection retains picture and step and cannot silently send to AI.
 for(const missingTutor of [false,true]){
  if(missingTutor)await page.evaluate(()=>window.MasterLabAITutor=undefined);
  await load(page,'geneticsFamily');await seek(page,2);const before=await page.evaluate(()=>({q:state.generatedQuestion,time:state.time,id:activeGenericId()}));
  for(const bad of [familyQ+'求实际发病人数。',familyQ.replace('35页','99页'),familyQ+'<b>额外</b>&"\'']){
   const requests=report.api.length;await page.locator('#questionInput').fill(bad);await page.locator('#generateButton').click();await page.waitForFunction(()=>document.querySelector('#parseFeedback.error.show'));
   check(await page.evaluate(b=>state.generatedQuestion===b.q&&state.time===b.time&&activeGenericId()===b.id,before),'invalid question keeps current graph and step, tutorMissing='+missingTutor);check(report.api.length===requests,'invalid local question makes 0 automatic AI requests');
   check(await page.locator('#parseFeedback b').count()===0,'feedback renders user text safely');const ctx=await page.evaluate(()=>buildMasterLabAIContext());check(!JSON.stringify(ctx).includes('Ⅱ–3为XBXb'),'invalid new tutor context excludes old answer');
  }
 }
 // Every versioned canonical question through favorites and an independent import.
 for(const id of await page.evaluate(()=>MasterLabGeneticsData.modules.map(d=>d.id))){
  const q=await load(page,id);await page.locator('#favoriteButton').click();check(await page.evaluate(q=>JSON.parse(localStorage.getItem('master-lab-favorites-v1')||'[]').some(r=>r.question===q),q),'favorite normal button usable '+id);
  const link=await copyLink(page),ic=await context(),ip=await ic.newPage();await ip.goto(link);await ip.waitForFunction(()=>state.hasGenerated);check(await ip.evaluate(({id,q})=>activeGenericId()===id&&state.generatedQuestion===q&&experimentLevelInfo().content==='senior',{id,q}),'independent share restores module/grade/full question '+id);await ic.close();
  await page.evaluate(()=>setGradeLevel('junior',{persist:false,announce:false}));const favorite=page.locator('.favorite-item').filter({hasText:await page.locator('#experimentTitle').textContent()});
  await favorite.first().click();await generate(page,q);check(await page.evaluate(id=>activeGenericId()===id&&experimentLevelInfo().content==='senior',id),'junior selection opens senior favorite '+id);
 }
 // Share A -> B -> A and real BFCache, with native route and no browser interception.
 await load(page,'geneticsXR');const linkA=await copyLink(page);await load(page,'geneticsCombined');const linkB=await copyLink(page);await page.goto(linkA);await page.waitForFunction(()=>activeGenericId()==='geneticsXR'&&state.hasGenerated);await page.goto(linkB);await page.waitForFunction(()=>activeGenericId()==='geneticsCombined');await page.goto(linkA);await page.waitForFunction(()=>activeGenericId()==='geneticsXR');check(true,'share A -> B -> A restores A');
 const bc=await context(1366,1000,{routing:false}),bp=await bc.newPage();await bp.goto(linkA);await bp.waitForFunction(()=>state.hasGenerated);await seek(bp,2);await bp.goto(base+'/away');await bp.evaluate(()=>history.back());await bp.waitForFunction(()=>window.__persisted===true&&state.hasGenerated);check(await bp.locator('[data-gg-count]').getAttribute('data-step-index')==='2','actual BFCache retains current step');
 check(report.api.length===0,'all accepted/rejected genetics normal buttons made 0 AI calls');check(report.errors.length===0,'no uncaught browser errors');
 report.complete=true;
}catch(e){report.failure=e.stack;throw e;}finally{await writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2));for(const c of contexts)await c.close().catch(()=>{});await browser.close();server.close();console.log(JSON.stringify({checks:report.checks.length,complete:!!report.complete,errors:report.errors.length,api:report.api.length,out}));}
