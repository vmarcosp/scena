// Run after building the site. Deployments serve the checked-in PNG without
// needing a browser or drawing the home page during the Astro build.
import { once } from "node:events";
import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { serve } from "./serve.ts";

const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM_PATH ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
});
const server = serve(0);
try {
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("Missing preview port");
  const page = await browser.newPage({ reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${address.port}/`);
  const image = await page.evaluate(async () => {
    const logo = document.querySelector<HTMLImageElement>("header img")!;
    await logo.decode();
    // The closing section holds a complete, unanimated copy of each hero ribbon.
    const ribbon = document.querySelector<HTMLCanvasElement>(".last canvas")!;
    const card = document.createElement("canvas");
    card.width = 1200;
    card.height = 630;
    const ctx = card.getContext("2d")!;
    ctx.fillStyle = getComputedStyle(document.body).getPropertyValue("--paper");
    ctx.fillRect(0, 0, card.width, card.height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(ribbon, -23, 4, 403, 805);
    ctx.save();
    ctx.translate(card.width, card.height);
    ctx.rotate(Math.PI);
    ctx.drawImage(ribbon, -23, 4, 403, 805);
    ctx.restore();
    ctx.drawImage(logo, 315, 268, 570, 94);
    return card.toDataURL().split(",")[1];
  });
  await writeFile("public/assets/scena.png", Buffer.from(image, "base64"));
} finally {
  server.close();
  await browser.close();
}
