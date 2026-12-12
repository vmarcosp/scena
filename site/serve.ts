import { gzipSync } from "node:zlib";
import { createServer } from "node:http";
import { readFileSync, statSync } from "node:fs";
import { resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";

const types: Record<string, string> = {
  ".html": "text/html",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".js": "text/javascript",
  ".md": "text/markdown",
  ".json": "application/json",
  ".woff2": "font/woff2",
  ".xml": "application/xml",
  ".txt": "text/plain",
};
export function serve(port: number, host = "127.0.0.1") {
  const root = resolve("dist");
  return createServer((req, res) => {
    try {
      const url = new URL(req.url || "/", "http://localhost");
      let file = resolve(root, "." + decodeURIComponent(url.pathname));
      if (file !== root && !file.startsWith(root + sep)) throw new Error();
      if (statSync(file).isDirectory()) {
        if (!url.pathname.endsWith("/")) {
          res
            .writeHead(308, {
              location: url.pathname.replace(/^\/+/, "/") + "/" + url.search,
            })
            .end();
          return;
        }
        file = resolve(file, "index.html");
      }
      const data = readFileSync(file);
      const compress =
        data.byteLength > 1024 &&
        /\.(?:html|svg|md|json|js|css|txt|xml)$/.test(file) &&
        /\bgzip\b/.test(req.headers["accept-encoding"] ?? "");
      res
        .writeHead(200, {
          Vary: "Accept-Encoding",
          ...(compress ? { "Content-Encoding": "gzip" } : {}),
          "Content-Type": types[extname(file)] || "application/octet-stream",
          "Cache-Control": "no-cache",
        })
        .end(compress ? gzipSync(data, { level: 4 }) : data);
    } catch {
      res.writeHead(404, { "Content-Type": "text/html" });
      try {
        res.end(readFileSync(resolve(root, "404.html")));
      } catch {
        res.end("Page not found");
      }
    }
  }).listen(port, host);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 4184);
  const host = process.env.HOST || "127.0.0.1";
  serve(port, host).on("listening", () =>
    console.log("Scena site http://" + host + ":" + port),
  );
}
