(() => {
  'use strict';
  const C=window.MasterLabGenetics,D=window.MasterLabGeneticsData,Q=window.MasterLabGeneticsQuestions;
  if(!C||!D||!Q)return;
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const gene=(key,f)=>`<span class="gg-gene">${esc(Q.notation(key,f)).replace(/X([BbDd])/g,'X<sup>$1</sup>')}</span>`;
  const p=p=>C.text(p);
  const labels=['读图找关系','推基因型','列配子','回答所问'];
  const states=new Map();let active=null,observer=null;
  function presets(m) {
    if(m.module.key==='xr')return [[0,1,'正常纯合母亲 × 患病父亲'],[1,0,'携带母亲 × 正常父亲'],[1,1,'携带母亲 × 患病父亲'],[2,0,'患病母亲 × 正常父亲'],[0,0,'正常纯合母亲 × 色觉正常父亲'],[2,1,'推导：双方患病']];
    if(m.module.key==='xd')return [[2,0,'患病父亲 × 正常母亲'],[1,1,'杂合患病母亲 × 正常父亲']];
    if(m.module.key==='auto')return [[1,1,'ar','常隐：Aa × Aa'],[1,2,'ad','多指常显对照：Aa × aa']];
    return [];
  }
  function presetButtons(m){return presets(m).length?`<div class="gg-presets" aria-label="教材组合与推导变式">${presets(m).map((row,i)=>`<button type="button" data-genetics-preset="${i}">${esc(row.at(-1))}</button>`).join('')}</div>`:'';}
  function getState(el,m) {
    let s=states.get(m.id);if(!s||s.signature!==m.signature){s={signature:m.signature,selected:null,pan:null,step:0,prediction:[],checked:false,explore:null,candidate:null,viewKey:''};states.set(m.id,s);}
    return s;
  }
  function phenotypeText(m,row) {
    if(m.fixed.mode==='mixed')return row.albino?(row.colorblind?'两病均患':'只患白化病'):(row.colorblind?'只患红绿色盲':'两病均不患');
    if(m.fixed.mode==='two')return (m.fixed.notation==='peas'?(row.dominantA?'黄色':'绿色')+(row.dominantB?'圆粒':'皱粒'):(row.dominantA?'A_':'aa')+(row.dominantB?'B_':'bb'));
    return row.affected?'患病':row.carrier?'正常携带者':'正常';
  }
  function steps(m) {
    const f=m.fixed,c=m.cross,g=k=>Q.label(k,f),pair=m.module.key==='family'?['母亲Ⅱ–3','父亲Ⅱ–4']:['母方','父方'],gametes=()=>`${pair[0]}：${c.eggs.map(x=>`${g(x.label)}（${p(x.probability)}）`).join('、')}；${pair[1]}：${c.sperm.map(x=>`${g(x.label)}（${p(x.probability)}）`).join('、')}。`;
    if(m.module.key==='family')return [
      {title:labels[0],text:'先点选Ⅱ–3与Ⅲ–6，读出各自父母和子代；横线连接配偶，同胞线连接子代。男性患者较多只是线索。'},
      {title:labels[1],text:'Ⅰ–1患病，为XᵇY；他给女儿Xᵇ，给儿子Y。Ⅱ–3正常，故为XᴮXᵇ。Ⅰ–2、Ⅱ–1、Ⅲ–9正常仍有两种可能，不能默认不携带。'},
      {title:labels[2],text:gametes(),note:'这张棋盘只对应Ⅱ–3与Ⅱ–4。Ⅲ–6的Xᵇ来自母亲Ⅱ–3，Y来自父亲Ⅱ–4；浏览其他成员不更换这对亲本。'},
      {title:labels[3],text:m.conclusion}];
    if(m.inferences)return [
      {title:labels[0],text:`对照教材第38页${f.case}图，先识别父母、子代及表型，再预测哪些遗传方式可行。`},
      {title:labels[1],text:m.inheritanceConclusion,note:m.feasible.length>1?'正常配偶不能默认不携带致病等位基因。':'先由亲缘和表型推得Aa×Aa，再列配子与子代，不以概率答案替代基因型依据。'},
      {title:labels[2],text:c?gametes():'各候选对应的亲本基因型不唯一，不能选一个默认组合计算概率。'},
      {title:labels[3],text:m.answer?`Aa×Aa的棋盘给出${c.offspring.map(r=>`${g(r.key)} ${p(r.probability)}`).join('、')}。${f.ask==='carrier'?`已知未患病，先把分母限制为AA或Aa：(${p(m.answer.numerator)}) ÷ (${p(m.answer.denominator)}) = ${p(m.answer.probability)}。`:`患病aa占全部子代的${p(m.answer.numerator)}。`}${m.conclusion}`:m.conclusion}];
    const book=m.module.key==='mixed'&&f.case==='textbook';
    return [
      {title:labels[0],text:book?'白化病为常隐：AA、Aa正常，aa患病；红绿色盲为伴X隐性。双亲正常，题给男孩两病均患。':`${m.parentText}。${m.fixed.mode==='xd'?'D是显性致病基因，杂合女性患病，不能称正常携带者。':m.fixed.mode==='ar'?'A正常、a隐性致病；Aa正常携带。':m.fixed.mode==='ad'?'A为显性致病基因，AA/Aa患病，aa正常。':'先区分各位点与亲本性别角色。'}`},
      {title:labels[1],text:book?'患病男孩为aa XᵇY，两个a分别来自正常双亲，因此双亲均Aa。Xᵇ来自正常母亲，母亲XᴮXᵇ；正常父亲XᴮY。':`${m.parentText}。形成配子时同一位点的两个等位基因分离${['two','mixed'].includes(f.mode)?'，独立位点自由组合':''}。`},
      {title:labels[2],text:gametes(),note:'每格概率为对应卵细胞与精子概率的乘积，合并相同基因型。'},
      {title:labels[3],text:m.conclusion}];
  }
  function actions(m) {
    const f=m.fixed,options=Q.allowedAsks(m.id,f).map(ask=>`<option value="${ask}"${ask===f.ask?' selected':''}>${esc(Q.askLabel(m.id,{...f,ask}))}</option>`).join('');
    return `<nav class="gg-modules" aria-label="遗传六模块">${D.modules.map(mod=>`<button type="button" data-genetics-module="${mod.id}" aria-pressed="${mod.id===m.id}">${esc(mod.title)}</button>`).join('')}</nav>
      <div class="gg-options"><label>当前所问<select data-genetics-ask>${options}</select></label>${m.module.key==='auto'?`<label>案例<select data-genetics-case>${['A','B','C','D','cross'].map(k=>`<option value="${k}"${k===f.case?' selected':''}>${k==='cross'?'配子组合练习':`教材${k}图`}</option>`).join('')}</select></label>`:''}${Q.locked(m.id,f)?'<button type="button" data-genetics-cross>比较其他亲本</button>':''}${m.module.key==='auto'&&f.case==='cross'?`<label>遗传方式<select data-genetics-mode><option value="ar"${f.mode==='ar'?' selected':''}>常染色体隐性</option><option value="ad"${f.mode==='ad'?' selected':''}>常染色体显性</option></select></label>`:''}${m.module.key==='peas'?`<label>符号<select data-genetics-notation><option value="peas"${f.notation==='peas'?' selected':''}>豌豆Y/y与R/r</option><option value="letters"${f.notation==='letters'?' selected':''}>A/a与B/b</option></select></label>`:''}</div>`;
  }
  function visual(m) {
    return `<section class="genetics-lab" data-genetics-id="${m.id}" data-genetics-signature="${esc(m.signature)}" aria-label="${esc(m.module.title)}"><p class="gg-source">${esc(m.module.source)} · 2019审核体系</p>${actions(m)}${presetButtons(m)}
      <div class="gg-workspace"><section class="gg-family"><div class="gg-heading"><h3>${m.family?'读图与亲缘关系':'亲本与配子组合'}</h3><button type="button" data-experiment-reset>重置</button></div><p class="gg-task" data-gg-task>${esc(Q.askLabel(m.id,m.fixed))}</p><div class="gg-legend" data-gg-legend></div>
      ${m.family?'<div class="gg-graph-shell"><div class="gg-generations" data-gg-generations aria-label="代际标记"></div><div class="gg-viewport" tabindex="0" aria-label="家系图，可横向滑动"><svg data-gg-svg role="group" aria-label="可点选的家系成员"></svg></div></div><p class="gg-pan">左右滑动看完整家系<span class="gg-key-hint"> · Tab 与回车选择成员</span></p><p class="gg-member" data-gg-member aria-live="polite">点选成员查看关系。</p>':'<div data-gg-parents></div>'}
      <div class="gg-controls"><button type="button" data-gg-prev data-experiment-step="0">上一步</button><span data-gg-count>1 / 4</span><button type="button" data-gg-next data-experiment-step="1">下一步</button></div></section>
      <section class="gg-explanation" aria-label="当前步骤讲解"><nav class="gg-steps" aria-label="四步推导">${labels.map((l,i)=>`<button type="button" data-experiment-step="${i}" data-gg-step="${i}"><span>${i+1}</span>${l}</button>`).join('')}</nav><div data-gg-explanation aria-live="polite"></div></section></div>
      <section class="gg-practice"><h4>先预测，再核对</h4><fieldset data-gg-prediction></fieldset><button type="button" data-gg-check>核对预测</button><p data-gg-feedback aria-live="polite"></p></section>
      <section class="gg-genotypes" data-gg-genotypes></section><section data-gg-results></section><details class="gg-model"><summary>本题模型与分母</summary><p>完全外显、无新突变；配子等概率且随机受精。独立位点概率相乘；X连锁位点在Y上没有对应等位基因，男女机会各半。给定亲本基因型和模型条件时，各次生育相互独立。正常表型不一定代表不携带。</p><p>预测只在本页会话中保留；换题、改变亲本或重置后清除，收藏与分享只恢复题目和模型配置。</p></details></section>`;
  }
  function alleleInfo(m,s,id) {
    if(m.module.key==='family')return m.inference.possible[id]||[];
    if(m.inferences)return (m.inferences.find(i=>i.mode===(s.candidate||m.feasible[0]?.mode))?.possible[id])||[];
    if(m.family&&m.module.key==='mixed')return id==='I-1'?[m.cross.father]:id==='I-2'?[m.cross.mother]:m.cross.offspring.filter(r=>r.albino&&r.colorblind&&r.sex==='male').map(r=>r.key);
    return [];
  }
  function familySVG(m,s) {
    const wide=m.module.key==='family',people=m.family.people,w=wide?860:320,h=wide?260:234;
    const byId=Object.fromEntries(people.map(p=>[p.id,p]));
    let links='';
    for(const union of m.family.unions) {
      const mom=byId[union.mother],dad=byId[union.father],mid=(mom.x+dad.x)/2,children=union.children.map(id=>byId[id]),bar=wide?(mom.y===34?88:162):102;
      links+=`<path class="gg-link" d="M${dad.x} ${dad.y}H${mom.x}M${mid} ${mom.y}V${bar}M${Math.min(mid,...children.map(p=>p.x))} ${bar}H${Math.max(mid,...children.map(p=>p.x))}${children.map(p=>`M${p.x} ${bar}V${p.y}`).join('')}"/>`;
    }
    if(wide&&s.step>=1)links+='<path class="gg-allele-path" d="M365 34H398V88H338V112H371V162H394V190"/>';
    const figures=people.map(person=>{
      const hit=wide?24:28;const {id,x,y,sex,status}=person,known=s.step>=1?alleleInfo(m,s,id):[];
      let carrier='';if(known.length===1) {
        if(m.module.key==='mixed'){const k=known[0];carrier=[k.startsWith('Aa')?'a':'',k.endsWith('XBXb')?'b':''].filter(Boolean).join(',');}
        else {const mode=m.inferences?(s.candidate||m.feasible[0]?.mode):'xr';if(mode==='xr'&&known[0]==='XBXb')carrier='b';if(mode==='ar'&&known[0]==='Aa')carrier='a';}
      }
      const fill=m.module.key==='mixed'&&status==='affected'?'url(#gg-albino)':status==='affected'?'#2262b0':'#fff';
      const glyph=sex==='female'?`<circle class="gg-glyph" cx="${x}" cy="${y}" r="15" fill="${fill}"/>`:`<rect class="gg-glyph" x="${x-15}" y="${y-15}" width="30" height="30" fill="${fill}"/>`;
      return `<g class="gg-person" role="button" tabindex="0" data-gg-person="${id}" aria-pressed="${s.selected===id}" aria-label="${D.idText(id)}，${sex==='female'?'女性':'男性'}，${status==='affected'?'患病':status==='unknown'?'信息未知':'表型正常'}"><rect class="gg-hit" x="${x-hit}" y="${y-hit}" width="${hit*2}" height="${hit*2}"/><rect class="gg-halo" x="${x-21}" y="${y-21}" width="42" height="42" rx="${sex==='female'?21:5}"/>${glyph}${m.module.key==='mixed'&&status==='affected'?`<circle cx="${x}" cy="${y}" r="4.5" fill="#223c62" stroke="none"/>`:''}${carrier?`<text class="gg-carrier" x="${x+19}" y="${y-11}">携${carrier}</text>`:''}<text class="gg-id" x="${x}" y="${y+41}">${D.idText(id)}</text></g>`;
    }).join('');
    return {w,h,rows:wide?[34,112,190]:[40,162],html:`<defs><pattern id="gg-albino" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="6" height="6" fill="white" stroke="none"/><path d="M0 0V6" stroke="#899dbb" stroke-width="2"/></pattern></defs>${links}${figures}`};
  }
  function selectedInfo(el,m,s) {
    const info=el.querySelector('[data-gg-member]');if(!info)return;
    const person=m.family.people.find(p=>p.id===s.selected),known=person&&s.step>=1?alleleInfo(m,s,person.id):[];
    info.textContent=person?`${D.idText(person.id)} · ${person.relation}${known.length?' · '+known.map(k=>Q.label(k,m.fixed)).join(' 或 '):''}`:'点选成员查看关系。';
  }
  function updateGutter(el) {
    const svg=el?.querySelector('[data-gg-svg]'),gutter=el?.querySelector('[data-gg-generations]');if(!svg||!gutter)return;
    gutter.style.height=svg.getBoundingClientRect().height+'px';
  }
  function center(el,m,s) {
    const viewport=el.querySelector('.gg-viewport');if(!viewport)return;
    viewport.scrollLeft=s.pan===null?(m.module.key==='family'?Math.max(0,385*el.querySelector('svg').getBoundingClientRect().width/860-viewport.clientWidth/2):0):s.pan;
    s.pan=viewport.scrollLeft;updateGutter(el);
  }
  function prediction(m) {
    if(m.module.key==='family')return {title:'Ⅱ–3能确定的基因型是哪一个？',options:['XBXB','XBXb','XbXb','信息不足'],correct:['XBXb'],radio:true,feedback:'她的父亲为XᵇY，给她Xᵇ；她正常，故另一条X带B。'};
    if(m.inferences)return {title:'哪些遗传方式与这张图同时相容？可多选。',options:['ad','ar','xd','xr'],correct:m.feasible.map(x=>x.mode),feedback:m.inheritanceConclusion};
    const most=m.fixed.mode==='two'?'AaBb':m.fixed.mode==='mixed'?'Aa XBXb':m.fixed.mode==='xr'||m.fixed.mode==='xd'?'XBXb':'Aa';
    return {title:'母方能形成哪些配子？可多选。',options:C.gametes(m.fixed.mode,most,'mother').map(g=>g.label),correct:m.cross.eggs.map(g=>g.label),feedback:'当前母方配子：'+m.cross.eggs.map(g=>Q.label(g.label,m.fixed)+' '+p(g.probability)).join('、')+'。'};
  }
  function practice(el,m,s) {
    const item=prediction(m),fieldset=el.querySelector('[data-gg-prediction]');
    fieldset.innerHTML=`<legend>${esc(item.title)}</legend>${item.options.map((key,i)=>`<label><input type="${item.radio?'radio':'checkbox'}" name="gg-prediction" value="${esc(key)}"${s.prediction.includes(key)?' checked':''}>${m.inferences?esc(D.modeText[key]):gene(key,m.fixed)}</label>`).join('')}`;
    feedback(el,m,s);
  }
  function feedback(el,m,s) {
    const target=el.querySelector('[data-gg-feedback]');if(!s.checked){target.textContent='先做预测，再与推导比较。';return;}
    const expected=prediction(m),same=JSON.stringify([...s.prediction].sort())===JSON.stringify([...expected.correct].sort());
    target.textContent=(same?'预测一致。':'还需修正。')+expected.feedback;
  }
  function table(m) {
    const c=m.cross;if(!c)return '';
    return `<div class="gg-table-scroll"><table class="gg-offspring"><caption>理论子代分布（不是实际子代人数）</caption><thead><tr>${c.offspring[0].sex?'<th>性别</th>':''}<th>基因型</th><th>表型</th><th>占全部子代</th>${c.offspring[0].sex?'<th>在同性别中</th>':''}</tr></thead><tbody>${c.offspring.map(r=>`<tr>${r.sex?`<td>${r.sex==='female'?'女':'男'}</td>`:''}<td>${gene(r.key,m.fixed)}</td><td>${esc(phenotypeText(m,r))}</td><td>${p(r.probability)}</td>${r.sex?`<td>${p(C.probability(c,x=>x.key===r.key,x=>x.sex===r.sex).probability)}</td>`:''}</tr>`).join('')}</tbody></table></div>`;
  }
  function result(el,m,s) {
    const target=el.querySelector('[data-gg-results]');
    if(s.step===0){target.innerHTML='';return;}
    if(m.inferences)target.innerHTML=`<h4>支持与排除各模型</h4><div class="gg-candidates">${m.inferences.map(i=>`<button type="button" data-gg-candidate="${i.mode}" aria-pressed="${s.candidate===i.mode}">${esc(D.modeText[i.mode])} · ${i.feasible?'可行':'有冲突'}</button>`).join('')}</div><p>${esc((m.inferences.find(i=>i.mode===s.candidate)?.conflicts||[]).map(c=>c.message).join('；'))}</p>${m.family.people.map(person=>{const i=m.inferences.find(i=>i.mode===(s.candidate||m.feasible[0]?.mode));return `<p>${D.idText(person.id)}：${i?.feasible?(i.possible[person.id]||[]).map(k=>gene(k,{...m.fixed,mode:i.mode})).join(' 或 '):'此模型不能同时满足题图'}</p>`;}).join('')}`;
    if(!m.inferences)target.innerHTML='';
    if(m.cross&&s.step>=2) {
      target.innerHTML+=`<h4>${m.module.key==='family'?'Ⅱ–3（母）×Ⅱ–4（父）的配子组合棋盘':'配子组合棋盘'}</h4><div class="gg-table-scroll"><table class="gg-punnett"><caption>每格 = 卵细胞概率 × 精子概率</caption><thead><tr><th>母方↓ / 父方→</th>${m.cross.sperm.map(g=>`<th>${gene(g.label,m.fixed)}<small>${p(g.probability)}</small></th>`).join('')}</tr></thead><tbody>${m.cross.eggs.map((g,i)=>`<tr><th>${gene(g.label,m.fixed)}<small>${p(g.probability)}</small></th>${m.cross.cells.filter(c=>c.egg===i).map(c=>`<td>${gene(c.key,m.fixed)}<small>${p(c.probability)}</small></td>`).join('')}</tr>`).join('')}</tbody></table></div>${table(m)}${m.normalGenotypes?.length?`<h4>两病均不患的可能基因型：${m.normalGenotypes.length}种</h4><div class="gg-normal-types">${m.normalGenotypes.map(r=>`<span>${r.sex==='female'?'女':'男'}：${gene(r.key,m.fixed)} · ${p(r.probability)}（全部子代）</span>`).join('')}</div>`:''}`;
    }
    if(m.module.key==='family'&&s.step===3)target.innerHTML+=`<details><summary>原问12名成员的可能基因型</summary>${D.targets.map(id=>`<p>${D.idText(id)}：${m.inference.possible[id].map(k=>gene(k,m.fixed)).join(' 或 ')}</p>`).join('')}</details>`;
  }
  function explorer(el,m,s) {
    const area=el.querySelector('[data-gg-genotypes]');if(!['xr','xd','auto'].includes(m.module.key)||m.inferences){area.innerHTML='';return;}
    const list=C.parents(m.fixed.mode),all=[...list.mother.map(key=>({key,role:'mother'})),...(['xr','xd'].includes(m.fixed.mode)?list.father.map(key=>({key,role:'father'})):[])];
    area.innerHTML=`<h4>${all.length===5?'五种基因型':'三种基因型'}与表型</h4><div>${all.map(({key,role},i)=>`<button type="button" data-gg-explore="${i}" aria-pressed="${s.explore===i}">${gene(key,m.fixed)}</button>`).join('')}</div><p data-gg-explore-info>${s.explore===null?'点一种基因型查看含义。':esc(phenotypeText(m,C.describeGenotype(m.fixed.mode,all[s.explore].key,all[s.explore].role)))}</p>`;
  }
  function reveal(el) {if(matchMedia('(max-width:850px)').matches)requestAnimationFrame(()=>{const panel=el.querySelector('.gg-family');window.scrollTo({top:panel.getBoundingClientRect().top+scrollY-8,behavior:'instant'});});}
  function paint(el,m,s) {
    const pan=el.querySelector('.gg-viewport');if(pan&&s.viewKey)s.pan=pan.scrollLeft;
    const focus=document.activeElement?.dataset?.ggPerson;
    const svg=el.querySelector('[data-gg-svg]');
    if(svg) {
      const f=familySVG(m,s);svg.setAttribute('viewBox',`0 0 ${f.w} ${f.h}`);svg.classList.toggle('gg-wide',m.module.key==='family');svg.innerHTML=f.html;
      el.querySelector('[data-gg-generations]').innerHTML=f.rows.map((y,i)=>`<span style="top:${y/f.h*100}%">${['Ⅰ','Ⅱ','Ⅲ'][i]}</span>`).join('');
      center(el,m,s);if(focus)el.querySelector(`[data-gg-person="${focus}"]`)?.focus({preventScroll:true});
      el.querySelector('[data-gg-legend]').textContent=m.module.key==='mixed'?'□男 ○女；斜纹白化病，实点色盲；携a、携b为推定携带':m.inferences?'□男 ○女；空心正常，深色患病；携a或携b由当前模型推定':'□男 ○女；空心正常，深色患病；携b为亲缘推定';selectedInfo(el,m,s);
    } else {
      el.querySelector('[data-gg-legend]').textContent=m.fixed.mode==='xd'?'D显性致病，d正常；杂合女性患病':'按题给显隐性解释表型，不凭基因字母大小猜疾病';
      el.querySelector('[data-gg-parents]').innerHTML=`<p>母：${gene(m.cross.mother,m.fixed)}　父：${gene(m.cross.father,m.fixed)}</p><p>在参数面板选择完整亲本基因型，比较配子与子代分布。</p>`;
    }
    const step=m.steps[s.step];el.querySelector('[data-gg-explanation]').innerHTML=`<h4>${esc(step.title)}</h4><p>${esc(step.text)}</p>${step.note?`<p class="gg-note">${esc(step.note)}</p>`:''}${m.module.key==='auto'&&m.fixed.mode==='ad'?'<p class="gg-note">多指是教材p92的常显例子；此处为单基因、完全外显的组合练习，不作临床判断。</p>':''}`;
    el.querySelector('[data-gg-count]').textContent=`第${s.step+1}步 · 共4步`;
    el.querySelector('[data-gg-count]').dataset.stepIndex=String(s.step);
    const prev=el.querySelector('[data-gg-prev]'),next=el.querySelector('[data-gg-next]');prev.dataset.experimentStep=String(Math.max(0,s.step-1));prev.disabled=s.step===0;next.dataset.experimentStep=String(Math.min(3,s.step+1));next.disabled=s.step===3;
    el.querySelectorAll('[data-gg-step]').forEach(b=>b.setAttribute('aria-current',Number(b.dataset.ggStep)===s.step?'step':'false'));
    practice(el,m,s);result(el,m,s);explorer(el,m,s);s.viewKey=String(s.step)+':'+(s.candidate||'');
  }
  function bind(el) {
    if(el._ggBound)return;el._ggBound=true;
    el.addEventListener('click',event=>{
      const m=el._ggModel,s=getState(el,m),person=event.target.closest('[data-gg-person]');
      if(person){s.selected=person.dataset.ggPerson;el.querySelectorAll('[data-gg-person]').forEach(p=>p.setAttribute('aria-pressed',p===person));selectedInfo(el,m,s);reveal(el);active={m,s};return;}
      if(event.target.closest('[data-gg-check]')){s.checked=true;feedback(el,m,s);}
      const explore=event.target.closest('[data-gg-explore]');if(explore){s.explore=Number(explore.dataset.ggExplore);explorer(el,m,s);el.querySelector(`[data-gg-explore="${s.explore}"]`)?.focus({preventScroll:true});}
      const candidate=event.target.closest('[data-gg-candidate]');if(candidate){s.candidate=candidate.dataset.ggCandidate;paint(el,m,s);el.querySelector(`[data-gg-candidate="${s.candidate}"]`)?.focus({preventScroll:true});}
    });
    el.addEventListener('change',event=>{if(event.target.matches('[data-gg-prediction] input')){const s=getState(el,el._ggModel);s.prediction=[...el.querySelectorAll('[data-gg-prediction] input:checked')].map(e=>e.value);s.checked=false;feedback(el,el._ggModel,s);}});
    el.addEventListener('keydown',event=>{const node=event.target.closest('[data-gg-person]');if(node&&(event.key==='Enter'||event.key===' ')){event.preventDefault();node.dispatchEvent(new MouseEvent('click',{bubbles:true}));}});
    el.querySelector('.gg-viewport')?.addEventListener('scroll',()=>{const s=getState(el,el._ggModel);s.pan=el.querySelector('.gg-viewport').scrollLeft;},{passive:true});
    observer?.disconnect();if(el.querySelector('svg')){observer=new ResizeObserver(()=>updateGutter(el));observer.observe(el.querySelector('svg'));}
  }
  function renderFrame(root,m,progress) {
    const el=root.querySelector('.genetics-lab');if(!el)return;el._ggModel=m;bind(el);
    const s=getState(el,m),step=Math.min(3,Math.floor(Math.max(0,Math.min(1,progress))*4));
    const changed=s.step!==step||!s.viewKey||!el._ggPainted;const oldStep=s.step;s.step=step;
    el.dataset.lessonStep=String(step);
    if(changed){paint(el,m,s);el._ggPainted=true;if(oldStep!==step)reveal(el);}active={m,s};
  }
  function action(event,root) {
    const el=root.querySelector('.genetics-lab');if(!el)return null;const m=el._ggModel;if(!m)return null;
    const f={...m.fixed};let id=m.id,p1=m.p1,p2=m.p2;
    const preset=event.target.closest('[data-genetics-preset]');
    if(preset){const row=presets(m)[Number(preset.dataset.geneticsPreset)];if(!row)return null;f.case='cross';f.ask='distribution';if(m.module.key==='auto')f.mode=row[2];return {id,p1:row[0],p2:row[1],fixed:f};}
    const module=event.target.closest('[data-genetics-module]');
    if(module){const mod=D.byId[module.dataset.geneticsModule];if(!mod)return null;return {id:mod.id,p1:mod.defaults[0],p2:mod.defaults[1],fixed:Q.defaults(mod.id)};}
    if(event.target.matches('[data-genetics-ask]'))f.ask=event.target.value;
    else if(event.target.matches('[data-genetics-case]')){f.case=event.target.value;f.mode='ar';f.ask='candidates';[p1,p2]=[0,0];if(f.case==='cross'){f.ask='distribution';[p1,p2]=[1,1];}}
    else if(event.target.matches('[data-genetics-mode]')){f.mode=event.target.value;if(!Q.allowedAsks(id,f).includes(f.ask))f.ask='distribution';}
    else if(event.target.matches('[data-genetics-notation]'))f.notation=event.target.value;
    else if(event.target.closest('[data-genetics-cross]')) {
      if(m.module.key==='family')return {id:'geneticsXR',p1:1,p2:0,fixed:Q.defaults('geneticsXR')};
      f.case='cross';f.ask=m.module.key==='mixed'?'genotypes':'distribution';if(m.module.key==='auto')[p1,p2]=[1,1];
    }else return null;
    if(Q.issue(id,f,p1,p2))return null;return {id,p1,p2,fixed:f};
  }
  function clear(root) {const el=root?.querySelector('.genetics-lab');if(el){states.delete(el.dataset.geneticsId);el._ggPainted=false;}active=null;}
  function clearAll(){states.clear();active=null;observer?.disconnect();}
  function context(id){
    if(active?.m.id!==id)return '';
    const {m,s}=active,person=m.family?.people.find(p=>p.id===s.selected),known=person?alleleInfo(m,s,person.id):[];
    return `${person?`选中${D.idText(person.id)}：${person.relation}${known.length?'；可能基因型'+known.map(k=>Q.label(k,m.fixed)).join('或'):''}。`:''}${m.steps[s.step].text}`;
  }
  window.MasterLabGeneticsUI=Object.freeze({steps,visual,renderFrame,action,clear,clearAll,context,phenotypeText});
})();
