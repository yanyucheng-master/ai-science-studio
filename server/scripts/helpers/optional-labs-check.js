// 选择性必修实验共有的检查：登记信息、题目解析、每种条件都能做完、作答前不露结论、零件不重名（2027-01-02）。
import assert from 'node:assert/strict';
import { eachChoice, load, operateOptional, seat, specOf } from './optional-labs.js';

export function checkOptionalLab(id, book) {
  const kit = load(), t = kit.registry[id], spec = specOf(kit, id), seen = new Set();
  let at = [1, 1];
  assert.equal(t.level, 'senior'); assert.ok(t.textbook.every(item => item.edition === '2019 版' && book.test(item.book)));
  eachChoice(t, (p1, p2) => {
    seen.add(at.join()); at = kit.Reading.labs[id].next(...at);
    const parsed = t.parseQuestion(t.question(p1, p2), { gradeLevel: 'senior' }); assert.deepEqual([parsed.ok, parsed.p1, parsed.p2], [true, p1, p2], `${t.question(p1, p2)} ${parsed.message}`);
    const place = seat(kit, id, p1, p2), text = () => { const c = t.content(p1, p2); return JSON.stringify([c.conclusion, c.formulaHtml, c.steps, c.model.formula, c.model.conclusion, c.model.readout]); }, before = text();
    const answer = () => { for (const item of spec.questions(place.c())) place.act(`say-${item.key}`, item.answer); place.act('answer'); };
    answer(); assert.equal(place.s().solved, false, `${id} 没做实验就能作答`); assert.equal(place.s().tries, 0);
    operateOptional[id](kit, place);
    assert.equal(spec.waiting(place.c()), '', `${id} ${p1},${p2} ${place.note()}`); assert.equal(text(), before, `${id} 作答前文字变了`); assert.match(place.c().contextParameters, /不要直接告诉他/);
    const names = [...t.content(p1, p2).visualHtml.matchAll(/data-part="([^"]+)"/g)].map(match => match[1]); assert.equal(names.filter((name, i) => names.indexOf(name) !== i).join(), '', `${id} 零件重名`);
    answer(); assert.equal(place.s().solved, true, `${id} ${p1},${p2} ${JSON.stringify(place.s().feedback)}`); assert.notEqual(text(), before); assert.doesNotMatch(text() + t.content(p1, p2).visualHtml, /undefined|NaN|Infinity|\[object/);
    place.act('redo'); assert.equal(place.s().solved, false);
  });
  assert.equal(seen.size, t.params[0].max * t.params[1].max); assert.deepEqual([...at], [1, 1]);
}
