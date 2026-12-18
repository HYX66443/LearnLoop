import { createServer as createHttpServer } from "node:http";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import { TutorRuntime } from "./runtime.js";
import { SessionConflictError, SessionStore } from "./store.js";

const MAX_BODY_BYTES = 1024 * 1024;
const DEFAULT_DATABASE_PATH = fileURLToPath(new URL("../data/learnloop.sqlite", import.meta.url));
const chatPage = readFileSync(new URL("./chat.html", import.meta.url));
const reviewPage = readFileSync(new URL("./review.html", import.meta.url));

function sendJson(response, statusCode, payload) {
  const body = JSON.stringify(payload);
  response.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body)
  });
  response.end(body);
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    let bytes = 0;
    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      if (bytes > MAX_BODY_BYTES) return;
      bytes += Buffer.byteLength(chunk);
      if (bytes > MAX_BODY_BYTES) {
        reject(new Error("request body is too large"));
        return;
      }
      body += chunk;
    });
    request.on("end", () => {
      if (bytes > MAX_BODY_BYTES) return;
      if (!body.trim()) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error("request body must be valid JSON"));
      }
    });
    request.on("error", reject);
  });
}

function routeParts(requestUrl) {
  return new URL(requestUrl, "http://localhost").pathname.split("/").filter(Boolean);
}

function errorStatus(error) {
  if (error.message === "request body is too large") return 413;
  if (error instanceof SessionConflictError || error.message === "session is not active") return 409;
  if (error.message === "session not found") return 404;
  if (error.message.includes("required") || error.message.includes("must be") || error.message.includes("not ready")) return 400;
  return 500;
}

export function createRequestHandler({ runtime = new TutorRuntime(), logger = console } = {}) {
  return async (request, response) => {
    try {
      const parts = routeParts(request.url);
      const wantsChat = (parts.length === 1 && parts[0] === "chat")
        || (parts.length === 0 && request.headers?.accept?.includes("text/html"));
      if (request.method === "GET" && wantsChat) {
        response.writeHead(200, { "content-type": "text/html; charset=utf-8", vary: "Accept", "cache-control": "no-store" });
        return response.end(chatPage);
      }

      if (request.method === "GET" && parts.length === 1 && parts[0] === "review") {
        response.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
        return response.end(reviewPage);
      }

      if (request.method === "GET" && parts.length === 0) {
        return sendJson(response, 200, {
          service: "LearnLoop",
          ...runtime.health(),
          healthUrl: "/health",
          chatUrl: "/chat",
          reviewUrl: "/review?session=<session-id>",
          createSession: "POST /sessions"
        });
      }

      if (request.method === "GET" && parts.length === 1 && parts[0] === "health") {
        return sendJson(response, 200, runtime.health());
      }

      if (request.method === "POST" && parts.length === 2 && parts[0] === "knowledge" && parts[1] === "documents") {
        const body = await readJson(request);
        if (Array.isArray(body)) {
          const documents = runtime.addKnowledgeDocuments(body);
          return sendJson(response, 201, { count: documents.length, documents });
        }
        return sendJson(response, 201, { document: runtime.addKnowledgeDocument(body) });
      }

      if (request.method === "GET" && parts.length === 2 && parts[0] === "knowledge" && parts[1] === "search") {
        const url = new URL(request.url, "http://localhost");
        const query = url.searchParams.get("q") ?? "";
        const limit = Number(url.searchParams.get("limit") ?? 5);
        return sendJson(response, 200, { query, ...await runtime.retrieve(query, { limit }) });
      }

      if (request.method === "POST" && parts.length === 1 && parts[0] === "sessions") {
        const body = await readJson(request);
        const session = runtime.createSession(body);
        return sendJson(response, 201, { session, assistant: session.transcript[0] });
      }

      if (parts.length === 2 && parts[0] === "sessions" && request.method === "GET") {
        const session = runtime.getSession(parts[1]);
        if (!session) return sendJson(response, 404, { error: "session not found" });
        return sendJson(response, 200, { session });
      }

      if (parts.length === 3 && parts[0] === "sessions" && parts[2] === "replay" && request.method === "GET") {
        const replay = runtime.getReplay(parts[1]);
        if (!replay) return sendJson(response, 404, { error: "session not found" });
        return sendJson(response, 200, replay);
      }

      if (parts.length === 3 && parts[0] === "sessions" && parts[2] === "metrics" && request.method === "GET") {
        const metrics = runtime.getMetrics(parts[1]);
        if (!metrics) return sendJson(response, 404, { error: "session not found" });
        return sendJson(response, 200, { metrics });
      }

      if (parts.length === 3 && parts[0] === "sessions" && parts[2] === "turns" && request.method === "POST") {
        const body = await readJson(request);
        const result = await runtime.nextTurn(parts[1], body.message, { signal: body.signal });
        return sendJson(response, 200, result);
      }

      if (parts.length === 3 && parts[0] === "sessions" && parts[2] === "reflection" && request.method === "POST") {
        const body = await readJson(request);
        const result = runtime.finishReflection(parts[1], body.explanation);
        return sendJson(response, 200, result);
      }

      return sendJson(response, 404, { error: "route not found" });
    } catch (error) {
      const status = errorStatus(error);
      if (status === 500) logger.error?.(error);
      return sendJson(response, status, { error: error.message });
    }
  };
}

export function createServer({ runtime = new TutorRuntime(), logger = console } = {}) {
  return createHttpServer(createRequestHandler({ runtime, logger }));
}

export async function startServer({
  port = 3000,
  host = "127.0.0.1",
  runtime,
  databasePath = process.env.LEARNLOOP_DB_PATH || DEFAULT_DATABASE_PATH
} = {}) {
  const store = runtime ? null : new SessionStore(databasePath);
  const server = createServer({ runtime: runtime ?? new TutorRuntime({ store }) });
  return new Promise((resolve, reject) => {
    function onListenError(error) {
      store?.close();
      reject(error);
    }
    server.once("error", onListenError);
    server.listen(port, host, () => {
      server.off("error", onListenError);
      if (store) server.once("close", () => store.close());
      const address = server.address();
      resolve({ server, url: `http://${host}:${address.port}` });
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { url } = await startServer();
  console.log(`LearnLoop API listening at ${url}`);
}
