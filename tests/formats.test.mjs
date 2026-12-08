import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseFileText } from '../js/io/parse.js';
import { computeClusters } from '../js/clustering/plan.js';

// Headers below are the documented / user-supplied raw export headers of each tool.
// Data rows are hand-made (PANTHER rows are copied from real PANTHER result files).
const T = rows => rows.map(r => r.join('\t')).join('\n');
const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('clusterProfiler write.csv (row-name column, ONTOLOGY, "/" separated genes)', () => {
  const csv = [
    '"","ONTOLOGY","ID","Description","GeneRatio","BgRatio","pvalue","p.adjust","qvalue","geneID","Count"',
    '"GO:0007411","BP","GO:0007411","axon guidance","10/85","188/9000",1e-6,3e-5,2e-5,"A/B/C",10',
    '"GO:0003674","MF","GO:0003674","some function","5/85","50/9000",1e-3,0,1e-2,"D/E",5'
  ].join('\n');
  const r = parseFileText(csv);
  assert.equal(r.fmt, 'clusterprofiler');
  const d = r.data[0];
  assert.equal(d.term_id, 'GO:0007411');
  assert.equal(d.intersection_size, 10); assert.equal(d.query_size, 85);
  assert.equal(d.term_size, 188);
  close(d['-log10(padj)'], -Math.log10(3e-5));
  close(d['log2(Fold_Enrichment)'], Math.log2((10 / 85) / (188 / 9000)));
  assert.deepEqual(d.genes, ['A', 'B', 'C']);
  assert.equal(d.group_name, 'BP');
  assert.equal(r.data[1]['-log10(padj)'], 300);          // p.adjust 0 is capped, not Infinity
  assert.equal(r.data[1].group_name, 'MF');
});

test('clusterProfiler without ONTOLOGY column', () => {
  const csv = 'ID,Description,GeneRatio,BgRatio,pvalue,p.adjust,qvalue,geneID,Count\nhsa04110,Cell cycle,5/50,100/8000,1e-4,1e-3,1e-3,CDK1/CCNB1,5';
  const r = parseFileText(csv);
  assert.equal(r.fmt, 'clusterprofiler'); assert.equal(r.data[0].group_name, 'All');
});

const PANTHER = T([
  [], [],
  ['Analysis Type:', 'PANTHER Overrepresentation Test (Released 20240226)'],
  ['Annotation Version and Release Date:', 'GO Ontology database Released 2024-01-17'],
  ['Analyzed List:', 'upload_1 (Homo sapiens)'],
  ['Reference List:', 'Homo sapiens (all genes in database)'],
  ['Test Type:', 'FISHER'],
  ['Correction:', 'FDR'],
  [],
  ['GO biological process complete', 'Homo sapiens - REFLIST (20592)', 'upload_1 (36)', 'upload_1 (expected)', 'upload_1 (over/under)', 'upload_1 (fold Enrichment)', 'upload_1 (raw P-value)', 'upload_1 (FDR)'],
  ['sucrose biosynthetic process (GO:0005986)', '2', '2', '.00', '+', ' > 100', '2.97E-06', '4.08E-04'],
  ['fructose 2,6-bisphosphate metabolic process (GO:0006003)', '5', '5', '.01', '+', ' > 100', '1.22E-14', '2.48E-12'],
  ['some depleted process (GO:0000001)', '900', '1', '1.5', '-', ' < 0.01', '1.0E-02', '2.0E-02'],
  ['Unclassified (UNCLASSIFIED)', '100', '3', '0.2', '+', '1.5', 'NA', 'NA']
]);

test('PANTHER file: metadata skipped, ID split, > 100 capped, under-represented and NA rows dropped', () => {
  const r = parseFileText(PANTHER);
  assert.equal(r.fmt, 'panther');
  assert.equal(r.data.length, 2);
  const d = r.data[0];
  assert.equal(d.term_name, 'sucrose biosynthetic process'); assert.equal(d.term_id, 'GO:0005986');
  assert.equal(d.term_size, 2); assert.equal(d.intersection_size, 2); assert.equal(d.query_size, 36);
  close(d['log2(Fold_Enrichment)'], Math.log2(100));
  close(d['-log10(padj)'], -Math.log10(4.08e-4));
  assert.equal(r.data[1].term_name, 'fructose 2,6-bisphosphate metabolic process');
  assert.deepEqual(d.genes, []);
});

test('PANTHER terms are clustered by Wang through Auto, without genes', async () => {
  const dag = JSON.parse(fs.readFileSync(new URL('../data/go-dag.json', import.meta.url), 'utf8'));
  const rows = parseFileText(PANTHER).data;
  const r = computeClusters(rows, { method: 'Auto', threshold: 0.7, dag, ic: null });
  assert.equal(r.counts.semantic + r.ungrouped.length, 2);
});

test('STRING API tsv/enrichment', () => {
  const t = T([
    ['category', 'term', 'number_of_genes', 'number_of_genes_in_background', 'ncbiTaxonId', 'inputGenes', 'preferredNames', 'p_value', 'fdr', 'description', 'strength'],
    ['Process', 'GO:0006950', '12', '1500', '9606', 'ENSP1,ENSP2', 'TP53,MDM2,ATM', '1e-8', '2e-6', 'response to stress', '1.2'],
    ['KEGG', 'hsa04110', '6', '120', '9606', 'ENSP3', 'CDK1,CCNB1', '1e-4', '3e-3', 'Cell cycle', '0.8']
  ]);
  const r = parseFileText(t);
  assert.equal(r.fmt, 'string');
  const d = r.data[0];
  assert.equal(d.term_id, 'GO:0006950'); assert.equal(d.term_name, 'response to stress');
  assert.equal(d.group_name, 'Process'); assert.equal(d.intersection_size, 12); assert.equal(d.term_size, 1500);
  assert.deepEqual(d.genes, ['TP53', 'MDM2', 'ATM']);
  close(d['log2(Fold_Enrichment)'], 1.2 * Math.log2(10));
  assert.equal(d.query_size, 12);                         // estimated: largest overlap
  assert.equal(d._querySizeEstimated, true);
  assert.equal(r.data[1].group_name, 'KEGG');
});

test('Enrichr web table (Index, Name, P-value, Adjusted p-value, Odds Ratio, Combined score)', () => {
  const t = T([
    ['Index', 'Name', 'P-value', 'Adjusted p-value', 'Odds Ratio', 'Combined score'],
    ['1', 'axon guidance (GO:0007411)', '1e-6', '3e-4', '12.5', '150.2'],
    ['2', 'Cell cycle', '1e-3', '4e-2', '3.1', '20.0']
  ]);
  const r = parseFileText(t);
  assert.equal(r.fmt, 'enrichr');
  assert.equal(r.data[0].term_name, 'axon guidance'); assert.equal(r.data[0].term_id, 'GO:0007411');
  assert.equal(r.data[1].term_id, '');
  close(r.data[0]['-log10(padj)'], -Math.log10(3e-4));
  assert.ok(r.data[0].query_size >= 1);
});

test('Enrichr export with Overlap and Genes (enrichR package layout)', () => {
  const t = T([
    ['Term', 'Overlap', 'P.value', 'Adjusted.P.value', 'Old.P.value', 'Old.Adjusted.P.value', 'Odds.Ratio', 'Combined.Score', 'Genes'],
    ['axon guidance (GO:0007411)', '10/188', '1e-6', '3e-4', '0', '0', '12.5', '150.2', 'A;B;C']
  ]);
  const r = parseFileText(t);
  assert.equal(r.fmt, 'enrichr');
  assert.equal(r.data[0].intersection_size, 10); assert.equal(r.data[0].term_size, 188);
  assert.deepEqual(r.data[0].genes, ['A', 'B', 'C']);
});

test('WebGestalt web table (Gene Set, Description, Size, Expect, Ratio, P Value, FDR)', () => {
  const t = T([
    ['Gene Set', 'Description', 'Size', 'Expect', 'Ratio', 'P Value', 'FDR'],
    ['GO:0007411', 'axon guidance', '188', '2.0', '5.0', '1e-6', '3e-4']
  ]);
  const r = parseFileText(t);
  assert.equal(r.fmt, 'webgestalt');
  const d = r.data[0];
  assert.equal(d.term_id, 'GO:0007411'); assert.equal(d.term_size, 188);
  assert.equal(d.intersection_size, 10);                  // Ratio x Expect
  close(d['log2(Fold_Enrichment)'], Math.log2(5));
  close(d['-log10(padj)'], -Math.log10(3e-4));
});

test('WebGestaltR file (geneSet ... userId)', () => {
  const t = T([
    ['geneSet', 'description', 'link', 'size', 'overlap', 'expect', 'enrichmentRatio', 'pValue', 'FDR', 'overlapId', 'userId'],
    ['hsa04110', 'Cell cycle', 'http://x', '124', '8', '1.1', '7.3', '1e-5', '1e-3', '1;2;3', 'CDK1;CCNB1']
  ]);
  const r = parseFileText(t);
  assert.equal(r.fmt, 'webgestalt');
  assert.equal(r.data[0].intersection_size, 8);
  assert.deepEqual(r.data[0].genes, ['CDK1', 'CCNB1']);
});

const REACTOME_HEAD = ['Pathway identifier', 'Pathway name', '#Entities found', '#Entities total', 'Entities ratio', 'Entities pValue', 'Entities FDR', '#Reactions found', '#Reactions total', 'Reactions ratio', 'Species identifier', 'Species name', 'Submitted entities found', 'Mapped entities', 'Found reaction identifiers'];

test('Reactome pathways table (tab separated header as supplied)', () => {
  const t = T([REACTOME_HEAD,
    ['R-HSA-69278', 'Cell Cycle, Mitotic', '30', '500', '0.03', '1e-8', '2e-6', '10', '200', '0.02', '9606', 'Homo sapiens', 'CDK1;CCNB1;PLK1', 'P06493;P14635', 'R-HSA-1']]);
  const r = parseFileText(t);
  assert.equal(r.fmt, 'reactome');
  const d = r.data[0];
  assert.equal(d.term_id, 'R-HSA-69278'); assert.equal(d.term_name, 'Cell Cycle, Mitotic');
  assert.equal(d.intersection_size, 30); assert.equal(d.term_size, 500);
  assert.deepEqual(d.genes, ['CDK1', 'CCNB1', 'PLK1']);
  close(d['-log10(padj)'], -Math.log10(2e-6));
});

test('Reactome pathways table as quoted CSV', () => {
  const q = a => a.map(x => '"' + x + '"').join(',');
  const csv = q(REACTOME_HEAD) + '\n' + q(['R-HSA-69278', 'Cell Cycle, Mitotic', '30', '500', '0.03', '1e-8', '2e-6', '10', '200', '0.02', '9606', 'Homo sapiens', 'CDK1;CCNB1', 'P06493', 'R-HSA-1']);
  const r = parseFileText(csv);
  assert.equal(r.fmt, 'reactome');
  assert.equal(r.data[0].term_name, 'Cell Cycle, Mitotic');
  assert.deepEqual(r.data[0].genes, ['CDK1', 'CCNB1']);
});

test('GSEA output is still rejected', () => {
  const r = parseFileText('pathway,pval,padj,log2err,ES,NES,size,leadingEdge\nX,0.1,0.2,0.3,0.4,1.5,10,A;B');
  assert.equal(r.fmt, 'unknown');
});
