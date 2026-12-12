import {
  cpSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { dirname, normalize, join } from "node:path";
import { createHash } from "node:crypto";
import { install, faq } from "./content.ts";
import { buildSync, transformSync } from "esbuild";
import MarkdownIt from "markdown-it";
import { reader, type Page } from "./reader.ts";
import { examples } from "./examples.ts";
import { diagram } from "./maps.ts";

const repo = "https://github.com/vmarcosp/scena";
const base = process.env.SITE_URL ? new URL(process.env.SITE_URL).origin : "";
const read = (path: string) => readFileSync(path, "utf8");
const put = (path: string, data: string) => {
  const file = join("dist", path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data);
};
const esc = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
const stripped = (s: string) =>
  s
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .trim();
const groups: Record<string, string[]> = {
  "Get started": ["introduction", "quickstart", "install", "update"],
  Create: ["agents", "artifacts", "tastes", "portability"],
  "Local reviews": ["local", "profiles", "review", "threads", "delivery"],
  Collaborate: [
    "sharing",
    "publishing",
    "self-hosting",
    "operations",
    "authentication",
    "authenticated-hosting",
  ],
  Reference: [
    "cli",
    "configuration",
    "troubleshooting",
    "architecture",
    "development",
    "changelog",
  ],
};
const imported: Record<string, [string, string]> = {
  install: ["docs/misc/howto-install.md", "Installation"],
  review: ["docs/product/review-ui.md", "Review controls"],
  delivery: ["docs/misc/howto-local-review.md", "Agent delivery"],
  "self-hosting": ["docs/misc/howto-hosted-review.md", "Self-hosting"],
  "authenticated-hosting": [
    "docs/misc/howto-authenticated-hosting.md",
    "Authenticated hosting",
  ],
  architecture: ["docs/architecture/readme.md", "Architecture"],
  development: ["docs/misc/howto-develop-and-test.md", "Development"],
  changelog: ["CHANGELOG.md", "Changelog"],
};
const route = (slug: string) =>
  slug === "introduction"
    ? "/docs/"
    : slug === "changelog"
      ? "/changelog/"
      : "/docs/" + slug + "/";
const markdown = new MarkdownIt({ html: true });
markdown.renderer.rules.heading_open = (tokens, i) => {
  const id = tokens[i + 1].content
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return "<" + tokens[i].tag + ' id="' + id + '">';
};
function content(slug: string, group: string): Page {
  const [file, label] = imported[slug] ?? ["site/pages/" + slug + ".md", ""];
  let md = read("../" + file);
  const title = label || md.split("\n")[0].slice(2);
  if (slug === "delivery")
    md =
      "# Agent delivery\n\nUse the local CLI to read threads or send comments to a coding agent. [Set up the agent](/docs/agents/) first.\n\n" +
      md.slice(
        md.indexOf("## Read all comments"),
        md.indexOf("## Read a review on another device"),
      );
  if (slug === "changelog")
    md = md.replace(
      "# Changelog",
      "# Changelog\n\nRelease notes for the Scena CLI, agent skill, and review interface.",
    );
  if (slug === "self-hosting")
    md =
      md.replace("## Requirements", "<!-- hosted -->\n\n## Requirements") +
      "\n\nSee [backup, restore and updates](/docs/operations/) before changing the server.\n";
  if (slug === "authenticated-hosting")
    md = md.replace(
      "## Configure DNS",
      "> Use a server and CLI built from the same revision. Scena v0.3.0 supports [trusted private networks](/docs/self-hosting/) only.\n\n## Configure DNS",
    );
  if (slug === "review")
    md = md.replace(
      "## Use the artifact",
      "<!-- toolbar -->\n\n## Use the artifact",
    );
  if (slug === "install")
    md = md
      .replace(
        "The [README](../../README.md#install) shows how to install Scena with or without\nthe agent skill.",
        "Choose the command for the tool you want to install.",
      )
      .replace(
        "## Supported systems",
        "## CLI and skill\n\n```sh\ncurl -fsSL https://raw.githubusercontent.com/vmarcosp/scena/main/install.sh | bash -s -- --with-skill\n```\n\n## CLI only\n\n```sh\ncurl -fsSL https://raw.githubusercontent.com/vmarcosp/scena/main/install.sh | bash\n```\n\nRun `scena --version` to check the installation. Add `~/.local/bin` to your PATH if your shell cannot find Scena. [Open your first review](/docs/quickstart/).\n\n## Supported systems",
      );
  md = md
    .replace(/^# .+/, "# " + title)
    .replace(/\]\(([^)]+)\)/g, (original, link: string) => {
      if (/^(?:[a-z]+:|#|\/)/i.test(link)) return original;
      const [rel, hash] = link.split("#");
      const path = normalize(join(dirname(file), rel));
      const found = Object.keys(imported).find((k) => imported[k][0] === path);
      const internal =
        path === "docs/misc/howto-local-review.md"
          ? "local"
          : path === "docs/product/artifact-authoring.md"
            ? "artifacts"
            : found;
      return (
        "](" +
        (internal ? route(internal) : repo + "/blob/main/" + path) +
        (hash && internal !== "local" ? "#" + hash : "") +
        ")"
      );
    });
  let html = markdown
    .render(md)
    .replace(/<!-- (loop|hosted|toolbar) -->/g, (_, name) => diagram(name));
  if (slug === "self-hosting") {
    const start = html.indexOf(
      'id="behind-a-reverse-proxy-on-a-private-network"',
    );
    const index = html.indexOf("<pre>", start);
    if (start < 0 || index < 0)
      throw new Error("Private Docker example missing");

    html =
      html.slice(0, index) +
      `<form id="origins" hidden><label>App hostname<input spellcheck="false" value="scena.example.lan"></label><label>Preview hostname<input spellcheck="false" value="scena-preview.example.lan"></label><output aria-live="polite"></output></form>` +
      html.slice(index);
  }
  const description = stripped(
    html.match(/<p>([\s\S]+?)<\/p>/)?.[1] || title,
  ).slice(0, 220);
  const url = route(slug);
  put(url + "index.md", md.replace(/<!-- .+ -->/g, ""));
  return {
    url,
    title,
    group,
    html,
    description,
    source: repo + "/edit/main/" + file,
  };
}
const assets = new Map<string, string>();
function asset(name: string, ...files: string[]) {
  const css = name.endsWith(".css");
  const code = css
    ? transformSync(files.map(read).join("\n"), {
        loader: "css",
        minify: true,
        target: "es2022",
      }).code
    : buildSync({
        stdin: {
          contents: files.map((f) => "import './" + f + "'").join(";"),
          resolveDir: process.cwd(),
        },
        bundle: true,
        write: false,
        minify: true,
        target: "es2022",
      }).outputFiles[0].text;
  const hash = createHash("sha256").update(code).digest("hex").slice(0, 10);
  const path = "/" + hash + "-" + name;
  put(path, code);
  assets.set(name, path);
}
const urls: string[] = [];
const template = read("home.html")
  .replace(
    '<div id="faq"></div>',
    '<div id="faq">' +
      faq
        .map(
          ([q, a]) =>
            "<details><summary>" +
            esc(q) +
            "</summary><p>" +
            esc(a) +
            "</p></details>",
        )
        .join("") +
      "</div>",
  )
  .replace(
    /<code id="cmd"><\/code\s*>/,
    '<code id="cmd">' + esc(install["CLI + skill"]) + "</code>",
  );
const shell = template
  .slice(template.indexOf('<a href="#main"'), template.indexOf("<main id="))
  .replaceAll('src="assets/', 'src="/assets/')
  .replaceAll('href="#demo"', 'href="/#demo"')
  .replaceAll('href="#tastes"', 'href="/#tastes"')
  .replace('href="#install"', 'href="/docs/quickstart/"');
const footer = template
  .slice(template.indexOf("<footer>"), template.indexOf("</body>"))
  .replace('src="assets/', 'src="/assets/');
function page(
  url: string,
  title: string,
  description: string,
  body: string,
  css: string[],
  js: string,
  docs = false,
) {
  if (url !== "/404.html") urls.push(url);
  put(
    url.endsWith("/") ? url + "index.html" : url,
    `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · Scena</title><meta name="description" content="${esc(description)}">
<meta property="og:title" content="${esc(title)} · Scena"><meta property="og:description" content="${esc(description)}"><meta property="og:type" content="website">
<link rel="icon" href="/assets/icon.svg">
${base ? '<link rel="canonical" href="' + esc(base + url) + '"><meta property="og:image" content="' + base + '/assets/scena.png">' : ""}
${docs ? `<script>try{document.documentElement.dataset.theme=localStorage.getItem('scena-theme')||'system'}catch{}</script><link rel="alternate" type="text/markdown" href="${url}index.md">` : ""}
<link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/dm-sans.woff2">
${["fonts.css", ...css].map((n) => '<link rel="stylesheet" href="' + assets.get(n) + '">').join("")}
<script defer src="${assets.get(js)}"></script></head><body>${body}</body></html>`,
  );
}
rmSync("dist", { recursive: true, force: true });
cpSync("assets", "dist/assets", { recursive: true });
cpSync("../docs/brand/assets/scena-lockup-light.png", "dist/assets/scena.png");
asset("fonts.css", "fonts.css");
asset("home.css", "style.css", "demo.css");
asset("examples.css", "style.css", "examples.css");
asset("reader.css", "reader.css");
asset("reader.js", "reader-client.ts");
asset("examples.js", "shared.js", "examples-client.ts");
asset("home.js", "app.js");
const pages = Object.entries(groups).flatMap(([group, slugs]) =>
  slugs.map((s) => content(s, group)),
);
for (const doc of pages)
  page(
    doc.url,
    doc.title,
    doc.description,
    reader(doc, pages),
    ["reader.css"],
    "reader.js",
    true,
  );
put(
  "search.json",
  JSON.stringify(
    pages.map(({ title, url, description, group, html }) => ({
      title,
      url,
      description,
      group,
      text: stripped(html),
    })),
  ),
);
put(
  "llms.txt",
  "# Scena\n\nLocal-first HTML review for coding agents.\n\n" +
    pages
      .map(
        (p) =>
          "- [" +
          p.title +
          "](" +
          base +
          p.url +
          "index.md) — " +
          p.description,
      )
      .join("\n"),
);
page(
  "/",
  "Review interactive HTML with your coding agent",
  "Make interactive artifacts with any coding agent. Review them locally or publish to a Scena instance on your private network.",
  template.split("<body>")[1].split("</body>")[0],
  ["home.css"],
  "home.js",
);
for (const ex of examples()) {
  page(
    ex.url,
    ex.title,
    ex.description,
    shell + '<main id="main">' + ex.html + "</main>" + footer,
    ["examples.css"],
    "examples.js",
  );
  if (ex.download) put(ex.url + "artifact.html", ex.download);
}
page(
  "/404.html",
  "Page not found",
  "This page could not be found.",
  shell +
    '<main id="main"><section><h1>Page not found.</h1><p>Try the <a class="link" href="/docs/">documentation</a> or <a class="link" href="/">return home</a>.</p></section></main>' +
    footer,
  ["home.css"],
  "examples.js",
);
if (base)
  put(
    "sitemap.xml",
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      urls.map((url) => "<url><loc>" + base + url + "</loc></url>").join("") +
      "</urlset>",
  );
put(
  "robots.txt",
  "User-agent: *\nAllow: /\n" +
    (base ? "Sitemap: " + base + "/sitemap.xml\n" : ""),
);
console.log("Built " + urls.length + " pages in site/dist");
