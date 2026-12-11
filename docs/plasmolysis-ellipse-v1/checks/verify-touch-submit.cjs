// Regression for a focused native number edit followed by ONE real activation.
const {createServer}=require('node:http'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'../../..'),out=process.env.PE_QA_OUTPUT||path.join(root,'artifacts/pe-touch-submit');
const report={sourceSHA:process.env.PE_SOURCE_SHA||'working-tree',checks:[],failures:[],cases:[],requests:[],errors:[],screenshots:[],plannedChecks:41};
const check=(ok,label)=>{report.checks.push({label,passed:!!ok});if(!ok)report.failures.push(label);console.log(ok?'PASS':'FAIL',label);};
const server=createServer(async(req,res)=>{if(req.method!=='GET'||req.url.startsWith('/api/')){report.requests.push({method:req.method,path:req.url});res.writeHead(503).end();return;}const file=path.resolve(root,'.'+new URL(req.url,'http://local').pathname);try{if(!file.startsWith(root+path.sep))throw Error('outside root');const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.css':'text/css'})[path.extname(file)]||'application/octet-stream','Content-Security-Policy':"default-src 'self' data:; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'none'"});res.end(data);}catch{res.writeHead(404).end();}});
async function run(){await fs.mkdir(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`http://127.0.0.1:${server.address().port}/docs/plasmolysis-ellipse-v1/preview/index.html`,browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});report.browser=browser.version();
try{for(const [width,height]of [[1366,1000],[390,844],[360,844]]){
 const mobile=width<600,group=`${width}x${height}-${mobile?'touch':'mouse'}`,c=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
 await c.route('**/*',route=>new URL(route.request().url()).origin===new URL(url).origin?route.continue():route.abort());const p=await c.newPage();p.on('pageerror',e=>report.errors.push(e.message));await p.goto(url);const tap=selector=>mobile?p.locator(selector).tap():p.locator(selector).click();
 await tap('[data-tab="ellipse"]');await p.locator('#semi-major').fill('10');await p.locator('#semi-focus').fill('9.99');await tap('#ellipse-parameters button');await p.waitForFunction(()=>PE_Preview.state().ellipse.c===9.99);
 await p.locator('#probe').focus();await p.locator('#probe').press('Home');await tap('[data-math-drag="focus"]');await p.locator('#ellipse-svg').scrollIntoViewIfNeeded();
 const b=await p.locator('[data-drag="focus"]').boundingBox(),start={x:b.x+b.width/2,y:b.y+b.height/2};
 const session=mobile?await c.newCDPSession(p):null;
 if(mobile){await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]});for(let i=1;i<=12;i++){await p.evaluate(()=>new Promise(requestAnimationFrame));await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start.x-28*i/12,y:start.y}]});}await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
 else{await p.mouse.move(start.x,start.y);await p.mouse.down();await p.mouse.move(start.x-28,start.y,{steps:12});await p.mouse.up();}
 const before=await p.evaluate(()=>PE_Preview.state().ellipse.c);check(before<9,group+' setup includes actual preceding focus drag');
 await p.evaluate(()=>{window.touchSubmitLog={submits:0,clicks:[]};document.addEventListener('submit',()=>{window.touchSubmitLog.submits++;},true);document.addEventListener('click',e=>{window.touchSubmitLog.clicks.push({type:e.pointerType||'',prevented:e.defaultPrevented,detail:e.detail});},true);});
 const state=()=>p.evaluate(()=>({c:PE_Preview.state().ellipse.c,a:PE_Preview.state().ellipse.a,...window.touchSubmitLog}));
 const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 await p.locator('#semi-focus').fill('9.99');
 check(await p.locator('#semi-focus').evaluate(el=>document.activeElement===el),group+' filled numeric field remains focused before button');
 await tap('#ellipse-parameters button');await p.waitForFunction(()=>PE_Preview.state().ellipse.c===9.99);await settle();let result=await state();
 check(result.c===9.99&&result.a===10,group+' no-Tab no-blur no-delay single activation applies current value');
 check(result.submits===1,group+' first activation has exactly one submit');
 const cases={group,before,first:result};report.cases.push(cases);
 // Invalid edit must go through the same parser, retain old geometry, and submit once.
 await p.locator('#semi-focus').fill('10');await tap('#ellipse-parameters button');await settle();result=await state();
 check(result.c===9.99&&await p.locator('.pe-error').isVisible(),group+' unblurred invalid value is rejected without geometry change');
 check(result.submits===2,group+' invalid touch also invokes one submit only');
 // Keyboard uses the native path, even immediately after a touch activation.
 await p.locator('#semi-focus').fill('8.5');await p.locator('#semi-focus').press('Enter');await settle();result=await state();
 check(result.c===8.5&&result.submits===3,group+' native Enter stays functional after touch');
 // Real key input still leaves focus in the field before touch/mouse activation.
 await p.locator('#semi-focus').focus();await p.locator('#semi-focus').press('Control+A');await p.keyboard.type('8.25');
 check(await p.locator('#semi-focus').evaluate(el=>document.activeElement===el),group+' real key input keeps numeric field focused');
 await tap('#ellipse-parameters button');await settle();result=await state();
 check(result.c===8.25&&result.submits===4,group+' real key edit plus one activation is not double-submitted');
 // Two intentional taps must both work; compatibility-click dedup must not swallow the next.
 for(const value of ['8','7.75']){await p.locator('#semi-focus').fill(value);await tap('#ellipse-parameters button');await settle();}
 result=await state();check(result.c===7.75&&result.submits===6,group+' two separate intentional activations each submit once');
 // A press that moves outside the button is a cancelled gesture, never an apply.
 await p.locator('#semi-focus').fill('7.5');const button=p.locator('#ellipse-parameters button');await button.scrollIntoViewIfNeeded();const box=await button.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
 if(mobile){await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+8,y:y+60}]});await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
 else{await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+8,y+60,{steps:8});await p.mouse.up();}
 await settle();result=await state();check(result.c===7.75&&result.submits===6,group+' moved-out/cancelled press never applies');
 // Next deliberate action after cancellation must still apply.
 await tap('#ellipse-parameters button');await settle();result=await state();
 check(result.c===7.5&&result.submits===7,group+' one intentional activation after cancellation still works');
 check(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),group+' submit interaction adds no horizontal overflow');
 cases.final=result;await p.locator('#semi-focus').scrollIntoViewIfNeeded();const file=`unblurred-apply-${width}.png`;await p.screenshot({path:path.join(out,file)});report.screenshots.push(file);await c.close();
}check(report.requests.length===0,'0 API/non-GET requests');check(report.errors.length===0,'0 uncaught page exceptions');report.complete=true;
}catch(e){report.fatal=e.stack;process.exitCode=1;}finally{report.unreached=report.plannedChecks-report.checks.length;if(report.failures.length||report.unreached)process.exitCode=1;await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));await browser.close();server.close();console.log(JSON.stringify({checks:report.checks.length,failures:report.failures.length,unreached:report.unreached,complete:report.complete,fatal:report.fatal,out}));}}
run().catch(e=>{console.error(e);server.close();process.exitCode=1;});
