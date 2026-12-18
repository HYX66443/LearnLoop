import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
const types = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".svg": "image/svg+xml" };
const port = Number(process.env.PORT ?? 4173);
const localAI = process.argv.includes("--local-ai");
const root = import.meta.url.endsWith("/scripts/serve-web.js") ? new URL("../work/web-release/",import.meta.url) : new URL("./",import.meta.url);
async function ask(req,res) {
  const address = "127.0.0.1:" + port;
  if (req.headers.host !== address || req.headers.origin !== "http://" + address ||
      req.method !== "POST" || req.headers["x-learnloop"] !== "question" ||
      req.headers["content-type"] !== "application/json") return res.writeHead(403).end();
  let body = "";
  req.setEncoding("utf8");
  for await (const part of req) {
    body += part;
    if (body.length > 32000) return res.writeHead(413).end();
  }
  const { messages } = JSON.parse(body);
  if (!Array.isArray(messages) || messages.length > 10 || !messages.every(m =>
    ["system","user","assistant"].includes(m?.role) && typeof m.content === "string")) return res.writeHead(400).end();
  const cancel = new AbortController();
  res.once("close", () => cancel.abort());
  try {
    const reply = await fetch("http://127.0.0.1:8081/v1/chat/completions", {
      method:"POST", headers:{"content-type":"application/json"}, redirect:"error",
      signal:AbortSignal.any([cancel.signal,AbortSignal.timeout(55000)]),
      body:JSON.stringify({ model:"qwen2.5-1.5b-instruct",messages,temperature:0.25,max_tokens:550 })
    });
    const content = reply.ok && (await reply.json()).choices?.[0]?.message?.content;
    if (!content) return res.writeHead(502).end();
    res.writeHead(200,{"content-type":"application/json; charset=utf-8","cache-control":"no-store"});
    res.end(JSON.stringify({content}));
  } catch { res.writeHead(503).end(); }
}
const server = createServer(async (req, res) => {
  try {
    let path = new URL(req.url, "http://localhost").pathname;
    if (localAI && path === "/api/ask") return await ask(req,res);
    if (path.endsWith("/")) path += "index.html";
    if (!/^\/(?:index\.html|(?:src|web|eval)\/[\w.-]+\.(?:js|svg|css)|repo\/(?:index\.html|learnloop-web\.(?:zip|bundle))|git\/(?:HEAD|info\/refs|objects\/info\/packs|objects\/pack\/pack-[a-f0-9]+\.(?:pack|idx)))$/.test(path)) {
      res.writeHead(404).end();
      return;
    }
    let data = await readFile(new URL("." + path, root));
    if (localAI && path === "/index.html") data = data.toString().replace('<html lang="zh-CN">','<html lang="zh-CN" data-local-ai="true">');
    res.writeHead(200, { "content-type": types[extname(path)] ? types[extname(path)] + "; charset=utf-8" : "application/octet-stream", "cache-control": "no-store" });
    res.end(data);
  } catch { res.writeHead(404).end(); }
});
server.listen(port, "127.0.0.1", () => console.log("LearnLoop http://127.0.0.1:" + server.address().port + "/"));
