import { startServer } from "./server.js";
import { qwen, ensureModel } from "./local-models.js";

async function startLocalDemo() {
  process.once("SIGINT", () => process.exit(0));
  process.once("SIGTERM", () => process.exit(0));
  const stop = await ensureModel(qwen);
  try {
    process.env.LLM_BASE_URL = `http://127.0.0.1:${qwen.port}/v1`;
    process.env.LLM_MODEL = qwen.model;
    process.env.LLM_API_KEY = "local";
    const { server, url } = await startServer({ port: 3001 });
    if (stop) server.once("close", stop);
    console.log(`LearnLoop · ${qwen.model} · ${url}/chat`);
  } catch (error) {
    stop?.();
    throw error;
  }
}

startLocalDemo().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
