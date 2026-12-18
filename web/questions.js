import { KnowledgeBase } from "../src/knowledge.js";
import { documents } from "../eval/course-cases.js";

const extra = [
  ["loop", "循环与下标越界", "长度为 n 的数组下标从 0 到 n−1。Python 的 range(start, stop) 不包含 stop，访问 a[i+1] 时还要保证 i+1 小于数组长度。"],
  ["cost", "时间复杂度", "分析循环时先计算核心操作的总次数。规模翻倍后，线性算法的次数约翻倍。每次将规模减半时，轮数随规模呈对数增长。"],
  ["pointer", "双指针", "有序数组的两端分别放置一个指针。若两端之和偏小，考虑能否排除当前左端点与其他位置的全部组合。"],
  ["async", "异步与 Promise", "调用异步函数先得到 Promise。await 只暂停所在异步函数后续步骤。微任务在当前同步代码执行完后处理。"],
  ["join", "SQL 表连接", "INNER JOIN 只保留匹配的行，LEFT JOIN 还会保留左表没有匹配的行，并在右表字段上填入 NULL。"],
  ["slope", "导数和变化率", "割线斜率是函数值之差与自变量之差的比。当自变量增量趋向零时，差商的极限若存在，就是该点的导数。"],
  ["prob", "概率与样本空间", "先列出所有可能结果。只有在每个结果等可能时，才可以直接用有利结果数除以结果总数。"],
  ["equation", "一元一次方程", "等式两边同时加减相同的数，或同时乘除相同的非零数，保持等式成立。求出未知数后代回原式检验。"]
].map(([id, title, content]) => ({ id, title, content }));
const library = new KnowledgeBase([...documents, ...extra]);
const routes = [
  [/越界|indexerror|out of (?:range|bounds)|下标|索引错误/i,"loop","先确定容器长度。出错那一行实际访问的下标是多少？","试着只保留两个元素，把每轮的下标和访问位置分两列写下来。","长度为 3 时，访问 a[i+1] 的最后一个合法 i 是多少？"],
  [/时间复杂度|空间复杂度|大O|[Oo]\(.+?\)|运行时间/,"cost","选一个最常执行的操作。输入规模从 n 变成 2n，它会执行多少次？","先写出每一轮剩下的规模，再把各轮操作次数相加。","比较规模 8 和 16 时，逐个检查和每次减半分别多做几轮？"],
  [/二分|折半|binary search/i,"order","要安全地丢掉半个区间，你需要知道中点两边的数有什么共同性质？","画一条数轴，分别标出中间值、目标值和仍可能包含目标的位置。","在 [2, 5, 9, 12, 18] 中寻找 12，比较 9 以后能排除哪些位置？"],
  [/双指针|两数之和|two sum/i,"pointer","数组是否已经有序？移动一个端点时，两数之和会往哪个方向变化？","先看最小和最大的两个数。排除一个端点前，检查它与其他数还有没有配对机会。","对 [1, 3, 6, 8]，目标是 11。第一对的和是 9，你会移动哪一端？"],
  [/广度|宽度优先|\bBFS\b|无权图|最短路/i,"bfs","每条边的代价一样吗？下一批要访问的点，离起点有多远？","把待访问节点按距离分层，观察新发现的节点应该放在队列哪里。","A 连到 B、C，B 连到 D。先访问 A 后，应该先处理 C 还是 D 才能逐层推进？"],
  [/深度优先|\bDFS\b|回溯/i,"dfs","沿一个分支走到底后，你得保留什么信息才能回到上一个分叉点？","记录当前路径和访问标记，区分进入分支与退出分支时需要做的事。","从 A 走到 B 再到 D，D 没有新邻居时，应回到哪里继续？"],
  [/动态规划|记忆化|斐波那契|\bdp\b/i,"memo","先用一句话定义一个子问题。哪些更小的结果可以帮你算出它？","画出最小的依赖关系，标记重复出现的状态和不需要继续拆分的状态。","把斐波那契数列的第 5 项拆成前两项的和，哪一项被重复计算了？"],
  [/递归|recursion|stack overflow/i,"recursion","每次调用后，问题规模如何变小？最小的情况如何直接得到结果？","只追踪两层调用，分别写出传入值、返回条件和返回值。","如果函数只在 n 等于 0 时返回，而 n 从 3 每次减 2，会停下吗？"],
  [/栈|括号|lifo/i,"stack","你需要优先取出最近放入的元素，还是等待最久的那个？","按放入顺序画出元素，把最近进入的一项标在最上面。","依次放入 A、B，再取出一次，哪项留在栈中？"],
  [/队列|fifo/i,"queue","先画出进入端和离开端。最早进入的元素现在在哪里？","把入队与出队分成两列，记录每一步的队头。","A、B 依次入队，出队一次，再放入 C。下一位是谁？"],
  [/哈希|散列|hash/i,"hash","键、哈希值和存储位置之间是什么关系？不同键可能落在同一处吗？","先找两个落在同一个桶里的键，再考虑如何区分它们。","若按键除以 5 的余数分桶，2 与 7 会出现什么情况？"],
  [/索引|index scan/i,"index","这条查询通过哪些条件筛选数据？哪些字段最先缩小候选范围？","写出过滤条件和索引列顺序，比较读取节省的工作和写入新增的工作。","索引按城市、姓名排列，只知道姓名时能直接缩小到一个城市吗？"],
  [/事务|回滚|rollback/i,"transaction","哪些写入必须一起成功？如果中途失败，哪些中间状态不应留下？","把操作分成开始、写入和提交，想象第二次写入恰好失败。","转账只完成了扣款，收款失败时，怎样检验余额总和是否保持不变？"],
  [/join|左连接|内连接/i,"join","哪一张表的记录即使没有匹配也必须保留？","分别列出能匹配和不能匹配的行，看看两种连接会留下哪些。","学生表中有一名学生没有选课，连接选课表后你希望还能看到他吗？"],
  [/promise|异步|await|微任务|事件循环/i,"async","先圈出同步执行的语句。哪一行开始要等一个异步结果？","分开记录当前调用栈和已经排队的回调，先把同步语句走完。","先打印 A，再注册已完成 Promise 的 then 回调打印 B，最后同步打印 C，哪项要等待？"],
  [/LRU|缓存淘汰/i,"cache","区分首次进入和最后访问。哪个页面距离上次使用最久？","从最近一次访问向前扫描，忽略已见过的页面。","访问顺序 A、B、A、C，容量为 2，C 到来时谁最久没被用过？"],
  [/导数|求导|切线斜率|微分/,"slope","先看相邻两点。函数值变化了多少？自变量变化了多少？","写出差商，先化简，再考虑增量接近 0 时会怎样。","对 f(x)=x²，先展开 (x+h)²−x²，哪一项可以和分母 h 约掉？"],
  [/概率|样本空间|随机变量/,"prob","这次试验有哪些可能的基本结果？它们出现的机会相同吗？","把不同路径分开列出，再标记满足条件的那几种。","抛两次公平硬币，正反和反正应该算一个结果还是两个？"],
  [/报错|bug|error|异常|错误|调试|代码|def\s|function\s|for\s*\(|print\(/i,null,"给出最小输入，写出预期结果和实际结果。它们从哪一步开始不同？","只保留能复现问题的几行，在可疑语句前后分别记录变量值和类型。","试一次空输入、一个元素和两个元素。哪一种最先暴露差异？"]
];

const short = (s, n = 55) => s.replace(/\s+/g," ").slice(0, n);
function equation(text) {
  const m = text.normalize("NFKC").replace(/\s/g,"").replaceAll("−","-")
    .match(/(?<![\d.+\-*/])([+-]?\d{0,5})[xX]([+-]\d{1,5})=(-?\d{1,5})(?![\d.+\-*/xX])/);
  if (!m) return null;
  const a = Number(m[1] + (/\d/.test(m[1]) ? "" : "1"));
  if (a === 0) return null;
  const b = Number(m[2]), c = Number(m[3]);
  return { expression:m[0], a, b, c };
}
function chooseTopic(text) {
  return routes.findIndex(([re]) => re.test(text));
}
function relevant(query, route, notes, math) {
  const id = math ? "equation" : routes[route]?.[1];
  const hits = library.search(query.slice(0, 400), {limit:3});
  const refs = hits.filter(h => h.score >= 0.3 && h.id !== "overview");
  if (id) {
    const target = [...documents,...extra].find(d => d.id === id);
    const exact = library.search(target.title, {limit:20}).find(d => d.id === id);
    const best = hits.find(h => h.id === id) ?? exact;
    if (best) refs.unshift(best);
  }
  if (notes) {
    const own = new KnowledgeBase([{ id:"user-notes",title:"我的参考材料",content:notes }]);
    const match = own.search(query)[0] ?? own.search(notes.slice(0,45))[0];
    refs.unshift(match ?? { id:"user-notes",title:"我的参考材料",snippet:notes.slice(0,200),chunkIndex:0 });
  }
  return [...new Map(refs.map(ref => [ref.id, ref])).values()].slice(0,2);
}

function equationPrompt(eq, text, intent, turn) {
  const {a,b,c,expression} = eq;
  const compact = text.normalize("NFKC").replace(/\s/g,"").replaceAll("−","-");
  const intermediate = compact.match(/^([+-]?\d+)x=(-?\d+)$/i);
  if (turn && intermediate && Number(intermediate[1]) === a && a !== 1) {
    return Number(intermediate[2]) === c-b
      ? "常数项已经消掉了。要把 x 的系数从 " + a + " 变成 1，两边还要同时做什么？"
      : "检查一下常数项的符号。让 " + b + " 变成 0 的那一步，右边的 " + c + " 也做了相同的运算吗？";
  }
  const value = text.normalize("NFKC").trim().match(/^(?:我(?:觉得|算出|认为)?|所以|答案是|结果是)?\s*(?:x\s*(?:=|等于|是|为)\s*)?(-?\d+(?:\.\d+)?)\s*[。！!]?$/i);
  if (value && turn > 0 && intent === "talk") {
    const n = Number(value[1]);
    if (!/x|答案/i.test(text) && n === c-b && a !== 1 && n !== 0) {
      return "如果这是移项后的右边，现在有 " + a + "x = " + n + "。下一步怎样求出一个 x？";
    }
    const lhs = a*n + b;
    return Math.abs(lhs-c)<1e-9
      ? "代回原式后两边相等。你能解释每一步为什么仍然保持等式成立吗？"
      : "试着代入 " + n + "，左边会得到 " + Number(lhs.toPrecision(9)) + "，右边是 " + c + "。你想先检查移项还是除法？";
  }
  if (intent === "example") return "换个式子 3x + 2 = 14。要先消掉常数 2，你会对等式两边做什么？";
  if (!turn) return "先看 " + expression + "。为了只留下含 x 的一项，两边应该同时做什么运算？";
  if (turn === 1 && intent === "hint") return "想让常数项 " + b + " 变成 0。两边同时" + (b < 0 ? "加上 " : "减去 ") + Math.abs(b) + " 后，右边是多少？";
  return "去掉常数项后得到 " + a + "x = " + (c-b) + "。接下来如何把 x 的系数变成 1？也可以输入 x 的值试着代回。";
}

function basicPrompt(session, text, intent, refs, route, math) {
  const turn = session.turnCount;
  const topic = routes[route];
  const last = session.transcript.at(-1)?.content;
  const original = short(session.problem);
  const focus = short(text, 40);
  if (math) return equationPrompt(math, text, intent, turn);
  const snippet = refs[0]?.snippet;
  const line = session.problem.split("\n").find(s => /^\s*(?:for\s+\w+\s+in|while\s|return\s|print\()|\w+\[\w+.*\]/.test(s));
  const question = /[?？]|怎么办|为什么|如何|怎么/.test(text);
  const stuck = /不知道|不懂|没思路|不会|不明白|给.*提示/.test(text) || intent === "hint";
  const compare = session.problem.match(/([^，。？\n]{1,18})(?:和|与|vs\.?)([^，。？\n]{1,18}?)(?:的区别|有什么区别|有何不同|有什么不同|怎么选)/i);
  const prompts = topic ? topic.slice(2) : [];
  if (intent === "example" || /举个?例|比如呢|打个比方/.test(text)) {
    return prompts[2] ?? (snippet
      ? "从这句材料出发：“" + short(snippet,70) + "” 如果换掉其中一个条件，你能构造一个不再成立的例子吗？"
      : "先做一个最小对照实验。只改变“" + original + "”中的一个条件，其他都不动。你预计哪一点会发生变化？");
  }
  if (intent === "check") return "回看“" + short(session.problem,36) + "”。如果换一个边界条件或反例，你的解释还站得住吗？请给出一个可以验证的预测。";
  if (turn === 0 && line) return "先看这一行：" + short(line,90) + "\n" + (prompts[0] ?? "用最小输入走一遍，执行到这里时每个变量的值是多少？");
  if (turn && route === 0 && line) {
    const access = session.problem.match(/([a-zA-Z_]\w*)\[([a-zA-Z_]\w*)\s*\+\s*(\d+)\]/);
    if (access && session.hints === 0 && (stuck || /最后|越界|长度/.test(text))) {
      return "看表达式 " + access[0] + "。如果 " + access[2] + " 已经是最后一个合法下标，再加 " + access[3] + " 会访问哪个位置？";
    }
  }
  if (compare && !turn) return "先给“" + compare[1] + "”和“" + compare[2] + "”同一个任务。你更关心它们的结果、执行步骤，还是使用条件？";
  if (stuck) {
    const hint = session.hints === 0 ? prompts[1] : prompts[2];
    if (hint && hint !== last) return (hint.endsWith("？") ? hint : hint + "你能先写出第一步吗？");
    if (snippet) return "试着从讲义中提取一个条件：“" + short(snippet,85) + "” 这句话能解释原题的哪一步？";
    return "把问题缩成一道填空题：“我已经知道 ___，还需要弄清 ___”。结合“" + original + "”，你能填上其中一项吗？";
  }
  if ((question || !turn || session.route !== route) && prompts[0] && prompts[0] !== last) return prompts[0];
  if (snippet && (!turn || question)) {
    return "有一条相关线索：“" + short(snippet,80) + "” 其中哪个条件与你问的“" + focus + "”有关？";
  }
  if (prompts.length && turn === 1) return "你提到“" + focus + "”。" + prompts[1] + "据此你会怎样往下推？";
  if (prompts.length && turn === 2 && prompts[2] !== last) return "用一个小例子检验“" + focus + "”。" + prompts[2];
  if (!turn) {
    const subject = original.replace(/^(请问|请解释|为什么|怎么理解|如何理解|什么是|如何|怎么)/,"").replace(/[？?。]$/,"");
    if (/为什么|原因|为何/.test(text)) return "关于“" + subject + "”，先区分现象和推测。你已经观察到什么？哪个条件改变时，这个现象可能消失？";
    if (/是什么|什么是|意思|定义/.test(text)) return "先说说你在什么场景里看到了“" + subject + "”。你能给一个具体例子，或者贴一段原文吗？";
    return "我们一起拆解“" + original + "”。你能先列出一个已知条件和你希望得到的结果吗？";
  }
  const follow = ["哪条已知条件支持这个判断？", "能用一个具体例子验证它吗？", "如果把最重要的前提反过来，结论会不会改变？", "回到最初的问题，还差哪一步才能说清楚？"];
  return "你提到“" + focus + "”。" + follow[(turn-1) % follow.length];
}

export function newQuestion(question, notes = "") {
  const problem = question.trim();
  if (!problem || problem.length > 6000 || notes.length > 12000) throw new Error("问题需为 1 至 6000 字，参考材料最多 12000 字。");
  const session = { id:crypto.randomUUID(), topic:short(problem,42), problem, notes:notes.trim(),
    updatedAt:new Date().toISOString(), transcript:[], turnCount:0, route:-1, hints:0, status:"active" };
  return continueQuestion(session,problem);
}

export function continueQuestion(original, input, intent = "talk") {
  const text = input.trim();
  if (!text || text.length > 6000 || original.status !== "active") throw new Error("请输入 1 至 6000 字的内容。");
  const session = structuredClone(original);
  const turn = session.turnCount;
  if (intent === "finish") {
    if (text.length < 8) throw new Error("请用至少 8 个字总结你的推理，或返回继续讨论。");
    session.status = "completed";
    session.transcript.push({role:"student",content:text},{role:"assistant",content:"已记录这次复盘。你可以在学习记录中查看完整对话和参考依据。"});
  } else {
    const switchTo = intent === "talk" ? chooseTopic(text) : -1;
    const route = switchTo < 0 ? session.route : switchTo;
    const math = (intent === "talk" && equation(text)) || (switchTo < 0 ? session.math ?? null : null);
    const query = !turn || switchTo >= 0 ? text : session.problem + " " + (intent === "talk" ? text : "");
    const refs = relevant(query,route,session.notes,math);
    let content = basicPrompt(session,text,intent,refs,route,math);
    if (content === session.transcript.at(-1)?.content) content = "换个角度。针对“" + short(session.problem,40) + "”，目前哪一步最难说明理由？可以贴出你已经尝试的步骤。";
    if (/直接.*答案|给我答案|直接解答/.test(text)) content = "先保留最后一步，试着做一个判断。\n" + content;
    session.transcript.push({role:"student",content:text,intent},{role:"assistant",provider:"guide",content,sources:refs});
    session.math = math;
    session.route = route;
    session.turnCount++;
    if (intent === "hint") session.hints++;
  }
  session.updatedAt = new Date().toISOString();
  return session;
}
