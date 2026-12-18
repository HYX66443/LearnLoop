import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, readdirSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { documents } from "../eval/course-cases.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const checkout = resolve(root, "work/web-release");
const dist = resolve(root, process.env.LEARNLOOP_WEB_DIST || "work/learnloop-web/dist");
const read = file => readFileSync(join(root, file), "utf8");
const save = (file, text) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
};
const git = (...args) => execFileSync("git", args, { cwd: checkout, encoding: "utf8" }).trim();
const escape = s => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const files = {
  "README.md": read("web/README.md"),
  "index.html": read("web/index.html").replace('href="./repo/"', 'href="https://learnloop-study.shortmill64.chatgpt.site/repo/"'),
  "package.json": JSON.stringify({ name: "learnloop-web", type: "module", private: true, scripts: { start: "node serve.js", test: "node --test" } }, null, 2),
  "serve.js": read("scripts/serve-web.js"),
  "src/domain.js": read("src/domain.js"),
  "src/engine.js": read("src/engine.js"),
  "src/guardrails.js": read("src/guardrails.js"),
  "src/knowledge.js": read("src/knowledge.js").replace(/  async compare\([\s\S]+?(?=  count\(\))/, ""),
  "eval/course-cases.js": "export const documents = " + JSON.stringify(documents, null, 2) + ";\n",
  "test/web.test.js": read("test/web.test.js"),
  "test/questions.test.js": read("test/questions.test.js"),
  "test/dialogue.test.js": read("test/dialogue.test.js"),
  "web/ai-client.js": read("web/ai-client.js"),
  "web/dialogue.js": read("web/dialogue.js"),
  "web/questions.js": read("web/questions.js"),
  "web/ask-ui.js": read("web/ask-ui.js"),
  "web/ask-worker.js": read("web/ask-worker.js"),
  "web/ui.js": read("web/ui.js"),
  "web/coach.js": read("web/coach.js"),
  "web/style.css": read("web/style.css"),
  "web/loop.svg": read("web/loop.svg")
};
mkdirSync(checkout, { recursive: true });
if (!existsSync(join(checkout, ".git"))) git("init", "--initial-branch=main");
for (const [name, contents] of Object.entries(files)) {
  save(join(checkout, name), contents);
  if (!name.startsWith("test/") && !["README.md", "package.json", "serve.js"].includes(name)) {
    save(join(dist, name), name === "index.html" ? read("web/index.html") : contents);
  }
}
git("-c", "core.autocrlf=false", "add", "--", ...Object.keys(files));
if (git("diff", "--cached", "--name-only")) {
  git("-c", "user.name=LearnLoop", "-c", "user.email=learnloop@users.invalid", "commit", "-m", "Enable contextual model conversations and full-text reading");
}
const sha = git("rev-parse", "--short", "HEAD");
const repo = join(dist, "repo");
mkdirSync(repo, { recursive: true });
git("archive", "--format=zip", "--prefix=learnloop-web/", "--output=" + join(repo, "learnloop-web.zip"), "HEAD");
git("bundle", "create", join(repo, "learnloop-web.bundle"), "HEAD", "main");
git("repack", "-ad");
git("update-server-info");
const packs = readdirSync(join(checkout, ".git/objects/pack")).filter(f => /^pack-[a-f0-9]+\.(pack|idx)$/.test(f));
for (const file of ["HEAD", "info/refs", "objects/info/packs", ...packs.map(f => "objects/pack/" + f)]) {
  mkdirSync(dirname(join(dist, "git", file)), { recursive: true });
  copyFileSync(join(checkout, ".git", file), join(dist, "git", file));
}
const rows = Object.entries(files).map(([name, content]) =>
  '<details><summary>' + escape(name) + '</summary><pre><code>' + escape(content) + '</code></pre></details>').join("\n");
save(join(repo, "index.html"), read("web/repository.html").replace("RELEASE_HASH", sha).replace("SOURCE_ROWS", () => rows));
console.log("LearnLoop Web · " + sha + " · " + dist);
