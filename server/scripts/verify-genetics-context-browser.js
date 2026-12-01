// Local-only smoke and state checks. No profiles, credentials or AI providers.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=fileURLToPath(new URL('../../',import.meta.url)),web=resolve(root,'web'),out=process.env.GENETICS_FOLLOWUP_OUTPUT||resolve(root,'artifacts/genetics-textbook-v2/followup');await mkdir(out,{recursive:true});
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
async function context(width=1366,height=1000,{engine=browser,routing=true}={}){const c=await engine.newContext({viewport:{width,height},hasTouch:width<=844,isMobile:width<=844,reducedMotion:'reduce'});contexts.push(c);if(routing)await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.pathname.startsWith('/api/')){report.api.push(u.pathname);return r.fulfill({status:503,body:''});}return u.origin===base?r.continue():r.fulfill({status:204,body:''});});await c.addInitScript(base=>{window.MASTER_LAB_API_URL=base;window.MASTER_LAB_SHORT_SHARE_API='';window.__copies=[];Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.__copies.push(text)}});window.addEventListener('pageshow',e=>window.__persisted=e.persisted);},base);c.on('page',p=>{p.on('pageerror',e=>{(report.uncaught||=[]).push(e.message);report.errors.push(e.message);});p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});});return c;}
async function generate(page,q){await page.locator('#questionInput').fill(q);await page.locator('#generateButton').click();await page.waitForFunction(q=>state.hasGenerated&&state.generatedQuestion===q&&!document.querySelector('#generationOverlay').classList.contains('show'),q);await page.evaluate(()=>{clearDemoTimers();clearReasoningTimers();});}
async function mathText(locator){return locator.evaluate(e=>{const c=e.cloneNode(true);c.querySelectorAll('[data-math-source]').forEach(n=>n.replaceWith(n.dataset.mathSource));return c.textContent;});}
async function settle(page){await page.waitForFunction(()=>!document.querySelector('#generationOverlay').classList.contains('show'));await page.evaluate(()=>{clearDemoTimers();clearReasoningTimers();});}
async function load(page,id){const q=await page.evaluate(id=>{const d=MasterLabGeneticsData.byId[id];return MasterLabGeneticsQuestions.question(id,...d.defaults);},id);await generate(page,q);return q;}
async function seek(page,i){await page.locator(`[data-gg-step="${i}"]`).click();try{await page.waitForFunction(i=>document.querySelector('[data-gg-count]').dataset.stepIndex===String(i),i,{timeout:4000});}catch(e){console.log(await page.evaluate(()=>({time:state.time,d:duration(),manual:activeGenericTemplate().manualSteps,count:document.querySelector('[data-gg-count]').textContent,step:state.reasonStep,progress:valuesAt(state.time).progress})));throw e;}}
async function copyLink(page){const before=await page.evaluate(()=>window.__copies.length);await page.locator('#shareButton').click();await page.waitForFunction(n=>window.__copies.length>n,before);return page.evaluate(()=>window.__copies.at(-1));}
try{
 const c=await context(390,844),page=await c.newPage();await page.goto(base);await page.waitForFunction(()=>!!window.MasterLabGeneticsTemplates);await load(page,'geneticsFamily');
 check(!await page.locator('.generic-physics-readout').isVisible()&&!await page.locator('.reason-step[data-step="4"] p').isVisible(),'initial family does not expose final answer before guided reasoning');await seek(page,1);
 await page.locator('.gg-viewport').evaluate(e=>e.scrollLeft=e.scrollWidth);await page.locator('[data-gg-person="III-12"]').tap();const pan=await page.locator('.gg-viewport').evaluate(e=>e.scrollLeft);
 check((await page.evaluate(()=>buildMasterLabAIContext())).currentStep.includes('Ⅱ–5与Ⅱ–6的儿子'),'tutor selection names the actual selected parents, not the default branch');
 await page.locator('#aiTutorEntryButton').click();await page.locator('#aiTutorBackButton').click();check(await page.locator('[data-gg-count]').getAttribute('data-step-index')==='1'&&await page.locator('.gg-viewport').evaluate(e=>e.scrollLeft)===pan&&await page.locator('[data-gg-person="III-12"]').getAttribute('aria-pressed')==='true','AI route roundtrip preserves step, far selection and horizontal position');
 const original=await load(page,'geneticsXR');await page.locator('.parameter-choice').first().selectOption('2');await seek(page,2);await page.locator('[data-gg-prediction] input').first().check();const link=await copyLink(page);await page.locator('#favoriteButton').click();
 check(await page.evaluate(()=>JSON.parse(localStorage.getItem('master-lab-favorites-v1')).some(r=>r.question.includes('母方XᵇXᵇ'))),'favorite saves current comparison parent in full natural question');
 const ic=await context(),ip=await ic.newPage();await ip.goto(link);await ip.waitForFunction(()=>state.hasGenerated);
 check(await ip.evaluate(q=>state.p1===2&&state.p2===0&&state.generatedQuestion===q&&state.genericQuestionBaseline.question===q,original),'independent share separates original question and current comparison');
 check(await ip.locator('[data-gg-prediction] input:checked').count()===0,'share does not transmit student prediction');await ip.locator('[data-experiment-reset]').click();check(await ip.evaluate(()=>state.p1===1),'imported reset restores original parent, not last comparison');
 await ip.reload();await ip.waitForFunction(()=>state.hasGenerated);check(await ip.evaluate(()=>state.p1===2)&&await ip.locator('[data-gg-count]').getAttribute('data-step-index')==='0','refresh restores encoded comparison with initial step');
 await page.locator('[data-genetics-module="geneticsCombined"]').click();await settle(page);await page.locator('[data-genetics-cross]').click();await settle(page);await page.locator('.parameter-choice').nth(0).selectOption('8');await page.locator('.parameter-choice').nth(1).selectOption('5');await seek(page,3);
 check((await mathText(page.locator('[data-gg-explanation]'))).normalize('NFKC').includes('aa XbY'),'general combined cross displays affected genotypes when the question asks for all offspring');check(await page.locator('.generic-physics-readout').isVisible(),'final step reveals the shared result');
 const bad=original+'求下一名孩子的身高。',before=report.api.length;await page.locator('#questionInput').fill(bad);await page.locator('#generateButton').click();await page.waitForFunction(()=>document.querySelector('#parseFeedback.error.show'));
 const ctx=await page.evaluate(()=>buildMasterLabAIContext());check(ctx.originalQuestion===bad&&!ctx.deterministicResult.resultText&&!ctx.formula,'invalid question tutor receives only new question, no old answer');check(ctx.currentStep.includes('本地核对未通过')&&ctx.currentStep.includes('身高'),'active tutor receives specific unsupported clause');check(report.api.length===before,'invalid comparison makes zero AI calls');
 const mc=await context();await mc.route('**/ai-tutor.js*',r=>r.fulfill({status:200,contentType:'text/javascript',body:'// Tutor module deliberately absent for local-only test.'}));const mp=await mc.newPage();await mp.goto(base);await mp.waitForFunction(()=>!!window.MasterLabGeneticsTemplates);await load(mp,'geneticsFamily');
 const noTutor=await mp.evaluate(()=>typeof MasterLabAITutor==='undefined');await mp.locator('#questionInput').fill(bad);await mp.locator('#generateButton').click();await mp.waitForFunction(()=>document.querySelector('#parseFeedback.error.show'));check(noTutor&&await mp.evaluate(()=>activeGenericId()==='geneticsFamily'),'absent tutor script retains graph on local refusal');check(report.api.length===before,'absent tutor still makes zero AI calls');
 // Ordinary concepts retain the existing, explicitly mocked, fallback behavior.
 const oc=await context(),op=await oc.newPage();await op.goto(base);await op.waitForFunction(()=>!!window.MasterLabAITutor);const calls=report.api.length,request=op.waitForRequest(r=>new URL(r.url()).pathname==='/api/v1/experiment/generate',{timeout:15000});await op.locator('#questionInput').fill('红绿色盲是什么，遗传规律有什么作用？');await op.locator('#generateButton').click();await request;await op.waitForFunction(()=>!document.querySelector('#generateButton').classList.contains('loading'));check(report.api.length>calls,'ordinary concept reaches existing mocked service fallback');report.concept={mockCalls:report.api.length-calls,feedback:await op.locator('#parseFeedback').textContent()};
 if(await op.locator('#aiTutorBackButton').isVisible())await op.locator('#aiTutorBackButton').click();const mendel=await op.evaluate(()=>MASTER_LAB_TEMPLATES.mendel.question(400,1));await generate(op,mendel);check(await op.evaluate(()=>activeGenericId()==='mendel'),'existing Mendel normal entry remains independent');
 check((report.uncaught||[]).length===0,'no uncaught browser errors in context followup');report.complete=true;
}catch(error){report.failure=error.stack;throw error;}finally{await writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2));for(const c of contexts)await c.close().catch(()=>{});await browser.close();server.close();console.log(JSON.stringify({checks:report.checks.length,complete:!!report.complete,api:report.api.length,out}));}
