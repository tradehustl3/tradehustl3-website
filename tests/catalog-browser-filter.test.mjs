import test from 'node:test';
import assert from 'node:assert/strict';
import { filterCatalog, gradeLabel } from '../app/tools/catalog-browser-model.ts';
const tool = {
  id: 'shared-tool', name: 'Multi-bit screwdriver', brand: 'Brand', model: '32500',
  purpose: 'Drive fasteners', whoFor: 'Students', features: [], href: 'https://example.com',
  placements: [{ trade: 'hvac', tier: 'enter' }, { trade: 'electrical', tier: 'earn' }],
};
const filters = { query: '', trade: '', stage: '', grade: '' };
test('trade and stage must match the same placement, not different assignments', () => {
  assert.equal(filterCatalog([tool], { ...filters, trade: 'hvac', stage: 'earn' }).length, 0);
  assert.equal(filterCatalog([tool], { ...filters, trade: 'electrical', stage: 'earn' }).length, 1);
});
test('grades are independent of placement stage and unknown grades stay unknown', () => {
  assert.equal(gradeLabel(), 'Grade under review');
  assert.equal(filterCatalog([tool], { ...filters, grade: 'g1' }).length, 0);
  assert.equal(filterCatalog([tool], { ...filters, grade: 'pending' }).length, 1);
  assert.equal(filterCatalog([{ ...tool, grade: 'g3' }], { ...filters, stage: 'enter', grade: 'g3' }).length, 1);
});
test('search handles trimmed model and task queries', () => {
  assert.equal(filterCatalog([tool], { ...filters, query: '  32500 ' }).length, 1);
  assert.equal(filterCatalog([tool], { ...filters, query: 'FASTENERS' }).length, 1);
  assert.equal(filterCatalog([tool], { ...filters, query: 'unmatched' }).length, 0);
});
