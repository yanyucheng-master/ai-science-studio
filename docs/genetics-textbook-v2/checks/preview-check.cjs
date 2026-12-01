/* Local design-preview checks only; this is not the product acceptance suite. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const repo = path.resolve(__dirname, '../../..');
const out = path.resolve(process.env.PREVIEW_OUT || path.join(repo, '../.handoff/pedigree-v2-design-20261128/run'));
fs.mkdirSync(out, { recursive: true });
const mime = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.md':'text/plain; charset=utf-8' };
const server = http.createServer((req,res) => {
  const file = path.resolve(repo, '.' + decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if (!file.startsWith(repo + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, {'Content-Type':mime[path.extname(file)] || 'application/octet-stream','Cache-Control':'no-store'});
  fs.createReadStream(file).pipe(res);
});
let browser;
const report = { scope:'Two review-only textbook previews; no product entry/favorites/share/full regression claims', checks:[], screenshots:[], mobileContinuity:[], farEndContinuity:[], recordings:[], outbound:[], posts:[], errors:[] };
const note = (label, detail) => report.checks.push({label, result:'pass', detail});
async function snapshot(page, name) {
  const filename = path.join(out, name+'.png');
  await page.screenshot({path:filename,fullPage:false});
  const item={name:path.basename(filename),sha256:crypto.createHash('sha256').update(fs.readFileSync(filename)).digest('hex')};
  const index=report.screenshots.findIndex(e=>e.name===item.name);
  if(index<0)report.screenshots.push(item);else report.screenshots[index]=item;
}
async function shapeState(page) {
  return page.locator('.gp-glyph').evaluateAll(items=>items.map(e=>({box:[e.getBBox().x,e.getBBox().y,e.getBBox().width,e.getBBox().height],fill:getComputedStyle(e).fill,stroke:getComputedStyle(e).stroke})));
}
async function painted(page) { await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))); }
async function mobileContinuity(page,width,name,recording=false) {
  const member=name==='color'?'II-3':'I-2';
  const before=await shapeState(page);
  await page.locator(`[data-person="${member}"]`).tap(); await painted(page);
  assert.deepEqual(await shapeState(page),before);
  if(recording)await page.waitForTimeout(1400);
  await page.locator('#next').tap(); await painted(page);
  assert.equal(await page.locator('#step-count').innerText(),'2 / 4');
  assert.deepEqual(await shapeState(page),before);
  const measure=await page.evaluate((name)=>{
    const box=e=>{const r=e.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom};};
    const keys=name==='color'?['I-1','II-3','III-6']:['I-1','I-2','II-1'];
    return {width:innerWidth,height:innerHeight,bodyWidth:document.documentElement.scrollWidth,
      graph:box(document.querySelector('#graph-shell')),question:box(document.querySelector('#current-question')),
      heading:box(document.querySelector('#step-content h3')),explanation:box(document.querySelector('#step-content > p')),result:box(document.querySelector('#step-content .gp-keyline')),
      generations:[...document.querySelectorAll('[data-generation]')].map(e=>({text:e.textContent,...box(e)})),
      members:keys.map(id=>({id,...box(document.querySelector(`[data-person="${id}"] .gp-glyph`))})),
      selection:document.querySelector('[data-person][aria-pressed="true"]')?.dataset.person};
  },name);
  const visible=r=>r.left>=-1&&r.top>=-1&&r.right<=measure.width+1&&r.bottom<=measure.height+1;
  report.mobileContinuity.push({width,case:name,phase:recording?'recording':'matrix',...measure});
  assert.ok(visible(measure.graph),`whole relationship diagram offscreen: ${JSON.stringify(measure)}`);
  assert.ok(visible(measure.question)&&visible(measure.heading)&&visible(measure.explanation)&&visible(measure.result),`question/proof not readable beside graph: ${JSON.stringify(measure)}`);
  assert.ok(measure.members.every(visible)&&measure.generations.every(visible),`referenced members or generation labels clipped: ${JSON.stringify(measure)}`);
  assert.equal(measure.selection,member); assert.ok(measure.bodyWidth<=measure.width);
  await snapshot(page,`${name==='color'?'p35':'p38'}-step2-${width}`);
  if(recording) { await page.waitForTimeout(2400); return; }
  // Pan the complete graph to both ends; labels must stay outside that scroller.
  for(const edge of [0,1]) {
    await page.locator('#graph-viewport').evaluate((e,edge)=>{e.scrollLeft=edge?e.scrollWidth:0;},edge);
    const labels=await page.locator('[data-generation]').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right};}));
    assert.ok(labels.every(r=>r.left>=0&&r.right<=width));
  }
  await page.locator('[data-step="1"]').tap(); await painted(page);
  await page.locator('#previous').tap(); await painted(page);
  assert.equal(await page.locator('#step-count').innerText(),'1 / 4');
}
async function swipeToFarEnd(page) {
  const session=await page.context().newCDPSession(page);
  let swipes=0;
  try {
    for(;swipes<6;swipes++) {
      const edge=await page.locator('#graph-viewport').evaluate(e=>({at:e.scrollLeft,max:e.scrollWidth-e.clientWidth}));
      if(edge.at>=edge.max-1)break;
      const r=await page.locator('#graph-viewport').boundingBox();
      const start=r.x+r.width-24,end=r.x+24,y=Math.min(r.y+r.height*.8,820);
      const point=x=>({x,y,id:1,radiusX:2,radiusY:2,force:1});
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(start)]});
      for(let i=1;i<=8;i++) {
        await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point(start+(end-start)*i/8)]});
        await page.waitForTimeout(35);
      }
      await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await page.waitForTimeout(300);
    }
    const edge=await page.locator('#graph-viewport').evaluate(e=>({at:e.scrollLeft,max:e.scrollWidth-e.clientWidth}));
    assert.ok(edge.at>=edge.max-1,`native touch swipe did not reach far end: ${JSON.stringify(edge)}`);
    return swipes;
  } finally { await session.detach(); }
}
async function farEndContinuity(page,width,recording=false) {
  await page.locator('[data-case="color"]').tap();
  const initialScroll=await page.locator('#graph-viewport').evaluate(e=>e.scrollLeft);
  const swipes=await swipeToFarEnd(page);
  const shapes=await shapeState(page);
  await page.locator('[data-person="III-12"]').tap(); await painted(page);
  const measure=()=>page.evaluate(()=>{
    const box=e=>{const r=e.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom};};
    return {scrollLeft:document.querySelector('#graph-viewport').scrollLeft,viewport:box(document.querySelector('#graph-viewport')),
      person:box(document.querySelector('[data-person="III-12"] .gp-glyph')),idLabel:box(document.querySelector('[data-person="III-12"] .gp-id')),
      selected:document.querySelector('[data-person][aria-pressed="true"]')?.dataset.person,info:document.querySelector('#member-info').textContent,
      step:document.querySelector('#step-count').textContent,height:innerHeight,width:innerWidth};
  });
  const before=await measure();
  if(recording)await page.waitForTimeout(1300);
  await page.locator('#next').tap(); await painted(page);
  const after=await measure();
  report.farEndContinuity.push({width,phase:recording?'recording':'matrix',initialScroll,nativeTouchSwipes:swipes,before,after});
  await snapshot(page,`p35-far-step2-${width}`);
  assert.ok(Math.abs(after.scrollLeft-before.scrollLeft)<=1,`step changed manual horizontal position: ${JSON.stringify({before,after})}`);
  const visible=r=>r.left>=after.viewport.left-1&&r.right<=after.viewport.right+1&&r.top>=Math.max(0,after.viewport.top)-1&&r.bottom<=Math.min(after.height,after.viewport.bottom)+1;
  assert.ok(visible(before.person)&&visible(after.person)&&visible(after.idLabel),'selected III-12 or label clipped');
  assert.equal(after.selected,'III-12');assert.match(after.info,/Ⅲ–12/);assert.equal(after.step,'2 / 4');
  assert.deepEqual(await shapeState(page),shapes);
  if(recording) { await page.waitForTimeout(2300);return; }
  await page.locator('#previous').tap();await painted(page);
  assert.equal((await measure()).step,'1 / 4');
  assert.ok(Math.abs((await measure()).scrollLeft-before.scrollLeft)<=1);
  await page.locator('[data-step="1"]').tap();await painted(page);
  assert.ok(Math.abs((await measure()).scrollLeft-before.scrollLeft)<=1);
  assert.ok(visible((await measure()).person));
  await page.locator('#reset').tap();await painted(page);
  assert.equal(await page.locator('[data-person][aria-pressed="true"]').count(),0);
  assert.ok(Math.abs((await measure()).scrollLeft-initialScroll)<=1,'reset should center the textbook example');
  await page.locator('[data-case="combined"]').tap();await page.locator('[data-case="color"]').tap();await painted(page);
  assert.ok(Math.abs((await measure()).scrollLeft-initialScroll)<=1,'opening the case should center the textbook example');
}
(async () => {
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin=`http://127.0.0.1:${server.address().port}`;
  browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge',headless:true});
  report.browser={version:browser.version(),channel:process.env.BROWSER_CHANNEL || 'msedge',platform:process.platform,node:process.version};
  const context=await browser.newContext({viewport:{width:1366,height:900}});
  context.on('request',r=>{if(r.method()==='POST')report.posts.push(new URL(r.url()).pathname);});
  await context.route('**/*', route=>{
    if(new URL(route.request().url()).origin===origin) return route.continue();
    report.outbound.push(route.request().url()); return route.abort();
  });
  const page=await context.newPage();
  page.on('pageerror',e=>report.errors.push(e.message));
  await page.goto(origin+'/docs/genetics-textbook-v2/preview/index.html');
  await page.locator('[data-person="II-3"]').waitFor();
  assert.equal(await page.locator('[data-person]').count(),20);
  assert.equal(await page.locator('[data-person="III-10"]').getAttribute('aria-label'),'Ⅲ–10，女性，表型正常');
  assert.equal(await page.locator('[data-person="III-11"]').getAttribute('aria-label'),'Ⅲ–11，女性，表型正常');
  assert.equal(await page.locator('.gp-glyph.affected').count(),4);
  const fullGraph=await page.locator('#graph-viewport').evaluate(e=>({client:e.clientWidth,scroll:e.scrollWidth}));
  assert.equal(fullGraph.scroll,fullGraph.client,'1366 desktop must show the full family without internal clipping');
  note('p35 complete family','20 members; III-10 and III-11 female; four male affected members');
  await snapshot(page,'p35-desktop-1366');
  const before=await shapeState(page);
  await page.locator('[data-person="II-3"]').click();
  assert.match(await page.locator('#member-info').innerText(),/Ⅰ–1 的女儿/);
  assert.deepEqual(await shapeState(page),before);
  await page.locator('[data-person="III-6"]').focus(); await page.keyboard.press('Enter');
  assert.equal(await page.locator('[data-person="III-6"]').getAttribute('aria-pressed'),'true');
  await page.locator('[data-person="II-3"]').focus(); await page.keyboard.press('Space');
  assert.equal(await page.locator('[data-person="II-3"]').getAttribute('aria-pressed'),'true');
  note('selection and keyboard','Click and Enter change only selection outline/info; glyph geometry, fill and stroke remain unchanged');
  for(let i=0;i<4;i++) { await page.locator(`[data-step="${i}"]`).click(); assert.equal(await page.locator('#step-count').innerText(),`${i+1} / 4`); }
  await page.locator('[data-extension="son"]').click(); assert.match(await page.locator('#extension-result').innerText(),/1\/2/);
  await page.locator('[data-extension="boy"]').click(); assert.match(await page.locator('#extension-result').innerText(),/1\/4/);
  await page.locator('#reset').click();
  assert.equal(await page.locator('#step-count').innerText(),'1 / 4');
  assert.equal(await page.locator('[data-person][aria-pressed="true"]').count(),0);
  assert.match(await page.locator('#extension-result').innerText(),/先选择一个所问/);
  note('p35 steps and reset','All four actual step buttons, separate conditional/joint questions, reset clears selection and extension');
  await page.locator('[data-case="combined"]').click();
  assert.equal(await page.locator('[data-person]').count(),3);
  assert.match(await page.locator('#question-detail').innerText(),/白化病为常染色体隐性遗传，红绿色盲为伴X隐性遗传/);
  assert.match(await page.locator('#question-title').innerText(),/双亲基因型.*两病均不患/);
  assert.match(await page.locator('#step-content').innerText(),/AA、Aa均正常，aa患病/);
  await page.evaluate(()=>scrollTo(0,0)); await snapshot(page,'p38-desktop-1366');
  const bothBefore=await shapeState(page);
  await page.locator('[data-person="I-2"]').click();
  assert.deepEqual(await shapeState(page),bothBefore);
  for(let i=0;i<4;i++) { await page.locator(`[data-step="${i}"]`).click(); assert.equal(await page.locator('#step-count').innerText(),`${i+1} / 4`); }
  for (const [key,value] of [['neither','9/16'],['albino','3/16'],['colorblind','3/16'],['both','1/16'],['boy-both','1/8']]) {
    await page.locator(`[data-extension="${key}"]`).click(); assert.match(await page.locator('#extension-result').innerText(),new RegExp(value));
  }
  const normalCells=await page.locator('#step-content td').allTextContents();
  assert.equal(normalCells.filter(s=>s.trim()).length,6);
  note('p38 original vs extensions','Three people only, pattern+dot dual mark, six normal genotypes, five separately selected probability extensions');
  assert.match(await page.locator('#extension-title').innerText(),/先看分母/);
  assert.match(await page.locator('[data-extension="boy-both"]').innerText(),/分母：男孩/);
  assert.match(await page.locator('[data-extension="both"]').innerText(),/分母：全部子代/);
  await page.locator('[data-case="color"]').click();
  assert.doesNotMatch(await page.locator('#question-detail').innerText(),/Ⅰ–1.*Ⅱ–3.*Ⅲ–6|→/);
  for(const name of ['color','combined']) {
    await page.locator(`[data-case="${name}"]`).click();
    await page.locator('#original-question summary').click();
    assert.ok(await page.locator('#question-full').isVisible());
    assert.doesNotMatch(await page.locator('main').innerText(),/不改变原家系|没有假设其他孩子|不是家庭实际生育次数|未增补题给子代|原题没有系谱图/);
    await page.locator('#original-question summary').click();
  }
  note('question roles and student wording','p38 dominant/recessive givens and two asks visible; AA/Aa/aa explicit; p35 default does not disclose allele path; event denominators explicit');
  for(const width of [360,390,820,1366,844]) {
    await page.setViewportSize({width,height:width===844?390:width<=390?844:900});
    for(const name of ['color','combined']) {
      await page.locator(`[data-case="${name}"]`).click();
      const layout=await page.evaluate(()=>({width:innerWidth,body:document.documentElement.scrollWidth,hits:[...document.querySelectorAll('.gp-hit')].map(e=>({w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height}))}));
      assert.ok(layout.body<=layout.width,`${name} ${width}: page overflow ${JSON.stringify(layout)}`);
      assert.ok(layout.hits.every(e=>e.w>=44&&e.h>=44),`${name} ${width}: touch target too small`);
      await page.locator('#reset').click();
      if(width===390) { await page.evaluate(()=>scrollTo(0,0)); await snapshot(page,name==='color'?'p35-mobile-390':'p38-mobile-390'); }
    }
  }
  note('responsive geometry','360/390/820/1366 and 844×390: no document horizontal overflow; every member hit target ≥44 CSS px; p35 uses internal pan');
  // Actual member -> normal Next interactions; no harness scrolling between them.
  const mobileRuns=[{width:360,record:false},{width:390,record:false},...(process.env.RECORD_PREVIEW==='1'?[{width:360,record:true},{width:390,record:true}]:[])];
  for(const {width,record} of mobileRuns) {
    const videoContext=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,...(record?{recordVideo:{dir:out,size:{width,height:844}}}:{})});
    videoContext.on('request',r=>{if(r.method()==='POST')report.posts.push(new URL(r.url()).pathname);});
    await videoContext.route('**/*',r=>{
      if(new URL(r.request().url()).origin===origin)return r.continue();
      report.outbound.push(r.request().url());return r.abort();
    });
    const vp=await videoContext.newPage();
    vp.on('pageerror',e=>report.errors.push(e.message));
    await vp.goto(origin+'/docs/genetics-textbook-v2/preview/index.html');
    if(!record)for(const name of ['color','combined']) {
      await vp.locator(`[data-case="${name}"]`).tap();
      await mobileContinuity(vp,width,name);
    }
    await farEndContinuity(vp,width,record);
    const video=vp.video(); await videoContext.close();
    if(record) {
      const target=path.join(out,`far-member-to-step2-${width}.webm`);fs.renameSync(await video.path(),target);
      report.recordings.push({name:path.basename(target),sha256:crypto.createHash('sha256').update(fs.readFileSync(target)).digest('hex')});
    }
  }
  note('mobile continuity','360/390 actual taps: selected member -> normal Next -> second step; full current graph, generations, question, heading and first explanation simultaneously visible; selected glyphs unchanged');
  note('far-end browsing','360/390 native touch swipes to III-12; normal Next/back/numbered step preserve scroll and selected member; reset/reopening center the textbook example');
  assert.deepEqual(report.outbound,[]); assert.deepEqual(report.posts,[]); assert.deepEqual(report.errors,[]);
  note('network and runtime','0 outbound requests, 0 page errors; the preview contains no AI/API/storage integration');
  report.result='pass'; await context.close();
})().catch(e=>{report.result='fail';report.failure=e.stack;process.exitCode=1;}).finally(async()=>{
  if(browser) await browser.close(); server.close();
  fs.writeFileSync(path.join(out,'preview-report.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({result:report.result,checks:report.checks.length,report:path.join(out,'preview-report.json'),failure:report.failure}));
});
