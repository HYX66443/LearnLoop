import { similarity } from "./embeddings.js";

// Each successful import replaces the index, including its in-flight vector cache.
function passageVectors(index, encode) {
  if (!index.vectors) {
    const texts = index.chunks.map(({ document, snippet }) => document.title.slice(0, 100) + "\n" + snippet);
    index.vectors = encode(texts, AbortSignal.timeout(5000)).catch(error => {
      delete index.vectors;
      throw error;
    });
  }
  return index.vectors;
}

function rankVectors(index, vectors, queryVector, terms) {
  const best = new Map();
  for (const [i, chunk] of index.chunks.entries()) {
    const { document, snippet, start, end, chunkIndex } = chunk;
    const cosine = similarity(queryVector, vectors[i]);
    if (best.get(document.id)?.cosine >= cosine) continue;
    const matches = terms.filter(term => index.postings.get(term)?.has(chunk)).length;
    best.set(document.id, {
      id: document.id, title: document.title, metadata: document.metadata, snippet, start, end, chunkIndex,
      cosine, rankScore: cosine, score: terms.length ? Number((matches / terms.length).toFixed(4)) : 0
    });
  }
  return [...best.values()].sort((a, b) => b.cosine - a.cosine || a.id.localeCompare(b.id));
}

// Weighted reciprocal rank fusion at passage level. A title match in another
// paragraph must not be counted as corroborating the selected evidence.
function fuse(bm25, vector, limit) {
  const candidates = new Map();
  function add(hits, weight, channel) {
    for (const [i, hit] of hits.slice(0, 20).entries()) {
      const key = JSON.stringify([hit.id, hit.chunkIndex]);
      const candidate = candidates.get(key) ?? { ...hit, rankScore: 0, channel };
      if (candidate.channel !== channel) candidate.channel = "both";
      candidate.rankScore += weight / (2 + i);
      if (channel === "vector") candidate.cosine = hit.cosine;
      candidates.set(key, candidate);
    }
  }
  add(bm25, 1.5, "bm25");
  add(vector, 1, "vector");
  const sorted = [...candidates.values()].sort((a, b) => b.rankScore - a.rankScore);
  const best = new Map();
  for (const hit of sorted) if (!best.has(hit.id)) best.set(hit.id, hit);
  return [...best.values()].slice(0, limit);
}

export async function hybridSearch(index, encode, query, terms, bm25, limit) {
  const [vectors, [queryVector]] = await Promise.all([
    passageVectors(index, encode),
    encode([query.trim().slice(0, 400)], AbortSignal.timeout(2000))
  ]);
  if (vectors.length !== index.chunks.length || vectors[0]?.length !== queryVector.length) {
    // A restarted encoder may be using a different model. Rebuild on the next turn.
    delete index.vectors;
    throw new Error("embedding dimension or count changed");
  }
  const ranked = rankVectors(index, vectors, queryVector, terms);
  const vector = ranked.filter(hit => hit.cosine >= 0.60);
  // A repeated term confined to one passage can rescue a weak lexical match.
  // Generic terms shared across lectures do not receive this exception.
  const anchors = new Set();
  for (const term of terms) {
    const postings = index.postings.get(term);
    if (term.length < 2 || postings?.size !== 1) continue;
    const [[chunk, frequency]] = postings;
    if (frequency >= 2) anchors.add(chunk);
  }
  const unknownIdentifier = terms.some(t => /^[a-z][a-z0-9_]{2,}$/.test(t) && !index.postings.has(t));
  const accepted = unknownIdentifier ? [] : ranked.filter((hit, i) =>
    hit.cosine >= 0.68 || (i === 0 && hit.cosine >= 0.52 &&
      [...anchors].some(c => c.document.id === hit.id && c.chunkIndex === hit.chunkIndex)));
  return {
    bm25: bm25.slice(0, limit),
    vector: vector.slice(0, limit),
    hybrid: fuse(bm25, accepted, limit)
  };
}
