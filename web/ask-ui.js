import { newQuestion, continueQuestion } from "./questions.js";
import { prepareTurn, modelMessages, completeTurn } from "./dialogue.js";
import { providerNames, loadPuter, cloudChat, localChat, deviceModel } from "./ai-client.js";

const samples = [
  ["课文理解", "最后一句为什么写灯，没有直接写外婆的心情？",
    "天色暗下来，外婆又把门前的灯拉亮了。我说，末班车已经开走了。她把围裙上的水擦了又擦，只说，路上黑。那盏灯，一直亮到天明。"],
  ["科学探究", "为什么白天的天空看起来是蓝色的，日落时却偏红？能举个生活中的例子吗？"],
  ["代码调试", "这段 Python 代码最后为什么会越界？请解释并给出修改方案。\na = [2, 4, 6]\nfor i in range(len(a)):\n    print(a[i+1])"]
];
const cloudNotice = "云端会通过 Puter 将本次讨论的原文、问题和近期对话发给模型服务。需要登录，可能消耗你个人的 Puter 额度或产生费用。请勿提交隐私、密钥或保密内容。";

export function mountQuestions({ $, element, button, message, dialog, confirmAction, save, render, getBook }) {
  const input = $("#question");
  const notes = $("#notes");
  const status = $("#askStatus");
  const modelState = $("#modelState");
  const ai = $("#enableAI");
  const current = () => getBook().threads.find(t => t.id === getBook().activeThread);
  const drafts = new Map();
  const local = document.documentElement.dataset.localAi === "true" && location.hostname === "127.0.0.1";
  const device = deviceModel(text => { modelState.textContent = text; });
  const approved = new Set();
  let mode = local ? "local" : "cloud";
  let reviewing = false;
  let pending;
  let puter;
  let deviceApproved = false;

  function show(threadId) {
    const book = getBook();
    if (pending) cancel();
    if (book.activeThread !== threadId) {
      drafts.set(book.activeThread, input.value);
      input.value = drafts.get(threadId) ?? "";
      reviewing = false;
      status.textContent = "";
    }
    book.view = "ask";
    book.activeThread = threadId;
    window.history.replaceState(null, "", location.pathname + location.search + "#ask");
    $("#panel").close();
    render();
    save();
    window.scrollTo(0,0);
  }
  function cancel() {
    pending?.controller.abort();
    pending = null;
    status.textContent = "已停止。本轮未保存，输入仍保留。";
    draw();
  }
  function switchMode(next) {
    if (mode === "cloud" && next !== mode) approved.clear();
    if (mode === "device" && next !== mode) device.dispose();
    mode = next;
    $("#panel").close();
    status.textContent = "";
    draw();
    input.focus();
  }
  function chooseMode() {
    const box = dialog("选择对话方式");
    const choices = [
      ...(local ? [["local","本机 llama.cpp 服务，可直接对话，内容保留在本机。"]] : []),
      ["cloud","适合课文解读和跨学科问答。通过 Puter 登录，使用个人额度。"],
      ["device","在当前浏览器推理，首次下载约 550 MB。小模型的理解能力有限。"],
      ["guide","仅按规则拆题和检索讲义，无需模型。适合练习，不提供通用智能问答。"]
    ];
    for (const [id,description] of choices) {
      const item = button(box,providerNames[id] + (id === mode ? " · 当前" : ""),() => switchMode(id),"modeChoice");
      element(item,"span",description);
    }
    if (puter?.auth?.isSignedIn()) button(box,"退出 Puter 登录",() => {
      approved.clear();
      puter.auth.signOut();
      $("#panel").close();
      draw();
    });
  }
  ai.onclick = chooseMode;

  function authorize(session, start) {
    const box = dialog("使用云端 AI 回答这次讨论？");
    element(box,"p",cloudNotice);
    element(box,"p","确认后，同一讨论内的后续发言将继续使用云端。换一篇文章或开始新讨论时会再次确认。");
    const connect = button(box,"连接 Puter",async () => {
      connect.disabled = true;
      try {
        connect.textContent = "正在连接…";
        puter = await loadPuter();
        if (!$("#panel").open || !box.contains(connect)) return;
        connect.textContent = puter.auth.isSignedIn() ? "确认发送" : "登录并发送";
        connect.disabled = false;
        connect.onclick = async () => {
          connect.disabled = true;
          try {
            if (!puter.auth.isSignedIn()) await puter.auth.signIn();
            if (!$("#panel").open || !box.contains(connect)) return;
            if (!puter.auth.isSignedIn()) throw new Error("sign in");
            approved.add(session.id);
            $("#panel").close();
            start();
          } catch {
            detail.textContent = "登录未完成。请允许弹窗后重试，或选择设备 AI。";
            connect.disabled = false;
          }
        };
      } catch {
        connect.textContent = "重新连接";
        connect.disabled = false;
        detail.textContent = "无法连接 Puter，尚未发送内容。你也可以使用设备 AI。";
      }
    },"primary");
    button(box,"其他方式",chooseMode);
    const detail = element(box,"p");
  }

  function commit(session, intent) {
    const book = getBook();
    book.activeThread = session.id;
    book.threads = [session, ...book.threads.filter(t => t.id !== session.id)];
    if (intent === "talk" || intent === "finish") input.value = "";
    if (session.turnCount === 1 && intent === "talk") {
      notes.value = "";
      $("#materials").open = false;
      drafts.delete(undefined);
    }
    reviewing = false;
    status.textContent = "";
    save();
    draw();
    if (session.status === "active" && window.innerWidth > 800 && book.view === "ask") input.focus();
  }

  async function answer(session, intent) {
    const controller = new AbortController();
    const job = pending = { session, controller };
    const limit = mode === "device" ? 300000 : 65000;
    const timer = setTimeout(() => {
      if (pending !== job) return;
      controller.abort();
      pending = null;
      draw();
      status.textContent = "模型响应超时。输入已保留，请重试或切换方式。";
    }, limit);
    status.textContent = "";
    draw();
    try {
      const messages = modelMessages(session,mode);
      const signal = controller.signal;
      const reply = mode === "cloud" ? await cloudChat(puter,messages,signal) :
        mode === "local" ? await localChat(messages,signal) : await device.chat(messages,signal);
      if (pending !== job || signal.aborted) return;
      const finished = completeTurn(session, reply, mode);
      pending = null;
      commit(finished,intent);
    } catch (error) {
      if (pending !== job) return;
      pending = null;
      draw();
      status.textContent = controller.signal.aborted ? "模型响应超时。输入已保留，请重试或切换方式。" :
        mode === "cloud" ? "云端未返回回答，请检查 Puter 登录、可用额度或网络。输入已保留。" :
        error.message || "生成未完成，请重试。";
      button(status,"切换方式",chooseMode);
    } finally {
      clearTimeout(timer);
    }
  }
  function submit(text, intent = "talk") {
    if (pending) return;
    const prior = current();
    try {
      if (mode === "guide" || intent === "finish") {
        commit(prior ? continueQuestion(prior,text,intent) : newQuestion(text,notes.value),intent);
        return;
      }
      const session = prepareTurn(prior,text,prior ? "" : notes.value,intent);
      const start = () => answer(session,intent);
      if (mode === "cloud" && (!approved.has(session.id) || !puter?.auth?.isSignedIn())) {
        authorize(session,start);
      } else if (mode === "device" && !deviceApproved) {
        confirmAction("在浏览器中运行 Qwen",
          "首次从 jsDelivr 和 Hugging Face 下载推理组件及模型，约 550 MB。生成速度取决于设备，问题在浏览器内处理。", "下载并回答",() => {
            $("#panel").close();
            deviceApproved = true;
            start();
          });
      } else start();
    } catch (error) { status.textContent = error.message; }
  }

  function records(box) {
    if (!getBook().threads.length) return;
    element(box, "h3", "自由提问");
    for (const session of getBook().threads) {
      const row = element(box,"section","","record");
      element(row,"strong",session.topic);
      element(row,"p",new Date(session.updatedAt).toLocaleDateString() + " · " + session.turnCount + " 轮" +
        (session.status === "completed" ? " · 已复盘" : ""));
      button(row, session.status === "completed" ? "回看讨论" : "继续讨论", () => show(session.id));
      button(row,"删除",() => confirmAction("删除这次讨论", "这条问题、参考材料和全部追问将从当前浏览器中移除。","删除",() => {
        const book = getBook();
        book.threads = book.threads.filter(t => t.id !== session.id);
        drafts.delete(session.id);
        if (book.activeThread === session.id) {
          book.activeThread = undefined;
          input.value = "";
          reviewing = false;
        }
        approved.delete(session.id);
        if (pending?.session.id === session.id) cancel();
        $("#panel").close();
        render();
        save();
      }), "danger");
    }
    if (Object.values(getBook().sessions).some(s => s.turnCount) || getBook().archive.length) element(box,"h3","主题练习");
  }
  function draw() {
    const session = pending?.session ?? current();
    const done = session?.status === "completed";
    const waiting = Boolean(pending);
    ai.disabled = waiting;
    input.disabled = waiting;
    notes.disabled = waiting;
    modelState.textContent = providerNames[mode] + (waiting ? " · 正在回答…" : "");
    $("#privacy").textContent = mode === "cloud" ? "首次发送需确认并登录 Puter · 可能产生费用 · AI 回答请核实" :
      mode === "guide" ? "基础引导只使用固定规则和讲义" : "本机处理 · 记录存放在当前浏览器 · AI 回答请核实";
    $("#welcome").hidden = $("#examples").hidden = $("#materials").hidden = Boolean(session);
    $("#newThread").hidden = !session;
    $("#askForm").hidden = done;
    $("#askLabel").textContent = session ? "自由提问 · " + session.turnCount + " 轮" : "自由提问";
    $("#askTitle").textContent = session ? (done ? "讨论复盘" : "一起推理") : "你想弄懂什么？";
    const log = $("#discussion");
    log.replaceChildren();
    if (session?.notes) {
      const details = element(log, "details");
      element(details,"summary","我提供的参考材料");
      element(details,"p",session.notes);
    }
    if (session) for (const turn of session.transcript) message(turn,log);
    const actions = $("#askActions");
    actions.replaceChildren();
    if (done) {
      button(actions,"继续讨论",() => {
        session.status = "active";
        save();
        draw();
      });
      button(actions,"再问一个问题",() => show(undefined),"primary");
    } else if (waiting) {
      button(actions,"停止生成",cancel);
    } else if (session) {
      if (reviewing) {
        element(actions,"strong","你现在怎么解释最初的问题？");
        button(actions,"返回讨论",() => { reviewing = false; draw(); });
      } else {
        button(actions,"给我提示",() => submit("我还没想明白，给我一点提示。","hint"));
        button(actions,"换个例子",() => submit("请举一个相似的例子。","example"));
        button(actions,"检验思路",() => submit("我该怎么检验自己的想法？","check"));
        button(actions,"写下复盘",() => { reviewing = true; draw(); input.focus(); });
      }
    }
    $("#askSend").disabled = waiting;
    $("#askSend").textContent = !session ? "开始讨论" : reviewing ? "保存复盘" : "发送";
    input.rows = session ? 3 : 4;
    input.placeholder = !session ? "例如，这篇课文里，哪个细节最能表现人物的心情？" :
      reviewing ? "用至少 8 个字写下自己的解释和适用条件…" : "补充细节、写出你的推理，或继续追问…";
    const recent = $("#recent");
    recent.replaceChildren();
    if (!session && getBook().threads.length) {
      element(recent,"h2","最近讨论");
      for (const t of getBook().threads.slice(0,3)) button(recent,t.topic,() => show(t.id));
    }
    log.scrollTop = log.scrollHeight;
  }
  for (const [kind, question, passage] of samples) {
    const sample = button($("#exampleList"),"",() => {
      input.value = question;
      if (!notes.value || samples.some(([, , text]) => text === notes.value)) {
        notes.value = passage ?? "";
        $("#materials").open = Boolean(passage);
      }
      input.focus();
    });
    element(sample,"strong",kind);
    element(sample,"span",question.split("\n")[0]);
  }
  $("#noteFile").onchange = async event => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    try {
      if (!/\.(txt|md)$/i.test(file.name) || file.size > 50000) throw new Error();
      const text = await file.text();
      if (!text.trim() || text.length > 12000 || text.includes("\u0000")) throw new Error();
      if (pending || current()) return;
      const use = () => { notes.value = text; status.textContent = ""; $("#panel").close(); };
      if (notes.value.trim()) confirmAction("替换参考材料？","导入后，已填写的材料会被新文件替换。","替换",use);
      else use();
    } catch { status.textContent = "请选择不超过 12000 字的 UTF-8 文本文件（.txt 或 .md）。"; }
  };
  $("#newThread").onclick = () => show(undefined);
  $("#askForm").onsubmit = event => {
    event.preventDefault();
    submit(input.value,reviewing ? "finish" : "talk");
  };
  input.onkeydown = event => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
      event.preventDefault();
      $("#askForm").requestSubmit();
    }
  };
  return { render:draw, records, open:show, clear() {
    if (pending) cancel();
    approved.clear();
    device.dispose();
    drafts.clear();
    reviewing = false;
    status.textContent = notes.value = input.value = "";
  }};
}
