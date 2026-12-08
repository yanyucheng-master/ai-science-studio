import test from 'node:test';
import assert from 'node:assert/strict';
import Diagrams from '../../web/tutor-diagram.js';
import { validateTutorChatResponse } from '../src/protocol.js';

test('a model can illustrate an unfamiliar problem through the normal reply protocol', () => {
  const diagram = {kind:'geometry', title:'三角形中线', points:[['A',0,3],['B',-2,0],['C',2,0],['M',0,0]], lines:[[0,1,2,0],[0,3]]};
  const raw = {mode:'explain', summary:'中线连接顶点与对边中点。', diagram};
  const request = {message:'三角形的中线怎么理解？', responseLevel:'explain', context:{mode:'question', originalQuestion:'三角形的中线怎么理解？'}, history:[]};
  assert.deepEqual(validateTutorChatResponse(raw,request).diagram,diagram);
  assert.equal(validateTutorChatResponse({...raw,diagram:{...diagram,lines:[[1,99]]}},request).diagram,undefined);
  assert.equal(validateTutorChatResponse({...raw,mode:'clarification'},request).diagram,undefined);
  assert.equal(Diagrams.validate({...diagram,title:'<script>'}),null);
  assert.equal(Diagrams.textOnly('全题用文字和必要算式作答。'),true);
});

test('analytic diagrams use the supplied measurements, units and sign convention', () => {
  const q='初速度为 7 m/s，方向向左。加速度始终向右，大小为 3 m/s²。取向右为正。请画出前 5 s 的速度—时间图像。';
  assert.deepEqual(Diagrams.fromQuestion(q).series[0].points,[[0,-7],[5,8]]);
  const fold=Diagrams.fromQuestion('矩形ABCD，AB=15cm，BC=8cm，E在边AB上。沿DE折叠，点A落在对角线BD上的点P。');
  assert.equal(fold.points[4][1],4.8);
  assert.equal(Diagrams.fromQuestion('请画函数 y = sin(x) 的图像。'),null);
});
