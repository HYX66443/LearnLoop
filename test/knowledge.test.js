import test from "node:test";
import assert from "node:assert/strict";
import { KnowledgeBase } from "../src/knowledge.js";

test("knowledge base returns ranked course evidence with snippets", () => {
  const knowledge = new KnowledgeBase([
    { id: "invariant", title: "二分查找区间不变量", content: "区间不变量描述目标仍可能出现的位置。\n更新边界后继续保持这个性质。" },
    { id: "stack", title: "栈的后进先出", content: "栈顶元素最后进入，最先被取出。" }
  ]);

  const results = knowledge.search("区间不变量", { limit: 1 });
  assert.equal(results.length, 1);
  assert.equal(results[0].id, "invariant");
  assert.match(results[0].snippet, /区间不变量/);
  assert.equal(knowledge.count(), 2);
});

test("empty or unmatched queries return no results", () => {
  const knowledge = new KnowledgeBase([{ title: "递归", content: "递归函数调用自身。" }]);
  assert.deepEqual(knowledge.search(""), []);
  assert.deepEqual(knowledge.search("数据库事务"), []);
});

test("a long paragraph yields one best excerpt with exact UTF-16 offsets", () => {
  const content = "摘要\r\n  " + "甲".repeat(239) + "📖" + "乙".repeat(50) + " LRU 淘汰最近最少使用的页面。  ";
  const knowledge = new KnowledgeBase([{ id: "book", title: "缓存设计", content }]);
  const [hit] = knowledge.search("ｌＲｕ");
  assert.equal(hit.chunkIndex, 2);
  assert.equal(content.slice(hit.start, hit.end), hit.snippet);
  assert.match(hit.snippet, /LRU 淘汰/);
  assert.ok(hit.snippet.isWellFormed());
  const matches = knowledge.search("甲甲");
  assert.equal(matches.length, 1);
  assert.ok(matches[0].snippet.isWellFormed());
  assert.ok(matches[0].snippet.length <= 240);
});

test("overlap keeps phrases across a hard split searchable", () => {
  const content = "序".repeat(238) + "动态规划问题";
  const knowledge = new KnowledgeBase([{ title: "笔记", content }]);
  const [hit] = knowledge.search("动态规划");
  assert.equal(hit.score, 1);
  assert.match(hit.snippet, /动态规划/);
});

test("weak overlap is filtered while a single concept is searchable", () => {
  const knowledge = new KnowledgeBase([{ title: "数据结构", content: "更新栈顶元素。" }]);
  assert.deepEqual(knowledge.search("如何更新显卡驱动"), []);
  assert.equal(knowledge.search("栈").length, 1);
});

test("a failed write preserves the warm index and a successful replacement refreshes it", () => {
  let fail = false;
  const store = {
    readDocuments: () => [],
    saveDocuments() { if (fail) throw new Error("rollback"); }
  };
  const knowledge = new KnowledgeBase([{ id: "a", title: "旧", content: "递归调用" }], store);
  assert.equal(knowledge.search("递归调用").length, 1);
  const replacement = { id: "a", title: "新", content: "二分查找" };
  fail = true;
  assert.throws(() => knowledge.addDocument(replacement), /rollback/);
  assert.equal(knowledge.search("递归调用").length, 1);
  assert.deepEqual(knowledge.search("二分查找"), []);
  fail = false;
  knowledge.addDocument(replacement);
  assert.deepEqual(knowledge.search("递归调用"), []);
  assert.equal(knowledge.search("二分查找")[0].title, "新");
});
