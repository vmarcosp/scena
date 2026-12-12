import { readFileSync } from "node:fs";
import { publicDir } from "astro:config/server";
import fontsCss from "./fonts.css?raw";
import artifactStyles from "./examples/artifact.css?raw";
import diagramScript from "./examples/diagram.js?raw";
import essayScript from "./examples/essay.js?raw";
import riverScript from "./examples/river.js?raw";
import river from "./src/samples/river.html?raw";
import diagram from "./src/samples/diagram.html?raw";
import essay from "./src/samples/essay.html?raw";
import { stories } from "./content.ts";

export type Example = {
  slug: "river" | "diagram" | "essay";
  title: string;
  format: string;
  description: string;
  instruction: string;
  prompt: string;
  markup: string;
};

export const riverPrompt =
  "Build an interactive proposal for a riverfront park. Show the restored river and a new footbridge.";
const scripts = { river: riverScript, diagram: diagramScript, essay: essayScript };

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

export function exampleUrl(example: Example) {
  return `/examples/${example.slug}/`;
}

export function assetDataUrl(path: string) {
  const type = path.endsWith(".svg") ? "image/svg+xml" : "font/woff2";
  const bytes = readFileSync(new URL(path.replace(/^\//, ""), publicDir));
  return `data:${type};base64,${bytes.toString("base64")}`;
}

const paragraphs = [stories.essay.intro, stories.essay.closing];
export const examples: Example[] = [
  {
    slug: "river",
    title: "The River Returns",
    format: "Illustration",
    description:
      "A riverfront park proposal with an illustrated valley, a footbridge, and a water level you can change.",
    instruction:
      "Drag the water level slider to see how far the river spreads.",
    prompt: riverPrompt,
    markup: river.trim(),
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
      .trim()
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
      .trim()
      .replace(" hidden>", ">")
      .replace(/<p><\/p>/g, () => `<p>${escapeHtml(paragraphs.shift()!)}</p>`)
      .replace(
        "<mark></mark>",
        `<mark data-original="${escapeHtml(stories.essay.before)}">${escapeHtml(stories.essay.after)}</mark>`,
      ),
  },
];

export function portableArtifact(example: Example) {
  const fontNames =
    example.slug === "river" ? ["dm-sans", "fraunces"] : ["dm-sans"];
  const fonts = fontsCss
    .split(/(?=@font-face)/)
    .filter((rule) => fontNames.some((name) => rule.includes(name)))
    .join("")
    .replace(/\/?assets\/[\w.-]+\.woff2/g, (path) => assetDataUrl(path));
  const fontLicenses = fontNames
    .map((name) =>
      readFileSync(new URL(`assets/${name}-ofl.txt`, publicDir), "utf8").trim(),
    )
    .join("\n\n");
  const source = scripts[example.slug];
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
  <style>${fonts}\n${artifactStyles}</style>
</head>
<body class="artifact-${example.slug}">
  <main aria-label="${escapeHtml(example.title)}">
    ${markup}
  </main>
  <script>${source}</script>
</body>
</html>`;
}
