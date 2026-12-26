/* Logic checks: parser, contour tracer, and the approval rule. Run with: npm test */
import assert from 'node:assert/strict';
import { parseIntent } from '../src/assistant/intent';
import { traceContours } from '../src/scene/tracer';
import { UNITS } from '../src/data/seed';
import * as store from '../src/state/store';

const units = Object.keys(UNITS);
let passed = 0;
const check = (name: string, fn: () => void): void => {
  fn();
  passed++;
  console.log(`  ok  ${name}`);
};

console.log('Intent parser');
check('unit question', () =>
  assert.deepEqual(parseIntent('Show students with missing marks in BIT 201', units), { kind: 'unit', unit: 'BIT 201' }));
check('reg question', () =>
  assert.deepEqual(parseIntent('Check reg number MSU/BIT/21/001, which units are missing?', units), { kind: 'student', reg: 'MSU/BIT/21/001' }));
check('write becomes a proposal, not a write', () =>
  assert.deepEqual(parseIntent('Enter 18 as CAT for MSU/BIT/21/004 in BIT 204', units), {
    kind: 'propose', reg: 'MSU/BIT/21/004', unit: 'BIT 204', field: 'cat', value: 18,
  }));
check('write without unit asks for it', () =>
  assert.equal(parseIntent('Enter 18 for MSU/BIT/21/004', units).kind, 'error'));
check('report question', () =>
  assert.deepEqual(parseIntent('Generate a missing marks report for this semester', units), { kind: 'report' }));
check('unknown unit is refused', () =>
  assert.equal(parseIntent('missing marks in XYZ 999', units).kind, 'error'));
check('small talk gets help', () => assert.equal(parseIntent('hello there', units).kind, 'help'));

console.log('Contour tracer');
check('circle traces to one closed loop near radius 10', () => {
  const loops = traceContours((x, y) => Math.hypot(x, y) - 10, -14, -14, 14, 14, 0.5);
  assert.equal(loops.length, 1);
  for (const [x, y] of loops[0]) assert.ok(Math.abs(Math.hypot(x, y) - 10) < 0.4, 'point off the circle');
});

console.log('Approval rule');
check('a proposal does not change the mark until approved', () => {
  store.resetDemo();
  const s = store.findStudent('MSU/BIT/21/004')!;
  const old = s.marks['BIT 204'].cat;
  const r = store.proposeChange({
    reg: 'MSU/BIT/21/004', unit: 'BIT 204', field: 'cat', value: 18, reason: 'test', requestedBy: 'Assistant',
  });
  assert.ok(r.ok);
  assert.equal(s.marks['BIT 204'].cat, old, 'mark changed before approval');
  assert.equal(store.decide(r.value.id, 'approve'), 'approved');
  assert.equal(s.marks['BIT 204'].cat, 18);
});
check('rejected change never writes', () => {
  store.resetDemo();
  const s = store.findStudent('MSU/BIT/21/007')!;
  const old = s.marks['BIT 201'].exam;
  const r = store.proposeChange({
    reg: 'MSU/BIT/21/007', unit: 'BIT 201', field: 'exam', value: 60, reason: 'test', requestedBy: 'Assistant',
  });
  assert.ok(r.ok);
  assert.equal(store.decide(r.value.id, 'reject'), 'rejected');
  assert.equal(s.marks['BIT 201'].exam, old);
});
check('approval is blocked if the mark changed after the request', () => {
  store.resetDemo();
  const s = store.findStudent('MSU/BIT/21/007')!;
  const r = store.proposeChange({
    reg: 'MSU/BIT/21/007', unit: 'BIT 201', field: 'exam', value: 60, reason: 'test', requestedBy: 'Assistant',
  });
  assert.ok(r.ok);
  s.marks['BIT 201'].exam = 33; // someone else changed it
  assert.equal(store.decide(r.value.id, 'approve'), 'blocked');
  assert.equal(s.marks['BIT 201'].exam, 33);
});
check('out-of-range and unenrolled proposals are refused', () => {
  const bad = store.proposeChange({ reg: 'MSU/BIT/21/004', unit: 'BIT 204', field: 'cat', value: 31, reason: '', requestedBy: 'x' });
  assert.equal(bad.ok, false);
  const notEnrolled = store.proposeChange({ reg: 'MSU/BIT/21/004', unit: 'BCM 210', field: 'cat', value: 10, reason: '', requestedBy: 'x' });
  assert.equal(notEnrolled.ok, false);
});

console.log(`\n${passed} checks passed`);
