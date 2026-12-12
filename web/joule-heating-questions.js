((scope)=>{
 'use strict';
 const C=scope.MasterLabJouleCore;
 const defaults=()=>({constraint:'I',time:60,unit:'s',view:'calculation'});
 const fail=message=>({ok:false,message});
 const normalize=s=>String(s).normalize('NFKC').replace(/Ω/g,'Ω').replace(/\s+/g,'');
 function question(a=2,r=5,f=defaults()){
  if(f.view!=='calculation')return `焦耳定律控制变量实验：${f.view==='resistance'?'两个相同容器内分别5Ω和10Ω电阻串联':'两个相同容器内均5Ω电阻，右侧容器外另并联5Ω分流'}，总电流${a}A，通电${f.time}${f.unit}，预测并解释保持量、变化量和两侧发热。`;
  return `${f.constraint==='I'?`恒定电流${a}A通过`:`电压${a}V加在`}阻值不变的${r}Ω纯电阻${f.constraint==='U'?'两端':''}，通电${f.time}${f.unit}，求该电阻产生的热量。`;
 }
 function parse(text){
  let s=normalize(text);if(!s||s.length>2000)return fail('题目为空或超过2000字符。');
  // Two finite textbook apparatus grammars; numbers keep their circuit roles.
  if(s.startsWith('焦耳定律控制变量实验:')){
   const re=/^焦耳定律控制变量实验:(两个相同容器内分别5Ω和10Ω电阻串联|两个相同容器内均5Ω电阻[,，]右侧容器外另并联5Ω分流)[,，]总电流(\d+(?:\.\d+)?)A[,，]通电(\d+(?:\.\d+)?)(s|min)[,，]预测并解释保持量[、,，]变化量和两侧发热[。.]?$/;
   const m=s.match(re);if(!m)return fail('教材对照须完整说明容器内电阻、串联或外置分流、总电流、时间和比较目标。');
   const f={constraint:'I',time:Number(m[3]),unit:m[4],view:m[1].includes('分别')?'resistance':'current'},a=Number(m[2]);const error=C.issue(a,5,f);return error?fail(error):{ok:true,p1:a,p2:5,fixed:f};
  }
  if(/电动机|马达|电风扇/.test(s))return fail('电动机端电压、电流和时间不能确定绕组发热；还缺绕组电阻或明确损耗条件。本轮只处理指定恒定电阻。');
  if(/(?:热量|多少焦耳)(?:和|与|及|、)(?!(?:通电|恒定|电阻(?:为|是)?\d|电流(?:为|是)?\d|电压(?:为|是)?\d))/.test(s))return fail('热量后的联合所问尚不支持，请只提出指定电阻产生的热量，不忽略其他子问。');
  if(/额定|效率|温度|温升|散热|随时间|变化的电流|交流波形|串联|并联|电阻[₁₂12]|R[12]/.test(s))return fail('本轮只计算一个指定电阻在恒定条件下的热量；额定/实际、温变、效率或复杂电路条件尚不支持。');
  let asks=0;
  const ask=/(?:求|计算)(?:该|此|这个)?(?:电阻丝|电阻|电炉)?(?:所)?(?:产生|放出)?的?(?:热量|多少焦耳)(?:为多少|是多少|多少)?|产生多少热量/g;
  s=s.replace(ask,()=>{asks++;return ' ';});if(asks!==1)return fail('请明确且只提出题目指定电阻产生的热量；其他子问不能默默改答。');
  const values={};let duplicate='',role='';
  const unitMap={A:['I',1],mA:['I',.001],安:['I',1],安培:['I',1],V:['U',1],伏:['U',1],伏特:['U',1],'Ω':['R',1],欧:['R',1],欧姆:['R',1],s:['t',1],秒:['t',1],秒钟:['t',1],min:['t',60],分钟:['t',60]};
  s=s.replace(/([+-]?(?:\d+(?:\.\d+)?|\.\d+))(mA|A|安培|安|V|伏特|伏|Ω|欧姆|欧|分钟|min|秒钟|秒|s)/g,(full,num,unit,at,whole)=>{
   const [kind,scale]=unitMap[unit],lead=whole.slice(Math.max(0,at-12),at),tail=whole.slice(at+full.length,at+full.length+12);
   const places=(num.split('.')[1]||'').replace(/0+$/,'').length,allowed=kind==='I'&&unit==='mA'?0:kind==='R'||kind==='t'?2:3;
   if(num.length>24||places>allowed)role='数值超过受支持精度或长度；不能先转换成0或舍入后再接受。';
   for(const [k,re]of [['I',/电流(?:为|是|=|约)?$/],['U',/电压(?:为|是|=|约)?$/],['R',/(?:电阻|阻值)(?:为|是|=|约)?$/],['t',/(?:时间)(?:为|是|=|约)?$/]])if(re.test(lead)&&k!==kind)role='数量单位与前面的物理量名称冲突。';
   if(/剩余|反应后|额定|消耗后/.test(lead+tail))role='不能把剩余量或过程后的值当作恒定通电条件。';
   if(values[kind])duplicate='同一物理量出现多个值，需先明确条件，不能忽略矛盾或额外约束。';values[kind]={value:Number(num)*scale,raw:Number(num),unit};return ' ';
  });
  if(role||duplicate)return fail(role||duplicate);
  if(!values.R)return fail('缺少题目指定电阻的阻值及单位。');if(!values.t)return fail('缺少通电时间及秒/分钟单位，不能使用默认演示时间。');
  if(!values.I&&!values.U)return fail('缺少恒定电流或指定纯电阻两端电压及单位。');
  if(values.I&&values.U)return fail('首版请只用I/R/t或U/R/t一组已知量；额外电压/电流约束需单列核对。');
  const constraint=values.I?'I':'U',drive=(values.I||values.U).value;
  const f={constraint,time:values.t.raw,unit:values.t.unit==='分钟'||values.t.unit==='min'?'min':'s',view:'calculation'};
  const error=C.issue(drive,values.R.value,f);if(error)return fail(error);
  // Consume only declared physical wording. Remaining clauses are a concrete diagnostic.
  s=s.replace(/(?:恒定|保持不变|阻值不变|纯电阻|电阻丝|电阻|阻值|电炉|电压|电流|通电时间|时间|通电|电路中|电路|两端|接在|加在|通过|一只|一个|该|这个|为|是|的|有|了|内|与|和|电|流)/g,'').replace(/[\s,，、。.;；:：?？()（）=]/g,'');
  if(s)return fail(`无法核对条件或所问：“${s.slice(0,100)}”。请明确指定恒定电阻，不忽略此项。`);
  return {ok:true,p1:drive,p2:values.R.value,fixed:f};
 }
 function plan(text){const s=normalize(text),owned=s.startsWith('焦耳定律控制变量实验:')||/焦耳定律计算/.test(s)||(/(?:求|计算)[^，,。；;?？]{0,60}(?:热量|焦耳)|产生多少热量/.test(s)&&/电阻|电炉|电流|通电|电动机/.test(s));if(!owned)return {owned:false};const p=parse(text);return {owned:true,ok:p.ok,subject:'物理',localOnly:true,kind:'extra',templateId:'jouleHeating',parse:{...p,templateId:'jouleHeating'}};}
 function comparison(question,c){const p=parse(question);if(!p.ok||!c||!Array.isArray(c.params)||c.params.length!==2||!c.mode||Object.keys(c.mode).sort().join(',')!=='constraint,time,unit')return null;const f={...p.fixed,...c.mode};if(C.issue(...c.params,f))return null;return {params:[...c.params],mode:{constraint:f.constraint,time:f.time,unit:f.unit}};}
 const api={defaults,question,parse,plan,comparison};scope.MasterLabJouleQuestions=Object.freeze(api);if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
