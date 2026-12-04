import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { open, realpath, stat } from "node:fs/promises";
import { pipeline } from "node:stream/promises";

const projectDirectory = path.dirname(fileURLToPath(import.meta.url));
const configuredRoot = path.join(projectDirectory, "dist");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".webmanifest": "application/manifest+json",
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".wasm": "application/wasm",
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function inside(root, filename) {
  const relative = path.relative(root, filename);
  return (
    relative === "" ||
    (!relative.startsWith(`..${path.sep}`) &&
      relative !== ".." &&
      !path.isAbsolute(relative))
  );
}

function decodePath(url) {
  // Do not use URL normalization: reject traversal instead of silently removing it.
  const raw = (url ?? "/").split(/[?#]/, 1)[0];
  if (!raw.startsWith("/")) throw new HttpError(400, "Bad request");
  let decoded;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    throw new HttpError(400, "Malformed URL encoding");
  }
  if (/[\u0000-\u001f\u007f\\]/u.test(decoded))
    throw new HttpError(400, "Invalid request path");
  if (
    decoded.split("/").some((segment) => segment === ".." || segment === ".")
  ) {
    throw new HttpError(403, "Forbidden");
  }
  return decoded;
}

function sendText(request, response, status, message, extraHeaders = {}) {
  const body = `${message}\n`;
  response.writeHead(status, {
    "Content-Type": "text/plain; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders,
  });
  response.end(request.method === "HEAD" ? undefined : body);
}

async function findFile(root, pathname) {
  const candidate = path.resolve(root, `.${pathname}`);
  if (!inside(root, candidate)) throw new HttpError(403, "Forbidden");
  try {
    const resolved = await realpath(candidate);
    if (!inside(root, resolved)) throw new HttpError(403, "Forbidden");
    if ((await stat(resolved)).isFile()) return resolved;
  } catch (error) {
    if (error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error;
  }
  // Never return HTML for missing assets (including favicon.ico and favicon.svg).
  if (path.posix.extname(pathname) !== "")
    throw new HttpError(404, "Not found");
  return path.join(root, "index.html");
}

async function serveFile(request, response, filename, root) {
  const file = await open(filename, "r");
  let handedToStream = false;
  try {
    const details = await file.stat();
    if (!details.isFile()) throw new HttpError(404, "Not found");
    const extension = path.extname(filename).toLowerCase();
    const relative = path.relative(root, filename).split(path.sep).join("/");
    const isIndex = relative === "index.html";
    const isHashedAsset =
      relative.startsWith("assets/") &&
      /-[A-Za-z0-9_-]{8,}\.[^.]+$/.test(path.basename(filename));
    response.writeHead(200, {
      "Content-Type": MIME[extension] ?? "application/octet-stream",
      "Content-Length": details.size,
      "Cache-Control": isIndex
        ? "no-store"
        : isHashedAsset
          ? "public, max-age=31536000, immutable"
          : "public, max-age=0, must-revalidate",
      "X-Content-Type-Options": "nosniff",
    });
    if (request.method === "HEAD") {
      response.end();
      return;
    }
    const stream = file.createReadStream({ autoClose: true });
    handedToStream = true;
    await pipeline(stream, response);
  } finally {
    if (!handedToStream) await file.close();
  }
}

async function main() {
  const portText = process.env.PORT ?? "3000";
  if (
    !/^\d+$/.test(portText) ||
    !Number.isInteger(Number(portText)) ||
    Number(portText) > 65535
  ) {
    throw new Error("PORT must be an integer from 0 to 65535.");
  }
  const port = Number(portText);
  const host = process.env.HOST ?? "0.0.0.0";
  if (!host.trim()) throw new Error("HOST must not be empty.");
  let root;
  try {
    root = await realpath(configuredRoot);
    const index = await realpath(path.join(root, "index.html"));
    if (!inside(root, index) || !(await stat(index)).isFile())
      throw new Error("Invalid build entry point");
  } catch {
    throw new Error(
      "A valid dist/index.html is required. Run npm run build before npm start.",
    );
  }

  const server = http.createServer((request, response) => {
    void (async () => {
      if (request.method !== "GET" && request.method !== "HEAD") {
        sendText(request, response, 405, "Method not allowed", {
          Allow: "GET, HEAD",
        });
        return;
      }
      const pathname = decodePath(request.url);
      const filename = await findFile(root, pathname);
      await serveFile(request, response, filename, root);
    })().catch((error) => {
      if (request.aborted || response.destroyed) return;
      if (response.headersSent) {
        console.error("[RoyalClean] Response stream failed:", error.message);
        response.destroy();
        return;
      }
      const status =
        error.status ??
        (error.code === "ENOENT" || error.code === "ENOTDIR"
          ? 404
          : error.code === "EACCES" || error.code === "EPERM"
            ? 403
            : 500);
      if (status === 500)
        console.error("[RoyalClean] Request failed:", error.message);
      sendText(
        request,
        response,
        status,
        status === 500
          ? "Internal server error"
          : status === 404
            ? "Not found"
            : error.status
              ? error.message
              : "Forbidden",
      );
    });
  });
  server.requestTimeout = 30_000;
  server.headersTimeout = 15_000;
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      server.removeListener("error", reject);
      resolve();
    });
  });
  server.on("error", (error) => {
    console.error("[RoyalClean] Server error:", error.message);
    process.exitCode = 1;
    server.close();
  });
  const address = server.address();
  const displayHost = host.includes(":") ? `[${host}]` : host;
  console.log(
    `[RoyalClean] Static C1 preview: http://${displayHost}:${address.port}/clean/`,
  );
  const shutdown = () => {
    server.close();
    const timer = setTimeout(() => server.closeAllConnections(), 5_000);
    timer.unref();
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

main().catch((error) => {
  console.error("[RoyalClean] Unable to start:", error.message);
  process.exitCode = 1;
});
