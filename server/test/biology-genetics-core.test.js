import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const context={window:{}};vm.createContext(context);
for(const file of ['biology-genetics-core.js','biology-genetics-data.js'])vm.runInContext(readFileSync(new URL('../../web/'+file,import.meta.url),'utf8'),context);
const C=context.window.MasterLabGenetics,D=context.window.MasterLabGeneticsData;
const copy=x=>JSON.parse(JSON.stringify(x));
const auto=['AA','Aa','aa'],xf=['XBXB','XBXb','XbXb'],xm=['XBY','XbY'];
// Independent textbook hand tables; expected values do not call the model.
const hand=[{AA:1},{AA:.5,Aa:.5},{Aa:1},{AA:.5,Aa:.5},{AA:.25,Aa:.5,aa:.25},{Aa:.5,aa:.5},{Aa:1},{Aa:.5,aa:.5},{aa:1}];
const xhand=[{XBXB:.5,XBY:.5},{XBXb:.5,XBY:.5},{XBXB:.25,XBXb:.25,XBY:.25,XbY:.25},{XBXb:.25,XbXb:.25,XBY:.25,XbY:.25},{XBXb:.5,XbY:.5},{XbXb:.5,XbY:.5}];
const distribution=m=>Object.fromEntries(m.offspring.map(r=>[r.key,r.probability.n/r.probability.d]));
const product=(a,b,separator='')=>Object.fromEntries(Object.entries(a).flatMap(([ka,pa])=>Object.entries(b).map(([kb,pb])=>[ka+separator+kb,pa*pb])));
test('165 phenotype-mode evaluations cover all 150 structural crosses with independent hand tables',()=>{
  let count=0;
  for(const mode of ['ar','ad'])for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    const m=C.cross(mode,auto[i],auto[j]);assert.deepEqual(distribution(m),hand[i*3+j]);
    for(const r of m.offspring)assert.equal(r.affected,mode==='ar'?r.key==='aa':r.key!=='aa');count++;
  }
  for(const mode of ['xr','xd'])for(let i=0;i<3;i++)for(let j=0;j<2;j++){
    const m=C.cross(mode,xf[i],xm[j]);assert.deepEqual(distribution(m),xhand[i*2+j]);
    for(const r of m.offspring)assert.equal(r.affected,mode==='xr'?['XbXb','XbY'].includes(r.key):!['XbXb','XbY'].includes(r.key));count++;
  }
  const two=auto.flatMap(a=>['BB','Bb','bb'].map(b=>a+b));
  for(let i=0;i<9;i++)for(let j=0;j<9;j++){
    const h2=Object.fromEntries(Object.entries(hand[(i%3)*3+j%3]).map(([k,p])=>[k.replaceAll('A','B').replaceAll('a','b'),p]));
    assert.deepEqual(distribution(C.cross('two',two[i],two[j])),product(hand[Math.floor(i/3)*3+Math.floor(j/3)],h2));count++;
  }
  for(let i=0;i<9;i++)for(let j=0;j<6;j++){
    const mother=auto[Math.floor(i/3)]+' '+xf[i%3],father=auto[Math.floor(j/2)]+' '+xm[j%2];
    assert.deepEqual(distribution(C.cross('mixed',mother,father)),product(hand[Math.floor(i/3)*3+Math.floor(j/2)],xhand[i%3*2+j%2],' '));count++;
  }
  assert.equal(count,165);
});
test('independent numerical targets and denominators',()=>{
  const ar=C.cross('ar','Aa','Aa');assert.equal(C.text(C.probability(ar,r=>r.affected).probability),'1/4');
  assert.equal(C.text(C.probability(ar,r=>r.carrier,r=>!r.affected).probability),'2/3');
  assert.equal(C.probability(C.cross('ar','aa','aa'),r=>r.carrier,r=>!r.affected).defined,false);
  const x=C.cross('xr','XBXb','XBY');assert.equal(C.text(C.probability(x,r=>r.affected,r=>r.sex==='male').probability),'1/2');
  assert.equal(C.text(C.probability(x,r=>r.affected&&r.sex==='male').probability),'1/4');
  const m=C.cross('mixed','Aa XBXb','Aa XBY');
  for(const [key,expected]of [['neither','9/16'],['albino','3/16'],['color','3/16'],['both','1/16']]) {
    const predicate={neither:r=>!r.albino&&!r.colorblind,albino:r=>r.albino&&!r.colorblind,color:r=>!r.albino&&r.colorblind,both:r=>r.albino&&r.colorblind}[key];
    assert.equal(C.text(C.probability(m,predicate).probability),expected);
  }
  assert.equal(C.text(C.probability(m,r=>r.albino&&r.colorblind,r=>r.sex==='male').probability),'1/8');
  assert.deepEqual(copy(C.probability(m,r=>!r.albino&&!r.colorblind).matching.map(r=>r.key)).sort(),['AA XBXB','AA XBXb','AA XBY','Aa XBXB','Aa XBXb','Aa XBY'].sort());
});
test('five genotypes, six X crosses, no normal carrier label for dominant disease',()=>{
  assert.equal(C.parents('xr').mother.length,3);assert.equal(C.parents('xr').father.length,2);
  const m=C.cross('xd','XbXb','XBY');assert.equal(C.text(C.probability(m,r=>r.affected,r=>r.sex==='female').probability),'1');
  assert.equal(C.text(C.probability(m,r=>r.affected,r=>r.sex==='male').probability),'0');
  assert.ok(m.offspring.every(r=>r.carrier===false));
  assert.throws(()=>C.cross('xr','XBY','XBXb'),/亲本/);assert.throws(()=>C.cross('mixed','Aa XBXb','AA'),/亲本/);
});
test('p35 keeps all twenty people and all twelve requested genotype conclusions',()=>{
  assert.equal(D.family.length,20);assert.equal(D.targets.length,12);
  const m=C.pedigree(D.family,D.unions,'xr');assert.equal(m.feasible,true);
  for(const id of ['II-3','II-5'])assert.deepEqual(copy(m.possible[id]),['XBXb']);
  for(const id of ['I-1','III-6','III-7','III-12'])assert.deepEqual(copy(m.possible[id]),['XbY']);
  for(const id of ['I-2','II-1','III-9'])assert.deepEqual(copy(m.possible[id]).sort(),['XBXB','XBXb'].sort());
  assert.equal(D.family.find(p=>p.id==='III-10').sex,'female');assert.equal(D.family.find(p=>p.id==='III-11').sex,'female');
});
test('every production p35 person agrees with the accepted stage-one phenotype and genotype set',()=>{
  // Reference rows from the accepted textbook preview (6912cd0, colorPeople).
  const rows = JSON.parse(readFileSync(new URL('./fixtures/genetics-p35-family.json', import.meta.url), 'utf8'));
  const inference = C.pedigree(D.family, D.unions, 'xr');
  assert.equal(rows.length, 20);
  for (const [id, sex, status, genotypes] of rows) {
    const person = D.family.find(member => member.id === id);
    assert.equal(person.sex, sex, id);
    assert.equal(person.status, status, id);
    assert.deepEqual(copy(inference.possible[id]).sort(), [...genotypes].sort(), id);
  }
});
test('p38 four diagrams distinguish unique and underdetermined inheritance without spouse assumptions',()=>{
  for(const [letter,expected]of [['A',['ar','xr']],['B',['ad','ar','xd','xr']],['C',['ar']],['D',['ad','ar','xd','xr']]]) {
    const f=D.smallFamily(letter),m=C.candidates(f.people,f.unions);
    assert.deepEqual(copy(m.filter(x=>x.feasible).map(x=>x.mode)).sort(),expected.sort());
  }
  const f=D.smallFamily('C'),xr=C.pedigree(f.people,f.unions,'xr');
  assert.ok(xr.conflicts.some(c=>c.child==='II-1'));
});
