const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../preview/joule-core.js');
const input=(mode,drive,R,time,unit='s')=>({mode,drive:String(drive),R:String(R),time:String(time),unit});
test('independent control values: current, resistance and time',()=>{
 assert.equal(C.calculate(input('I',2,5,60)).Q,1200);
 assert.equal(C.calculate(input('I',1,5,60)).Q,300);
 assert.equal(C.calculate(input('I',2,5,120)).Q,2400);
});
test('fixed current and fixed voltage have opposite resistance comparisons',()=>{
 assert.equal(C.calculate(input('I',2,5,10)).Q,200);
 assert.equal(C.calculate(input('I',2,10,10)).Q,400);
 assert.equal(C.calculate(input('U',10,5,10)).Q,200);
 assert.equal(C.calculate(input('U',10,10,10)).Q,100);
});
test('existing bank stove: 220/44=5A, 10min=600s, 1100W*600=660000J',()=>{
 const r=C.calculate(input('U',220,44,10,'min'));
 assert.equal(r.I,5);assert.equal(r.seconds,600);assert.equal(r.Q,660000);
});
test('textbook p124 exercise1: 2A, 2ohm, 1min => 480J',()=>assert.equal(C.calculate(input('I',2,2,1,'min')).Q,480));
test('equivalent seconds and minutes, fractional minutes handled before calculation',()=>{
 assert.deepEqual(C.calculate(input('I',2,5,1,'min')).Q,C.calculate(input('I',2,5,60)).Q);
 assert.equal(C.calculate(input('I',2,5,.01,'min')).Q,12);
});
test('known zero current, voltage or time produce zero heat',()=>{
 for(const x of [input('I',0,5,60),input('U',0,5,60),input('I',2,5,0)])assert.equal(C.calculate(x).Q,0);
});
test('textbook resistor pair: same I and t, 5 and 10ohm',()=>{
 const g=C.apparatus('resistance',2,10);assert.equal(g.Q1,200);assert.equal(g.Q2,400);assert.equal(g.I1,g.I2);
});
test('textbook external parallel resistor: 2A total splits into two 1A paths',()=>{
 const g=C.apparatus('current',2,10);assert.equal(g.I1,2);assert.equal(g.I2,1);assert.equal(g.externalI,1);assert.equal(g.R1,g.R2);assert.equal(g.Q1,200);assert.equal(g.Q2,50);assert.notEqual(g.Q2,100);
});
test('doubling time doubles both pair energies; lowering current to 1A quarters them',()=>{
 const a=C.apparatus('current',2,10),b=C.apparatus('current',2,20),c=C.apparatus('current',1,10);
 assert.equal(b.Q1,2*a.Q1);assert.equal(b.Q2,2*a.Q2);assert.equal(c.Q1,a.Q1/4);assert.equal(c.Q2,a.Q2/4);
});
test('invalid values, unknown units and unsupported precision are refused',()=>{
 for(const changes of [{R:'0'},{R:'-1'},{R:'2000.01'},{drive:'NaN'},{drive:'Infinity'},{drive:'2.0001'},{R:'5.001'},{time:'1.001'},{time:'3600.01'},{unit:'h'},{drive:''},{R:''},{time:''},{mode:'motor'}])assert.equal(C.calculate({...input('I',2,5,60),...changes}).ok,false,JSON.stringify(changes));
});
test('boundaries and very small nonzero heat do not become a displayed zero',()=>{
 assert.equal(C.calculate(input('I',10,2000,3600)).Q,720000000);
 const tiny=C.calculate(input('I',.001,.1,.01));assert.equal(tiny.ok,true);assert.ok(tiny.Q>0);assert.notEqual(C.fmt(tiny.Q).text,'0');assert.match(C.fmt(tiny.Q).text,/10/);
});
test('general nonterminating value is explicitly approximate; 1200 remains exact',()=>{
 assert.equal(C.fmt(1/3).approx,true);assert.equal(C.fmt(1200).approx,false);assert.equal(C.fmt(1200).text,'1200');
});
