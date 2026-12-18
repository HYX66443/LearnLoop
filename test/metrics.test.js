import test from "node:test";
import assert from "node:assert/strict";
import { RuleBasedProvider } from "../src/provider.js";
import { TutorRuntime } from "../src/runtime.js";

test("review keeps a return to probing after scaffolding", async (t) => {
  const runtime = new TutorRuntime({ provider: new RuleBasedProvider() });
  t.after(() => runtime.store.close());
  const { id } = runtime.createSession({
    learnerId: "demo", topic: "二分查找", objective: "理解边界更新", problem: "如何缩小区间？"
  });
  await runtime.nextTurn(id, "不知道");
  await runtime.nextTurn(id, "还是不知道");
  await runtime.nextTurn(id, "我觉得应该先比较中间值");
  const { metrics, session } = runtime.getReplay(id);
  assert.deepEqual(metrics.phases, ["elicit", "probe", "scaffold", "probe"]);
  assert.equal(metrics.currentPhase, "probe");
  assert.equal(metrics.currentPhase, session.phase);
  assert.equal(metrics.hintEscalations, 2);
});

test("computes learning trajectory metrics from persisted events", async () => {
  const runtime = new TutorRuntime({ provider: new RuleBasedProvider() });
  const session = runtime.createSession({
    learnerId: "metrics-learner",
    topic: "循环不变量",
    objective: "解释边界更新",
    problem: "为什么更新边界后仍不会漏掉目标？"
  });

  await runtime.nextTurn(session.id, "我不知道怎么开始");
  await runtime.nextTurn(session.id, "我觉得应该先看中间位置", { signal: "partial" });
  await runtime.nextTurn(session.id, "所以答案是通过边界更新保留目标", { signal: "reasoned" });
  runtime.finishReflection(session.id, "区间不变量保留目标可能出现的位置，因此更新边界不会漏掉目标。");

  const metrics = runtime.getMetrics(session.id);
  assert.deepEqual(metrics.phases, ["elicit", "probe", "reflect", "complete"]);
  assert.equal(metrics.turnCount, 3);
  assert.equal(metrics.tutorTurnCount, 3);
  assert.equal(metrics.reflectionCompleted, true);
  assert.equal(metrics.hintEscalations, 1);
  assert.equal(metrics.mastery, 0.5);
  assert.equal(metrics.selfExplanationScore, 0.5);
});
