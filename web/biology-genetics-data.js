(() => {
  'use strict';
  const family=[
    ['I-1',365,34,'male','affected','Ⅱ–2、Ⅱ–3、Ⅱ–5的父亲'],['I-2',431,34,'female','normal','Ⅱ–2、Ⅱ–3、Ⅱ–5的母亲'],
    ['II-1',119,112,'female','normal','Ⅱ–2的配偶，Ⅲ–1至Ⅲ–4的母亲'],['II-2',185,112,'male','normal','Ⅰ–1的儿子，Ⅲ–1至Ⅲ–4的父亲'],
    ['II-3',338,112,'female','normal','Ⅰ–1的女儿，Ⅲ–5、Ⅲ–6的母亲'],['II-4',404,112,'male','normal','Ⅱ–3的配偶，Ⅲ–5、Ⅲ–6的父亲'],
    ['II-5',625,112,'female','normal','Ⅰ–1的女儿，Ⅲ–7至Ⅲ–12的母亲'],['II-6',691,112,'male','normal','Ⅱ–5的配偶，Ⅲ–7至Ⅲ–12的父亲'],
    ['III-1',70,190,'female','normal','Ⅱ–1与Ⅱ–2的女儿'],['III-2',124,190,'male','normal','Ⅱ–1与Ⅱ–2的儿子'],
    ['III-3',178,190,'female','normal','Ⅱ–1与Ⅱ–2的女儿'],['III-4',232,190,'female','normal','Ⅱ–1与Ⅱ–2的女儿'],
    ['III-5',340,190,'male','normal','Ⅱ–3与Ⅱ–4的儿子'],['III-6',394,190,'male','affected','Ⅱ–3与Ⅱ–4的儿子'],
    ['III-7',520,190,'male','affected','Ⅱ–5与Ⅱ–6的儿子'],['III-8',574,190,'male','normal','Ⅱ–5与Ⅱ–6的儿子'],
    ['III-9',628,190,'female','normal','Ⅱ–5与Ⅱ–6的女儿'],['III-10',682,190,'female','normal','Ⅱ–5与Ⅱ–6的女儿'],
    ['III-11',736,190,'female','normal','Ⅱ–5与Ⅱ–6的女儿'],['III-12',790,190,'male','affected','Ⅱ–5与Ⅱ–6的儿子']
  ].map(([id,x,y,sex,status,relation])=>({id,x,y,sex,status,relation}));
  const unions=[{father:'I-1',mother:'I-2',children:['II-2','II-3','II-5']},{father:'II-2',mother:'II-1',children:['III-1','III-2','III-3','III-4']},{father:'II-4',mother:'II-3',children:['III-5','III-6']},{father:'II-6',mother:'II-5',children:['III-7','III-8','III-9','III-10','III-11','III-12']}];
  const targets=['I-1','I-2','II-1','II-2','II-3','II-4','II-5','II-6','III-5','III-6','III-7','III-9'];
  const small={
    A:[['male','normal'],['female','normal'],['female','normal'],['male','affected']],
    B:[['male','affected'],['female','normal'],['female','affected'],['male','normal']],
    C:[['male','normal'],['female','normal'],['female','affected'],['male','normal']],
    D:[['male','normal'],['female','affected'],['female','normal'],['male','affected']]
  };
  function smallFamily(letter) {
    if(!Object.hasOwn(small,letter))throw new RangeError('未知教材家系图。');
    return {people:small[letter].map(([sex,status],i)=>({id:['I-1','I-2','II-1','II-2'][i],x:[100,236,125,211][i],y:i<2?40:162,sex,status,relation:i<2?'Ⅱ代两名子代的'+(i?'母亲':'父亲'):'Ⅰ–1与Ⅰ–2的'+(sex==='female'?'女儿':'儿子')})),unions:[{father:'I-1',mother:'I-2',children:['II-1','II-2']}]};
  }
  const modules=[
    {id:'geneticsFamily',key:'family',title:'红绿色盲家系判读',mode:'xr',source:'人教必修2 第35页',defaults:[0,0]},
    {id:'geneticsXR',key:'xr',title:'伴X隐性与配子',mode:'xr',source:'人教必修2 第36–37页',defaults:[1,0]},
    {id:'geneticsAuto',key:'auto',title:'常染色体单基因',mode:'ar',source:'人教必修2 第5、38、92页',defaults:[0,0]},
    {id:'geneticsXD',key:'xd',title:'伴X显性对照',mode:'xd',source:'人教必修2 第37页',defaults:[2,0]},
    {id:'geneticsPeas',key:'peas',title:'两对独立基因',mode:'two',source:'人教必修2 第10–12页 图1-8',defaults:[4,4]},
    {id:'geneticsCombined',key:'mixed',title:'白化病与红绿色盲',mode:'mixed',source:'人教必修2 第38页 拓展应用1',defaults:[4,2]}
  ];
  const byId=Object.fromEntries(modules.map(m=>[m.id,m]));
  const asks={path:'Ⅱ–3的携带原因和Ⅲ–6的b来源',genotypes:'可能的子代基因型',unaffectedGenotypes:'双亲基因型及两病均不患子代基因型',allMembers:'原问12名成员的基因型',candidates:'可行遗传方式和亲子依据',distribution:'配子及子代基因型与表型概率',affected:'患病子代概率',carrier:'已知未患病时为杂合携带者的概率',son:'已知是男孩时患红绿色盲的概率',boy:'生一个红绿色盲男孩的概率',neither:'两病均不患的概率',albino:'只患白化病的概率',colorblind:'只患红绿色盲的概率',both:'两病均患的概率',boyBoth:'已知是男孩时两病均患的概率',peaRatio:'四类豌豆表型的比例'};
  const idText=id=>id.replace('III-','Ⅲ–').replace('II-','Ⅱ–').replace('I-','Ⅰ–');
  const modeText={ar:'常染色体隐性',ad:'常染色体显性',xr:'伴X隐性',xd:'伴X显性',two:'两对独立常染色体基因',mixed:'常染色体＋伴X'};
  window.MasterLabGeneticsData=Object.freeze({version:1,family,unions,targets,smallFamily,modules,byId,asks,idText,modeText});
})();
