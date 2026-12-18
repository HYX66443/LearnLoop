import { EventEmitter } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequestHandler } from "../src/server.js";
import { RuleBasedProvider } from "../src/provider.js";
import { TutorRuntime } from "../src/runtime.js";
import { SessionStore } from "../src/store.js";

async function request(handler, path, options = {}) {
  const request = new EventEmitter();
  request.method = options.method ?? "GET";
  request.url = path;
  request.setEncoding = () => {};
  const response = {
    statusCode: 0,
    headers: {},
    body: "",
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      this.headers = headers;
    },
    end(body) {
      this.body = body ?? "";
    }
  };
  const handling = handler(request, response);
  queueMicrotask(() => {
    if (options.body) request.emit("data", options.body);
    request.emit("end");
  });
  await handling;
  const text = response.body.toString("utf8");
  const isJson = response.headers["content-type"].includes("application/json");
  return { response, body: isJson ? JSON.parse(text) : text };
}

test("HTTP API supports a complete learning session", async (t) => {
  const runtime = new TutorRuntime({ provider: new RuleBasedProvider() });
  const handler = createRequestHandler({ runtime });

  const health = await request(handler, "/health");
  assert.equal(health.response.statusCode, 200);
  assert.equal(health.body.provider, "rule-based");

  const created = await request(handler, "/sessions", {
    method: "POST",
    body: JSON.stringify({
      learnerId: "api-learner",
      topic: "循环不变量",
      objective: "解释边界更新",
      problem: "为什么更新边界后仍不会漏掉目标？"
    })
  });
  assert.equal(created.response.statusCode, 201);
  const sessionId = created.body.session.id;

  const firstTurn = await request(handler, `/sessions/${sessionId}/turns`, {
    method: "POST",
    body: JSON.stringify({ message: "我不知道怎么开始" })
  });
  assert.equal(firstTurn.response.statusCode, 200);
  assert.equal(firstTurn.body.assistant.provider, "rule-based");

  const replay = await request(handler, "/sessions/" + sessionId + "/replay");
  assert.equal(replay.response.statusCode, 200);
  assert.equal(replay.body.events.length, 2);
  assert.equal(replay.body.events[1].phase, "probe");

  const metrics = await request(handler, "/sessions/" + sessionId + "/metrics");
  assert.equal(metrics.response.statusCode, 200);
  assert.equal(metrics.body.metrics.turnCount, 1);
  assert.equal(metrics.body.metrics.hintEscalations, 1);

  await request(handler, `/sessions/${sessionId}/turns`, {
    method: "POST",
    body: JSON.stringify({ message: "我觉得应该先看中间位置", signal: "partial" })
  });
  const reflectionReady = await request(handler, `/sessions/${sessionId}/turns`, {
    method: "POST",
    body: JSON.stringify({ message: "所以答案是通过边界更新保留目标", signal: "reasoned" })
  });
  assert.equal(reflectionReady.body.session.phase, "reflect");

  const completed = await request(handler, `/sessions/${sessionId}/reflection`, {
    method: "POST",
    body: JSON.stringify({ explanation: "区间不变量保留目标可能出现的位置，因此更新边界不会漏掉目标。" })
  });
  assert.equal(completed.body.session.status, "completed");
  const report = await request(handler, `/sessions/${sessionId}/replay`);
  assert.equal(report.body.metrics.reflectionCompleted, true);
  assert.equal(report.body.metrics.transcriptLength, report.body.session.transcript.length);
  assert.equal(report.body.metrics.eventCount, report.body.events.length);
});

test("unknown sessions return 404", async (t) => {
  const handler = createRequestHandler({ runtime: new TutorRuntime({ provider: new RuleBasedProvider() }) });
  const result = await request(handler, "/sessions/missing");
  assert.equal(result.response.statusCode, 404);
});

test("chat and teacher review pages are served as UTF-8 HTML", async (t) => {
  const runtime = new TutorRuntime({ provider: new RuleBasedProvider() });
  t.after(() => runtime.store.close());
  const handler = createRequestHandler({ runtime });
  const chat = await request(handler, "/chat");
  assert.match(chat.body, /教师评估/);
  const { response, body } = await request(handler, "/review?session=session-demo");
  assert.equal(response.statusCode, 200);
  assert.match(response.headers["content-type"], /text\/html/);
  assert.match(body, /教师评估/);
});

test("knowledge API supports adding and searching course material", async () => {
  const handler = createRequestHandler({ runtime: new TutorRuntime({ provider: new RuleBasedProvider() }) });
  const created = await request(handler, "/knowledge/documents", {
    method: "POST",
    body: JSON.stringify({ title: "二分查找不变量", content: "区间不变量描述目标仍可能出现的位置。" })
  });
  assert.equal(created.response.statusCode, 201);

  const search = await request(handler, "/knowledge/search?q=" + encodeURIComponent("区间不变量"));
  assert.equal(search.response.statusCode, 200);
  assert.equal(search.body.results[0].title, "二分查找不变量");
});

test("course batches persist across restarts and validation rejects partial updates", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "learnloop-knowledge-"));
  const path = join(directory, "courses.sqlite");
  const open = () => new TutorRuntime({ store: new SessionStore(path), provider: new RuleBasedProvider() });
  let runtime = open();
  t.after(() => {
    runtime.store.close();
    rmSync(directory, { recursive: true, force: true });
  });
  const handler = createRequestHandler({ runtime });
  const upload = documents => request(handler, "/knowledge/documents", {
    method: "POST", body: JSON.stringify(documents)
  });
  const first = { id: "loop", title: "循环不变量", content: "初始条件", metadata: { chapter: 2 } };
  const batch = [first, { id: "stack", title: "栈", content: "后进先出" }];
  assert.equal((await upload(batch)).body.count, 2);
  assert.equal((await upload(batch)).response.statusCode, 201);
  const revised = { ...first, content: "边界更新" };
  assert.equal((await upload(revised)).response.statusCode, 201);
  for (const invalid of [[], [first, null], [first, first], [first, { title: "空白", content: " " }]]) {
    assert.equal((await upload(invalid)).response.statusCode, 400);
  }
  assert.equal((await upload({ ...first, content: "x".repeat(1024 * 1024) })).response.statusCode, 413);
  assert.equal(runtime.searchKnowledge("边界更新")[0].id, first.id);
  runtime.store.close();
  runtime = open();
  assert.equal(runtime.health().knowledgeDocuments, 2);
  assert.equal(runtime.searchKnowledge("初始条件").length, 0);
  const [match] = runtime.searchKnowledge("边界更新 边界更新");
  assert.deepEqual(match.metadata, first.metadata);
  assert.equal(match.score, 1);
  const session = runtime.createSession({
    learnerId: "demo", topic: "循环不变量", objective: "解释边界更新", problem: "为什么可以排除一侧？"
  });
  await runtime.nextTurn(session.id, "我不知道");
  runtime.addKnowledgeDocument(first);
  const replay = runtime.getReplay(session.id);
  const { snippet, ...reference } = replay.session.transcript.at(-1).sources[0];
  assert.equal(snippet, revised.content);
  assert.equal(reference.chunkIndex, 0);
  assert.equal(revised.content.slice(reference.start, reference.end), snippet);
  assert.ok(reference.rankScore > 0);
  assert.equal("metadata" in reference, false);
  assert.deepEqual(replay.events.at(-1).sources[0], reference);
});

test("a request for help retains a short topic and a later answer selects a specific passage", async t => {
  const runtime = new TutorRuntime({ provider: new RuleBasedProvider() });
  t.after(() => runtime.store.close());
  const content = "递归需要明确终止条件。\n调用栈溢出可能由层数过深导致。";
  runtime.addKnowledgeDocument({ id: "rec", title: "递归", content });
  const { id } = runtime.createSession({
    learnerId: "learner", topic: "递归", objective: "理解递归", problem: "为什么要限制层数？"
  });
  const help = await runtime.nextTurn(id, "我不知道怎么开始");
  assert.equal(help.assistant.sources[0].chunkIndex, 0);
  const next = await runtime.nextTurn(id, "我觉得调用栈溢出和层数过深有关");
  const [source] = next.assistant.sources;
  assert.equal(source.chunkIndex, 1);
  assert.equal(source.snippet, content.slice(source.start, source.end));
  assert.equal(runtime.getReplay(id).events.at(-1).sources[0].chunkIndex, 1);
});

test("tutor turns expose the course evidence used for context", async () => {
  const runtime = new TutorRuntime({ provider: new RuleBasedProvider() });
  runtime.addKnowledgeDocument({ title: "二分查找不变量", content: "区间不变量描述目标仍可能出现的位置。" });
  const handler = createRequestHandler({ runtime });
  const created = await request(handler, "/sessions", {
    method: "POST",
    body: JSON.stringify({
      learnerId: "evidence-learner",
      topic: "二分查找不变量",
      objective: "解释边界更新",
      problem: "为什么更新边界后仍不会漏掉目标？"
    })
  });
  const turn = await request(handler, `/sessions/${created.body.session.id}/turns`, {
    method: "POST",
    body: JSON.stringify({ message: "我不知道怎么开始" })
  });
  assert.equal(turn.body.assistant.sources[0].title, "二分查找不变量");
  assert.equal(turn.body.session.transcript.at(-1).sources[0].title, "二分查找不变量");

  const replay = await request(handler, `/sessions/${created.body.session.id}/replay`);
  assert.equal(replay.body.events[1].sources[0].title, "二分查找不变量");
});
