// Real controls and single continuous gestures. No implementation setters.
const {createServer}=require('node:http');
const fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'../../..');
const out=process.env.PE_QA_OUTPUT||path.join(root,'artifacts/pe-review-20261210');
const report={sourceSHA:process.env.PE_SOURCE_SHA||'working-tree',channel:process.env.BROWSER_CHANNEL||'msedge',plannedChecks:80,checks:[],failures:[],cases:[],requests:[],errors:[],screenshots:[],fatal:null};
function check(value,label){report.checks.push({label,passed:!!value});if(!value)report.failures.push(label);console.log(value?'PASS':'FAIL',label);}
const server=createServer(async(req,res)=>{
 if(req.method!=='GET'||req.url.startsWith('/api/')){report.requests.push({method:req.method,path:req.url});res.writeHead(503).end();return;}
 const file=path.resolve(root,'.'+new URL(req.url,'http://local').pathname);
 if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 try{const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':({'.html':'text/html','.css':'text/css','.js':'text/javascript'})[path.extname(file)]||'application/octet-stream','Content-Security-Policy':"default-src 'self' data:; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'none'"});res.end(data);}catch{res.writeHead(404).end();}
});
async function run(){
 await fs.mkdir(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url=`http://127.0.0.1:${server.address().port}/docs/plasmolysis-ellipse-v1/preview/index.html`;
 const browser=await chromium.launch({channel:report.channel,headless:true});report.browser=browser.version();
 try{
  for(const [width,height]of [[1366,1000],[390,844],[360,844]]){
   const touchMode=width<600,group=`${width}x${height}-${touchMode?'touch':'mouse'}`;
   const c=await browser.newContext({viewport:{width,height},hasTouch:touchMode,isMobile:touchMode,reducedMotion:'reduce'});
   await c.route('**/*',route=>new URL(route.request().url()).origin===new URL(url).origin?route.continue():route.abort());
   const p=await c.newPage();p.on('pageerror',e=>report.errors.push({group,message:e.message}));await p.goto(url);
   const touchSession=touchMode?await c.newCDPSession(p):null;
   const tap=async selector=>{
    if(!touchMode)return p.locator(selector).click();
    const target=p.locator(selector);await target.scrollIntoViewIfNeeded();const b=await target.boundingBox();
    await touchSession.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]});
    await touchSession.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   };
   const details={group};report.cases.push(details);
   await tap('[data-step="3"]');
   check((await p.locator('.pe-observation').textContent()).includes('初始清水'),group+' loss record explicitly compares initial water baseline');
   for(const [key,value]of [['vacuole','变小'],['layer','与细胞壁分离'],['cell','变化较小']])await p.locator(`[data-bio-record="${key}"]`).selectOption(value);
   await tap('[data-step="5"]');
   check((await p.locator('.pe-observation').textContent()).includes('刚经历蔗糖处理'),group+' recovery record explicitly compares preceding sucrose state');
   for(const [key,value]of [['vacuole','变大'],['layer','逐渐靠近细胞壁'],['cell','变化较小']])await p.locator(`[data-bio-record="${key}"]`).selectOption(value);
   const feedback=()=>p.locator('#activity').textContent();
   await tap('[data-bio-check]');check((await feedback()).includes('你的练习记录与教材预期一致'),group+' correct pair of records still passes');
   await p.locator('[data-bio-record="vacuole"]').selectOption('变小');
   check(!(await feedback()).includes('与教材预期一致'),group+' editing answer immediately withdraws old verdict');
   await tap('[data-bio-check]');check((await feedback()).includes('部分记录与教材预期不同'),group+' recheck uses current incorrect answer');
   await p.locator('[data-bio-record="vacuole"]').selectOption('');
   check(!(await feedback()).includes('部分记录与教材预期不同'),group+' clearing answer immediately withdraws old verdict');
   await tap('#previous');await tap('#next');
   check(await p.locator('[data-bio-record="vacuole"]').inputValue()==='',group+' empty record survives previous-next');
   await tap('[data-bio-check]');check((await feedback()).includes('请在第4步和第6步分别填写'),group+' missing record is not silently restored or marked correct');
   details.clearedRecord=await p.locator('[data-bio-record="vacuole"]').inputValue();
   details.emptyFeedback=await p.evaluate(()=>document.querySelector('[data-bio-feedback]')?.textContent||document.querySelector('#activity').textContent);
   await p.locator('.pe-observation').scrollIntoViewIfNeeded();await p.screenshot({path:path.join(out,`records-empty-${width}.png`)});report.screenshots.push(`records-empty-${width}.png`);
   await p.locator('[data-bio-record="vacuole"]').selectOption('变大');await tap('[data-bio-check]');
   check((await feedback()).includes('你的练习记录与教材预期一致'),group+' corrected record passes again');
   await p.locator('[data-bio-prediction][value="净吸水"]').check();
   check(!(await feedback()).includes('与教材预期一致'),group+' prediction edit also withdraws verdict');
   await tap('#reset');check(await p.locator('[data-bio-prediction]:checked').count()===0&&await p.locator('[data-bio-record]').evaluateAll(ns=>ns.every(n=>n.value==='')),group+' reset retains blank-record contract');

   await tap('[data-tab="ellipse"]');await tap('[data-math-trace]');
   // Hold one mouse button/finger down from native 18% thumb to about 80%.
   const slider=p.locator('#probe');await slider.scrollIntoViewIfNeeded();const b=await slider.boundingBox();
   const start=Number(await slider.inputValue()),x=b.x+8+(b.width-16)*start/100,y=b.y+b.height/2,targetX=b.x+8+(b.width-16)*.8;
   await slider.evaluate(el=>{window.reviewOriginalSlider=el;window.reviewSliderEvents=[];el.addEventListener('input',()=>window.reviewSliderEvents.push(Number(el.value)));});
   const gesture=async(from,to,steps=24)=>{
    if(touchMode){await touchSession.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[from]});for(let i=1;i<=steps;i++){await p.evaluate(()=>new Promise(requestAnimationFrame));await touchSession.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:from.x+(to.x-from.x)*i/steps,y:from.y+(to.y-from.y)*i/steps}]});}await touchSession.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
    else{await p.mouse.move(from.x,from.y);await p.mouse.down();await p.mouse.move(to.x,to.y,{steps});await p.mouse.up();}
   };
   const initialPoint=await p.evaluate(()=>PE_Preview.geometry());
   await gesture({x,y},{x:targetX,y});
   const value=Number(await slider.inputValue()),motion=await p.evaluate(()=>({geometry:PE_Preview.geometry(),probe:PE_Preview.state().ellipse.probe,sameNode:window.reviewOriginalSlider===document.querySelector('#probe'),events:window.reviewSliderEvents}));
   details.slider={start,end:value,modelProbe:motion.probe,sameNode:motion.sameNode,eventValues:motion.events};
   check(value>77&&value<83,group+' one continuous slider gesture reaches ~80%');
   check(motion.sameNode&&motion.events.length>5,group+' native slider survives multiple input events in one gesture');
   check(Math.abs(value-motion.probe)<.001&&Math.abs(initialPoint.x-motion.geometry.x)>.1&&Math.abs(motion.geometry.d1+motion.geometry.d2-10)<1e-9,group+' thumb point and model remain synchronized');
   const expectedX=5*Math.cos(value/100*2*Math.PI),expectedY=4*Math.sin(value/100*2*Math.PI);
   check(Math.abs(motion.geometry.x-expectedX)<1e-9&&Math.abs(motion.geometry.y-expectedY)<1e-9,group+' slider target matches independent parameterized point');
   check((await p.locator('[data-coordinate]').textContent()).includes(String(Number(expectedX.toFixed(3))))&&(await p.locator('[data-coordinate]').textContent()).includes(String(Number(expectedY.toFixed(3)))),group+' displayed coordinate matches slider target');
   await p.locator('#probe').scrollIntoViewIfNeeded();await p.screenshot({path:path.join(out,`slider-${width}.png`)});report.screenshots.push(`slider-${width}.png`);
   await p.locator('#ellipse-svg').scrollIntoViewIfNeeded();await p.screenshot({path:path.join(out,`slider-scene-${width}.png`)});report.screenshots.push(`slider-scene-${width}.png`);

   await p.locator('#semi-major').fill('10');await p.locator('#semi-focus').fill('9.99');await tap('#ellipse-parameters button');
   await p.locator('#probe').focus();await p.locator('#probe').press('Home');
   const hasSelector=await p.locator('[data-math-drag="focus"]').count()>0;check(hasSelector,group+' overlapping objects have discoverable focus/point selectors');
   if(hasSelector){
    await tap('[data-math-drag="focus"]');await p.locator('#ellipse-svg').scrollIntoViewIfNeeded();
    const f=await p.locator('[data-drag="focus"]').boundingBox(),from={x:f.x+f.width/2,y:f.y+f.height/2};
    const before=await p.evaluate(()=>PE_Preview.state().ellipse);
    await gesture(from,{x:from.x-28,y:from.y},12);
    const after=await p.evaluate(()=>PE_Preview.state().ellipse);
    details.focusDrag={before:{a:before.a,c:before.c,probe:before.probe},after:{a:after.a,c:after.c,probe:after.probe}};
    check(after.c<9&&after.c>0&&after.a===10&&after.probe===0,group+' from overlapping F2 center only focus parameter changes');
    check(Number(await p.locator('#semi-focus').inputValue())===after.c,group+' focus numeric control tracks actual drag');
    await p.screenshot({path:path.join(out,`focus-${width}.png`)});report.screenshots.push(`focus-${width}.png`);
    // Restore overlap through actual controls and move M instead of F2.
    await p.locator('#semi-focus').fill('9.99');
    // No Tab, blur, delay or internal setter before the normal touch button.
    check(await p.locator('#semi-focus').evaluate(el=>document.activeElement===el),group+' numeric edit remains focused immediately before apply');
    await p.evaluate(()=>{window.reviewSubmits=0;document.addEventListener('submit',()=>{window.reviewSubmits++;});});
    details.restoration={inputA:await p.locator('#semi-major').inputValue(),inputC:await p.locator('#semi-focus').inputValue()};
    await tap('#ellipse-parameters button');
    await p.waitForFunction(()=>PE_Preview.state().ellipse.c===9.99);
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    check(await p.evaluate(()=>window.reviewSubmits===1),group+' unblurred apply submits exactly once');
    details.restoration.afterSubmit=await p.evaluate(()=>PE_Preview.state().ellipse);
    check(details.restoration.afterSubmit.c===9.99,group+' normal apply restores extreme overlap before point test');
    await tap('[data-math-drag="point"]');details.restoration.afterSelection=await p.evaluate(()=>PE_Preview.state().ellipse);await p.locator('#ellipse-svg').scrollIntoViewIfNeeded();
    const point=await p.locator('[data-drag="point"]').boundingBox(),m={x:point.x+point.width/2,y:point.y+point.height/2};
    const m0=await p.evaluate(()=>PE_Preview.state().ellipse);await gesture(m,{x:m.x-20,y:m.y+24},12);
    const m1=await p.evaluate(()=>PE_Preview.state().ellipse),g=await p.evaluate(()=>PE_Preview.geometry());
    details.pointDrag={before:{a:m0.a,c:m0.c,probe:m0.probe},after:{a:m1.a,c:m1.c,probe:m1.probe},sum:g.d1+g.d2};
    check(m1.a===10&&m1.c===9.99&&Math.abs(m1.probe-m0.probe)>1,group+' from overlapping M only trajectory position changes');
    check(Math.abs(g.d1+g.d2-20)<1e-9,group+' thin ellipse still obeys distance-sum relation');
    await p.screenshot({path:path.join(out,`objects-${width}.png`)});report.screenshots.push(`objects-${width}.png`);
    await p.locator('[data-math-drag="focus"]').focus();await p.locator('[data-math-drag="focus"]').press('Enter');
    check(await p.locator('[data-math-drag="focus"]').getAttribute('aria-pressed')==='true',group+' keyboard activates focus selection');
   }
   check(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),group+' revised controls introduce no horizontal page overflow');
   await c.close();
  }
  check(report.requests.length===0,'0 API/non-GET requests');check(report.errors.length===0,'0 uncaught page exceptions');report.complete=true;
 }catch(error){report.fatal=error.stack;process.exitCode=1;}finally{report.unreached=report.plannedChecks-report.checks.length;if(report.failures.length||report.unreached)process.exitCode=1;await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));await browser.close();server.close();console.log(JSON.stringify({checks:report.checks.length,failures:report.failures.length,unreached:report.unreached,complete:!!report.complete,fatal:report.fatal,out}));}
}
run().catch(error=>{console.error(error);process.exitCode=1;server.close();});
