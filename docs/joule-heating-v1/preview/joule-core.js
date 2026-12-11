// Deterministic arithmetic only. Apparatus heights are NOT computed from joules.
((scope)=>{
 'use strict';
 const decimal=(value,places)=>typeof value==='string'&&new RegExp(`^\\d+(?:\\.\\d{1,${places}})?$`).test(value);
 function calculate(input){
  if(!['I','U'].includes(input.mode))return {ok:false,message:'请明确给出恒定电流，或纯电阻两端的电压。'};
  for(const [key,name,places]of [['drive',input.mode==='I'?'电流':'纯电阻端电压',3],['R','电阻',2],['time','通电时间',2]]){
   if(input[key]==='')return {ok:false,message:`请填写${name}，不能补入默认演示值。`};
   if(!decimal(input[key],places))return {ok:false,message:`${name}须为最多${places}位小数的非负十进制数，不能默默舍入。`};
  }
  if(!['s','min'].includes(input.unit))return {ok:false,message:'请明确通电时间的单位为秒或分钟。'};
  const drive=Number(input.drive),R=Number(input.R),time=Number(input.time),seconds=time*(input.unit==='min'?60:1);
  if(R<.1||R>2000)return {ok:false,message:'本预览电阻范围为0.1–2000Ω，0或负电阻不适用。'};
  if(drive<0||drive>(input.mode==='I'?10:500))return {ok:false,message:input.mode==='I'?'电流须在0–10A内。':'纯电阻端电压须在0–500V内。'};
  if(seconds<0||seconds>3600)return {ok:false,message:'通电时间换算后须在0–3600s内。'};
  const I=input.mode==='I'?drive:drive/R,U=input.mode==='U'?drive:drive*R,Q=input.mode==='I'?I*I*R*seconds:U*U*seconds/R;
  return {ok:true,I,U,R,seconds,Q,mode:input.mode,time,unit:input.unit};
 }
 function apparatus(group,I=2,t=10){
  if(!['resistance','current'].includes(group)||![1,2].includes(I)||![10,20].includes(t))throw Error('Apparatus presets are finite and explicit');
  const R1=5,R2=group==='resistance'?10:5,I1=I,I2=group==='resistance'?I:I/2;
  return {group,R1,R2,I1,I2,externalR:group==='current'?5:null,externalI:group==='current'?I/2:null,seconds:t,Q1:I1*I1*R1*t,Q2:I2*I2*R2*t};
 }
 const superscript=value=>String(value).replace(/[-+0-9]/g,c=>({'-':'⁻','+':'⁺','0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹'}[c]));
 const fmt=n=>{const scientific=n!==0&&(Math.abs(n)<1e-4||Math.abs(n)>=1e9),rounded=scientific?Number(n.toPrecision(6)):Number(n.toFixed(6));const [coefficient,power]=String(rounded.toExponential()).split('e');return {text:scientific?`${coefficient}×10${superscript(power.replace('+',''))}`:String(rounded),approx:Math.abs(rounded-n)>Math.max(1e-15,Math.abs(n)*1e-12)};};
 scope.JoulePreviewCore={calculate,apparatus,fmt};
 if(typeof module!=='undefined'&&module.exports)module.exports=scope.JoulePreviewCore;
})(typeof window==='undefined'?globalThis:window);
