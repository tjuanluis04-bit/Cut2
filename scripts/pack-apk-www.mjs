import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dest = join(root, "android/app/src/main/assets");
const staticDir = join(root, ".vercel/output/static");

function preview(action) {
  const result = spawnSync("node", ["scripts/preview.mjs", action], {
    cwd: root,
    stdio: "inherit",
  });
  if (result.status !== 0) {
    throw new Error(`preview ${action} salió con ${result.status}`);
  }
}

rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
cpSync(staticDir, dest, { recursive: true });

preview("restart");
try {
  const response = await fetch("http://127.0.0.1:8081/");
  if (!response.ok) throw new Error(`La vista previa respondió ${response.status}`);
  const html = await response.text();
  if (!html.includes('type="module"') || !html.includes("/assets/")) {
    throw new Error("El HTML no incluye el cliente de Troquel.");
  }
  writeFileSync(join(dest, "index.html"), html);
  const manifest = await fetch("http://127.0.0.1:8081/__grok/manifest.webmanifest");
  if (manifest.ok) {
    mkdirSync(join(dest, "__grok"), { recursive: true });
    writeFileSync(join(dest, "__grok/manifest.webmanifest"), Buffer.from(await manifest.arrayBuffer()));
  }
} finally {
  preview("stop");
}

console.log("APK assets listos en android/app/src/main/assets");
