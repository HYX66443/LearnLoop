import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { createReadStream } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { EMBEDDING_MODEL } from "./embeddings.js";

const asset = name => fileURLToPath(new URL("../data/" + name, import.meta.url));
export const bge = {
  model: EMBEDDING_MODEL, port: 8082, file: "bge-zh-f16.gguf",
  sha256: "ab9b81d9cd329c712eee379cf0068eabe6a5e2a01d0def61535eba9384085e2c",
  args: ["--embedding", "--pooling", "cls", "--ctx-size", "4096", "--batch-size", "4096",
    "--ubatch-size", "4096", "--parallel", "8", "--threads", "4"]
};
export const qwen = {
  model: "qwen2.5-1.5b-instruct", port: 8081, file: "qwen2.5-1.5b-instruct-q4_k_m.gguf",
  sha256: "6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e",
  args: ["--ctx-size", "8192", "--threads", "6", "--parallel", "1"]
};

export async function checkWeights({ file, sha256 }) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(asset(file))) hash.update(chunk);
  if (hash.digest("hex") !== sha256) throw new Error(file + " 的 SHA-256 校验失败，请检查权重文件。");
}

export async function probe(port, route) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}${route}`, {
      signal: AbortSignal.timeout(1500), redirect: "error"
    });
    if (!response.ok) throw new Error("HTTP " + response.status);
    return await response.json();
  } catch (error) {
    if (error.cause?.code === "ECONNREFUSED") return null;
    throw new Error(`端口 ${port} 已占用或服务未就绪，${error.message}`);
  }
}

export async function ensureModel(config) {
  const { port, model, file, args } = config;
  const matches = info => info?.data?.some(item => item.id === model);
  const info = await probe(port, "/v1/models");
  if (matches(info)) return null;
  if (info) throw new Error(`端口 ${port} 上的模型与 ${model} 不匹配。`);
  await checkWeights(config);
  const child = spawn(asset("llama-b13359/llama-server.exe"), [
    "--model", asset(file), "--alias", model, "--host", "127.0.0.1", "--port", String(port),
    ...args, "--no-webui", "--no-slots"
  ], { windowsHide: true, stdio: ["ignore", "ignore", "inherit"] });
  await once(child, "spawn");
  const stop = () => {
    if (child.exitCode === null && child.signalCode === null) child.kill();
  };
  process.once("exit", stop);
  child.once("exit", () => process.off("exit", stop));
  try {
    const deadline = Date.now() + 60000;
    while (Date.now() < deadline) {
      if (child.exitCode !== null || child.signalCode !== null) throw new Error(model + " 启动失败。");
      const status = await probe(port, "/v1/models").catch(() => null);
      if (matches(status)) return stop;
      await delay(300);
    }
    throw new Error(model + " 在 60 秒内未就绪。");
  } catch (error) {
    stop();
    throw error;
  }
}
