# ORA-cle

Browser viewer for enrichment results (lollipop / dot plots, gene panel, term clustering). No backend: serve the folder over HTTP (for example GitHub Pages) and open `index.html`.

## Input
CSV, TSV or TXT (also `#data=` / `#gist=` in the URL). The format is detected from the header:

| Format | Detected by | Notes |
|---|---|---|
| native | `term_name` + `-log10(padj)` | The layout written by Pro-teus (`term_id`, `p_value`, `term_size`, `query_size`, `intersection_size`, `log2(Fold_Enrichment)`, `group_name`, `intersection`). A column containing "cluster" (rrvgo) is read as precomputed clusters. |
| g:Profiler | `negative_log10_of_adjusted_p_value` | One panel per source. |
| GeneCodis | `relative_enrichment` or `description` + `pval_adj` | |

Raw exports of other tools (detected from their headers):

| Tool | File | Notes |
|---|---|---|
| clusterProfiler | `write.csv(as.data.frame(x))` of an `enrichResult` | `ID, Description, GeneRatio, BgRatio, pvalue, p.adjust, geneID` (`/` separated). `ONTOLOGY` becomes the group. |
| PANTHER | Overrepresentation test result file | Metadata lines are skipped. The `(GO:...)` in the term is split off, ` > 100` is read as 100, under-represented (`-`) terms are dropped. No gene list. |
| STRING | `/api/tsv/enrichment` table | `category` becomes the group. `strength` (if present, `add_scores=1`) gives the fold enrichment. |
| Enrichr | Results table (`Index, Name, P-value, Adjusted p-value, Odds Ratio, Combined score`) or the export / enrichR layout with `Overlap` and `Genes` | Odds ratio is not used as fold enrichment. |
| WebGestalt | Web table (`Gene Set, Description, Size, Expect, Ratio, P Value, FDR`) or WebGestaltR `enrichResult` | Overlap = Ratio x Expect when there is no overlap column. |
| Reactome | Analysis Service pathways CSV / TSV | `Entities found/total/FDR`, genes from `Submitted entities found`. Fold enrichment is not available. |

These exports do not report the size of the submitted list (STRING, Enrichr, WebGestalt, Reactome). It is **estimated as the largest overlap** in the file, so dot sizes in "percentage" mode are relative to the biggest term and the `x / y` in the tooltip is not the real list size.

Rank-based results (GSEA) are not supported.

## Clustering ("Term Clustering" in the sidebar)
All methods use complete-linkage clustering cut at a distance threshold (`1 - similarity`, default 0.7).

| Method | Needs | Use for |
|---|---|---|
| Wang, Resnik, Lin, Rel, Jiang | GO ID in `data/go-dag.json` (IC methods: organism IC file) | GO terms |
| Gene overlap (Jaccard) | a gene list per term | any term: KEGG, Reactome, MSigDB, ... |
| Auto | either | GO terms by Wang, remaining terms with genes by overlap |

Terms a method cannot place go to "Ungrouped". Manual clustering works on any input.

## Tests
```
npm test
```
Uses the built-in Node test runner. Fixtures in `tests/fixtures/` are hand-built from the Pro-teus writer code, not captured from a real run.
