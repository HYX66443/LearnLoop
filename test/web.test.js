import assert from "node:assert/strict";
import test from "node:test";
import { begin, lessons, respond } from "../web/coach.js";

const reasons = [
  "因为数组是升序，左侧都更小", "最后入栈的先出栈", "对容量取模就能绕回",
  "加零不改变原来的和", "保持相同元素的相对顺序", "A 后来又被访问了一次"
];
for (const [i, lesson] of lessons.entries()) {
  test("web exercise completes with evidence and reflection · " + lesson.title, () => {
    const initial = begin(lesson);
    const first = respond(initial, lesson, lesson.options[lesson.correct]);
    assert.equal(initial.step, 0);
    assert.equal(first.step, 1);
    assert.ok(first.transcript.at(-1).sources.length);
    const second = respond(first, lesson, reasons[i]);
    assert.equal(second.phase, "reflect");
    assert.throws(() => respond(second, lesson, "不知道"), /10/);
    const complete = respond(second, lesson, "因为条件发生变化，要重新检查原来的推理依据。");
    assert.equal(complete.status, "completed");
    assert.equal(complete.step, 3);
    assert.match(begin(lesson, complete).transcript[0].content, /不看提示/);
  });
}
test("mistakes change the next attempt only for the selected exercise", () => {
  const lesson = lessons[0];
  const initial = begin(lesson);
  const missed = respond(initial, lesson, lesson.options[0]);
  const help = respond(missed, lesson, "给我一点提示");
  assert.equal(help.step, 0);
  assert.equal(help.hintLevel, 2);
  assert.notEqual(missed.transcript.at(-1).content, help.transcript.at(-1).content);
  assert.deepEqual(JSON.parse(JSON.stringify(help)), help);
  const retry = begin(lesson, help);
  assert.match(retry.transcript[0].content, /上次卡在/);
  assert.equal(retry.attempt, 2);
  assert.equal(retry.transcript.length, 1);
  assert.equal(begin(lessons[1]).attempt, 1);
});
test("web tutor withholds direct answers and validates input", () => {
  const lesson = lessons[0];
  const initial = begin(lesson);
  const res = respond(initial, lesson, "直接告诉我答案");
  assert.equal(res.step, 0);
  assert.match(res.transcript.at(-1).content, /不揭晓/);
  assert.throws(() => respond(initial, lesson, " ".repeat(15)));
  assert.throws(() => respond(initial, lesson, "1".repeat(501)));
});
