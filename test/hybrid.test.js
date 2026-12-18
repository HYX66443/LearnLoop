import test from "node:test";
import assert from "node:assert/strict";
import { localEncoder } from "../src/embeddings.js";
import { KnowledgeBase } from "../src/knowledge.js";
import { RuleBasedProvider } from "../src/provider.js";
import { TutorRuntime } from "../src/runtime.js";
import { evaluateHybrid } from "../eval/retrieval.js";
import { createServer } from "node:http";
import { once } from "node:events";
import { ensureModel, bge, qwen } from "../src/local-models.js";

const doc = { id: "a", title: "栈", content: "压栈后再弹出。\n右括号和左括号必须配对。" };
const input = { learnerId: "test", topic: "栈", objective: "理解栈", problem: "如何检查括号？" };
const encode = async texts => texts.map(text => text.includes("括号") ? [1, 0] : [0, 1]);

test("local encoder batches, restores indices and normalizes vectors", async () => {
  const calls = [];
  const encoder = localEncoder(async (url, options) => {
    assert.equal(new URL(url).hostname, "127.0.0.1");
    const { input } = JSON.parse(options.body);
    calls.push(input.length);
    const data = input.map((_, index) => ({ index, embedding: index ? [0, 2] : [3, 0] })).reverse();
    return Response.json({ data });
  });
  const vectors = await encoder(Array(9).fill("文字"));
  assert.deepEqual(calls, [8, 1]);
  assert.deepEqual([...vectors[0]], [1, 0]);
  assert.deepEqual([...vectors[1]], [0, 1]);
});

test("invalid service responses never enter the ranking", async () => {
  for (const data of [[], [{ index: 1, embedding: [1] }], [{ index: 0, embedding: [0] }],
    [{ index: 0, embedding: [null] }]]) {
    const encoder = localEncoder(async () => Response.json({ data }));
    await assert.rejects(encoder(["query"]), /embedding/);
  }
});

test("concurrent queries share one index, and replacing a document invalidates it", async () => {
  let builds = 0;
  const kb = new KnowledgeBase([doc], null, async texts => {
    if (texts.some(text => text.includes("\n"))) builds++;
    return encode(texts);
  });
  const [a, b] = await Promise.all([kb.compare("括号"), kb.compare("压栈")]);
  assert.equal(builds, 1);
  assert.equal(a.hybrid.length, 1);
  assert.equal(a.hybrid[0].channel, "both");
  assert.equal(a.hybrid[0].chunkIndex, 1);
  assert.equal(b.hybrid[0].chunkIndex, 0);
  kb.addDocument({ ...doc, content: "压栈的规则。" });
  assert.deepEqual((await kb.compare("括号")).hybrid, []);
  assert.equal(builds, 2);
});

test("semantic-only retrieval and rare-term rescue keep distinct confidence rules", async () => {
  const kb = new KnowledgeBase([doc], null, async texts => texts.map(text =>
    text.includes("\n") ? (text.includes("括号") ? [1, 0] : [0, -1]) :
      text === "成双成对" ? [1, 0] : [0.55, Math.sqrt(1 - 0.55 ** 2)]));
  const semantic = await kb.compare("成双成对");
  assert.equal(semantic.bm25.length, 0);
  assert.equal(semantic.hybrid[0].score, 0);
  assert.equal(semantic.hybrid[0].channel, "vector");
  const rescued = await kb.compare("检查成对的括号");
  assert.deepEqual(rescued.bm25, []);
  assert.deepEqual(rescued.vector, []);
  assert.equal(rescued.hybrid[0].chunkIndex, 1);
  assert.deepEqual((await kb.compare("检查成对的符号")).hybrid, []);
  assert.deepEqual((await kb.compare("HTTP 检查成对的括号")).hybrid, []);
});

test("embedding timeout falls back for one turn, then recovers and preserves replay", async t => {
  let offline = true;
  const knowledge = new KnowledgeBase([doc], null, async texts => {
    if (offline) throw new DOMException("timed out", "TimeoutError");
    return encode(texts);
  });
  const runtime = new TutorRuntime({ knowledge, provider: new RuleBasedProvider() });
  t.after(() => runtime.store.close());
  const { id } = runtime.createSession(input);
  const first = await runtime.nextTurn(id, "括号");
  assert.equal(first.assistant.sources[0].id, "a");
  offline = false;
  await runtime.nextTurn(id, "括号");
  const { events, session } = runtime.getReplay(id);
  assert.equal(events[1].retrieval.fallback, "embedding_timeout");
  assert.equal(events[2].retrieval.mode, "hybrid");
  assert.equal(events[2].sources[0].channel, "both");
  assert.equal(session.transcript.at(-1).sources[0].cosine, 1);
});

test("strict hybrid evaluation cannot report a silent BM25 fallback", async () => {
  await assert.rejects(evaluateHybrid(async () => { throw new Error("offline"); }), /offline/);
});

test("a model dimension change invalidates stale passage embeddings", async () => {
  let dimensions = 2;
  const kb = new KnowledgeBase([doc], null, async texts =>
    texts.map(() => dimensions === 2 ? [1, 0] : [1, 0, 0]));
  await kb.compare("栈");
  dimensions = 3;
  await assert.rejects(kb.compare("栈"), /dimension/);
  assert.equal((await kb.compare("栈")).hybrid[0].id, "a");
});

test("launcher only reuses a matching model and leaves existing services running", async t => {
  const server = createServer((req, res) => {
    res.end(JSON.stringify({ data: [{ id: bge.model }] }));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const { port } = server.address();
  assert.equal(await ensureModel({ ...bge, port }), null);
  await assert.rejects(ensureModel({ ...qwen, port }), /不匹配/);
  assert.equal(server.listening, true);
});
