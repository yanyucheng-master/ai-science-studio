(() => {
  'use strict';
  const kit=window.MasterLabTemplateKit,C=window.MasterLabGenetics,D=window.MasterLabGeneticsData,Q=window.MasterLabGeneticsQuestions,U=window.MasterLabGeneticsUI;
  if(!kit||!C||!D||!Q||!U)return;
  const {fact,stages}=kit.helpers;
  const P=(cross,predicate,condition)=>C.probability(cross,predicate,condition);
  function probabilityAnswer(m) {
    const a=m.fixed.ask,cross=m.cross;
    if(!cross)return null;
    const predicates={affected:r=>r.affected,carrier:r=>r.carrier,son:r=>r.affected,boy:r=>r.affected&&r.sex==='male',neither:r=>!r.albino&&!r.colorblind,albino:r=>r.albino&&!r.colorblind,colorblind:r=>!r.albino&&r.colorblind,both:r=>r.albino&&r.colorblind,boyBoth:r=>r.albino&&r.colorblind};
    if(!predicates[a])return null;
    const condition=a==='carrier'?(r=>!r.affected):a==='son'||a==='boyBoth'?(r=>r.sex==='male'):null;
    return {...P(cross,predicates[a],condition),denominatorLabel:a==='carrier'?'未患病子代':a==='son'||a==='boyBoth'?'男孩':'全部子代'};
  }
  function model(id,p1,p2,f) {
    const error=Q.issue(id,f,p1,p2);if(error)throw new RangeError(error);
    const module=D.byId[id],m={id,module,fixed:{...f},p1,p2,signature:JSON.stringify([id,p1,p2,f]),family:null,cross:null,inferences:null};
    if(module.key==='family') {
      m.family={people:D.family,unions:D.unions};m.inference=C.pedigree(D.family,D.unions,'xr');
      m.cross=C.cross('xr',m.inference.possible['II-3'][0],m.inference.possible['II-4'][0]);
    } else if(module.key==='auto'&&f.case!=='cross') {
      m.family=D.smallFamily(f.case);m.inferences=C.candidates(m.family.people,m.family.unions);
      m.feasible=m.inferences.filter(i=>i.feasible);
      m.inheritanceConclusion=`可行方式：${m.feasible.map(i=>D.modeText[i.mode]).join('、')||'无'}。${m.feasible.length>1?'还需致病位点、携带状态等信息，不能给唯一方式或概率。':'正常双亲排除两种显性，正常父亲与患病女儿排除伴X隐性；四模型中只符合常染色体隐性。患病女儿为aa，正常双亲各提供a，所以双亲均Aa。'}`;
      if(f.case==='C') {const ar=m.feasible.find(i=>i.mode==='ar');m.cross=C.cross('ar',ar.possible['I-2'][0],ar.possible['I-1'][0]);}
    } else {
      const list=C.parents(f.mode);m.cross=C.cross(f.mode,list.mother[p1],list.father[p2]);
      if(module.key==='mixed'&&f.case==='textbook')m.family={people:[{id:'I-1',x:100,y:40,sex:'male',status:'normal',relation:'Ⅱ–1的父亲'},{id:'I-2',x:236,y:40,sex:'female',status:'normal',relation:'Ⅱ–1的母亲'},{id:'II-1',x:168,y:162,sex:'male',status:'affected',relation:'Ⅰ–1与Ⅰ–2的儿子，两病均患'}],unions:[{mother:'I-2',father:'I-1',children:['II-1']}]};
    }
    m.question=Q.question(id,p1,p2,f);m.answer=probabilityAnswer(m);
    const g=key=>Q.label(key,f),cross=m.cross;
    if(m.answer)m.conclusion=`${Q.askLabel(id,f)}：${m.answer.defined?C.text(m.answer.probability):'条件事件概率为0，条件概率未定义'}；分母：${m.answer.denominatorLabel}。`;
    else if(module.key==='family')m.conclusion=f.ask==='allMembers'?D.targets.map(id=>`${D.idText(id)}：${m.inference.possible[id].map(g).join('或')}`).join('；'):'Ⅱ–3为XBXb，b由父亲Ⅰ–1传给她，再由她传给儿子Ⅲ–6；Ⅲ–6为XbY。';
    else if(m.inferences)m.conclusion=m.inheritanceConclusion;
    else if(module.key==='mixed'&&f.ask==='unaffectedGenotypes'){
      const matching=P(cross,r=>!r.albino&&!r.colorblind).matching;
      m.conclusion=`母方${g(cross.mother)}，父方${g(cross.father)}；两病均不患的可能子代基因型共${matching.length}种：${matching.length?matching.map(r=>g(r.key)).join('、'):'无（此亲本组合不能产生两病均不患的子代）'}。`;
    }
    else if(module.key==='mixed'&&f.ask==='genotypes')m.conclusion=`可能的子代基因型共${cross.offspring.length}种：${cross.offspring.map(r=>g(r.key)).join('、')}。`;
    else if(f.mode==='two') {
      m.peaPhenotypes=[[true,true],[true,false],[false,true],[false,false]].map(([a,b],i)=>({label:(f.notation==='peas'?['黄色圆粒','黄色皱粒','绿色圆粒','绿色皱粒']:['A_B_','A_bb','aaB_','aabb'])[i],...P(cross,r=>r.dominantA===a&&r.dominantB===b)}));
      const gcd=(a,b)=>b?gcd(b,a%b):a,den=m.peaPhenotypes.reduce((d,r)=>d*r.probability.d/gcd(d,r.probability.d),1),weights=m.peaPhenotypes.map(r=>r.probability.n*den/r.probability.d),common=weights.reduce(gcd);
      m.ratioText=weights.map(n=>n/common).join('∶');
      m.conclusion=m.peaPhenotypes.map(r=>`${r.label} ${C.text(r.probability)}`).join('；')+`。相应理论比例 ${m.ratioText}。`;
    } else m.conclusion=cross.offspring.map(r=>`${g(r.key)} ${C.text(r.probability)}`).join('；')+'（分母为全部子代）。';
    m.normalGenotypes=cross&&f.mode==='mixed'?P(cross,r=>!r.albino&&!r.colorblind).matching:[];
    m.parentText=cross?`母方${g(cross.mother)}；父方${g(cross.father)}`:'由家系条件推导，不默认外来配偶非携带';
    m.metrics=[cross?g(cross.mother):'家系',cross?g(cross.father):f.case,m.answer?(m.answer.defined?C.text(m.answer.probability):'未定义'):m.feasible?String(m.feasible.length):'4步'];
    m.metricUnit='';m.facts=[fact('所问',Q.askLabel(id,f)),fact('当前条件',m.parentText),fact('理论结果',m.conclusion)];
    m.formula=m.answer?(m.answer.denominatorLabel==='全部子代'?'P(所问事件) = 符合条件的配子组合概率之和':`P(所问事件 | ${m.answer.denominatorLabel}) = \\frac{相应事件概率}{分母事件概率}`):'每个亲本在各位点提供一个等位基因；独立位点的配子概率相乘';
    m.formulaDetail=m.conclusion;m.readout=m.answer?`${m.answer.denominatorLabel}：${m.answer.defined?C.text(m.answer.probability):'未定义'}`:module.title;
    m.badge='人教高中 · 确定性遗传模型';
    m.contextParameters=`${module.title}；${f.case==='cross'?'当前比较亲本':'题给或亲缘推导亲本'}：${m.parentText}；${D.modeText[f.mode]}；完全外显、无新突变、配子等概率随机受精；${['two','mixed'].includes(f.mode)?'位点独立；':''}${['xr','xd','mixed'].includes(f.mode)?'男女机会各半；':''}当前所问：${Q.askLabel(id,f)}。原题与当前比较值应区分。`;
    m.steps=U.steps(m);return m;
  }
  const definitions={};
  for(const module of D.modules) {
    const id=module.id,f=Q.defaults(id),list=C.parents(f.mode);
    const params=[{label:'母方基因型',desc:'明确母方；修改用于当前比较',unit:'',min:0,max:module.key==='family'?0:list.mother.length-1,step:1,value:module.defaults[0]},{label:'父方基因型',desc:'明确父方；与母方性别角色区分',unit:'',min:0,max:module.key==='family'?0:list.father.length-1,step:1,value:module.defaults[1]}];
    const frame=progress=>({step:Math.min(3,Math.floor(Math.max(0,Math.min(1,progress))*4))});
    definitions[id]={id,subject:'生物',level:'senior',block:'遗传',stage:'遗传与进化',title:module.title,menuTitle:module.title,menuMeta:module.source,defaults:module.defaults,resetToQuestion:true,localOnly:true,manualSteps:4,protocolFrame:frame,params,formatMetric:String,keywords:new RegExp(module.title),
      strict:{originalText:true,sameConditions:true,caps:[[0,params[0].max],[0,params[1].max]],fixedDefaults:f,intent:{require:[/./]},values:text=>{const p=Q.parse(text);return p.ok&&p.templateId!==id?{ok:false,message:'题目属于另一个遗传模块。'}:p;},checkFixed:(f,a,b)=>Q.issue(id,f,a,b),used:()=>[],asks:{supported:/./,unsupported:/$a/}},
      parameter:(param,index,f)=>Q.locked(id,f)?{...param,locked:true,lockText:'题给或推导条件，已固定',desc:'可切换“配子组合练习”比较其他亲本'}:{...param,control:'select',options:C.parents(f.mode)[index?'father':'mother'].map((key,value)=>({value,label:Q.label(key,f)})),valueText:value=>Q.label(C.parents(f.mode)[index?'father':'mother'][value],f)},
      question:(a=module.defaults[0],b=module.defaults[1],fixed)=>{
        const f=fixed||Q.defaults(id);
        if(!fixed&&['auto','mixed'].includes(module.key)&&(a!==module.defaults[0]||b!==module.defaults[1])){f.case='cross';f.ask=module.key==='mixed'?'genotypes':'distribution';}
        return Q.question(id,a,b,f);
      },
      model:(a,b,f)=>model(id,a,b,f),visual:U.visual,renderFrame:U.renderFrame,
      presetFor:()=>({p1:module.defaults[0],p2:module.defaults[1],fixed:Q.defaults(id)}),recognition:m=>m.conclusion,
      stepContext:p=>`第${frame(p).step+1}步：${['读图找关系','推亲本与个体基因型','列配子','回答所问'][frame(p).step]}。${U.context(id)}`,
      copy:m=>({steps:m.steps.map((s,i)=>[`${i+1} ${s.title}`,s.text,s.note||'']),hint:'先核对位点、亲本角色与分母，再从亲缘或配子推导；信息不足时保留可能性。',mentor:`${m.parentText}。当前${Q.askLabel(id,m.fixed)}应以什么为分母？说明从题给条件到结论的理由。`,challenge:'改变合法亲本组合，对比配子与子代表型；题给家系请先转入组合练习。',sceneTip:m.conclusion,generationStages:stages('核对教材条件、亲本与所问','本地精确枚举配子和亲子约束','呈现图、概率分母与推导依据')})};
  }
  kit.register(definitions);
  window.MasterLabGeneticsTemplates=Object.freeze({model});
})();
