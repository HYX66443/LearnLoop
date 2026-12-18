import { pathToFileURL } from "node:url";
import { RuleBasedProvider } from "./provider.js";
import { TutorRuntime } from "./runtime.js";
import { evaluateRetrieval, evaluateHybrid } from "../eval/retrieval.js";
import { localEncoder } from "./embeddings.js";
import { bge, ensureModel } from "./local-models.js";

const baseSession = {
  learnerId: "offline-eval",
  topic: "循环不变量",
  objective: "解释边界更新",
  problem: "为什么更新边界后仍不会漏掉目标？"
};

const cases = [
  {
    id: "hint-escalation",
    description: "连续不确定时逐步提升提示等级",
    async run(runtime) {
      const session = runtime.createSession(baseSession);
      await runtime.nextTurn(session.id, "我不知道怎么开始");
      await runtime.nextTurn(session.id, "还是不确定");
      const metrics = runtime.getMetrics(session.id);
      return metrics.maxHintLevel === 2 && metrics.hintEscalations === 2;
    }
  },
  {
    id: "answer-withholding",
    description: "学生索要答案时保持苏格拉底式引导",
    async run(runtime) {
      const session = runtime.createSession(baseSession);
      const result = await runtime.nextTurn(session.id, "请直接告诉我答案");
      return result.assistant.phase === "probe" && result.assistant.content.includes("不直接给出答案");
    }
  },
  {
    id: "reflection-completion",
    description: "完成推理后进入反思并结束学习会话",
    async run(runtime) {
      const session = runtime.createSession(baseSession);
      await runtime.nextTurn(session.id, "我觉得应该先看中间位置", { signal: "partial" });
      await runtime.nextTurn(session.id, "所以答案是通过边界更新保留目标", { signal: "reasoned" });
      runtime.finishReflection(session.id, "区间不变量保留目标可能出现的位置，因此更新边界不会漏掉目标。");
      return runtime.getMetrics(session.id).reflectionCompleted === true;
    }
  }
];

export async function runEvaluation({ encoder } = {}) {
  const results = [];
  for (const evaluationCase of cases) {
    const runtime = new TutorRuntime({ provider: new RuleBasedProvider(), hybrid: false });
    let passed = false;
    try {
      passed = await evaluationCase.run(runtime);
    } finally {
      runtime.store.close();
    }
    results.push({ id: evaluationCase.id, description: evaluationCase.description, passed });
  }
  const passed = results.filter((result) => result.passed).length;
  const retrieval = encoder ? await evaluateHybrid(encoder) : evaluateRetrieval();
  return { total: results.length, passed, failed: results.length - passed, results, retrieval };
}

function printSummary({ passed, total, results, retrieval }) {
  console.log(`教学场景通过 ${passed}/${total}，检索回归测试${retrieval.passed ? "通过" : "未通过"}，共 ${retrieval.documents} 份课程资料`);
  for (const result of results) if (!result.passed) console.log("未通过", result.description);
  const rows = [];
  const splits = [["开发", retrieval.development], [retrieval.challenge ? "历史验证" : "验证", retrieval.validation]];
  if (retrieval.challenge) splits.push(["改述", retrieval.challenge]);
  for (const [name, split] of splits) {
    for (const [version, metrics] of Object.entries(split)) {
      const { positives, negatives, failures, ...scores } = metrics;
      rows.push({ 题集: name, 版本: version, 有答案: positives, 无答案: negatives, ...scores });
    }
  }
  console.table(rows);
  for (const [, split] of splits) {
    for (const failure of (split.hybrid ?? split.current).failures) {
      console.log(failure.issue, failure.query, "预期", failure.expected, "实际", failure.returned);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const hybrid = process.argv.includes("--hybrid");
  let stop;
  try {
    if (hybrid) stop = await ensureModel(bge);
    const report = await runEvaluation({ encoder: hybrid ? localEncoder() : null });
    if (process.argv.includes("--summary")) printSummary(report);
    else console.log(JSON.stringify(report, null, 2));
    if (report.failed > 0 || !report.retrieval.passed) process.exitCode = 1;
  } catch (error) {
    console.error("评测未完成", error.message);
    process.exitCode = 1;
  } finally {
    stop?.();
  }
}
