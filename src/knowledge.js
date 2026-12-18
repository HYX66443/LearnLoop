
const PASSAGE_SIZE = 240;
const OVERLAP = 32;
const K1 = 1.2;
const LENGTH_WEIGHT = 0.75;
const TITLE_WEIGHT = 2;

function tokenize(text, { query = false } = {}) {
  let normalized = text.normalize("NFKC").toLowerCase();
  if (query) {
    normalized = normalized.replace(/为什么|怎么样|怎么|如何|怎样|什么|请问|我觉得|我不知道|可以|应该|的|吗|呢/g, " ").trim();
    if (/^(开始|入手|继续|没思路|不确定|不知道|不会)$/.test(normalized)) return [];
  }
  const tokens = [];
  for (const part of normalized.match(/[\u4e00-\u9fff]+|[a-z0-9_]+/g) ?? []) {
    if (/^[\u4e00-\u9fff]+$/.test(part)) {
      if (!query || (part.length === 1 && !/^[是和与或要用在从能有了不我你它比]$/.test(part))) {
        for (const char of part) tokens.push(char);
      }
      for (let index = 0; index < part.length - 1; index += 1) tokens.push(part.slice(index, index + 2));
    } else {
      tokens.push(part);
    }
  }
  return tokens;
}

function* splitPassages(content) {
  for (const line of content.matchAll(/[^\r\n]+/g)) {
    const paragraph = line[0].trim();
    if (!paragraph) continue;
    const offset = line.index + line[0].indexOf(paragraph);
    let start = 0;
    while (start < paragraph.length) {
      let end = Math.min(start + PASSAGE_SIZE, paragraph.length);
      if (end < paragraph.length) {
        const boundary = paragraph.slice(start, end).lastIndexOf("。");
        if (boundary >= PASSAGE_SIZE / 2) end = start + boundary + 1;
        if (/[\uD800-\uDBFF]/.test(paragraph[end - 1])) end--;
      }
      yield { start: offset + start, end: offset + end, snippet: paragraph.slice(start, end) };
      if (end === paragraph.length) break;
      start = end - OVERLAP;
      if (/[\uDC00-\uDFFF]/.test(paragraph[start])) start--;
    }
  }
}

function validateDocument(input) {
  const { id = `doc-${crypto.randomUUID()}`, title, content, metadata = {} } = input ?? {};
  if (![id, title, content].every(value => typeof value === "string" && value.trim())) {
    throw new Error("document id, title and content must be non-empty strings");
  }
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    throw new Error("metadata must be an object");
  }
  return { id, title, content, metadata };
}

function buildIndex(documents) {
  const postings = new Map();
  const chunks = [];
  let count = 0;
  let totalLength = 0;
  for (const document of documents) {
    const titleTerms = new Set(tokenize(document.title));
    let chunkIndex = 0;
    for (const part of splitPassages(document.content)) {
      const terms = tokenize(part.snippet);
      const chunk = { ...part, document, titleTerms, chunkIndex, length: terms.length };
      chunks.push(chunk);
      chunkIndex++;
      count++;
      totalLength += terms.length;
      const frequency = new Map();
      for (const term of terms) frequency.set(term, (frequency.get(term) ?? 0) + 1);
      for (const term of titleTerms) {
        if (!frequency.has(term)) frequency.set(term, 0);
      }
      for (const [term, occurrences] of frequency) {
        if (!postings.has(term)) postings.set(term, new Map());
        postings.get(term).set(chunk, occurrences);
      }
    }
  }
  return { postings, chunks, count, averageLength: totalLength / count || 1 };
}

function resultLimit(limit) {
  const n = Number(limit);
  return Number.isFinite(n) ? Math.max(1, Math.min(20, n)) : 5;
}

function rankPassages(index, terms) {
  const candidates = new Map();
  for (const term of terms) {
    const matches = index.postings.get(term);
    if (!matches) continue;
    const identifier = /^[a-z][a-z0-9_]{2,}$/.test(term);
    const idf = Math.log1p((index.count - matches.size + 0.5) / (matches.size + 0.5));
    for (const [chunk, frequency] of matches) {
      const candidate = candidates.get(chunk) ?? { rank: 0, hits: 0, namedTerm: false };
      const lengthFactor = 1 - LENGTH_WEIGHT + LENGTH_WEIGHT * chunk.length / index.averageLength;
      const bodyScore = frequency * (K1 + 1) / (frequency + K1 * lengthFactor);
      const inTitle = chunk.titleTerms.has(term);
      const titleScore = inTitle ? TITLE_WEIGHT * (identifier ? 2 : 1) : 0;
      candidate.rank += idf * (bodyScore + titleScore);
      candidate.hits++;
      if (identifier) candidate.namedTerm = true;
      candidates.set(chunk, candidate);
    }
  }
  const best = new Map();
  for (const [chunk, candidate] of candidates) {
    const { document, snippet, chunkIndex, start, end } = chunk;
    const coverage = candidate.hits / terms.length;
    // A shared two-character fragment alone is weak evidence for a longer query.
    if (!candidate.namedTerm && terms.length > 1 && (candidate.hits < 2 || coverage < 0.18)) continue;
    if (best.get(document.id)?.rankScore >= candidate.rank) continue;
    best.set(document.id, {
      id: document.id, title: document.title, metadata: document.metadata,
      score: Number(coverage.toFixed(4)), rankScore: candidate.rank,
      snippet, chunkIndex, start, end
    });
  }
  return [...best.values()].sort((a, b) => b.rankScore - a.rankScore || a.id.localeCompare(b.id));
}

export class KnowledgeBase {
  #index;

  constructor(documents = [], store = null, encoder = null) {
    this.encoder = encoder;
    this.store = store;
    this.documents = new Map();
    for (const document of store?.readDocuments() ?? []) {
      this.documents.set(document.id, document);
    }
    if (documents.length) this.addDocuments(documents);
  }

  addDocument(document) {
    return this.addDocuments([document])[0];
  }

  addDocuments(inputs) {
    if (!Array.isArray(inputs) || !inputs.length) throw new Error("documents must be a non-empty array");
    const documents = inputs.map(validateDocument);
    if (new Set(documents.map(document => document.id)).size !== documents.length) {
      throw new Error("document ids must be unique within a batch");
    }
    // Publish the new index entries only after the entire transaction commits.
    this.store?.saveDocuments(documents);
    for (const document of documents) this.documents.set(document.id, document);
    this.#index = undefined;
    return documents.map(document => ({ ...document }));
  }

  search(query, { limit = 5 } = {}) {
    if (!query?.trim()) return [];
    const queryTokens = [...new Set(tokenize(query, { query: true }))];
    if (!queryTokens.length) return [];
    this.#index ??= buildIndex(this.documents.values());
    return rankPassages(this.#index, queryTokens).slice(0, resultLimit(limit));
  }

  async compare(query, { limit = 3 } = {}) {
    if (!this.encoder) throw new Error("embedding encoder not configured");
    if (!query?.trim() || !this.count()) return { bm25: [], vector: [], hybrid: [] };
    const terms = [...new Set(tokenize(query, { query: true }))];
    const { hybridSearch } = await import("./hybrid.js");
    const index = this.#index ??= buildIndex(this.documents.values());
    return hybridSearch(index, this.encoder, query, terms, rankPassages(index, terms), resultLimit(limit));
  }

  count() {
    return this.documents.size;
  }
}
