import { createServer } from "node:http";
import { runEvaluation } from "../src/evaluation.js";
import { createProviderFromEnv } from "../src/provider.js";
import { TutorRuntime } from "../src/runtime.js";
import { createRequestHandler } from "../src/server.js";
import { documents } from "./course-cases.js";
import { renderReport } from "./report.js";
import { KnowledgeBase } from "../src/knowledge.js";
import { localEncoder } from "../src/embeddings.js";

import { bge, qwen, ensureModel, probe } from "../src/local-models.js";
import { once } from "node:events";

const local = process.argv.includes("--local");
const hybrid = process.argv.includes("--hybrid");
const port = hybrid ? 3003 : 3002;
const address = `http://127.0.0.1:${port}/evaluation`;

async function startDemo() {
  const existing = await probe(port, "/health");
  if (existing && (existing.retrieval !== (hybrid ? "hybrid" : "bm25") ||
      existing.provider !== (local ? "openai-compatible" : "rule-based") ||
      (local && existing.model !== qwen.model))) {
    throw new Error(`端口 ${port} 正运行其他配置，请检查现有服务。`);
  }
  const owned = [];
  function shutdown() {
    for (const stop of owned) stop();
  }
  process.once("SIGINT", () => process.exit(0));
  process.once("SIGTERM", () => process.exit(0));
  try {
    for (const config of [hybrid && bge, local && qwen].filter(Boolean)) {
      const stop = await ensureModel(config);
      if (stop) owned.push(stop);
    }
    if (existing) {
      console.log("已在运行", address);
      return;
    }
    const server = await createDemo();
    server.once("close", shutdown);
    server.listen(port, "127.0.0.1");
    await once(server, "listening");
    console.log("LearnLoop", address);
  } catch (error) {
    shutdown();
    throw error;
  }
}

async function createDemo() {
  const encoder = hybrid ? localEncoder() : null;
  const comparison = hybrid ? new KnowledgeBase(documents, null, encoder) : null;
  const report = await runEvaluation({ encoder });
  const provider = createProviderFromEnv(local ? {
    LLM_BASE_URL: "http://127.0.0.1:8081/v1", LLM_MODEL: qwen.model, LLM_API_KEY: "local"
  } : {});
  const runtime = new TutorRuntime({ provider, hybrid });
  runtime.addKnowledgeDocuments(documents);
  const handler = createRequestHandler({ runtime });
  const server = createServer(async (request, response) => {
    if (request.method === "GET" && request.url.split("?")[0] === "/evaluation") {
      const url = new URL(request.url, "http://127.0.0.1");
      const query = url.searchParams.get("q")?.trim() || (hybrid ? "什么结构适合检查成对的括号" : undefined);
      try {
        const results = await comparison?.compare(query);
        const page = renderReport(report, query, results);
        response.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
        return response.end(page);
      } catch (error) {
        console.error(error.message);
        response.writeHead(503, { "content-type": "text/plain; charset=utf-8" });
        return response.end("无法生成检索对比，请检查本地 8082 端口的向量服务。");
      }
    }
    return handler(request, response);
  });
  server.once("close", () => runtime.store.close());
  return server;
}

startDemo().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
