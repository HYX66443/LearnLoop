import { createSession } from "./domain.js";
import { finishReflection, nextTurn } from "./engine.js";

let session = createSession({
  learnerId: "demo-learner",
  topic: "二分查找的循环不变量",
  objective: "能解释每次迭代如何缩小搜索区间",
  problem: "为什么二分查找在更新 left 和 right 后仍然不会漏掉目标值？"
});

console.log("[LearnLoop demo]");
console.log(session.transcript.at(-1).content);

for (const message of ["我不知道怎么开始", "我觉得应该先看中间位置", "所以答案是每次都能找到目标"]) {
  const result = nextTurn(session, message);
  session = result.session;
  console.log(`学生：${message}`);
  console.log(`导师：${result.assistant.content}`);
}

const completed = finishReflection(session, "二分查找通过维护目标可能存在的区间来保证不漏解，每次更新都必须保留边界含义。");
console.log(`导师：${completed.assistant.content}`);
console.log(`学习状态：${JSON.stringify(completed.session.profile)}`);
