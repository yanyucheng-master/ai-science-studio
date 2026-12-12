// Diagnostic fixture variants. Original regression results remain failures.
// All assert statements are preserved byte for byte. The share variant replaces
// one obsolete scrollY predicate with the current visible-phone-page contract.
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),{spawn}=require('node:child_process');
const [kind,rootArg,outArg,shaArg]=process.argv.slice(2),root=path.resolve(rootArg||path.join(__dirname,'../../..')),out=path.resolve(outArg||process.env.JOULE_REPLAY_OUTPUT||path.join(root,'artifacts/joule-replay-'+kind));
const files={'population-background':'verify-population-background-browser.js',share:'verify-share-browser.js','custom-models':'verify-custom-models-browser.js'};
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
(async()=>{if(!files[kind])throw Error('Choose population-background, share or custom-models');await fs.mkdir(out,{recursive:true});const original=await fs.readFile(path.join(root,'server/scripts',files[kind]),'utf8');let code=original,changes=[];
 code=code.replace(/fileURLToPath\(new URL\(['"]\.\.\/\.\.\/['"],\s*import\.meta\.url\)\)/g,JSON.stringify(root));
 code=code.replace(/fileURLToPath\(new URL\(['"]\.\.\/\.\.\/web\/['"],\s*import\.meta\.url\)\)/g,JSON.stringify(path.join(root,'web')));
 if(!code.includes(JSON.stringify(root))&&!code.includes(JSON.stringify(path.join(root,'web'))))throw Error('Cannot bind fixture to reviewed source root');
 if(kind==='population-background'){
  const old="await page.locator('.parameters input[type=range]').nth(0).fill('0.75');await page.locator('.parameters input[type=range]').nth(1).fill(mode==='logistic'?'3.25':'8');";
  if(!code.includes(old))throw Error('Population fixture changed; review adapter');
  code=code.replace(old,"await page.locator('.parameters input[type=range]').nth(0).fill('0.75');const timeField=page.locator('.parameters>.parameter').nth(1).locator('.parameter-number');if(await timeField.isVisible()){await timeField.fill(mode==='logistic'?'3.25':'8');await timeField.press('Tab');}else await page.locator('.parameters input[type=range]').nth(1).fill(mode==='logistic'?'3.25':'8');");
  changes.push('Use the currently visible number field (commit with Tab) or original range for the selected mode; retain every original RAF, state and real background/foreground assertion.');
 }else if(kind==='share'){
  const old='state.hasGenerated && state.p1 === 25 && scrollY > 0';
  if(!code.includes(old))throw Error('Share fixture changed; review adapter');
  code=code.replace(old,"state.hasGenerated && state.p1 === 25 && document.querySelector('.phone-back')?.checkVisibility() && document.querySelector('.experiment-card').getBoundingClientRect().top >= 0 && document.querySelector('.phone-back').getBoundingClientRect().bottom <= innerHeight");
  changes.push('Replace the single old scrollY>0 wait with visible phone experiment/return control inside viewport; retain science, payload, reload, BFCache and rejection assertions.');
 }else{
  const old="await page.locator('#publicAiCustomEdit').click();\n  await page.waitForSelector('#customModelDialog[open]');";
  const normalized=code.replace(/\r\n/g,'\n');if(!normalized.includes(old))throw Error('Custom-model fixture changed; review adapter');
  code=normalized.replace(old,old+"\n  await page.waitForFunction(() => document.activeElement === document.querySelector('#customModelKey'));");
  changes.push('Wait for the product-scheduled edit-dialog focus before opening the provider list; no fixed sleep, assertion, model setting or response change.');
 }
 const assertionLines=s=>s.replace(/\r\n/g,'\n').split('\n').filter(x=>/\bassert[.(]/.test(x)).join('\n');
 if(assertionLines(original)!==assertionLines(code))throw Error('Original assertion lines changed');
 const derived=path.join(out,'derived-current-ui.mjs');await fs.writeFile(derived,code);
 const env=Object.fromEntries(['SystemRoot','WINDIR','COMSPEC','PATH','TEMP','TMP','LOCALAPPDATA','USERPROFILE','PROGRAMFILES','PROGRAMFILES(X86)','ALLUSERSPROFILE','APPDATA','PLAYWRIGHT_MODULE','PLAYWRIGHT_BROWSERS_PATH','BROWSER_CHANNEL'].filter(k=>process.env[k]).map(k=>[k,process.env[k]]));
 env.PATH=path.dirname(process.execPath)+path.delimiter+(env.PATH||'');env.PLAYWRIGHT_MODULE||=require.resolve('playwright');
 for(const m of original.matchAll(/process\.env\.([A-Z][A-Z_]*(?:OUTPUT|OUT_DIR|OUT))/g))env[m[1]]=out;
 const started=new Date().toISOString(),child=spawn(process.execPath,[derived],{env,cwd:path.join(root,'server'),windowsHide:true,stdio:['ignore','pipe','pipe']});let stdout='',stderr='';child.stdout.on('data',b=>stdout+=b);child.stderr.on('data',b=>stderr+=b);const exitCode=await new Promise((resolve,reject)=>{child.on('close',resolve);child.on('error',reject)});
 await fs.writeFile(path.join(out,'child-stdout.log'),stdout);await fs.writeFile(path.join(out,'child-stderr.log'),stderr);
 const report={kind,productSourceSHA:shaArg||process.env.JOULE_SOURCE_SHA||'working-tree',servedIndexSHA256:digest(await fs.readFile(path.join(root,'web/index.html'))),originalScript:'server/scripts/'+files[kind],originalSHA256:digest(original.replace(/\r\n/g,'\n')),derivedSHA256:digest(code.replace(/\r\n/g,'\n')),assertionLineSHA256:digest(assertionLines(original)),allAssertLinesIdentical:true,changes,started,finished:new Date().toISOString(),exitCode,originalRegressionCountedAsPassed:false};
 await fs.writeFile(path.join(out,'fixture-variant.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));if(exitCode){console.log((stderr+'\n'+stdout).slice(-1800));process.exitCode=exitCode||1;}
})().catch(e=>{console.error(e);process.exitCode=1;});
