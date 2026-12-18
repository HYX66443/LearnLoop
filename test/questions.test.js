import test from "node:test";
import assert from "node:assert/strict";
import { newQuestion, continueQuestion } from "../web/questions.js";

const last = s => s.transcript.at(-1);

test("open questions work outside the practice catalogue and keep the topic across turns", () => {
  const s = newQuestion("为什么 BFS 可以寻找无权图最短路径？");
  assert.equal(last(s).sources[0].id,"bfs");
  const hint = continueQuestion(s,"给我一点提示","hint");
  const example = continueQuestion(hint,"换个例子","example");
  assert.match(last(hint).content,/距离分层/);
  assert.match(last(example).content,/A 连到 B/);
  assert.equal(s.transcript.length,2);
  assert.equal(example.turnCount,3);
  assert.equal(JSON.parse(JSON.stringify(example)).hints,1);
  const next = continueQuestion(example,"哈希冲突又是什么？");
  assert.equal(last(next).sources[0].id,"hash");
});

test("math guidance distinguishes a transformed equation from a proposed solution", () => {
  const s = newQuestion("请问 3x + 5 = 20 怎么解？");
  assert.equal(s.math.a,3);
  assert.match(last(continueQuestion(s,"15")).content,/移项/);
  assert.match(last(continueQuestion(s,"3x=15")).content,/系数/);
  assert.match(last(continueQuestion(s,"3x=25")).content,/符号/);
  assert.match(last(continueQuestion(s,"x=4")).content,/17/);
  assert.match(last(continueQuestion(s,"x=5")).content,/相等/);
  assert.match(last(continueQuestion(newQuestion("−2x−3=7"),"x=-5")).content,/相等/);
  assert.equal(newQuestion("0x+5=10").math,null);
});

test("code prompts preserve line breaks without evaluating user code", () => {
  const q = "为什么 IndexError？\nfor j in range(len(nums)):\n    print(nums[j+2])";
  const s = newQuestion(q);
  assert.equal(s.transcript[0].content,q);
  assert.match(last(continueQuestion(s,"提示","hint")).content,/nums\[j\+2\]/);
  assert.equal(last(s).sources[0].id,"loop");
});

test("learner-provided notes remain private to the thread, including after topic changes", () => {
  const notes = "蒸发速度受温度和表面积影响。";
  const s = newQuestion("蒸发速度怎么变？", notes);
  assert.equal(last(s).sources[0].id,"user-notes");
  assert.match(last(s).content,/表面积/);
  const t = newQuestion("蒸发速度怎么变？");
  assert.ok(!JSON.stringify(t).includes(notes));
  assert.equal(last(t).sources.length,0);
});

test("the tutor asks for reasoning and accepts an explicit review without auto-closing", () => {
  const s = newQuestion("请直接给我答案，光合作用是什么？");
  assert.match(last(s).content,/先保留/);
  assert.equal(s.status,"active");
  const next = continueQuestion(s,"如何检查","check");
  assert.match(last(next).content,/反例/);
  assert.throws(() => continueQuestion(next,"总结","finish"),/8/);
  const end = continueQuestion(next,"先确认必要条件，再验证每个条件对结果的影响。","finish");
  assert.equal(end.status,"completed");
  assert.throws(() => continueQuestion(end,"继续"));
});

test("invalid inputs are rejected before a session is written", () => {
  for (const value of [" ","x".repeat(6001)]) assert.throws(() => newQuestion(value));
  assert.throws(() => newQuestion("题目","x".repeat(12001)));
  const s = newQuestion("λ 是什么？");
  assert.throws(() => continueQuestion(s,""));
  assert.equal(s.turnCount,1);
});
