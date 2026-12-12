import { readFileSync } from "node:fs";
import { stories } from "./content.ts";

type Example = {
  slug: "river" | "diagram" | "essay";
  title: string;
  format: string;
  description: string;
  instruction: string;
  prompt: string;
  markup: string;
};

const read = (path: string) =>
  readFileSync(new URL(path, import.meta.url), "utf8");

function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character]!,
  );
}

function extract(source: string, pattern: RegExp, label: string) {
  const match = source.match(pattern);
  if (!match) throw new Error(`Could not find ${label} in the home demo`);
  return match[1].trim();
}

function url(example: Example) {
  return `/examples/${example.slug}/`;
}

function assetDataUrl(path: string) {
  const type = path.endsWith(".svg") ? "image/svg+xml" : "font/woff2";
  const bytes = readFileSync(new URL(path, import.meta.url));
  return `data:${type};base64,${bytes.toString("base64")}`;
}

function storyExamples(): Example[] {
  const home = read("./home.html");
  const stage = extract(
    home,
    /data-kind="river"\s+data-step="\d+"\s*>([\s\S]*?)<div class="cursor">/,
    "artifact markup",
  );
  const river = extract(
    stage,
    /(<div class="art">[\s\S]+?)<div class="art route"/,
    "river illustration",
  );
  const diagram = extract(
    stage,
    /(<div class="art route" hidden>[\s\S]+?)<div class="art essay"/,
    "request diagram",
  );
  const essay = extract(
    stage,
    /(<div class="art essay" hidden>[\s\S]+)$/,
    "essay",
  );
  const paragraphs = [stories.essay.intro, stories.essay.closing];
  return [
    {
      slug: "river",
      title: "The River Returns",
      format: "Illustration",
      description:
        "A riverfront park proposal with an illustrated valley, a footbridge, and a water level you can change.",
      instruction:
        "Drag the water level slider to see how far the river spreads.",
      prompt: extract(
        home,
        /<div class="prompt">[\s\S]*?<p>([\s\S]*?)<\/p>/,
        "river prompt",
      ).replace(/\s+/g, " "),
      markup: river,
    },
    {
      slug: "diagram",
      title: "How a request travels",
      format: "Diagram",
      description:
        "Follow a request from the browser to the edge. The origin joins in when the cache misses.",
      instruction:
        "Switch between cache hit and miss, or select a node to see what it does.",
      prompt: stories.diagram.prompt,
      markup: diagram
        .replace(" hidden>", ">")
        .replace(
          '<p aria-live="polite"></p>',
          '<p aria-live="polite">The edge already has a fresh copy. It sends that copy straight back.</p>',
        ),
    },
    {
      slug: "essay",
      title: "A quieter city",
      format: "Essay",
      description:
        "A short essay about a car-free morning, with two versions of the same sentence.",
      instruction:
        "Switch between Original and Revised to compare the highlighted sentence.",
      prompt: stories.essay.prompt,
      markup: essay
        .replace(" hidden>", ">")
        .replace(/<p><\/p>/g, () => `<p>${escapeHtml(paragraphs.shift()!)}</p>`)
        .replace(
          "<mark></mark>",
          `<mark data-original="${escapeHtml(stories.essay.before)}">${escapeHtml(stories.essay.after)}</mark>`,
        ),
    },
  ];
}

function portableArtifact(example: Example) {
  const fontNames =
    example.slug === "river" ? ["dm-sans", "fraunces"] : ["dm-sans"];
  const fonts = read("./fonts.css")
    .split(/(?=@font-face)/)
    .filter((rule) => fontNames.some((name) => rule.includes(name)))
    .join("")
    .replace(/assets\/[\w.-]+\.woff2/g, (path) => assetDataUrl(path));
  const fontLicenses = fontNames
    .map((name) => read(`./assets/${name}-ofl.txt`).trim())
    .join("\n\n");
  const css = read("./examples/artifact.css");
  const source = read(`./examples/${example.slug}.js`);
  const markup = example.markup.replace(/assets\/[\w.-]+\.svg/g, (path) =>
    assetDataUrl(path),
  );
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; font-src data:">
  <title>${escapeHtml(example.title)}</title>
  <!--
${fontLicenses}
  -->
  <style>${fonts}\n${css}</style>
</head>
<body class="artifact-${example.slug}">
  <main aria-label="${escapeHtml(example.title)}">
    ${markup}
  </main>
  <script>${source}</script>
</body>
</html>`;
}

const arrow =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>';
const back =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H5m6 6-6-6 6-6"/></svg>';
const expand =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/></svg>';
const download =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>';
const copy =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 5V4H4v12h1"/></svg>';

function thumbnail(example: Example) {
  const css = read("./examples/artifact.css")
    .replaceAll("100vh", "100cqh")
    .replaceAll("39.09vw", "39.09cqw");
  const markup = example.markup.replaceAll('src="assets/', 'src="/assets/');
  return `<div class="example-thumb-art">
    <template shadowrootmode="open">
      <style>
        ${css}
        :host { position: absolute; inset: 0; display: block; container-type: size; color: initial; font-family: "DM Sans", sans-serif; }
        .art > img { max-width: none; }
        .water, .level, .routeFoot, .revision, .essay p:last-of-type { display: none; }
        .essay { padding-block: 14px; }
      </style>
      <div class="artifact-${example.slug}">${markup}</div>
    </template>
  </div>`;
}

function card(example: Example) {
  return `<li class="example-card">
    <a href="${url(example)}">
      <div class="example-thumb" data-kind="${example.slug}" aria-hidden="true" inert>
        ${thumbnail(example)}
      </div>
      <div class="example-card-copy">
        <span class="example-format">${example.format}</span>
        <h2>${example.title}</h2>
        <p>${example.description}</p>
        <span class="example-card-action">Open example ${arrow}</span>
      </div>
    </a>
  </li>`;
}

function listing(examples: Example[]) {
  return `<div class="examples-page">
    <div class="examples-intro">
      <h1>What will you <em>make?</em></h1>
      <p>Try the examples from the Scena demo. Each one is a single HTML file you can save, edit, and open in Scena.</p>
    </div>
    <ul class="examples-grid">${examples.map(card).join("")}</ul>
    <a class="examples-demo-link" href="/#demo">See how review works ${arrow}</a>
  </div>`;
}

function detail(example: Example, index: number, examples: Example[]) {
  const next = examples[(index + 1) % examples.length];
  const filename = `${example.slug}.html`;
  return `<div class="examples-page example-detail">
    <a class="example-back" href="/examples/">${back} All examples</a>
    <div class="examples-intro">
      <span class="example-format">${example.format}</span>
      <h1>${example.title}</h1>
      <p>${example.description}</p>
    </div>
    <div class="example-preview" data-kind="${example.slug}">
      <div class="example-preview-toolbar">
        <span>${filename}</span>
        <button type="button" data-expand aria-label="Enter fullscreen" hidden>${expand}<span>Fullscreen</span></button>
      </div>
      <iframe src="./artifact.html" title="${example.title}" sandbox="allow-scripts"></iframe>
    </div>
    <div class="example-controls">
      <p>${example.instruction}</p>
      <a href="./artifact.html" class="btn" download="${filename}">${download} Download HTML</a>
    </div>
    <div class="example-notes">
      <div class="example-note">
        <h2>Prompt</h2>
        <div class="example-prompt">
          <blockquote data-prompt>${escapeHtml(example.prompt)}</blockquote>
          <button type="button" data-copy hidden>${copy}<span>Copy prompt</span></button>
        </div>
        <p class="example-status" role="status"></p>
      </div>
      <div class="example-note">
        <h2>Open a local review</h2>
        <p>Download the example, then run this command from the folder where you saved it.</p>
        <pre><code>scena open ./${filename}</code></pre>
        <a class="example-text-link" href="/?example=${example.slug}#demo">Try the review demo ${arrow}</a>
      </div>
    </div>
    <a class="example-next" href="${url(next)}"><span>Next example <strong>${next.title}</strong></span>${arrow}</a>
  </div>`;
}

export function examples(): Array<{
  url: string;
  title: string;
  description: string;
  html: string;
  download?: string;
}> {
  const items = storyExamples();
  return [
    {
      url: "/examples/",
      title: "Examples",
      description:
        "Try three interactive HTML artifacts from the Scena demo. Download any example and open it in your own review.",
      html: listing(items),
    },
    ...items.map((example, index) => ({
      url: url(example),
      title: example.title,
      description: example.description,
      html: detail(example, index, items),
      download: portableArtifact(example),
    })),
  ];
}
