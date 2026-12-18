const ENDPOINT = "http://127.0.0.1:8082/v1/embeddings";
export const EMBEDDING_MODEL = "bge-small-zh-v1.5";

function normalize(values) {
  if (!Array.isArray(values) || !values.length || !values.every(Number.isFinite)) {
    throw new Error("invalid embedding");
  }
  const length = Math.sqrt(values.reduce((sum, n) => sum + n * n, 0));
  if (!length || !Number.isFinite(length)) throw new Error("invalid embedding norm");
  return Float32Array.from(values, value => value / length);
}

export function localEncoder(request = fetch) {
  return async (texts, signal) => {
    const vectors = [];
    for (let start = 0; start < texts.length; start += 8) {
      const input = texts.slice(start, start + 8);
      const response = await request(ENDPOINT, {
        method: "POST", signal, redirect: "error",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ input, model: EMBEDDING_MODEL, encoding_format: "float" })
      });
      if (!response.ok) throw new Error("embedding service unavailable");
      const { data } = await response.json();
      if (!Array.isArray(data) || data.length !== input.length) throw new Error("incomplete embeddings");
      data.sort((a, b) => a.index - b.index);
      for (const [i, item] of data.entries()) {
        if (item.index !== i) throw new Error("invalid embedding index");
        const normalized = normalize(item.embedding);
        if (vectors.length && normalized.length !== vectors[0].length) {
          throw new Error("embedding dimension changed within batch");
        }
        vectors.push(normalized);
      }
    }
    return vectors;
  };
}

export function similarity(left, right) {
  if (left.length !== right.length) throw new Error("embedding dimension changed");
  let dot = 0;
  for (let i = 0; i < left.length; i++) dot += left[i] * right[i];
  return Math.max(-1, Math.min(1, dot));
}
