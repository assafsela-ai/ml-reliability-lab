import assert from 'node:assert/strict';
import test from 'node:test';
import { auditManifest } from '../skills/vision-data-audit/scripts/engine.mjs';
import { backgroundSample, exampleManifest, labelScore, leakage, queue } from '../demo/fixture.mjs';

test('adding sibling frames inflates the score on the same test images', () => {
  assert.equal(leakage.leakyGroups.length, 6);
  assert.equal(leakage.groupedGroups.length, 0);
  assert.deepEqual(leakage.leaky.predictions.map(row => row.id), leakage.grouped.predictions.map(row => row.id));
  assert.ok(leakage.leaky.accuracy > leakage.grouped.accuracy);
});

test('swapping only the background flips both fixture predictions', () => {
  for (const object of ['bottle', 'can']) {
    const original = backgroundSample(object, false);
    const swapped = backgroundSample(object, true);
    assert.deepEqual({ ...swapped.scene, background: original.scene.background }, original.scene);
    assert.equal(original.prediction, object);
    assert.notEqual(original.prediction, swapped.prediction);
  }
});

test('review identifies mislabeled examples and improves fixed-set accuracy', () => {
  assert.equal(queue.length, 6);
  const before = labelScore();
  const after = labelScore(new Map(queue.map(row => [row.id, row.suggestedLabel])));
  assert.deepEqual(before.predictions.map(row => row.id), after.predictions.map(row => row.id));
  assert.ok(after.accuracy > before.accuracy);
});

test('the CLI engine finds overlap, swaps, and label signals in fixture data', () => {
  const report = auditManifest(exampleManifest());
  assert.equal(report.overlap.groups.length, 6);
  assert.equal(report.background.flips.length, 2);
  assert.equal(report.labels.candidates.length, 6);
  assert.throws(() => auditManifest({ samples: [{ id: 'bad' }] }), /unique id/);
});

test('exact duplicates can be detected across distinct groups and absent evidence stays unassessed', () => {
  const report = auditManifest({
    samples: [
      { id: 'a', group: 'first', split: 'train', label: 'bottle', hash: 'same' },
      { id: 'b', group: 'second', split: 'validation', label: 'bottle', hash: 'same' }
    ]
  });
  assert.deepEqual(report.overlap.groups, []);
  assert.deepEqual(report.overlap.exactHashes[0].splits, { train: ['a'], validation: ['b'] });
  assert.equal(report.background.flipRate, null);
  assert.equal(report.labels.assessed, 0);
});
