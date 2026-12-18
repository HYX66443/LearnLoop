import { KnowledgeBase } from "../src/knowledge.js";
import { createBaseline } from "./baseline.js";
import { documents, queries, validationQueries, paraphrases } from "./course-cases.js";

export function scoreRetrieval(search, cases) {
  let positives = 0;
  let firstHits = 0;
  let recall = 0;
  let reciprocalRank = 0;
  let evidenceHits = 0;
  let rejected = 0;
  const failures = [];
  for (const { query, evidence } of cases) {
    const expected = Object.keys(evidence);
    const results = search(query).slice(0, 3);
    const returned = results.map(item => item.id);
    if (!expected.length) {
      if (!results.length) rejected++;
      else failures.push({ query, expected, returned, issue: "false_positive" });
      continue;
    }
    positives++;
    const rank = returned.findIndex(id => expected.includes(id)) + 1;
    const found = expected.filter(id => returned.includes(id)).length;
    recall += found / expected.length;
    if (rank > 0) reciprocalRank += 1 / rank;
    if (rank === 1) firstHits++;
    const supported = rank === 1 && results[0].snippet.includes(evidence[returned[0]]);
    if (supported) evidenceHits++;
    if (!supported || found < expected.length) {
      let issue = "partial_recall";
      if (!rank) issue = "miss";
      else if (rank > 1) issue = "ranking";
      else if (!supported) issue = "missing_evidence";
      failures.push({ query, expected, returned, issue });
    }
  }
  const negatives = cases.length - positives;
  const ratio = (sum, count) => count ? Number((sum / count).toFixed(4)) : null;
  return {
    positives, negatives,
    hitAt1: ratio(firstHits, positives),
    recallAt3: ratio(recall, positives),
    mrrAt3: ratio(reciprocalRank, positives),
    evidenceAt1: ratio(evidenceHits, positives),
    rejectionRate: ratio(rejected, negatives),
    failures
  };
}

export function evaluateRetrieval() {
  const knowledge = new KnowledgeBase(documents);
  const baselineSearch = createBaseline(documents);
  const compare = cases => ({
    baseline: scoreRetrieval(baselineSearch, cases),
    current: scoreRetrieval(query => knowledge.search(query, { limit: 3 }), cases)
  });
  const development = compare(queries);
  const validation = compare(validationQueries);
  return {
    documents: documents.length,
    passed: development.current.failures.length === 0,
    development, validation
  };
}

// Strict comparison: an unavailable encoder must not silently become a BM25 score.
export async function evaluateHybrid(encoder) {
  const knowledge = new KnowledgeBase(documents, null, encoder);
  async function compare(cases) {
    const runs = new Map();
    for (const { query } of cases) runs.set(query, await knowledge.compare(query));
    return Object.fromEntries(["bm25", "vector", "hybrid"].map(mode =>
      [mode, scoreRetrieval(query => runs.get(query)[mode], cases)]));
  }
  const development = await compare(queries);
  const validation = await compare(validationQueries);
  const challenge = await compare(paraphrases);
  return {
    documents: documents.length,
    passed: !development.hybrid.failures.length && !validation.hybrid.failures.length,
    development, validation, challenge
  };
}
