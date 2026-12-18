import { createSession } from "../src/domain.js";
import { inferSignal, nextTurn, finishReflection } from "../src/engine.js";
import { KnowledgeBase } from "../src/knowledge.js";
import { documents } from "../eval/course-cases.js";

const library = new KnowledgeBase(documents);
export const lessons = [
  {
    id: "binary", title: "二分查找", name: "缩小搜索范围", icon: "search",
    problem: "在这个升序数组里查找 23。先比较中间的数，再决定下一步。",
    tiles: ["3","7","11","15","19","23","28"], mark: 3, tag: "中间值", key: "目标 23",
    question: "比较 15 和 23 之后，应该保留哪一段继续查找？",
    options: ["左侧 3 个数","右侧 3 个数","保留整个数组"], correct: 1,
    accept: /右|大于15|19.*28|后[三3]/, reject: /左|整个|前[三3]/,
    why: "左边的数和 15 是什么关系？试着说明为什么能排除它们。",
    hints: ["先比较目标和中间值，哪个更大？","数组从小到大排列，15 左边最大的数是多少？","如果左边的数都比 15 小，它们有没有可能等于 23？"],
    reason: /有序|升序|从小到大|递增|左.{0,12}(小|低|不超过|不大于|≤|<)|都小于/,
    transfer: "如果数组没有排好序，这种排除方法还可靠吗？请用自己的话解释原因。",
    concept: "升序数组 中间值 排除左半边", weak: "利用有序性排除一侧"
  },
  {
    id: "stack", title: "栈与括号", name: "找到配对的括号", icon: "stack",
    problem: "从左往右读这串括号。现在刚读到第一个右括号 ]。",
    tiles: ["(","{","[","]","}",")"], mark: 3, tag: "当前位置", key: "括号匹配",
    question: "现在应该先取出哪个左括号，和 ] 做比较？",
    options: ["圆括号 (","花括号 {","方括号 ["], correct: 2,
    accept: /方|中括|第三|\[|最近|栈顶/, reject: /圆括|花括|大括|第一个/,
    why: "为什么不能先拿最早出现的左括号？说说这些左括号进栈和出栈的顺序。",
    hints: ["想想套在最里面的是哪一对。","三个左括号依次入栈，哪一个离栈顶最近？","把它们想成叠起来的盘子，最后放上去的盘子会在什么位置？"],
    reason: /后进先出|先进后出|栈顶|最近|最后|后入先出|最里|lifo/i,
    transfer: "如果输入变成 ([)]，你在哪一步会发现不匹配？说说判断依据。",
    concept: "栈 括号匹配 左括号", weak: "用后进先出检查嵌套"
  },
  {
    id: "queue", title: "循环队列", name: "让下标绕回起点", icon: "queue",
    problem: "队列有 5 个位置，下标为 0 到 4。下标 0 和 1 已空出，刚刚写入位置 4。",
    tiles: ["空","空","C","D","E"], mark: 4, tag: "刚写入", key: "容量 5",
    question: "下一次写入应该使用哪个下标？",
    options: ["下标 0","下标 1","下标 5"], correct: 0,
    accept: /0|零|开头|起点/, reject: /下标[15]$|^[15]$/,
    why: "把下标加一后，怎样用容量把它限制在 0 到 4 之间？",
    hints: ["数组里有下标 5 吗？","想象把数组的两头接成环。","算一算 (4 + 1) 除以 5 的余数。"],
    reason: /取模|取余|余数|%|回到|绕回|循环|开头|起点/,
    transfer: "如果容量改成 8，下标从 7 向前走两步会到哪里？请说明计算过程。",
    concept: "循环队列 下标 取模", weak: "用取模处理下标越界"
  },
  {
    id: "recursive", title: "递归调用", name: "为递归找到出口", icon: "recursion",
    problem: "计算从 1 到 n 的和。每次把 n 减一，并把当前的 n 加到余下的结果上。",
    tiles: ["f(4)","f(3)","f(2)","f(1)","f(0)"], mark: 4, tag: "终止条件", key: "递归求和",
    question: "若在 n = 0 时停止调用，f(0) 应该返回什么？",
    options: ["返回 1","返回 0","继续调用"], correct: 1,
    accept: /0|零/, reject: /继续|^1$|返回1/,
    why: "把这个值代回 f(1) = 1 + f(0)，它为什么能让求和结果保持正确？",
    hints: ["从 1 加到 1 的和是多少？","要让 1 + f(0) 等于 1，第二项能改变和吗？","找一个与任何数相加都不改变原数的值。"],
    reason: /不变|不影响|没有|空|1\s*[+＋]\s*0|加零|加上0|等于1|终止|单位元/,
    transfer: "如果忘记设置终止条件，每次调用仍把 n 减一，会出现什么问题？",
    concept: "递归 终止条件 调用栈", weak: "选择正确的递归终止值"
  },
  {
    id: "sort", title: "归并排序", name: "保持相等元素的顺序", icon: "sort",
    problem: "A 和 B 的键值都是 5。A 来自左半区，原本排在 B 前面。现在要合并两个有序区间。",
    tiles: ["2","5ᴬ","5ᴮ","8"], mark: 1, tag: "左侧候选", key: "稳定排序",
    question: "要让合并后的排序保持稳定，遇到相等的键先取哪一个？",
    options: ["先取 B","任选一个","先取 A"], correct: 2,
    accept: /a|左|前面/i, reject: /先取b|任选|^b$/i,
    why: "如果先取 B，原来两个相等元素之间的什么关系会改变？",
    hints: ["只关注两个 5 的先后关系。","给它们贴上不同名字，想想原本谁排在前面。","稳定性要求键值相等时，保留它们在输入中的相对位置。"],
    reason: /相对|先后|顺序|次序|原来|原本|前面|颠倒|反转/,
    transfer: "按成绩排序时，稳定排序对原本按报名时间排列的同分学生有什么意义？",
    concept: "归并排序 稳定性 相等", weak: "保持相同键值的相对顺序"
  },
  {
    id: "cache", title: "LRU 缓存", name: "选择要淘汰的页面", icon: "clock",
    problem: "缓存容量为 3。依次访问 A、B、C、A 后，新的页面 D 到来。下方按访问时间排列。",
    tiles: ["A","B","C","A","D"], mark: 4, tag: "新请求", key: "容量 3",
    question: "按最近最少使用策略，这时要淘汰哪个页面？",
    options: ["页面 B","页面 A","页面 C"], correct: 0,
    accept: /b/i, reject: /^(页面)?[ac]$/i,
    why: "A 虽然最早进入缓存，为什么这次可以留下？试着比较每个页面最后一次被访问的时间。",
    hints: ["同一页面多次出现时，只看最后一次访问。","从 D 的左边往回找，哪个页面离 D 最远才首次出现？","分别写出 A、B、C 最后出现的位置，再比较。"],
    reason: /最近|最久|最后|再次|又被|重新|刚刚|第二次|访问时间|更新/,
    transfer: "如果采用先进先出策略，结果会有什么不同？解释它和 LRU 的区别。",
    concept: "LRU 缓存 淘汰", weak: "区分首次进入与末次访问"
  }
];

export function begin(lesson, previous) {
  const session = createSession({ learnerId: "browser", topic: lesson.title, objective: lesson.weak, problem: lesson.problem });
  const review = previous?.misses > 0;
  const intro = review ? "上次卡在“" + lesson.weak + "”。" + lesson.hints[0] + "\n" :
    previous?.status === "completed" ? "这次试着不看提示，先做判断，再说依据。\n" : "";
  session.transcript[0].content = intro + lesson.question;
  return { ...session, lesson: lesson.id, step: 0, misses: 0, attempt: (previous?.attempt ?? 0) + 1 };
}

export function respond(state, lesson, text) {
  const message = text.trim();
  if (!message || message.length > 500 || state.status !== "active") throw new Error("请输入 1 至 500 字的回答。");
  if (state.step === 2) {
    if (message.length < 10 || new Set(message).size < 5 || /不知道|给我答案|没思路/.test(message)) {
      throw new Error("用至少 10 个字写下判断和理由。可以从“因为……所以……”开始。");
    }
    const { session } = finishReflection(state, message);
    session.step = 3;
    session.transcript.at(-1).content = "已记录你的反思。下次复习时，试着先回忆“" + lesson.weak + "”，再看提示。";
    return session;
  }
  const normalized = message.replace(/\s/g, "");
  const choice = lesson.options.indexOf(message);
  const request = inferSignal(message) === "answer_request";
  const needsHint = /不知道|没思路|提示|不会|不确定/.test(message);
  const matches = choice >= 0 ? choice === lesson.correct : lesson.accept.test(normalized) && !lesson.reject.test(normalized);
  const explained = normalized.length >= 5 && lesson.reason.test(normalized) && !/不对|不正确|不是升序|不是有序|左边都大于/.test(normalized);
  const progress = !request && !needsHint && (state.step === 0 ? matches : explained);
  const signal = request ? "answer_request" : progress ? (state.step ? "reasoned" : "partial") : "uncertain";
  const { session } = nextTurn(state, message, { signal });
  let reply;
  if (progress) {
    session.step++;
    reply = session.step === 1 ? lesson.why : "你提到了关键依据。再换个条件想一想。\n" + lesson.transfer;
  } else {
    const hint = lesson.hints[Math.min(state.misses, 2)];
    session.misses++;
    if (!session.profile.misconceptions.includes(lesson.weak)) session.profile.misconceptions.push(lesson.weak);
    const prefix = request ? "先不揭晓答案。" : choice >= 0 ? "再检查一下这个选择。" : "";
    reply = prefix + (state.step === 1 ? lesson.why + "\n" : "") + hint;
  }
  const last = session.transcript.at(-1);
  last.content = reply;
  last.sources = library.search(lesson.concept + " " + message, { limit: 2 });
  if (!last.sources.length) last.sources = library.search(lesson.concept, { limit: 1 });
  return session;
}
