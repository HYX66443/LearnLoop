const answerLeakPatterns = [
  /(?:正确答案|最终答案|标准答案)\s*(?:是|为|：|:)/i,
  /(?:答案|结果|解题结果)\s*(?:是|为|：|:)/i,
  /\b(?:the|correct|final)\s+answer\s+is\b/i,
  /(?:所以|因此|故而)[，,\s]*(?:我们)?(?:可以|应该|只需|只能|直接)(?:排除|选择|保留|返回|舍弃)/,
  /```|<\/?think>/i
];

export function sanitizeTutorContent(content, fallback) {
  const text = typeof content === "string" ? content.trim() : "";
  const leaked = answerLeakPatterns.some((pattern) => pattern.test(text));
  if (leaked || !/[?？]$/.test(text) || text.length > 200) {
    return { content: fallback, guardrailTriggered: true, fallbackReason: leaked ? "answer_leak" : "invalid_output" };
  }
  return { content: text, guardrailTriggered: false };
}
