(() => {
 'use strict';
 const labels=['制作装片','清水观察','蔗糖引流','失水观察','清水引流','复原观察'];
 const fresh=()=>({step:0,focus:'layer',prediction:'',checked:false,records:{loss:{vacuole:'',layer:'',cell:''},recovery:{vacuole:'',layer:'',cell:''}}});let s=fresh();
 const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const lesson=[
  ['用同一张装片作前后对照','选新鲜紫色洋葱鳞片叶外表皮，在清水中展平，盖上盖玻片制成临时装片。先预测，再沿同一操作顺序观察。','材料：紫色洋葱鳞片叶、显微镜、刀片、镊子、滴管、载玻片、盖玻片、吸水纸、0.3 g/mL蔗糖溶液和清水。'],
  ['先看清水中的基线','用低倍显微镜观察中央液泡的大小、原生质层的位置和细胞大小。后面的变化都与这一次观察比较。','原生质层包括细胞膜、液泡膜及其间的细胞质，不等于单独的细胞膜。'],
  ['在两侧配合完成引流','从盖玻片的一侧滴入0.3 g/mL蔗糖溶液，在另一侧用吸水纸引流，重复几次，使表皮浸润在蔗糖溶液中。','画面代表重复引流的操作方向，不给“一滴就完成换液”的定量结论。'],
  ['观察失水后的三个方面','与清水基线比较：中央液泡是否变小？原生质层与细胞壁的位置关系怎样？细胞大小变化是否同样明显？先填写练习记录。','细胞壁也可有一定程度的收缩，但原生质层的伸缩性更大。绘图比例不代表真实测量值。'],
  ['换成清水，再次引流','在盖玻片一侧滴入清水，在另一侧用吸水纸引流，重复几次，使同一张装片的表皮重新浸润在清水中。','复原以活细胞仍具有正常结构和功能为条件；首版不延伸损伤、死亡或其他溶质的自动复原。'],
  ['比较并解释复原','再次用低倍显微镜观察，比较中央液泡、原生质层位置和细胞大小，完成第二组练习记录，再核对教材预期。','水经原生质层进出液泡；外液相对浓时净失水，换回清水后可净吸水。没有指定细胞液浓度，不反推临界浓度或真实速率。']
 ];
 function cell(x,y,step,i){
  const lost=step===3||step===4,wall=lost?1.2:0,inset=lost?25+(i%2)*2:6;
  const w=180,h=98,highlight=s.focus==='layer'?'#74519c':'#9675b0',vw=w-2*inset-13,vh=h-2*inset-8;
  return `<g data-cell="${i}" data-condition="${lost?'separated':'near-wall'}"><rect x="${x+wall}" y="${y+wall}" width="${w-2*wall}" height="${h-2*wall}" rx="23" fill="#ece3f2" stroke="${s.focus==='wall'?'#77568c':'#c3b1d1'}" stroke-width="${s.focus==='wall'?2.8:1.8}"/><rect data-layer="${i}" x="${x+inset}" y="${y+inset}" width="${w-2*inset}" height="${h-2*inset}" rx="${lost?19:20}" fill="#c9abd8" stroke="${highlight}" stroke-width="${s.focus==='layer'?2.3:1.3}"/><rect data-vacuole="${i}" x="${x+inset+7}" y="${y+inset+4}" width="${vw}" height="${vh}" rx="16" fill="${s.focus==='vacuole'?'#934da5':'#a669b3'}"/><ellipse cx="${x+inset+12}" cy="${y+h-inset-11}" rx="6" ry="4" fill="#e5d8eb" stroke="#9876ad" stroke-width="1"/></g>`;
 }
 function svg(){const drip=s.step===2||s.step===4,lost=s.step===3||s.step===4;
  return `<div class="pe-legend"><span><i style="background:#baa7c9"></i>细胞壁</span><span><i style="background:#c9abd8"></i>原生质层</span><span><i style="background:#9d60ae"></i>中央液泡</span></div><div class="pe-bio-view"><svg class="pe-svg" viewBox="0 0 400 330" role="img" aria-label="洋葱外表皮细胞${lost?'质壁分离':'贴近细胞壁'}的教学示意"><defs><marker id="water-arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6" fill="#4287c9"/></marker></defs><rect x="65" y="24" width="270" height="57" rx="5" fill="#eaf3fc" stroke="#b7cce3"/><rect x="135" y="31" width="130" height="40" fill="#e3d7f1" stroke="#a3b7d4"/><text x="200" y="57" text-anchor="middle" style="font-size:14px" class="pe-label">同一张临时装片</text>${drip?`<path d="M70 0 C65 8 59 13 59 18 A11 11 0 0 0 81 18 C81 12 74 6 70 0Z" fill="${s.step===2?'#967bba':'#80bfea'}"/><path d="M94 52 L122 52 M276 52 L306 52" stroke="#6d99c6" stroke-width="2" marker-end="url(#water-arrow)"/><path d="M313 10 L330 10 L355 77 L338 77Z" fill="#f4ebd8" stroke="#cbbb98"/><text x="78" y="104" text-anchor="middle" style="font-size:14px" class="pe-label">${s.step===2?'蔗糖溶液':'清水'}</text><text x="335" y="104" text-anchor="middle" style="font-size:14px" class="pe-label">吸水纸</text>`:`<text x="200" y="106" text-anchor="middle" style="font-size:14px;fill:#7f7395" class="pe-label">低倍显微镜观察 · 结构示意</text>`}${[[13,120],[207,120],[13,224],[207,224]].map(([x,y],i)=>cell(x,y,s.step,i)).join('')}</svg></div><div class="pe-status"><span>当前处理：<strong>${s.step===2||s.step===3?'0.3 g/mL蔗糖溶液':'清水'}</strong></span><span>细胞状态为教学示意</span></div><div class="pe-bio-toolbar" aria-label="查看结构">${[['wall','细胞壁'],['layer','原生质层'],['vacuole','中央液泡']].map(([key,text])=>`<button type="button" data-bio-focus="${key}" aria-pressed="${s.focus===key}">${text}</button>`).join('')}</div>`;
 }
 const options={vacuole:['变小','变大','变化较小'],layer:['贴近细胞壁','与细胞壁分离','逐渐靠近细胞壁'],cell:['变化较小','明显变小','明显变大']};
 function activity(){
  const phase=s.step>=5?'recovery':'loss',enabled=s.step===3||s.step===5;
  const records=`<div class="pe-observation"><h3>${phase==='loss'?'蔗糖处理后':'换回清水后'} · 我的练习记录</h3><p class="pe-small">根据上方示意自主填写，不是实测数据。切步保留，重置或刷新清空。</p><div class="pe-records">${[['vacuole','中央液泡'],['layer','原生质层位置'],['cell','细胞大小']].map(([key,label])=>`<label class="pe-record">${label}<select data-bio-record="${key}" data-record-phase="${phase}" ${enabled?'':'disabled'} aria-label="${phase==='loss'?'蔗糖':'清水'}处理后的${label}"><option value="">${enabled?'请选择':'到观察步骤填写'}</option>${options[key].map(v=>`<option ${s.records[phase][key]===v?'selected':''}>${v}</option>`).join('')}</select></label>`).join('')}</div></div>`;
  return `<div class="pe-prediction"><h3>先预测</h3><p>外界溶液比细胞液相对浓时，活细胞主要会：</p>${['净失水','净吸水'].map(v=>`<label><input type="radio" name="bio-prediction" data-bio-prediction value="${v}" ${s.prediction===v?'checked':''}>${v}</label>`).join('')}</div>${records}${s.step===5?`<button type="button" data-bio-check style="margin-top:13px">比较练习记录与教材预期</button>${s.checked?feedback():''}`:''}`;
 }
 function feedback(){const complete=Object.values(s.records).every(r=>Object.values(r).every(Boolean));if(!complete)return '<p class="pe-feedback">请在第4步和第6步分别填写三个观察项，再比较。当前不会替你填入结果。</p>';
  const expected={loss:{vacuole:'变小',layer:'与细胞壁分离',cell:'变化较小'},recovery:{vacuole:'变大',layer:'逐渐靠近细胞壁',cell:'变化较小'}};
  const ok=Object.entries(expected).every(([p,r])=>Object.entries(r).every(([k,v])=>s.records[p][k]===v));
  return `<div class="pe-feedback">${ok?'你的练习记录与教材预期一致。':'部分记录与教材预期不同，请回看同一张装片。'}<br>教材预期：蔗糖处理时液泡变小、原生质层与细胞壁分离；换回清水后液泡变大、原生质层逐渐靠近细胞壁。细胞大小变化相对较小。${s.prediction==='净失水'?'原先的“净失水”预测得到解释。':s.prediction?'请重新比较外液与细胞液的相对浓度。':'还可补做前面的预测。'}</div>`;
 }
 function render(){return {source:'人教版高中生物学必修1 · p64–65 · 探究参考案例',title:'同一张装片，怎样发生质壁分离与复原？',question:'用紫色洋葱鳞片叶外表皮制片，依次在清水、0.3 g/mL蔗糖溶液和清水中观察。比较中央液泡、原生质层位置及细胞大小，并解释变化。',sceneTitle:'观察植物细胞的吸水和失水',task:labels[s.step],subject:'生物 · 植物细胞',labels,step:s.step,scene:svg(),note:'以教材条件下的活细胞为对象。形变比例、颜色和操作过程均为绘图示意，不表示真实速率、精确体积或微观测量。',explanation:`<h3>${lesson[s.step][0]}</h3><p>${lesson[s.step][1]}</p><p class="pe-small">${lesson[s.step][2]}</p>`,activity:activity(),practice:`<h2>预测 → 操作 → 比较 → 解释</h2><div class="pe-practice-grid"><div><b>保持自身对照</b><br>同一张装片先在清水中看，再换液观察。</div><div><b>区分两类内容</b><br>练习记录由你填写；教材预期在比较后单独呈现。</div><div><b>范围边界</b><br>不计算临界浓度、渗透压、失水量或损伤阈值。</div></div>`};}
 window.PE_Biology={render,state:()=>structuredClone(s),reset:()=>{s=fresh();},step:n=>{s.step=n;},focus:v=>{if(['wall','layer','vacuole'].includes(v))s.focus=v;},predict:v=>{if(['净失水','净吸水'].includes(v))s.prediction=v;},record:(p,k,v)=>{if(s.records[p]&&options[k]?.includes(v))s.records[p][k]=v;s.checked=false;},check:()=>{s.checked=true;}};
})();
