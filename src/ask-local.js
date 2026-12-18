import { ensureModel, qwen } from "./local-models.js";
import { existsSync } from "node:fs";

// Run only on the owner's machine. The public site never probes this endpoint.
if (!existsSync(new URL("../work/web-release/index.html", import.meta.url))) {
  await import("../scripts/build-web.js");
}
process.once("SIGINT", () => process.exit(0));
process.once("SIGTERM", () => process.exit(0));
await ensureModel(qwen);
process.env.PORT = "4186";
process.argv.push("--local-ai");
await import("../scripts/serve-web.js");
