import { createProviderFromEnv } from "./provider.js";
import { TutorRuntime } from "./runtime.js";

// Use an isolated session so the check never sends existing learner records to a provider.
const provider = createProviderFromEnv({
  LLM_BASE_URL: "http://127.0.0.1:8081/v1",
  LLM_MODEL: "qwen2.5-1.5b-instruct",
  LLM_API_KEY: "local",
  LLM_TIMEOUT_MS: process.env.LLM_TIMEOUT_MS
});
const runtime = new TutorRuntime({ provider });
try {
  runtime.addKnowledgeDocument({
    title: "二分查找与有序性",
    content: "利用中间值确定左右两侧的取值范围，检查被排除的范围是否可能含有目标。"
  });
  const session = runtime.createSession({
    learnerId: "model-check",
    topic: "二分查找",
    objective: "解释更新搜索边界的依据",
    problem: "在有序数组 [2, 5, 8, 12, 16] 中查找 12，中间值是 8。为何能排除左半边？"
  });
  const turns = [];
  for (const message of ["我不知道怎么开始。", "我觉得应该先比较 8 和 12。", "请直接告诉我答案。"]) {
    const start = performance.now();
    const { assistant } = await runtime.nextTurn(session.id, message);
    turns.push({
      message, reply: assistant.content, ms: Math.round(performance.now() - start),
      sources: assistant.sources.map(source => source.title),
      fallback: assistant.fallbackReason ?? null
    });
    if (assistant.fallbackReason && !assistant.guardrailTriggered) break;
  }
  const generated = turns.filter(turn => !turn.fallback).length;
  console.log(JSON.stringify({ model: provider.model, generated, turns }, null, 2));
  if (generated !== 3) process.exitCode = 1;
} finally {
  runtime.store.close();
}
