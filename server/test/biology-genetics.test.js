import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const box={console,ScienceMotion:{circuitMarkup:()=>''}};box.window=box;
for(const name of ['physics-extra','biology-genetics-core','biology-genetics-data','biology-genetics-questions','biology-genetics-ui','biology-genetics'])vm.runInNewContext(await readFile(new URL('../../web/'+name+'.js',import.meta.url),'utf8'),box);
const C=box.MasterLabGenetics,D=box.MasterLabGeneticsData,Q=box.MasterLabGeneticsQuestions,T=box.MASTER_LAB_TEMPLATES;
const copy=x=>JSON.parse(JSON.stringify(x));
test('six registered senior modules use one four-step manual timeline',()=>{
 for(const d of D.modules){const t=T[d.id];assert.equal(t.level,'senior');assert.equal(t.manualSteps,4);assert.equal(t.localOnly,true);const f=Q.defaults(d.id),q=Q.question(d.id,...d.defaults,f),parsed=t.parseQuestion(q);assert.equal(parsed.ok,true,parsed.message);assert.equal(t.checkQuestion(q,...d.defaults,f).ok,true);assert.equal(t.content(...d.defaults,f).steps.length,4);}
});
test('all 165 mode combinations roundtrip exact parent roles, notation, asks and model',()=>{
 let count=0;
 for(const d of D.modules.filter(m=>m.key!=='family'))for(const mode of d.key==='auto'?['ar','ad']:[d.mode]){
  const f={...Q.defaults(d.id),case:'cross',mode,ask:d.key==='mixed'?'genotypes':'distribution'},list=C.parents(mode);
  for(let a=0;a<list.mother.length;a++)for(let b=0;b<list.father.length;b++){
   const q=Q.question(d.id,a,b,f),p=T[d.id].parseQuestion(q);assert.equal(p.ok,true,q+' '+p.message);assert.equal(p.p1,a);assert.equal(p.p2,b);assert.deepEqual(copy(p.fixed),copy(f));assert.ok(q.length<1200);assert.equal(T[d.id].checkQuestion(q,a,b,f).ok,true);assert.equal(T[d.id].checkQuestion(q,a,b,{...f,version:2}).ok,false);T[d.id].content(a,b,f);count++;
  }
 }
 assert.equal(count,165);
});
test('all supported questions and p38 A-D preserve specific ask and case',()=>{
 for(const d of D.modules){for(const caseId of d.key==='auto'?['A','B','C','D','cross']:[Q.defaults(d.id).case]){
  const f={...Q.defaults(d.id),case:caseId};const ab=caseId==='cross'&&d.key==='auto'?[1,1]:d.defaults;
  for(const ask of Q.allowedAsks(d.id,f)){f.ask=ask;const q=Q.question(d.id,...ab,f),parsed=Q.parse(q);assert.equal(parsed.ok,true,parsed.message);assert.equal(parsed.fixed.ask,ask);const model=T[d.id].model(...ab,f);assert.ok(model.conclusion);}
 }}
 const m=T.geneticsCombined.model(4,2,Q.defaults('geneticsCombined'));assert.equal(m.normalGenotypes.length,6);
 assert.equal(T.geneticsPeas.model(4,4,Q.defaults('geneticsPeas')).ratioText,'9∶3∶3∶1');
});
test('whole-text lexer allows reordered conditions and punctuation without swallowing residual asks',()=>{
 const id='geneticsXR',f=Q.defaults(id),q=Q.question(id,1,0,f),clauses=q.replace(/。$/,'').split('，');
 for(const sep of [' ','、','','\n','；']){const s=[clauses.at(-1),...clauses.slice(0,-1)].join(sep);const p=Q.parse(s);assert.equal(p.ok,true,s+' '+p.message);assert.equal(Q.plan(s).ok,true);}
 for(const s of [q+'求实际患病人数。',q+'父方XᵇY。',q.replace('母方XᴮXᵇ','母方XᴮY'),q.replace('父方XᴮY','父方XYAa'),q.replace('无新突变，',''),q.replace('男女机会各半，',''),q.replace('红绿色盲b','红绿色盲B'),q+'<b>额外条件</b>',q.replace('配子及子代基因型与表型概率','受累男孩的身高')]){
  assert.equal(Q.parse(s).ok,false,s);assert.equal(Q.plan(s).owned,true,s);assert.equal(Q.plan(s).localOnly,true);
 }
 assert.equal(Q.parse(q.replace('母方XᴮXᵇ','母方X^BX^b')).ok,true);
 assert.match(Q.parse(q+'求下一名孩子的身高。').message,/身高/);
});
test('narrow local ownership leaves ordinary Mendelian/concept/background questions to existing routing',()=>{
 for(const text of ['孟德尔分离定律，Aa×Aa，求子代基因型比例。','遗传系谱图有什么作用？','平面镜成像，物距20cm物高5cm，求像距。背景介绍红绿色盲家系。','课本的常染色体家系对照展示在墙上。另有一道物理题：平面镜成像，物距20cm，求像距。'])assert.equal(Q.plan(text).owned,false,text);
 assert.equal(Q.plan('教材红绿色盲家系，求未知样例P02。').localOnly,true);
 assert.equal(Q.plan('教材红绿色盲家系，求Ⅱ–3为什么是携带者。另有一道物理题：平面镜成像，物距20cm，求像距。').localOnly,true);
 const f={...Q.defaults('geneticsFamily'),ask:'son'};assert.throws(()=>Q.question('geneticsFamily',0,0,f),/所问/);
});
test('a general combined cross asks for all possible genotypes, not only unaffected offspring',()=>{
 const f={...Q.defaults('geneticsCombined'),case:'cross',ask:'genotypes'},m=T.geneticsCombined.model(8,5,f);
 assert.equal(m.normalGenotypes.length,0);assert.match(m.conclusion,/aa XᵇXᵇ/);assert.match(m.conclusion,/aa XᵇY/);assert.doesNotMatch(m.conclusion,/两病均不患的可能/);
});
