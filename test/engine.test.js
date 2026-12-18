import test from "node:test";
import assert from "node:assert/strict";
import { createSession } from "../src/domain.js";
import { finishReflection, inferSignal, nextTurn } from "../src/engine.js";

function demoSession() {
  return createSession({
    learnerId: "test-learner",
    topic: "循环不变量",
    objective: "能够解释循环条件与边界更新",
    problem: "为什么更新边界后仍不会漏掉目标？"
  });
}

test("classifies answer requests before generic uncertainty", () => {
  assert.equal(inferSignal("请直接告诉我答案"), "answer_request");
  assert.equal(inferSignal("我不知道怎么开始"), "uncertain");
});

test("keeps the session immutable from the caller's perspective", () => {
  const session = demoSession();
  const result = nextTurn(session, "我不知道怎么开始");
  assert.equal(session.turnCount, 0);
  assert.equal(result.session.turnCount, 1);
  assert.equal(result.assistant.phase, "probe");
});

test("escalates hints for repeated uncertainty", () => {
  let session = demoSession();
  session = nextTurn(session, "我不知道怎么开始").session;
  session = nextTurn(session, "还是不确定").session;
  assert.equal(session.hintLevel, 2);
  assert.equal(session.phase, "scaffold");
});

test("moves a reasoned learner to reflection", () => {
  let session = demoSession();
  session = nextTurn(session, "我觉得应该先看中间位置", { signal: "partial" }).session;
  session = nextTurn(session, "所以答案是通过边界更新保留目标", { signal: "reasoned" }).session;
  assert.equal(session.phase, "reflect");
  const completed = finishReflection(session, "因为区间不变量始终保留了目标可能出现的位置，所以更新边界不会漏掉目标。");
  assert.equal(completed.session.status, "completed");
  assert.ok(completed.session.profile.mastery["循环不变量"] > 0);
});
