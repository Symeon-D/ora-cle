import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseFileText } from '../js/io/parse.js';
import { computeClusters } from '../js/clustering/plan.js';
import { computeJaccardMatrix, jaccard } from '../js/clustering/overlap/jaccard.js';
import { computeSimilarityMatrix } from '../js/clustering/semantic/matrix.js';
import { hierarchicalCluster } from '../js/clustering/semantic/linkage.js';

const dag = JSON.parse(fs.readFileSync(new URL('../data/go-dag.json', import.meta.url), 'utf8'));
const ic = JSON.parse(fs.readFileSync(new URL('../data/ic/mm.json', import.meta.url), 'utf8'));
const fx = n => fs.readFileSync(new URL('./fixtures/' + n, import.meta.url), 'utf8');
const base = JSON.parse(fx('baseline-go.json'));

// Same partition, ignoring cluster numbering
const partition = a => { const m = new Map(); a.forEach((c, i) => m.set(c, [...(m.get(c) || []), i])); return JSON.stringify([...m.values()]); };
const rowsFor = ids => ids.map(id => ({ term_id: id, term_name: id, '-log10(padj)': 1, genes: [] }));

test('baseline: semantic clustering is unchanged (Wang 0.7 / 0.5, Lin 0.7)', () => {
  const w = computeSimilarityMatrix(base.ids, dag, {}, 'Wang');
  assert.deepEqual(hierarchicalCluster(w, 0.7), base.wang07);
  assert.deepEqual(hierarchicalCluster(w, 0.5), base.wang05);
  const l = computeSimilarityMatrix(base.linIds, dag, ic, 'Lin');
  assert.deepEqual(hierarchicalCluster(l, 0.7), base.lin07);
});

test('computeClusters(Wang) reproduces the baseline partition', () => {
  const rows = rowsFor(base.ids);
  const r = computeClusters(rows, { method: 'Wang', threshold: 0.7, dag, ic: null });
  const assign = rows.map(d => r.clusters.findIndex(c => c.rows.includes(d)));
  assert.equal(partition(assign), partition(base.wang07));
  assert.equal(r.ungrouped.length, 0);
});

test('computeClusters(Lin) puts terms without IC in ungrouped and needs IC', () => {
  const rows = [...rowsFor(base.linIds), { term_id: 'GO:0000000', term_name: 'x', genes: [] }];
  const r = computeClusters(rows, { method: 'Lin', threshold: 0.7, dag, ic });
  assert.equal(r.ungrouped.length, 1);
  assert.equal(partition(base.linIds.map((_, i) => r.clusters.findIndex(c => c.rows.includes(rows[i])))), partition(base.lin07));
});

test('Wang errors with fewer than 2 GO terms (message as before)', () => {
  const r = computeClusters([{ term_id: 'mmu00010', genes: ['a'] }], { method: 'Wang', threshold: 0.7, dag, ic: null });
  assert.match(r.error, /Need ≥2 terms with GO IDs in DAG! Found 0/);
});

test('jaccard', () => {
  assert.equal(jaccard(new Set(['a', 'b']), new Set(['b', 'c'])), 1 / 3);
  assert.equal(jaccard(new Set(), new Set(['a'])), 0);
  const m = computeJaccardMatrix([['a', 'b'], ['a', 'b'], ['z']]);
  assert.equal(m[0][1], 1); assert.equal(m[0][2], 0); assert.equal(m[2][2], 1);
});

test('pro-teus ORA table parses as native, NA becomes 0, genes split', () => {
  const r = parseFileText(fx('proteus-ora.csv'));
  assert.equal(r.fmt, 'native');
  assert.equal(r.data.length, 7);
  assert.deepEqual(r.data[0].genes, ['A', 'B', 'C', 'D']);
  assert.equal(r.data[6]['log2(Fold_Enrichment)'], 0);
  assert.deepEqual(r.data[6].genes, []);
});

test('rrvgo column is read as cluster', () => {
  const r = parseFileText(fx('proteus-rrvgo.csv'));
  assert.equal(r.hasCluster, true);
  assert.deepEqual(r.data.map(d => d._rrvgoCluster), ['1', '1', 'Ungrouped']);
});

test('Overlap clusters KEGG terms by shared genes; gene-less term is ungrouped', () => {
  const rows = parseFileText(fx('proteus-ora.csv')).data;
  const r = computeClusters(rows, { method: 'Overlap', threshold: 0.7, dag, ic: null });
  const names = r.clusters.map(c => c.rows.map(d => d.term_name).sort());
  // Glycolysis/TCA share P1-P3 (Jaccard 3/5 = 0.6 -> distance 0.4 <= 0.7); axon terms share A-C (0.6)
  assert.ok(names.some(n => n.join() === ['Citrate cycle (TCA cycle)', 'Glycolysis / Gluconeogenesis'].join()));
  assert.ok(names.some(n => n.join() === ['axon guidance', 'neuron projection guidance'].join()));
  assert.deepEqual(r.ungrouped.map(d => d.term_name), ['Gene-less pathway']);
});

test('Auto: GO terms by Wang, other terms with genes by overlap', () => {
  const rows = parseFileText(fx('proteus-ora.csv')).data;
  const r = computeClusters(rows, { method: 'Auto', threshold: 0.7, dag, ic: null });
  assert.equal(r.counts.semantic, 3);
  assert.equal(r.counts.overlap, 3);
  const kegg = r.clusters.filter(c => c.kind === 'overlap').map(c => c.rows.map(d => d.term_id).sort());
  assert.ok(kegg.some(k => k.join() === 'mmu00010,mmu00020'));
  assert.deepEqual(r.ungrouped.map(d => d.term_id), ['mmu99999']);
});

test('Auto with no GO terms in the DAG falls back to overlap only', () => {
  const rows = parseFileText(fx('proteus-ora.csv')).data.filter(d => d.term_id.startsWith('mmu'));
  const r = computeClusters(rows, { method: 'Auto', threshold: 0.7, dag: null, ic: null });
  assert.equal(r.counts.semantic, 0);
  assert.equal(r.counts.overlap, 3);
});

test('CSV with a tab inside a quoted term name is still read as CSV', () => {
  const t = 'term_name,-log10(padj),term_size,intersection_size,query_size\n"a\tb",3,10,2,50\n';
  const r = parseFileText(t);
  assert.equal(r.fmt, 'native');
  assert.equal(r.data[0].term_name, 'a\tb');
});
