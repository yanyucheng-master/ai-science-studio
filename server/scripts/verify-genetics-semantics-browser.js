// Local-only smoke and state checks. No profiles, credentials or AI providers.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=process.env.GENETICS_REVIEW_ROOT||fileURLToPath(new URL('../../',import.meta.url)),web=resolve(root,'web'),out=process.env.GENETICS_REVIEW_OUTPUT||resolve(root,'artifacts/genetics-textbook-v2/review-20261202');await mkdir(out,{recursive:true});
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
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true,ignoreDefaultArgs:['--disable-back-forward-cache']}),report={failures:[],observations:[],sourceSHA:process.env.GENETICS_SOURCE_SHA||'uncommitted',browser:browser.version(),checks:[],errors:[],api:[],screenshots:[],layouts:[]};
let secondary;const contexts=[];
const check=(v,s)=>{report.checks.push({passed:!!v,label:s});if(!v)report.failures.push(s);console.log(v?'PASS':'FAIL',s);};
async function context(width=1366,height=1000,{engine=browser,routing=true}={}){const c=await engine.newContext({viewport:{width,height},hasTouch:width<=844,isMobile:width<=844,reducedMotion:'reduce'});contexts.push(c);if(routing)await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.pathname.startsWith('/api/')){report.api.push(u.pathname);return r.fulfill({status:503,body:''});}return u.origin===base?r.continue():r.fulfill({status:204,body:''});});await c.addInitScript(base=>{window.MASTER_LAB_API_URL=base;window.MASTER_LAB_SHORT_SHARE_API='';window.__copies=[];Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.__copies.push(text)}});window.addEventListener('pageshow',e=>window.__persisted=e.persisted);},base);c.on('page',p=>{p.on('pageerror',e=>report.errors.push(e.message));p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});});return c;}
async function generate(page,q){await page.locator('#questionInput').fill(q);await page.locator('#generateButton').click();await page.waitForFunction(q=>state.hasGenerated&&state.generatedQuestion===q&&!document.querySelector('#generationOverlay').classList.contains('show'),q);await page.evaluate(()=>{clearDemoTimers();clearReasoningTimers();});}
async function mathText(locator){return locator.evaluate(e=>{const c=e.cloneNode(true);c.querySelectorAll('[data-math-source]').forEach(n=>n.replaceWith(n.dataset.mathSource));return c.textContent;});}
async function settle(page){await page.waitForFunction(()=>!document.querySelector('#generationOverlay').classList.contains('show'));await page.evaluate(()=>{clearDemoTimers();clearReasoningTimers();});}
async function load(page,id){const q=await page.evaluate(id=>{const d=MasterLabGeneticsData.byId[id];return MasterLabGeneticsQuestions.question(id,...d.defaults);},id);await generate(page,q);return q;}
async function seek(page,i){await page.locator(`[data-gg-step="${i}"]`).click();try{await page.waitForFunction(i=>document.querySelector('[data-gg-count]').dataset.stepIndex===String(i),i,{timeout:4000});}catch(e){console.log(await page.evaluate(()=>({time:state.time,d:duration(),manual:activeGenericTemplate().manualSteps,count:document.querySelector('[data-gg-count]').textContent,step:state.reasonStep,progress:valuesAt(state.time).progress})));throw e;}}
async function copyLink(page){const before=await page.evaluate(()=>window.__copies.length);await page.locator('#shareButton').click();await page.waitForFunction(n=>window.__copies.length>n,before);return page.evaluate(()=>window.__copies.at(-1));}
const book='白化病与红绿色盲教材题，白化病为常染色体隐性遗传，红绿色盲为伴X隐性遗传，表型正常夫妇生育一个两病均患男孩，两个位点独立遗传，完全外显，无新突变，男女机会各半，';
const cross='常染色体与伴X配子练习，白化病为常染色体隐性遗传，红绿色盲为伴X隐性遗传，母方Aa XᴮXᵇ，父方Aa XᴮY，两个位点独立遗传，完全外显，无新突变，配子等概率，随机受精，男女机会各半，';
const allAsk='可能的子代基因型',normalAsk='双亲基因型及两病均不患子代基因型';
// Independent Cartesian list from AA/Aa/aa and XBXB/XBXb/XBY/XbY.
const all=['AA XBXB','AA XBXb','AA XBY','AA XbY','Aa XBXB','Aa XBXb','Aa XBY','Aa XbY','aa XBXB','aa XBXb','aa XBY','aa XbY'];
const normal=['AA XBXB','AA XBXb','AA XBY','Aa XBXB','Aa XBXb','Aa XBY'];
const tail='，完全外显，无新突变，配子等概率，随机受精，男女机会各半，求患病子代概率。';
const xd=(mother,father)=>`伴X显性配子练习，抗维生素D佝偻病D为X连锁显性，母方${mother}，父方${father}${tail}`;
const xr='伴X隐性配子练习，红绿色盲b为X连锁隐性，母方XᴮXᵇ，父方XᴮY'+tail;
function genotypeSet(text){return [...new Set([...text.normalize('NFKC').replace(/\s/g,'').matchAll(/(AA|Aa|aa)(X[BDbd]X[BDbd]|X[BDbd]Y)/g)].map(m=>m[1]+' '+m[2]))].sort();}
async function refuse(page,q,label){
 const before=await page.evaluate(()=>({id:activeGenericId(),q:state.generatedQuestion,time:state.time,params:[state.p1,state.p2]})),calls=report.api.length;
 await page.locator('#questionInput').fill(q);await page.locator('#generateButton').click();await page.waitForTimeout(120);await page.waitForFunction(q=>!experimentConditionsPending&&!document.querySelector('#generateButton.loading')&&!document.querySelector('#generationOverlay.show')&&(state.generatedQuestion===q||document.querySelector('#parseFeedback.error.show')),q);
 const actual=await page.evaluate(()=>({id:activeGenericId(),q:state.generatedQuestion,time:state.time,params:[state.p1,state.p2],feedback:document.querySelector('#parseFeedback').textContent,context:buildMasterLabAIContext()}));
 report.observations.push({label,input:q,expected:'local refusal; preserve existing experiment/step/params; 0 automatic AI',actual});
 check(actual.q===before.q&&actual.id===before.id&&actual.time===before.time&&JSON.stringify(actual.params)===JSON.stringify(before.params),label+': rejects and preserves graph/step/parents');check(report.api.length===calls,label+': 0 automatic AI');check(actual.context.originalQuestion===q&&!actual.context.deterministicResult.resultText,label+': tutor has new question without old answer');
 if(label==='undefined B/b'){await page.locator('#parseFeedback').scrollIntoViewIfNeeded();await page.waitForFunction(()=>!document.querySelector('.toast.show'),null,{timeout:6000});const path=resolve(out,'xd-undefined-symbols-390.png');await page.screenshot({path,animations:'disabled'});report.screenshots.push(path);}
}
try{
 const c=await context(390,844),page=await c.newPage();await page.goto(base);await page.waitForFunction(()=>!!window.MasterLabGeneticsTemplates);
 for(const [label,stem,ask,expected,key]of [
  ['native textbook',book,normalAsk,normal,'unaffectedGenotypes'],['textbook swapped to all',book,allAsk,all,'genotypes'],
  ['native combination',cross,allAsk,all,'genotypes'],['combination swapped to unaffected',cross,normalAsk,normal,'unaffectedGenotypes']]){
  const q=stem+'求'+ask+'。',calls=report.api.length;await generate(page,q);await seek(page,3);const text=await mathText(page.locator('[data-gg-explanation]')),actual=genotypeSet(text),fixed=await page.evaluate(()=>state.extraFixed.geneticsCombined);
  report.observations.push({label,input:q,expected:{ask,key,genotypes:expected},actual:{ask:await page.locator('[data-gg-task]').textContent(),fixed,step4:text,genotypes:actual},requests:report.api.length-calls});
  check(JSON.stringify(actual)===JSON.stringify([...expected].sort()),label+': actual step4 answers exact '+expected.length+' genotypes');check(fixed.ask===key&&await page.locator('[data-genetics-ask]').inputValue()===key,label+': preserves requested type');check((await page.locator('[data-gg-task]').textContent())===ask,label+': task wording unchanged');check(report.api.length===calls,label+': 0 AI');
  await page.waitForFunction(()=>!document.querySelector('.toast.show'),null,{timeout:6000});await page.locator('[data-gg-explanation]').scrollIntoViewIfNeeded();const framing=await page.locator('[data-gg-explanation]').evaluate(e=>{const r=e.getBoundingClientRect(),step=document.querySelector('[data-gg-step="3"]').getBoundingClientRect();return {top:r.top,bottom:r.bottom,stepTop:step.top,stepBottom:step.bottom,height:innerHeight};});report.observations.push({label:label+' screenshot framing',actual:framing});check(framing.top>=0&&framing.bottom<=framing.height&&framing.stepTop>=0&&framing.stepBottom<=framing.height,label+': step4 conclusion and selected step are visibly inside screenshot viewport');const screenshot=resolve(out,label.replace(/\W+/g,'-')+'-390.png');await page.screenshot({path:screenshot,animations:'disabled'});report.screenshots.push(screenshot);
  await page.locator('#favoriteButton').click();check(await page.evaluate(q=>JSON.parse(localStorage.getItem('master-lab-favorites-v1')||'[]').some(r=>r.question===q),q),label+': favorite preserves exact requested question');
  const link=await copyLink(page),ic=await context(390,844),ip=await ic.newPage();await ip.goto(link);await ip.waitForFunction(()=>state.hasGenerated);await seek(ip,3);const restored=genotypeSet(await mathText(ip.locator('[data-gg-explanation]')));
  check(JSON.stringify(restored)===JSON.stringify([...expected].sort())&&await ip.evaluate(key=>state.extraFixed.geneticsCombined.ask===key,key),label+': independent share restores request and exact step4 genotype set');await ic.close();
 }
 await refuse(page,book+'求'+allAsk+'，并求孩子身高。','unsupported extra ask');await refuse(page,cross+'求'+allAsk+'，求'+normalAsk+'。','two separately requested answers');
 for(const [label,q,expected]of [['XD superscript',xd('XᵈXᵈ','XᴰY'),'1/2'],['XD caret',xd('X^dX^d','X^DY'),'1/2'],['XD plain',xd('XdXd','XDY'),'1/2'],['legal XR B/b control',xr,'1/4']]){
  await generate(page,q);await seek(page,3);const text=await mathText(page.locator('[data-gg-explanation]'));report.observations.push({label,input:q,expected,actual:text});check(text.includes(expected),label+': step4 numerical control '+expected);
 }
 await generate(page,xd('XᵈXᵈ','XᴰY'));await seek(page,2);
 for(const [label,m,f]of [['undefined B/b','XᵇXᵇ','XᴮY'],['mixed D/B mother','XᴰXᵇ','XᴰY'],['mixed D/B father','XᵈXᵈ','XᴮY'],['caret undefined B/b','X^bX^b','X^BY']])await refuse(page,xd(m,f),label);
 // The other inline requests belong to this same six-module teaching flow.
 for(const ask of ['carrier','affected','candidates']){
  await load(page,'geneticsAuto');if(ask!=='candidates'){await page.locator('[data-genetics-ask]').selectOption(ask);await settle(page);}await seek(page,0);await page.locator('[data-gg-prediction] input[value="ar"]').check();await page.locator('[data-gg-check]').click();
  const feedback=await mathText(page.locator('[data-gg-feedback]'));await seek(page,1);const step2=await mathText(page.locator('[data-gg-explanation]'));await seek(page,2);const step3=await mathText(page.locator('[data-gg-explanation]'));await seek(page,3);const step4=await mathText(page.locator('[data-gg-explanation]'));
  report.observations.push({label:'C '+ask,feedback,step2,step3,step4});check(feedback.includes('常染色体隐性')&&!/2\/3|1\/4/.test(feedback),'C '+ask+': prediction explains inheritance, not probability');check(step2.includes('Aa')&&!/2\/3|1\/4/.test(step2),'C '+ask+': step2 infers parents before probability');check(step3.includes('1/2'),'C '+ask+': step3 lists gametes');if(ask==='carrier')check(/1\/2.*3\/4.*2\/3/.test(step4),'C carrier: step4 derives conditional denominator');if(ask==='affected')check(step4.includes('1/4'),'C affected: step4 derives affected probability');
 }
 await load(page,'geneticsFamily');await page.locator('.gg-viewport').evaluate(e=>e.scrollLeft=e.scrollWidth);await page.locator('[data-gg-person="III-12"]').tap();await seek(page,2);const text3=await mathText(page.locator('[data-gg-explanation]')),board=await mathText(page.locator('[data-gg-results]'));
 check(text3.includes('Ⅱ–3')&&text3.includes('Ⅱ–4')&&text3.includes('Ⅲ–6'),'p35 gamete step names parents and b path');check(board.includes('Ⅱ–3')&&board.includes('Ⅱ–4'),'p35 board itself names the parent pair despite far selection');
 await load(page,'geneticsXR');check((await page.locator('[data-genetics-preset="4"]').textContent()).includes('正常纯合母亲 × 色觉正常父亲'),'XR preset does not call a male homozygous');
 check(report.errors.length===0,'no browser exceptions');check(report.api.length===0,'review fixed-flow cases make 0 automatic AI requests');report.complete=true;
}catch(error){report.fatal=error.stack;process.exitCode=1;}finally{if(report.failures.length)process.exitCode=1;await writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2));for(const c of contexts)await c.close().catch(()=>{});await browser.close();server.close();console.log(JSON.stringify({checks:report.checks.length,failures:report.failures.length,complete:!!report.complete,api:report.api.length,out}));}
