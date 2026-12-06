(() => {
  'use strict';
  const C=window.MasterLabGenetics,D=window.MasterLabGeneticsData;
  if(!C||!D)return;
  const prefix={family:'教材红绿色盲家系',auto:'常染色体配子练习',autoFigure:'常染色体家系对照',xr:'伴X隐性配子练习',xd:'伴X显性配子练习',peas:'两对独立基因配子练习',mixed:'常染色体与伴X配子练习',mixedBook:'白化病与红绿色盲教材题'};
  const normal=text=>String(text??'').normalize('NFKC').replace(/[−–—]/g,'-').replaceAll('Ⅲ','III').replaceAll('Ⅱ','II').replaceAll('Ⅰ','I').replace(/\^([BbDd])/g,'$1').replace(/\s+/g,'').replace(/[，,。；;？?：:、]/g,'');
  function defaults(id) {
    const m=D.byId[id];if(!m)throw new RangeError('未知遗传模块。');
    return {version:1,case:m.key==='family'?'p35':m.key==='auto'?'C':m.key==='mixed'?'textbook':'cross',mode:m.mode,ask:m.key==='family'?'path':m.key==='auto'?'candidates':m.key==='mixed'?'unaffectedGenotypes':m.key==='peas'?'peaRatio':'distribution',notation:m.key==='peas'?'peas':'letters'};
  }
  function allowedAsks(id,f) {
    const key=D.byId[id]?.key;
    // The book asks for named members and allele transmission. Probability
    // exercises belong to the explicit-parent XR module, never an unnamed pair
    // silently chosen from this twenty-person family.
    if(key==='family')return ['path','allMembers'];
    if(key==='auto'&&f.case!=='cross')return f.case==='C'?['candidates','carrier','affected']:['candidates'];
    if(key==='auto')return ['distribution','affected',...(f.mode==='ar'?['carrier']:[])];
    if(key==='mixed')return ['unaffectedGenotypes','genotypes','neither','albino','colorblind','both','boyBoth'];
    if(key==='xr')return ['distribution','affected','son','boy'];
    if(key==='xd')return ['distribution','affected'];
    return ['distribution','peaRatio'];
  }
  function locked(id,f){return D.byId[id]?.key==='family'||D.byId[id]?.key==='auto'&&f.case!=='cross'||D.byId[id]?.key==='mixed'&&f.case==='textbook';}
  function issue(id,f,p1,p2) {
    const m=D.byId[id];if(!m||!f||Object.keys(f).sort().join(',')!=='ask,case,mode,notation,version'||f.version!==1)return '遗传题配置或版本无效。';
    if(!Number.isInteger(p1)||!Number.isInteger(p2))return '亲本选项须为完整基因型，不能使用分数索引。';
    if(m.key==='auto'?!['ar','ad'].includes(f.mode):f.mode!==m.mode)return '当前模块与遗传方式不一致。';
    if(m.key==='auto'&&f.case!=='cross'&&f.mode!=='ar')return '家系对照需要比较全部四模型，不能改写为已知常显题。';
    if(!['peas','letters'].includes(f.notation)||m.key!=='peas'&&f.notation!=='letters')return '基因符号体系与模块不一致。';
    if(m.key==='family'?f.case!=='p35':m.key==='auto'?!['A','B','C','D','cross'].includes(f.case):m.key==='mixed'?!['textbook','cross'].includes(f.case):f.case!=='cross')return '未知教材样例，不能补成默认家系。';
    if(!allowedAsks(id,f).includes(f.ask))return '所问量或条件概率超出此案例可确定的范围。';
    if(locked(id,f)) {
      const expected=m.key==='mixed'?[4,2]:[0,0];if(p1!==expected[0]||p2!==expected[1])return '题给家系或教材反推亲本不能由比较参数覆盖；请先切换配子组合练习。';
    } else {const list=C.parents(f.mode);if(p1<0||p1>=list.mother.length||p2<0||p2>=list.father.length)return '亲本基因型超出本模块的合法范围。';}
    return '';
  }
  function notation(key,f) {
    if(f.mode==='xd')return key.replaceAll('B','D').replaceAll('b','d');
    if(f.mode==='two'&&f.notation==='peas')return key.replaceAll('A','Y').replaceAll('a','y').replaceAll('B','R').replaceAll('b','r');
    return key;
  }
  const label=(key,f)=>notation(key,f).replace(/X([BbDd])/g,(_,a)=>'X'+({B:'ᴮ',b:'ᵇ',D:'ᴰ',d:'ᵈ'}[a]));
  function askLabel(id,f){return D.asks[f.ask];}
  const assumptions='完全外显，无新突变，配子等概率，随机受精';
  function question(id,p1,p2,f=defaults(id)) {
    const error=issue(id,f,p1,p2);if(error)throw new RangeError(error);
    const m=D.byId[id],ask='求'+askLabel(id,f)+'。';
    if(m.key==='family')return `${prefix.family}，采用人教必修2第35页三代关系，${ask}`;
    if(m.key==='auto'&&f.case!=='cross')return `${prefix.autoFigure}，图为人教必修2第38页${f.case}图，单基因，完全外显，无新突变，${ask}`;
    if(m.key==='mixed'&&f.case==='textbook')return `${prefix.mixedBook}，白化病为常染色体隐性遗传，红绿色盲为伴X隐性遗传，表型正常夫妇生育一个两病均患男孩，两个位点独立遗传，完全外显，无新突变，男女机会各半，${ask}`;
    const list=C.parents(f.mode),modeClause=m.key==='auto'?`遗传方式为${D.modeText[f.mode]}`:m.key==='xr'?'红绿色盲b为X连锁隐性':m.key==='xd'?'抗维生素D佝偻病D为X连锁显性':m.key==='peas'?(f.notation==='peas'?'黄色Y对绿色y显性圆粒R对皱粒r显性':'A对a显性且B对b显性'):'白化病为常染色体隐性遗传，红绿色盲为伴X隐性遗传';
    return `${prefix[m.key]}，${modeClause}，母方${label(list.mother[p1],f)}，父方${label(list.father[p2],f)}，${['two','mixed'].includes(f.mode)?'两个位点独立遗传，':''}${assumptions}，${['xr','xd','mixed'].includes(f.mode)?'男女机会各半，':''}${ask}`;
  }
  const markers=Object.entries(prefix).sort((a,b)=>b[1].length-a[1].length);
  function parse(text) {
    let s=normal(text).replace(/^(?:高中(?:生物)?|生物)/,'');const seen={},put=(k,v)=>{if(Object.hasOwn(seen,k))throw new Error(`条件“${k}”重复或矛盾。`);seen[k]=v;};
    let rest=s;
    try {
      while(rest) {
        let found=false;
        for(const [k,t]of markers)if(rest.startsWith(normal(t))){put('module',k);rest=rest.slice(normal(t).length);found=true;break;}
        if(found)continue;
        const source=rest;
        const take=(re,key,value)=>{const m=rest.match(re);if(!m)return false;put(key,typeof value==='function'?value(m):value);rest=rest.slice(m[0].length);return true;};
        if(take(/^(?:采用|图为)(?:人教(?:版)?(?:高中生物)?(?:必修2)?第?)?35页三代关系/,'family','p35')
          ||take(/^(?:图为)(?:人教(?:版)?(?:高中生物)?(?:必修2)?第?)?38页([ABCD])图/,'figure',m=>m[1])
          ||take(/^遗传方式为(常染色体隐性|常染色体显性)/,'mode',m=>m[1]==='常染色体隐性'?'ar':'ad')
          ||take(/^红绿色盲b为X连锁隐性/,'xr',true)||take(/^抗维生素D佝偻病D为X连锁显性/,'xd',true)
          ||take(/^白化病为常染色体隐性遗传/,'ar',true)||take(/^红绿色盲为伴X隐性遗传/,'color',true)
          ||take(/^表型正常夫妇生育一个两病均患男孩/,'normalParents',true)
          ||take(/^黄色Y对绿色y显性圆粒R对皱粒r显性/,'notation','peas')||take(/^A对a显性且B对b显性/,'notation','letters')
          ||take(/^(?:两个|两对)位点独立遗传/,'independent',true)||take(/^单基因/,'single',true)
          ||take(/^完全外显/,'penetrance',true)||take(/^无新突变/,'mutation',true)||take(/^配子等概率/,'equal',true)||take(/^随机受精/,'random',true)
          ||take(/^男女机会(?:各半|各为1\/2|相等)/,'sex',true)||take(/^(?:母方|母亲)(?:为|是)?([A-Za-z]+)/,'mother',m=>m[1])||take(/^(?:父方|父亲)(?:为|是)?([A-Za-z]+)/,'father',m=>m[1]))continue;
        if(/^(?:请)?(?:求|计算|判断)/.test(rest)) {
          const marker=rest.match(/^(?:请)?(?:求|计算|判断)/)[0];rest=rest.slice(marker.length);
          const known=Object.entries(D.asks).sort((a,b)=>normal(b[1]).length-normal(a[1]).length);
          const match=known.find(([,value])=>rest.startsWith(normal(value)));
          if(!match)throw new Error(`所问不在当前模块支持范围：${rest.slice(0,60)}。请明确所问个体、量的类型与概率分母。`);
          put('ask',match[0]);rest=rest.slice(normal(match[1]).length);continue;
        }
        throw new Error(`无法确认条件或附加子问：${source.slice(0,60)}。`);
      }
      if(!seen.module)throw new Error('请说明本地教材模块或配子练习名称。');
      const key=seen.module==='autoFigure'?'auto':seen.module==='mixedBook'?'mixed':seen.module;
      const module=D.modules.find(m=>m.key===key);if(!module)throw new Error('未知教材模块。');
      const f=defaults(module.id);f.ask=seen.ask;
      const required=['ask'];
      if(key==='family')required.push('family');
      else if(seen.module==='autoFigure'){required.push('figure','single','penetrance','mutation');f.case=seen.figure;}
      else if(seen.module==='mixedBook')required.push('ar','color','normalParents','independent','penetrance','mutation','sex');
      else {
        f.case='cross';required.push('mother','father','penetrance','mutation','equal','random');
        if(key==='auto'){required.push('mode');f.mode=seen.mode;}
        if(key==='xr')required.push('xr','sex');if(key==='xd')required.push('xd','sex');
        if(key==='peas'){required.push('notation','independent');f.notation=seen.notation;}
        if(key==='mixed')required.push('ar','color','independent','sex');
      }
      const missing=required.filter(k=>!Object.hasOwn(seen,k));if(missing.length)throw new Error('缺少可核对条件：'+missing.map(k=>({ask:'所问',family:'第35页家系关系',figure:'第38页图号',mother:'母方基因型',father:'父方基因型',penetrance:'完全外显',mutation:'无新突变',equal:'配子等概率',random:'随机受精',sex:'男女机会',independent:'位点独立',normalParents:'正常夫妇与患病男孩'}[k]||k)).join('、')+'。');
      const allowed=new Set(['module',...required]);for(const k of Object.keys(seen))if(!allowed.has(k))throw new Error(`条件“${k}”与此模块或案例不一致，不能丢弃。`);
      let [p1,p2]=module.defaults;
      if(f.case==='cross') {
        const list=C.parents(f.mode);
        // Match the declared external symbols and parent role first. Only the
        // resulting whitelist index can select an internal B/b model key.
        const external=role=>list[role].map(k=>normal(notation(k,f)));
        p1=external('mother').indexOf(seen.mother);p2=external('father').indexOf(seen.father);
        if(p1<0||p2<0){const role=p1<0?'母方':'父方',symbols=f.mode==='xd'?'D/d':f.mode==='two'?(f.notation==='peas'?'Y/y、R/r':'A/a、B/b'):f.mode==='mixed'?'A/a与X上的B/b':f.mode==='xr'?'B/b':'A/a';throw new Error(`${role}基因型与本题定义的${symbols}符号或亲本性别不符，不能隐式改写。`);}
      }
      const error=issue(module.id,f,p1,p2);if(error)throw new Error(error);
      return {ok:true,templateId:module.id,p1,p2,fixed:f};
    }catch(e){return {ok:false,message:e.message};}
  }
  function plan(text) {
    const parsed=parse(text);if(parsed.ok)return {owned:true,ok:true,subject:'生物',kind:'extra',templateId:parsed.templateId,parse:parsed};
    const s=normal(text).replace(/^(?:高中(?:生物)?|生物)/,'');
    const own=markers.some(([,title])=>s.startsWith(normal(title))||/^(?:请)?(?:求|计算|判断)/.test(s)&&s.includes(normal(title)));
    if(!own)return {owned:false};
    // An explicit module heading also owns unknown/mixed asks. A second subject
    // is not evidence that an unrecognised biology request was mere background.
    // General concepts and background prose without this heading remain unowned.
    return {owned:true,ok:false,subject:'生物',localOnly:true,parse:parsed};
  }
  window.MasterLabGeneticsQuestions=Object.freeze({defaults,allowedAsks,locked,issue,notation,label,askLabel,question,parse,plan,normal});
})();
