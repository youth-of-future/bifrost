// Development-only static server for the end-to-end tests (AP-09.1). It serves the production build (dist/) under a
// sub-path, as a GitHub Pages project site would, so every test also exercises relative asset paths and HashRouter
// routing on a sub-path. Never part of the production build. Usage: node e2e/serve.mjs [port] [subpath]
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const port = Number(process.argv[2] ?? 4317);
const base = `/${(process.argv[3] ?? "bifrost").replace(/^\/|\/$/g, "")}/`;
// Optional third argument: another build directory (used to measure the AP-09 baseline build side by side).
const root = process.argv[4] ? resolve(process.argv[4]) : resolve(fileURLToPath(new URL("../dist", import.meta.url)));
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
};

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  if (!url.pathname.startsWith(base)) {
    res.writeHead(url.pathname === "/" ? 302 : 404, url.pathname === "/" ? { location: base } : {});
    return res.end();
  }
  const rel = decodeURIComponent(url.pathname.slice(base.length)) || "index.html";
  const file = normalize(join(root, rel));
  if (!file.startsWith(root)) {
    res.writeHead(403);
    return res.end();
  }
  try {
    const info = await stat(file);
    const target = info.isDirectory() ? join(file, "index.html") : file;
    const body = await readFile(target);
    res.writeHead(200, { "content-type": types[extname(target)] ?? "application/octet-stream", "cache-control": "no-store" });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end();
  }
}).listen(port, "127.0.0.1", () => console.log(`serving ${root} at http://127.0.0.1:${port}${base}`));
