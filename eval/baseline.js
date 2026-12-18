// Frozen reference: original whole-document token coverage and first 240 characters
// of the best paragraph. Keep independent of production tokenization and indexing.
function terms(text) {
  const tokens = new Set();
  for (const word of text.toLowerCase().match(/[\u4e00-\u9fff]+|[a-z0-9_]+/g) ?? []) {
    if (word.length > 1 && /^[\u4e00-\u9fff]/.test(word)) {
      for (let i = 1; i < word.length; i++) tokens.add(word.slice(i - 1, i + 1));
    } else {
      tokens.add(word);
    }
  }
  return tokens;
}

export function createBaseline(documents) {
  const index = documents.map(doc => ({ ...doc, terms: terms(doc.title + " " + doc.content) }));
  return query => {
    const tokens = [...terms(query)];
    return index.map(doc => {
      const matches = tokens.filter(term => doc.terms.has(term)).length;
      const paragraphs = doc.content.split(/\n+/).map(p => p.trim()).filter(Boolean);
      const strength = p => tokens.filter(term => p.toLowerCase().includes(term)).length;
      const snippet = paragraphs.sort((a, b) => strength(b) - strength(a))[0].slice(0, 240);
      return { id: doc.id, title: doc.title, matches, snippet };
    }).filter(item => item.matches > 0)
      .sort((a, b) => b.matches - a.matches || a.title.localeCompare(b.title, "zh-CN"))
      .slice(0, 3);
  };
}
