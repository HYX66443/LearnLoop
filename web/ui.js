import { lessons, begin, respond } from "./coach.js";
import { mountQuestions } from "./ask-ui.js";
import { providerNames } from "./ai-client.js";

const $ = selector => document.querySelector(selector);
const icons = {
  ask: "M4 4h16v13H9l-5 4zM9 10h.1M12 10h.1M15 10h.1",
  plus: "M12 4v16M4 12h16",
  history: "M3 11a9 9 0 1 1 2.5 7M3 5v6h6M12 7v5l3 2",
  code: "m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
  stack: "m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5",
  queue: "M2 7h20M2 17h20M6 10v4m6-4v4m6-4v4",
  recursion: "M7 5h10a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4Zm1 4h8v6H8z",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
  sort: "M3 5h18M3 10h14M3 15h10M3 20h6",
  book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  bulb: "M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9ZM10 21h4",
  reset: "M5 7a9 9 0 1 1-1 9M5 2v6h6",
  close: "m6 6 12 12M6 18 18 6", check: "m5 13 4 4L20 6"
};
function icon(key) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = '<path fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" d="' + icons[key] + '"/>';
  return svg;
}
function element(parent, tag, text = "", css = "") {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = css;
  parent.append(el);
  return el;
}
function button(parent, text, action, css) {
  const el = element(parent, "button", text, css);
  el.type = "button";
  el.onclick = action;
  return el;
}
document.querySelectorAll("[data-icon]").forEach(el => el.prepend(icon(el.dataset.icon)));
const key = "learnloop.practice.v1";
const fresh = () => ({ current: lessons[0].id, sessions: {}, archive: [], threads: [], view: "ask" });
let book = fresh();
let warning = "";
try {
  const stored = JSON.parse(localStorage.getItem(key));
  if (stored?.sessions && Array.isArray(stored.archive) && lessons.some(l => l.id === stored.current)) book = stored;
} catch { warning = "本次学习记录暂时无法保存在浏览器中。"; }
book.threads ??= [];
if (location.hash === "#ask") book.view = "ask";
const lesson = () => lessons.find(l => l.id === book.current);
const state = () => book.sessions[book.current] ??= begin(lesson());
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(book));
    warning = "";
  } catch { warning = "浏览器存储不可用或已满。本次进度可能无法保存。"; }
  $("#storageWarning").textContent = warning;
}
function go(id) {
  book.view = "practice";
  if (location.hash === "#ask") window.history.replaceState(null, "", location.pathname + location.search);
  book.current = id;
  $("#reply").value = "";
  render();
  save();
  $("#panel").close();
  $("#topics [aria-current=true]").scrollIntoView({ block: "nearest", inline: "nearest" });
  window.scrollTo(0, 0);
}
function dialog(title) {
  $("#panelTitle").textContent = title;
  const box = $("#details");
  box.replaceChildren();
  if (!$("#panel").open) $("#panel").showModal();
  return box;
}
function confirmAction(title, message, ok, action) {
  const box = dialog(title);
  element(box, "p", message);
  button(box, "取消", () => $("#panel").close());
  button(box, ok, action, "primary");
}
function restart() {
  const old = state();
  if (old.transcript.length > 1) book.archive = [old, ...book.archive].slice(0, 12);
  book.sessions[book.current] = begin(lesson(), old);
  go(book.current);
}
function history() {
  const box = dialog("学习记录");
  element(box, "p", "记录仅保存在此浏览器。共用设备时，离开前可以清除记录。");
  const sessions = [...Object.values(book.sessions), ...book.archive]
    .filter(s => s.transcript.length > 1).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  questions.records(box);
  if (!sessions.length && !book.threads.length) element(box, "p", "完成一次回答后，可以在这里回看推理过程和讲义依据。");
  for (const item of sessions) {
    const row = element(box, "section", "", "record");
    element(row, "strong", item.topic + " · 第 " + item.attempt + " 次练习");
    const complete = item.status === "completed";
    element(row, "p", (complete ? "已完成" : "未完成") + " · " + item.turnCount + " 轮对话 · " + item.misses + " 次引导");
    if (item.misses) element(row, "p", "建议复习 " + item.objective);
    const detail = element(row, "details");
    element(detail, "summary", "查看对话与反思");
    for (const turn of item.transcript) {
      element(detail, "p", (turn.role === "student" ? "我　" : "导师　") + turn.content);
      evidence(detail, turn);
    }
    if (book.sessions[item.lesson]?.id === item.id) button(row, complete ? "查看练习" : "继续练习", () => go(item.lesson));
  }
  button(box, "清除本机学习记录", () => confirmAction("清除学习记录", "将移除当前浏览器中的全部练习进度、历史对话和反思。此操作无法撤销。", "确认清除", () => {
    questions.clear();
    book = fresh();
    go(book.current);
  }), "danger");
}
function evidence(parent, turn) {
  if (!turn.sources?.length) return;
  const sources = element(parent, "details");
  element(sources, "summary", "查看相关讲义 · " + turn.sources.length);
  for (const ref of turn.sources) {
    const note = element(sources, "article");
    element(note, "strong", ref.title + " · 片段 " + (ref.chunkIndex + 1));
    element(note, "p", ref.snippet);
  }
}
function message(turn, target = $("#chat")) {
  const student = turn.role === "student";
  const wrap = element(target, "div", "", student ? "message student" : "message");
  if (!student) {
    const avatar = element(wrap, "div", "", "avatar");
    avatar.innerHTML = '<svg viewBox="0 0 36 36" aria-hidden="true"><path d="M4 7 13 10Q18 8 23 10L32 7V22Q31 33 18 33T4 22Z" fill="#5142c7"/><path d="M6 18Q7 9 18 14Q29 9 30 18T18 26Q5 28 6 18" fill="white"/><g fill="#26214c"><circle cx="12" cy="19" r="2.45"/><circle cx="24" cy="19" r="2.45"/></g><path d="M15 22h6l-3 4z" fill="#f6a928"/></svg>';
  }
  const text = element(wrap, "div", "", "text");
  if (!student) element(text, "div", providerNames[turn.provider] ?? "学习导师", "message-label");
  element(text, "p", turn.content);
  evidence(text, turn);
}
function submit(text) {
  try {
    const result = respond(state(), lesson(), text);
    result.updatedAt = new Date().toISOString();
    book.sessions[book.current] = result;
    $("#reply").value = "";
    render();
    save();
  } catch (error) {
    $("#status").textContent = error.message;
  }
}
function render() {
  const asking = book.view === "ask";
  $("#practice").hidden = asking;
  $("#freeSpace").hidden = !asking;
  $("#free").setAttribute("aria-current", String(asking));
  const task = lesson();
  const session = state();
  const done = session.status === "completed";
  const completed = l => book.sessions[l.id]?.status === "completed";
  const next = lessons.find(l => !completed(l) && l.id !== task.id);
  const review = lessons.find(l => book.sessions[l.id]?.misses && l.id !== task.id);
  $("#count").textContent = lessons.filter(completed).length + " / " + lessons.length;
  for (const id of ["meter", "topics", "diagram", "caption", "chat", "answers"]) $("#" + id).replaceChildren();
  for (const l of lessons) {
    element($("#meter"), "i", "", completed(l) ? "done" : "");
    const tile = button($("#topics"), l.title, () => go(l.id));
    tile.prepend(icon(l.icon));
    tile.setAttribute("aria-current", String(!asking && task.id === l.id));
    if (completed(l)) element(tile, "span", "", "done").append(icon("check"));
  }
  $("#suggestion").textContent = review ? "上次需要提示的知识点是“" + review.weak + "”。" :
    session.misses ? "再练一次“" + task.weak + "”，试着独立解释每一步。" :
    "回答后再看讲义，试着用自己的话把判断依据说出来。";
  $("#suggest").textContent = review ? "回到" + review.title : "查看学习记录";
  $("#suggest").onclick = review ? () => go(review.id) : history;
  $("#storageWarning").textContent = warning;
  if (asking) return questions.render();
  $("#eyebrow").textContent = task.title + "　/　第 " + session.attempt + " 次练习";
  $("#title").textContent = task.name;
  $("#problem").textContent = task.problem;
  task.tiles.forEach((value, i) => {
    const cell = element($("#diagram"), "div", "", "cell" + (i === task.mark ? " on" : ""));
    element(cell, "b", value);
    element(cell, "em", i);
  });
  element($("#caption"), "span", task.tag + " " + task.tiles[task.mark]);
  element($("#caption"), "span", task.key);
  $(".steps").replaceChildren();
  ["做出判断", "解释依据", "迁移反思"].forEach((label, i) => {
    if (i) element($(".steps"), "i");
    const step = element($(".steps"), "span", "", "step " + (session.step === i ? "active" : session.step > i ? "past" : ""));
    const num = element(step, "b", String(i + 1));
    if (session.step > i) num.replaceChildren(icon("check"));
    step.append(label);
  });
  session.transcript.forEach(turn => message(turn));
  $("#chat").scrollTop = $("#chat").scrollHeight;
  if (session.step === 0) task.options.forEach(choice => button($("#answers"), choice, () => submit(choice)));
  $("#practiceForm").hidden = done;
  $("#hint").hidden = session.step === 2;
  $("#send").textContent = session.step === 2 ? "提交反思" : "发送";
  $("#reply").placeholder = ["写下你的想法，也可以直接选择上面的答案…", "试试用“因为……所以……”说明依据", "用自己的话解释这个新情况，至少 10 个字"][session.step] ?? "";
  if (done) {
    button($("#answers"), "回看记录", history);
    if (next) button($("#answers"), "下一题 · " + next.title, () => go(next.id), "primary");
    else button($("#answers"), "再练一次", restart, "primary");
  }
  $("#status").textContent = "";
}
$("#restart").onclick = () => confirmAction("重新练习", "本次对话会存入学习记录，最多保留最近 12 次历史练习。", "重新开始", restart);
$("#history").onclick = history;
$("#close").onclick = () => $("#panel").close();
$("#hint").onclick = () => {
  const draft = $("#reply").value;
  submit("给我一点提示");
  $("#reply").value = draft;
};
$("#practiceForm").onsubmit = event => { event.preventDefault(); submit($("#reply").value); };
$("#reply").onkeydown = event => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
    event.preventDefault();
    $("#practiceForm").requestSubmit();
  }
};
window.addEventListener("storage", event => {
  if (event.key === key && !$("#reply").value && !$("#question").value && !$("#notes").value && !$("#panel").open) location.reload();
});
const questions = mountQuestions({ $, element, button, message, dialog, confirmAction, save, render, getBook: () => book });
$("#free").onclick = () => questions.open(book.activeThread);
window.addEventListener("hashchange", () => {
  if (location.hash === "#ask") questions.open(book.activeThread);
});
render();
