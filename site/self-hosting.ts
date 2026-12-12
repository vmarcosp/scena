import { readFileSync } from "node:fs";
import { publicDir } from "astro:config/server";
import { assetDataUrl } from "./examples.ts";
import styles from "./examples/self-hosting.css?raw";
import fontStyles from "./fonts.css?raw";
import script from "./examples/self-hosting.js?raw";
import markup from "./src/samples/self-hosting.html?raw";

export const title = "A home for your reviews";
export const description =
  "Try a self-hosted Scena review. Turn off your laptop, see what stays online and compare private-IP and authenticated hosting.";
export const fonts =
  fontStyles
    .split(/(?=@font-face)/)
    .filter((rule) => rule.includes("fraunces"))
    .join("") +
  `
@font-face {
  font-family: "Instrument Sans";
  font-weight: 400 700;
  font-display: swap;
  src: url("/assets/instrument-sans.woff2") format("woff2");
}`;
export { markup, script, styles };

export function portableGuide() {
  const license = ["fraunces", "instrument-sans"]
    .map((name) =>
      readFileSync(new URL("assets/" + name + "-ofl.txt", publicDir), "utf8"),
    )
    .join("\n");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; font-src data:">
<title>${title}</title>
<!--
${license}
-->
<style>${fonts.replace(/\/assets\/[\w.-]+\.woff2/g, assetDataUrl)}
${styles}</style>
</head>
<body>
<main>${markup.replace("/assets/hosting.svg", assetDataUrl("/assets/hosting.svg"))}</main>
<script>${script}</script>
</body></html>`;
}
