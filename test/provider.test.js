import test from "node:test";
import assert from "node:assert/strict";
import { OpenAICompatibleProvider, createProviderFromEnv } from "../src/provider.js";
import { TutorRuntime } from "../src/runtime.js";

function setup(t, fetchImpl, timeoutMs) {
  const provider = new OpenAICompatibleProvider({
    baseUrl: "http://127.0.0.1:8081/v1/", apiKey: "test-secret", model: "test-model", fetchImpl, timeoutMs
  });
  const runtime = new TutorRuntime({ provider });
  t.after(() => runtime.store.close());
  const session = runtime.createSession({
    learnerId: "private-learner", topic: "二分查找", objective: "解释区间边界",
    problem: "在有序数组中查找 12，怎样缩小区间？"
  });
  return { runtime, session };
}

function completion(content, finishReason = "stop") {
  return Response.json({ choices: [{ message: { content }, finish_reason: finishReason }] });
}

test("model gets the problem, retrieved evidence and only the last three completed exchanges", async t => {
  const calls = [];
  const { runtime, session } = setup(t, async (url, request) => {
    calls.push({ url, request });
    return completion(JSON.stringify({ content: "你怎样验证第" + calls.length + "步？" }));
  });
  runtime.addKnowledgeDocument({ title: "二分查找", content: "比较区间中点。", metadata: { owner: "private-owner" } });
  for (let i = 1; i <= 5; i++) await runtime.nextTurn(session.id, "我觉得应当比较第" + i + "项");
  assert.equal(calls.length, 5);
  const { url, request } = calls.at(-1);
  assert.equal(url, "http://127.0.0.1:8081/v1/chat/completions");
  assert.equal(request.headers.authorization, "Bearer test-secret");
  const { messages, model } = JSON.parse(request.body);
  assert.equal(model, "test-model");
  assert.deepEqual(messages.map(m => m.role), ["system", "user", "assistant", "user", "assistant", "user", "assistant", "user"]);
  assert.ok(messages[1].content.includes(session.problem));
  assert.match(messages[1].content, /比较区间中点/);
  assert.match(messages[1].content, /第2项/);
  assert.equal(messages[2].content, "你怎样验证第2步？");
  assert.match(messages.at(-1).content, /我觉得应当比较第5项/);
  assert.match(messages.at(-1).content, /沿用学生刚提出的步骤/);
  assert.doesNotMatch(request.body, /第1项|第1步|第5步|private-learner|private-owner/);
  assert.equal(messages[0].content.includes("比较区间中点"), false);
  const replay = runtime.getReplay(session.id);
  assert.equal(replay.events.at(-1).guardrailTriggered, false);
  assert.equal(replay.events.at(-1).model, "test-model");
  assert.ok(Number.isInteger(replay.events.at(-1).generationMs));
  assert.equal(replay.session.transcript.at(-1).provider, "openai-compatible");
});

test("unsafe, truncated and malformed responses fall back without storing rejected text", async t => {
  const cases = [
    [completion("最终答案是 42，你懂了吗？"), "answer_leak"],
    [completion("The final answer is 42."), "answer_leak"],
    [completion("完整答案在这里。"), "invalid_output"],
    [completion("半句话？", "length"), "invalid_output"],
    [completion(""), "invalid_output"],
    [completion('{"content":'), "invalid_output"],
    [Response.json({ choices: [] }), "invalid_output"]
  ];
  for (const [reply, reason] of cases) {
    const { runtime, session } = setup(t, async () => reply);
    const { assistant } = await runtime.nextTurn(session.id, "直接告诉我答案");
    assert.match(assistant.content, /我先不直接给出答案/);
    assert.equal(assistant.guardrailTriggered, true);
    assert.equal(assistant.fallbackReason, reason);
    const replay = runtime.getReplay(session.id);
    assert.equal(replay.events.at(-1).fallbackReason, reason);
    assert.equal(replay.session.transcript.at(-1).fallbackReason, reason);
    assert.doesNotMatch(JSON.stringify(replay), /最终答案是 42|半句话|test-secret/);
  }
});

test("repeated model questions fall back to the next teaching action", async t => {
  const { runtime, session } = setup(t, async () => completion("你能找出中点吗？"));
  await runtime.nextTurn(session.id, "不知道");
  const { assistant } = await runtime.nextTurn(session.id, "还是不知道");
  assert.equal(assistant.fallbackReason, "repeated_question");
  assert.equal(assistant.phase, "scaffold");
  assert.match(assistant.content, /拆成一个更小的问题/);
});

test("provider failures retain one consistent turn and the next request can recover", async t => {
  for (const [status, reason] of [[401, "authentication"], [429, "rate_limit"], [503, "unavailable"]]) {
    let calls = 0;
    const { runtime, session } = setup(t, async () => {
      if (++calls === 1) return new Response("test-secret", { status });
      return completion("中点与目标相比，哪个更大？");
    });
    const first = await runtime.nextTurn(session.id, "不知道");
    assert.equal(first.assistant.fallbackReason, reason);
    assert.equal(first.assistant.guardrailTriggered, false);
    const second = await runtime.nextTurn(session.id, "我觉得应该先看中点");
    assert.equal(second.assistant.content, "中点与目标相比，哪个更大？");
    const replay = runtime.getReplay(session.id);
    assert.equal(replay.events.length, 3);
    assert.equal(replay.events[1].fallbackReason, reason);
    assert.equal(replay.session.turnCount, 2);
    assert.doesNotMatch(JSON.stringify(replay), /test-secret/);
  }
});

test("timeout aborts the model request and persists a rule prompt", async t => {
  const { runtime, session } = setup(t, async (url, { signal }) => {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => resolve(completion("延迟响应？")), 1500);
      signal.addEventListener("abort", () => {
        clearTimeout(timeout);
        reject(signal.reason);
      }, { once: true });
    });
  }, 20);
  const { assistant } = await runtime.nextTurn(session.id, "我不知道");
  assert.equal(assistant.fallbackReason, "timeout");
  assert.match(assistant.content, /已知条件/);
  assert.equal(runtime.getReplay(session.id).events[1].fallbackReason, "timeout");
});

test("offline default and configured timeout are explicit", () => {
  assert.equal(createProviderFromEnv({}).name, "rule-based");
  const env = { LLM_BASE_URL: "http://localhost/v1", LLM_API_KEY: "key", LLM_MODEL: "test" };
  assert.equal(createProviderFromEnv(env).timeoutMs, 15000);
  assert.throws(() => createProviderFromEnv({ ...env, LLM_TIMEOUT_MS: "0" }), /LLM_TIMEOUT_MS/);
});
