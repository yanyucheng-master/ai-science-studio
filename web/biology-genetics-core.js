/* Deterministic classroom genetics. No random sampling, AI or clinical inference. */
(() => {
  'use strict';
  const fail = message => { throw new RangeError(message); };
  const gcd = (a,b) => b ? gcd(b,a%b) : Math.abs(a);
  function fraction(n,d=1) {
    if(!Number.isSafeInteger(n)||!Number.isSafeInteger(d)||d<=0)fail('分数必须使用安全整数与正分母。');
    const g=gcd(n,d)||1;return Object.freeze({n:n/g,d:d/g});
  }
  const add=(a,b)=>fraction(a.n*b.d+b.n*a.d,a.d*b.d);
  const mul=(a,b)=>fraction(a.n*b.n,a.d*b.d);
  const divide=(a,b)=>b.n>0?fraction(a.n*b.d,a.d*b.n):fail('条件事件概率为0，条件概率未定义。');
  const text=p=>p.d===1?String(p.n):`${p.n}/${p.d}`;
  const ZERO=fraction(0),ONE=fraction(1),HALF=fraction(1,2);
  const AUTO=Object.freeze(['AA','Aa','aa']);
  const XF=Object.freeze(['XBXB','XBXb','XbXb']),XM=Object.freeze(['XBY','XbY']);
  const TWO=Object.freeze(AUTO.flatMap(a=>['BB','Bb','bb'].map(b=>a+b)));
  const MF=Object.freeze(AUTO.flatMap(a=>XF.map(x=>`${a} ${x}`)));
  const MM=Object.freeze(AUTO.flatMap(a=>XM.map(x=>`${a} ${x}`)));
  const MODES=Object.freeze(['ar','ad','xr','xd','two','mixed']);
  function parents(mode) {
    if(!MODES.includes(mode))fail('未知遗传模型。');
    return mode==='two'?{mother:TWO,father:TWO}:mode==='mixed'?{mother:MF,father:MM}
      :mode==='xr'||mode==='xd'?{mother:XF,father:XM}:{mother:AUTO,father:AUTO};
  }
  function parent(mode,key,role) {
    if(!['mother','father'].includes(role)||!parents(mode)[role].includes(key))fail('亲本基因型、位点或性别不符合当前模型。');
    const autosomal=mode==='two'?[key.slice(0,2),key.slice(2,4)]:['ar','ad','mixed'].includes(mode)?[key.slice(0,2)]:[];
    const x=mode==='mixed'?key.split(' ')[1]:['xr','xd'].includes(mode)?key:null;
    return {key,autosomal,x,role};
  }
  function gametes(mode,key,role) {
    const p=parent(mode,key,role);let slots=[{alleles:[],sex:null,probability:ONE}];
    for(const locus of p.autosomal) slots=slots.flatMap(g=>[...locus].map(a=>({...g,alleles:[...g.alleles,a],probability:mul(g.probability,HALF)})));
    if(p.x) {
      const alleles=role==='mother'?[p.x[1],p.x[3]]:[p.x[1],'Y'];
      slots=slots.flatMap(g=>alleles.map(sex=>({...g,sex,probability:mul(g.probability,HALF)})));
    }
    const merged=new Map();
    for(const slot of slots) {const k=JSON.stringify([slot.alleles,slot.sex]);const old=merged.get(k);if(old)old.probability=add(old.probability,slot.probability);else merged.set(k,{...slot});}
    return [...merged.values()].map(g=>({...g,label:g.alleles.join('')+(g.sex?(g.sex==='Y'?'Y':`X${g.sex}`):'')}));
  }
  const pair=(a,b)=>a===b?a+b:(a.toUpperCase()===a?a+b:b+a);
  function phenotype(mode,autosomal,sexGenotype) {
    if(mode==='ar')return {affected:autosomal[0]==='aa',carrier:autosomal[0]==='Aa'};
    if(mode==='ad')return {affected:autosomal[0]!=='aa',carrier:false};
    if(mode==='xr')return {affected:['bb','bY'].includes(sexGenotype),carrier:sexGenotype==='Bb'};
    if(mode==='xd')return {affected:!['bb','bY'].includes(sexGenotype),carrier:false};
    if(mode==='two')return {dominantA:autosomal[0]!=='aa',dominantB:autosomal[1]!=='bb'};
    return {albino:autosomal[0]==='aa',colorblind:['bb','bY'].includes(sexGenotype),carrierA:autosomal[0]==='Aa',carrierB:sexGenotype==='Bb'};
  }
  function describeGenotype(mode,key,role) {
    const p=parent(mode,key,role),sexGenotype=p.x?(role==='father'?p.x[1]+'Y':pair(p.x[1],p.x[3])):null;
    return {key,sex:p.x?(role==='father'?'male':'female'):null,autosomal:p.autosomal,sexGenotype,...phenotype(mode,p.autosomal,sexGenotype)};
  }
  function child(mode,m,f) {
    const autosomal=m.alleles.map((a,i)=>pair(a,f.alleles[i]));
    let sex=null,sexGenotype=null,x='';
    if(m.sex) {sex=f.sex==='Y'?'male':'female';sexGenotype=sex==='male'?m.sex+'Y':pair(m.sex,f.sex);x=sex==='male'?`X${m.sex}Y`:`X${sexGenotype[0]}X${sexGenotype[1]}`;}
    const key=autosomal.join('')+(x?(autosomal.length?' ':'')+x:'');
    return {key,autosomal,sex,sexGenotype,...phenotype(mode,autosomal,sexGenotype)};
  }
  const cache=new Map();
  function cross(mode,mother,father) {
    const key=JSON.stringify([mode,mother,father]);if(cache.has(key))return cache.get(key);
    const eggs=gametes(mode,mother,'mother'),sperm=gametes(mode,father,'father');
    const cells=eggs.flatMap((m,i)=>sperm.map((f,j)=>({...child(mode,m,f),egg:i,sperm:j,probability:mul(m.probability,f.probability)})));
    const merged=new Map();for(const c of cells){const old=merged.get(c.key);if(old)old.probability=add(old.probability,c.probability);else {const {egg,sperm,...row}=c;merged.set(c.key,{...row});}}
    const offspring=[...merged.values()];
    if(text(offspring.reduce((s,r)=>add(s,r.probability),ZERO))!=='1')fail('子代分布不归一。');
    const result={mode,mother,father,eggs,sperm,cells,offspring};cache.set(key,result);return result;
  }
  function probability(model,predicate,condition=null) {
    const base=model.offspring.filter(r=>!condition||condition(r));
    const denominator=base.reduce((s,r)=>add(s,r.probability),ZERO);
    if(denominator.n===0)return {defined:false,probability:null,denominator,matching:[]};
    const matching=base.filter(predicate),numerator=matching.reduce((s,r)=>add(s,r.probability),ZERO);
    return {defined:true,probability:divide(numerator,denominator),numerator,denominator,matching};
  }
  function pedigree(people,unions,mode) {
    if(!['ar','ad','xr','xd'].includes(mode)||!Array.isArray(people)||people.length>24)fail('家系只支持至多24人、四种单基因模型。');
    const ids=people.map(p=>p.id);if(new Set(ids).size!==ids.length)fail('家系编号重复。');
    const byId=Object.fromEntries(people.map(p=>[p.id,p]));
    for(const p of people)if(!['male','female'].includes(p.sex)||!['normal','affected','unknown'].includes(p.status))fail('成员性别或表型无效。');
    const femaleKeys=mode==='ar'||mode==='ad'?AUTO:XF,maleKeys=mode==='ar'||mode==='ad'?AUTO:XM;
    const domains=Object.fromEntries(people.map(p=>[p.id,(p.sex==='female'?femaleKeys:maleKeys).filter(k=>{
      const a=['ar','ad'].includes(mode)?[k]:[],x=a.length?null:(p.sex==='male'?k[1]+'Y':pair(k[1],k[3]));
      const ph=phenotype(mode,a,x);return (p.status==='unknown'||ph.affected===(p.status==='affected'))&&(!p.known||p.known===k);
    })]));
    const trios=[];const childSet=new Set();
    for(const u of unions) {
      if(byId[u.mother]?.sex!=='female'||byId[u.father]?.sex!=='male'||!Array.isArray(u.children))fail('生育关系需给出对应性别的双亲和子代。');
      for(const id of u.children){if(!byId[id]||childSet.has(id)||id===u.mother||id===u.father)fail('子代编号无效、重复或与父母相同。');childSet.add(id);trios.push({mother:u.mother,father:u.father,child:id});}
    }
    // Reject ancestry cycles rather than treating a malformed graph as evidence.
    const visit=(id,path)=>{if(path.has(id))fail('家系含亲子循环。');const next=new Set(path).add(id);for(const t of trios)if(t.child===id){visit(t.mother,next);visit(t.father,next);}};
    ids.forEach(id=>visit(id,new Set()));
    const allowed=t=>{const list=[];for(const m of domains[t.mother])for(const f of domains[t.father])for(const c of cross(mode,m,f).offspring)if((!c.sex||c.sex===byId[t.child].sex)&&domains[t.child].includes(c.key))list.push([m,f,c.key]);return list;};
    const constraints=trios.map(t=>({...t,allowed:allowed(t)}));
    const conflicts=constraints.filter(t=>!t.allowed.length).map(t=>({mother:t.mother,father:t.father,child:t.child,message:`${t.mother}、${t.father}与${t.child}不符合此模型的亲子传递。`}));
    let count=0,nodes=0;const possible=Object.fromEntries(ids.map(id=>[id,new Set()]));
    function propagate(d) {
      let changed=true;while(changed){changed=false;for(const t of constraints){const keys=[t.mother,t.father,t.child],ok=t.allowed.filter(row=>row.every((k,i)=>d[keys[i]].includes(k)));if(!ok.length)return false;keys.forEach((id,i)=>{const next=d[id].filter(k=>ok.some(row=>row[i]===k));if(next.length!==d[id].length){d[id]=next;changed=true;}});}}return ids.every(id=>d[id].length);
    }
    function search(d) {
      if(++nodes>200000)fail('此家系超过首版可完整枚举范围，不能给出不完整推断。');
      if(!propagate(d))return;
      const id=ids.filter(id=>d[id].length>1).sort((a,b)=>d[a].length-d[b].length)[0];
      if(!id){count++;ids.forEach(id=>possible[id].add(d[id][0]));return;}
      for(const key of d[id])search({...d,[id]:[key]});
    }
    search(Object.fromEntries(ids.map(id=>[id,[...domains[id]]])));
    return {mode,feasible:count>0,assignments:count,possible:Object.fromEntries(ids.map(id=>[id,[...possible[id]]])),conflicts:count?[]:conflicts.length?conflicts:[{message:'这些关系不能同时成立；需要核对题图和模型前提。'}]};
  }
  function candidates(people,unions) {return ['ad','ar','xd','xr'].map(mode=>pedigree(people,unions,mode));}
  window.MasterLabGenetics=Object.freeze({version:1,AUTO,XF,XM,TWO,MF,MM,MODES,fraction,add,mul,divide,text,parents,gametes,cross,probability,describeGenotype,pedigree,candidates});
})();
