(() => {
 'use strict';const $=id=>document.getElementById(id);let tab='biology',dragging=null,dragPointer=null;const modules={biology:window.PE_Biology,ellipse:window.PE_Ellipse};
 function render(options={}){const module=modules[tab],m=module.render();for(const [id,key]of [['source-label','source'],['question-title','title'],['question-text','question'],['scene-title','sceneTitle'],['current-task','task'],['subject-tag','subject'],['scene-note','note']])$(id).textContent=m[key];for(const [id,key]of [['scene','scene'],['explanation','explanation'],['activity','activity'],['practice','practice']])$(id).innerHTML=m[key];$('steps').innerHTML=m.labels.map((v,i)=>`<button type="button" data-step="${i}"${m.step===i?' aria-current="step"':''}><span>${i+1}</span>${v}</button>`).join('');$('step-count').textContent=`第${m.step+1}步 / 共${m.labels.length}步`;$('previous').disabled=m.step===0;$('next').disabled=m.step===m.labels.length-1;document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===tab)));document.body.dataset.subject=tab;document.body.dataset.step=String(m.step);if(options.reveal&&matchMedia('(max-width:850px)').matches)document.querySelector('.pe-scene').scrollIntoView({block:'start',behavior:'instant'});}
 function summary(){if(tab==='biology')return ['同一张装片：清水基线 → 蔗糖处理 → 换回清水。','先记录初始清水中的状态，作为失水观察的比较对象。','一侧滴液、另一侧引流，重复几次至表皮浸润。','与初始清水状态比较：液泡变小、原生质层与壁分离。','用清水再次引流，保持同一张装片作对照。','与刚经历蔗糖处理的状态比较：液泡变大、原生质层逐渐靠近壁。'][modules.biology.state().step];const st=modules.ellipse.state(),g=modules.ellipse.geometry();return ['固定两焦点，绳长应大于焦距：a>c>0。','动点移动时两段长度各自改变，和由定长绳约束。','由距离公式建立方程，令b²=a²−c²；还需反向检查。',st.kind==='book'?'教材例1：a²=10、b²=6，故x²/10+y²/6=1。':`a=${st.a}，c=${st.c}，b²=${g.B}；标准方程见下方本步结论。`][st.step];}
 // Keep the native slider and form controls mounted throughout a gesture.
 function renderEllipseMotion(){
  const m=modules.ellipse.render(),st=modules.ellipse.state();
  // Keep SVG handles mounted as well; motion changes geometry attributes only.
  const next=document.createElement('template');next.innerHTML=m.scene;
  const currentSVG=$('ellipse-svg'),nextSVG=next.content.querySelector('#ellipse-svg');
  const nodes=currentSVG.querySelectorAll('*'),updated=nextSVG.querySelectorAll('*');
  for(let i=0;i<nodes.length;i++){
   for(const attr of updated[i].attributes)nodes[i].setAttribute(attr.name,attr.value);
   if(updated[i].tagName==='text')nodes[i].textContent=updated[i].textContent;
  }
  const readings=$('scene').querySelectorAll('.pe-distance strong');
  next.content.querySelectorAll('.pe-distance strong').forEach((el,i)=>{readings[i].textContent=el.textContent;});
  $('scene').querySelector('.pe-small').textContent=next.content.querySelector('.pe-small').textContent;
  $('explanation').innerHTML=m.explanation;
  $('compact-explanation').textContent=summary();
  $('probe').value=st.probe;
  document.querySelector('[data-coordinate]').textContent=modules.ellipse.coordinate();
  document.querySelector('[data-math-feedback]').innerHTML=modules.ellipse.validationFeedback();
  if($('semi-focus')&&dragging==='focus')$('semi-focus').value=st.draftC??st.c;
 }
 function step(n){const focused=document.activeElement?.hasAttribute('data-step');const m=modules[tab].render();if(n>=0&&n<m.labels.length){modules[tab].step(n);render({reveal:true});if(focused)document.querySelector(`[data-step="${n}"]`).focus({preventScroll:true});}}
 document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.tab){tab=b.dataset.tab;render();}else if(b.id==='reset'){modules[tab].reset();render({reveal:true});}else if(b.id==='next')step(modules[tab].state().step+1);else if(b.id==='previous')step(modules[tab].state().step-1);else if(b.dataset.step!==undefined)step(Number(b.dataset.step));else if(b.dataset.bioFocus){modules.biology.focus(b.dataset.bioFocus);render();}else if(b.hasAttribute('data-bio-check')){modules.biology.check();render();}else if(b.dataset.mathCase){modules.ellipse.choose(b.dataset.mathCase);render();}else if(b.dataset.mathAxis){modules.ellipse.axis(b.dataset.mathAxis);render();}else if(b.dataset.mathDrag){modules.ellipse.selectDrag(b.dataset.mathDrag);render();document.querySelector(`[data-math-drag="${b.dataset.mathDrag}"]`).focus({preventScroll:true});}else if(b.hasAttribute('data-math-trace')){modules.ellipse.trace();render();}});
 document.addEventListener('change',e=>{const t=e.target;if(t.hasAttribute('data-bio-prediction'))modules.biology.predict(t.value);if(t.dataset.bioRecord)modules.biology.record(t.dataset.recordPhase,t.dataset.bioRecord,t.value);if(t.hasAttribute('data-bio-prediction')||t.dataset.bioRecord)document.querySelector('[data-bio-feedback]')?.replaceChildren();});
 document.addEventListener('submit',e=>{if(e.target.id==='ellipse-parameters'){e.preventDefault();modules.ellipse.apply($('semi-major').value,$('semi-focus').value);render();}});
 document.addEventListener('input',e=>{if(e.target.id==='probe'){modules.ellipse.probe(e.target.valueAsNumber);renderEllipseMotion();}});
 document.addEventListener('pointerdown',e=>{const point=e.target.closest('[data-drag]');if(!point||tab!=='ellipse')return;dragging=point.dataset.drag;dragPointer=e.pointerId;document.documentElement.setPointerCapture(e.pointerId);});
 document.addEventListener('pointermove',e=>{if(!dragging)return;const svg=$('ellipse-svg');if(!svg)return;const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const world=p.matrixTransform(svg.getScreenCTM().inverse());modules.ellipse.drag(dragging,world.x,world.y);renderEllipseMotion();});
 function endDrag(){if(dragPointer!==null&&document.documentElement.hasPointerCapture(dragPointer))document.documentElement.releasePointerCapture(dragPointer);dragging=null;dragPointer=null;}
 document.addEventListener('pointerup',endDrag);document.addEventListener('pointercancel',endDrag);document.documentElement.addEventListener('lostpointercapture',()=>{dragging=null;dragPointer=null;});window.addEventListener('blur',endDrag);
 const draw=render;render=function(options={}){draw(options);$('compact-explanation').textContent=summary();};
 render();window.PE_Preview={state:()=>({tab,biology:modules.biology.state(),ellipse:modules.ellipse.state()}),geometry:()=>modules.ellipse.geometry()};
})();
