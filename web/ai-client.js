export const providerNames = {
  cloud: "云端 AI · GPT-4.1 mini", device:"设备 AI · Qwen 0.5B",
  local:"本机 AI · Qwen 1.5B", guide:"基础引导 · 规则模式", qwen:"设备 AI"
};

export function loadPuter() {
  if (window.puter?.ai?.chat) return Promise.resolve(window.puter);
  return new Promise((resolve,reject) => {
    const script = document.createElement("script");
    const fail = () => {
      clearTimeout(timer);
      script.remove();
      reject(new Error("未能加载 Puter。请检查网络，或切换到设备 AI。"));
    };
    const timer = setTimeout(fail,15000);
    script.src = "https://js.puter.com/v2/";
    script.referrerPolicy = "no-referrer";
    script.onload = () => {
      clearTimeout(timer);
      if (window.puter?.ai?.chat) resolve(window.puter);
      else fail();
    };
    script.onerror = fail;
    document.head.append(script);
  });
}

export async function cloudChat(puter, messages, signal) {
  if (!puter?.auth?.isSignedIn()) throw new Error("需要先连接 Puter 账号。");
  const result = await puter.ai.chat(messages, false, {
    model:"gpt-4.1-mini", max_tokens:1400, stream:false, signal
  });
  const content = result?.message?.content;
  return Array.isArray(content) ? content.map(part => part?.text || "").join("\n") : content;
}

export async function localChat(messages, signal, request = fetch) {
  const response = await request("/api/ask", {
    method:"POST", headers:{"content-type":"application/json","x-learnloop":"question"},
    body:JSON.stringify({messages}), signal, redirect:"error"
  });
  if (!response.ok) throw new Error("本机 Qwen 暂时不可用，请检查 8081 端口的推理服务。");
  return (await response.json()).content;
}

// One model per window, with explicit cancellation. A cancelled worker never answers a later turn.
export function deviceModel(progress) {
  let worker;
  let active;
  const dispose = () => {
    worker?.terminate();
    worker = null;
    active?.reject(new Error("已停止设备推理。"));
    active = null;
  };
  function run(data,signal) {
    return new Promise((resolve,reject) => {
      if (signal.aborted || active) return reject(new Error("当前无法启动推理。"));
      if (!worker) worker = new Worker(new URL("./ask-worker.js", import.meta.url), {type:"module"});
      const job = active = { reject };
      const done = (result,error) => {
        if (active !== job) return;
        signal.removeEventListener("abort",dispose);
        active = null;
        if (error) {
          dispose();
          reject(new Error("设备模型未能运行。请检查网络和设备内存，或尝试云端 AI。"));
        } else resolve(result);
      };
      signal.addEventListener("abort",dispose,{once:true});
      worker.onerror = () => done(null,true);
      worker.onmessage = ({data}) => {
        if (active !== job) return;
        if (data.type === "progress") progress("加载设备模型 · " + data.mb + " MB");
        else if (data.type === "ready") done(true);
        else if (data.type === "reply") done(data.reply);
        else done(null,true);
      };
      worker.postMessage(data);
    });
  }
  return {
    dispose,
    async chat(messages,signal) {
      if (!worker) {
        progress("正在加载设备模型，首次约 550 MB…");
        await run({type:"load"},signal);
      }
      progress("设备 AI 正在回答…");
      return run({type:"generate",messages},signal);
    }
  };
}
