import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { nextTurn } from "../src/engine.js";
import { SessionStore } from "../src/store.js";

test("persists a session snapshot and ordered event after reopening", (t) => {
  const directory = mkdtempSync(join(tmpdir(), "learnloop-"));
  const databasePath = join(directory, "sessions.sqlite");
  let firstStore;
  let reopened;
  t.after(() => {
    reopened?.close();
    firstStore?.close();
    rmSync(directory, { recursive: true, force: true });
  });

  firstStore = new SessionStore(databasePath);
  const created = firstStore.create({
    learnerId: "persistent-learner",
    topic: "循环不变量",
    objective: "解释边界更新",
    problem: "为什么更新边界后仍不会漏掉目标？"
  });
  const current = firstStore.load(created.id);
  const result = nextTurn(created, "我不知道怎么开始");
  firstStore.save(result.session, current.revision, result.event);
  firstStore.close();
  firstStore = null;

  reopened = new SessionStore(databasePath);
  const replay = reopened.replay(created.id);

  assert.equal(replay.session.id, created.id);
  assert.equal(replay.session.turnCount, 1);
  assert.equal(replay.events.length, 2);
  assert.deepEqual(replay.events.map((event) => event.sequence), [0, 1]);
  assert.equal(replay.events[1].phase, "probe");
  assert.equal(replay.events[1].transcriptLength, 3);
});

test("rejects stale writes instead of overwriting a newer session", () => {
  const store = new SessionStore();
  const created = store.create({
    learnerId: "concurrent-learner",
    topic: "循环不变量",
    objective: "解释边界更新",
    problem: "为什么更新边界后仍不会漏掉目标？"
  });
  const current = store.load(created.id);
  const result = nextTurn(created, "我不知道怎么开始");
  store.save(result.session, current.revision, result.event);

  assert.throws(
    () => store.save(result.session, current.revision, result.event),
    /session changed while processing/
  );
  store.close();
});
