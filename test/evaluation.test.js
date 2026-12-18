import test from "node:test";
import assert from "node:assert/strict";
import { runEvaluation } from "../src/evaluation.js";
import { documents, queries, validationQueries, paraphrases } from "../eval/course-cases.js";
import { scoreRetrieval } from "../eval/retrieval.js";
import { renderReport } from "../eval/report.js";

test("offline evaluation scenarios pass", async () => {
  const report = await runEvaluation();
  assert.equal(report.failed, 0);
  assert.equal(report.passed, report.total);
  assert.deepEqual(report.retrieval.development.current.failures, []);
  assert.equal(report.retrieval.passed, true);
  assert.equal(report.retrieval.validation.current.positives, 12);
  assert.equal(report.retrieval.validation.current.negatives, 4);
});

test("demo shows live comparisons on fixed notes and escapes the query", async () => {
  const report = await runEvaluation();
  const html = renderReport(report, "LRU 用什么数据结构实现");
  assert.match(html, /验证集 · 16 题/);
  assert.match(html, /LRU 淘汰最近最少使用的页面/);
  assert.match(html, /片段 2/);
  const unrelated = renderReport(report, "如何更新显卡驱动");
  assert.match(unrelated, /应返回空结果/);
  assert.match(unrelated, /未匹配到资料/);
  const literal = renderReport(report, '"><tag>');
  assert.ok(literal.includes("&quot;&gt;&lt;tag&gt;"));
  assert.ok(!literal.includes("<tag>"));
});

test("each assessment query is unique and its evidence is present in the corpus", () => {
  const corpus = new Map(documents.map(doc => [doc.id, doc.content]));
  assert.equal(corpus.size, documents.length);
  const all = [...queries, ...validationQueries, ...paraphrases];
  assert.equal(new Set(all.map(item => item.query)).size, all.length);
  for (const { query, evidence } of all) {
    for (const [id, phrase] of Object.entries(evidence)) {
      assert.ok(phrase && corpus.get(id)?.includes(phrase), query);
    }
  }
});

test("top-three metrics distinguish missing evidence, partial recall, bad ranks and false hits", () => {
  const rows = [
    ["a", "a"], ["x", "b"], ["x", "y", "z", "a"], ["b"], ["x"], []
  ];
  const labels = [{ a: "a", b: "b" }, { b: "b" }, { a: "a" }, { b: "other" }, {}, {}];
  const report = scoreRetrieval(
    query => rows[query].map(id => ({ id, snippet: id })),
    labels.map((evidence, query) => ({ query, evidence }))
  );
  assert.equal(report.hitAt1, 0.5);
  assert.equal(report.recallAt3, 0.625);
  assert.equal(report.mrrAt3, 0.625);
  assert.equal(report.evidenceAt1, 0.25);
  assert.equal(report.rejectionRate, 0.5);
  assert.deepEqual(report.failures.map(item => item.issue),
    ["partial_recall", "ranking", "miss", "missing_evidence", "false_positive"]);
  const empty = scoreRetrieval(() => [], []);
  assert.equal(empty.hitAt1, null);
  assert.equal(empty.rejectionRate, null);
});
