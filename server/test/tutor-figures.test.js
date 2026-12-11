import test from 'node:test';
import assert from 'node:assert/strict';
import Figures from '../../web/tutor-figures.js';
import Diagram from '../../web/tutor-diagram.js';

const value = (source, at, variable = 'x') => Figures.compileExpression(source, variable)(at);

test('figures: expressions are parsed, never evaluated as code', () => {
  assert.equal(value('abs(x^2-4)', 3), 5);
  assert.equal(value('|x²-4|', 1), 3);
  assert.equal(value('y = 2x + 1', 2), 5);
  assert.equal(value('\\frac{x^{2}}{4}', 2), 1);
  assert.equal(value('\\sqrt{x+1}', 3), 2);
  assert.equal(value('6-2t', 4, 't'), -2);
  assert.equal(value('-x^2', 3), -9);
  assert.equal(value('2^-x', 1), 0.5);
  assert.equal(value('log(2,8)', 0), 3);
  assert.ok(Math.abs(value('sin^2(x)+cos^2(x)', 0.7) - 1) < 1e-12);
  assert.ok(Math.abs(value('sin(30°)', 0) - 0.5) < 1e-12);
  assert.ok(Number.isNaN(value('1/x', 0)));
  for (const unsafe of ['alert(1)', 'constructor', 'x.constructor', 'this', 'a*x^2', 'x^2+y^2=4', '\\unknown{x}', 'x<2', '']) {
    assert.equal(Figures.compileExpression(unsafe), null, unsafe);
  }
  assert.equal(Figures.compileExpression('x', 'e'), null, 'e is a constant, not a variable');
});

test('figures: plots keep only drawable data and never store compiled functions', () => {
  const plot = Figures.validateFigure({ kind: 'plot', step: '2', title: 'y=|x²−4| 与 y=4', x: [-4, 4],
    functions: [{ expr: 'abs(x^2-4)', label: 'y=|x²−4|' }, { expr: 'sqrt(-1-x^2)' }, { expr: 'eval(x)' }, '4'],
    points: [{ x: 0, y: 4, label: '(0,4)' }, { x: 'bad', y: 1 }], move: { function: 0, from: -3, to: 3 } });
  assert.equal(plot.kind, 'plot');
  assert.equal(plot.step, 2);
  assert.deepEqual(plot.functions.map(curve => curve.expr), ['abs(x^2-4)', '4'], 'undrawable and unsafe curves are dropped');
  assert.equal(plot.points.length, 1);
  assert.deepEqual(plot.move, { function: 0, from: -3, to: 3 });
  assert.doesNotThrow(() => JSON.stringify(plot));
  assert.deepEqual(JSON.parse(JSON.stringify(plot)), plot, 'a validated figure is plain data');
  assert.deepEqual(Figures.validateFigure(plot), plot, 'validation is idempotent for saved sessions');
  const parametric = Figures.validateFigure({ kind: 'plot', title: '椭圆', functions: [{ x: '2*cos(t)', y: 'sin(t)', t: [0, 6.2832] }] });
  assert.equal(parametric.equal, true);
  assert.equal(Figures.validateFigure({ kind: 'plot', title: '空图', functions: [{ expr: 'ln(x)' }], x: [-5, -1] }), null);
});

test('figures: known constant acceleration yields a playable curve from the problem data', () => {
  const question = '滑块初速度为 6 m/s，方向向右。加速度始终向左，大小为 2 m/s²。取向右为正。请画出前 8 s 的速度—时间图像。';
  const motion = Figures.fromKnownMotion(Diagram.fromQuestion(question), 1);
  assert.equal(motion.step, 1);
  const speed = Figures.compileExpression(motion.functions[0].expr, motion.variable);
  assert.deepEqual([0, 3, 8].map(speed), [6, 0, -10]);
  assert.deepEqual(motion.move, { function: 0, from: 0, to: 8 });
  assert.deepEqual(Figures.validateFigure(motion), motion);
  assert.equal(Figures.fromKnownMotion(Diagram.fromQuestion(question + ' 随后发生碰撞。'), 1), null);
});

test('figures: geometry and solids resolve points by name in any subscript spelling', () => {
  const fold = Figures.validateFigure({ kind: 'geometry', title: '折叠', points: [['A', 0, 0], ['B', 8, 0], ['C', 8, 6], ['D', 0, 6], ['E', 3, 0], ['P', 4.8, 2.4]],
    polygons: ['ABCD'], segments: [['D', 'B'], ['D', 'E', 'dashed'], 'EP', ['A', 'E', 'solid', '3']], angles: [['A', 'D', 'E', 'α'], { at: 'P', from: 'E', to: 'B', right: true }] });
  assert.deepEqual(fold.polygons, [[0, 1, 2, 3]]);
  assert.deepEqual(fold.segments[1], { from: 3, to: 4, style: 'dashed' });
  assert.deepEqual(fold.segments[2], { from: 4, to: 5 });
  assert.deepEqual(fold.segments[3], { from: 0, to: 4, style: 'solid', label: '3' });
  assert.deepEqual(fold.angles[0], { at: 3, from: 0, to: 4, label: 'α' });
  const cube = Figures.validateFigure({ kind: 'space', title: '正方体', solid: { type: 'cube', size: 2 }, edges: [['A1', 'C'], ['A_{1}', 'C₁']] });
  assert.deepEqual(cube.edges, [{ from: 4, to: 2 }, { from: 4, to: 6 }]);
  const vectors = Figures.validateFigure({ kind: 'space', title: '三个向量', axes: ['x₁', 'x₃', 'x₂'],
    points: [['O', 0, 0, 0], ['', 1, 1, 0], ['', 1, -1, 0], ['', 0, 0, 1]], arrows: [['O', 1, 'ξ₁'], ['O', 2, 'ξ₂'], ['O', 3, 'ξ₃']] });
  assert.equal(vectors.arrows.length, 3);
  assert.deepEqual(vectors.axes, ['x₁', 'x₃', 'x₂']);
  assert.equal(Figures.validateFigure({ kind: 'space', title: '无内容', points: [['O', 0, 0, 0]] }), null);
});

test('figures: forces, number lines, flows and bars validate their own fields', () => {
  const forces = Figures.validateFigure({ kind: 'forces', title: '受力', surface: { angle: -30 },
    forces: [{ label: 'G', dir: 'down' }, { label: 'F_N', dir: '垂直斜面向上' }, { label: 'f', dir: 'sideways' }, { label: 'F', angle: 30, size: 9 }] });
  assert.deepEqual(forces.forces.map(force => force.dir ?? force.angle), ['down', 'normal', 30]);
  assert.equal(forces.forces[2].size, 3, 'relative sizes are clamped');
  const line = Figures.validateFigure({ kind: 'numberline', title: '解集', points: [{ x: -2.83, label: '−2√2', open: true }, 0],
    intervals: [{ from: null, to: -1, open: [false, true] }, { from: 2, to: 1 }] });
  assert.equal(line.points.length, 2);
  assert.deepEqual(line.intervals, [{ from: null, to: -1, open: [false, true] }]);
  const flow = Figures.validateFigure({ kind: 'tree', title: '树状图', nodes: ['开始', '红球', '白球'], edges: [[0, 1, '3/5'], ['开始', '白球', '2/5'], [0, 9]] });
  assert.deepEqual(flow.edges, [{ from: 0, to: 1, label: '3/5' }, { from: 0, to: 2, label: '2/5' }]);
  assert.equal(Figures.validateFigure({ kind: 'bars', title: '频数', labels: ['a', 'b'], values: [1] }), null);
  assert.equal(Figures.validateFigure({ kind: 'svg', title: '自由绘制', svg: '<svg onload="x()">' }), null, 'free SVG is not a figure kind');
});

test('figures: lists are capped, tables are normalised, and the earlier diagram converts', () => {
  const many = Array.from({ length: 6 }, (_, i) => ({ kind: 'bars', title: `图${i}`, labels: ['a'], values: [i] }));
  assert.equal(Figures.validateFigures(many).length, Figures.MAX_FIGURES);
  const table = Figures.validateTable({ step: 4, headers: ['特征值', '特征向量', '长度'],
    rows: [['\\(1\\)', '\\((1,0,1)^{T}\\)', '\\(\\sqrt{2}\\)'], ['\\(0\\)', '\\((0,1,0)^{T}\\)']] });
  assert.equal(table.step, 4);
  assert.deepEqual(table.rows[1], ['\\(0\\)', '\\((0,1,0)^{T}\\)', ''], 'short rows are padded');
  assert.equal(Figures.validateTable({ headers: ['空'], rows: [] }), null);
  const legacy = Figures.fromLegacy({ kind: 'plot', title: '速度随时间的变化', xLabel: 't (s)', yLabel: 'v (m/s)',
    marks: [[3, 0, '3 s 换向']], series: [{ label: '速度 v', points: [[0, 6], [8, -10]] }] });
  assert.equal(legacy.kind, 'plot');
  assert.deepEqual(legacy.points, [{ x: 3, y: 0, label: '3 s 换向' }]);
  assert.match(Figures.figureText(legacy), /^\[图：速度随时间的变化/);
});

test('figures: shared prompt text asks for data, a wide subject scope and board-style steps', () => {
  assert.match(Figures.scopePrompt, /大学/);
  assert.match(Figures.scopePrompt, /拿不准时按学习问题作答/);
  assert.doesNotMatch(Figures.scopePrompt, /只回答中学/);
  assert.match(Figures.stylePrompt, /第N步：这一步做什么/);
  assert.match(Figures.stylePrompt, /不复述题目/);
  assert.match(Figures.prompt, /不写 SVG/);
  for (const kind of ['plot', 'geometry', 'space', 'numberline', 'forces', 'flow', 'bars']) assert.match(Figures.prompt, new RegExp(`- ${kind}`));
  assert.match(Figures.schemaPrompt, /"figures"/);
  assert.match(Figures.schemaPrompt, /"tables"/);
});
