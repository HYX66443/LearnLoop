import test from "node:test";
import assert from "node:assert/strict";
import { prepareTurn, completeTurn, modelMessages } from "../web/dialogue.js";
import { cloudChat, localChat, deviceModel } from "../web/ai-client.js";

test("open discussion sends the passage and responds to the student's interpretation", () => {
  const passage = "外婆说，路上黑。那盏灯，一直亮到天明。";
  const request = prepareTurn(null,"这个结尾怎么理解？",passage);
  assert.equal(request.transcript.length,1);
  const a = completeTurn(request,"灯也许象征牵挂。你怎么看「天明」？","cloud");
  const b = prepareTurn(a,"我觉得她还在等人。");
  const messages = modelMessages(b);
  assert.deepEqual(messages.map(m => m.role),["system","user","assistant","user"]);
  assert.ok(messages[1].content.includes(passage));
  assert.equal(messages[2].content,a.transcript[1].content);
  assert.equal(messages[3].content,"我觉得她还在等人。");
  assert.match(modelMessages(b,"local").at(-1).content,/紧扣原文/);
  const direct = prepareTurn(a,"请直接回答作者想表达什么。");
  assert.equal(modelMessages(direct,"local").at(-1).content,direct.transcript.at(-1).content);
  const science = prepareTurn(a,"白天的天空为什么是蓝色的？");
  assert.equal(modelMessages(science,"local").at(-1).content,science.transcript.at(-1).content);
  assert.equal(JSON.stringify(modelMessages(prepareTurn(null,"为什么天是蓝的？"))).includes(passage),false);
});

test("model can explain, answer directly, include code, or ask a question", () => {
  const q = prepareTurn(null,"请直接回答，不需要反问。");
  for (const reply of ["答案是 5。","代码示例\n" + "~~~\nprint(5)\n~~~","深入解释。".repeat(110),"哪些字说明了这一点？"]) {
    const a = completeTurn(q,reply,"local");
    assert.equal(a.transcript[1].content,reply);
    assert.equal(a.transcript[1].provider,"local");
  }
  assert.throws(()=>completeTurn(q," ","cloud"));
});

test("long original and materials remain available in later cloud turns", () => {
  const passage = "段".repeat(11990)+"尾声来了";
  let s=prepareTurn(null,"为什么要这样结尾？",passage);
  for (let i=0;i<11;i++) s=prepareTurn(completeTurn(s,"你的理解有依据。","cloud"),"再解释一下"+i);
  const msgs=modelMessages(s);
  assert.equal(msgs.length,18);
  assert.match(msgs[1].content,/为什么要这样结尾/);
  assert.match(msgs[1].content,/尾声来了/);
  assert.equal(msgs.at(-1).content,"再解释一下10");
  assert.throws(()=>prepareTurn(null,"长文",passage+"继续".repeat(8)));
});

test("device context retrieves a referenced paragraph and preserves student intent", () => {
  const t = prepareTurn(null,"给我第二段的提示，重点看第2段","前文".repeat(1300)+"\n母亲收起了车票。\n"+"后文".repeat(1500),"hint");
  const messages=modelMessages(t,"device");
  assert.match(messages[0].content,/只要提示/);
  assert.match(messages[1].content,/车票/);
  assert.ok(messages[1].content.length < 1500);
});

test("cloud adapter requires authentication and passes the actual conversation and abort signal", async () => {
  const messages = modelMessages(prepareTurn(null,"光如何传播？"));
  const signal = AbortSignal.timeout(2000);
  await assert.rejects(cloudChat(null,messages,signal),/登录|连接/);
  const puter = { auth:{isSignedIn:()=>true}, ai:{chat:async (dialogue,testMode,options)=>{
    assert.equal(dialogue,messages);
    assert.equal(options.signal,signal);
    assert.equal(testMode,false);
    assert.equal(options.model,"gpt-4.1-mini");
    return {message:{content:[{type:"text",text:"光传播的方向"}]}};
  }}};
  assert.equal(await cloudChat(puter,messages,signal),"光传播的方向");
});

test("local inference stays same-origin and surfaces outages", async () => {
  const messages = modelMessages(prepareTurn(null,"这篇课文怎么理解？"),"local");
  const request = async (url,options) => {
    assert.equal(url,"/api/ask");
    assert.deepEqual(JSON.parse(options.body).messages,messages);
    return Response.json({content:"从第一段开始看。"});
  };
  assert.match(await localChat(messages,undefined,request),/第一段/);
  await assert.rejects(localChat(messages,undefined,async()=>new Response(null,{status:503})),/不可用/);
});

test("cancelling an on-device response releases the worker", async t => {
  let stopped = false;
  const original = globalThis.Worker;
  globalThis.Worker = class {
    postMessage(data) { if (data.type==="load") this.onmessage({data:{type:"ready"}}); }
    terminate() { stopped = true; }
  };
  t.after(()=>{globalThis.Worker=original;});
  const client=deviceModel(()=>{});
  const abort=new AbortController();
  const waiting=client.chat([],abort.signal);
  await Promise.resolve();
  abort.abort();
  await assert.rejects(waiting,/停止/);
  assert.equal(stopped,true);
});
