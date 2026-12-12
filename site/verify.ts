import { chromium } from "playwright";
import { strict as assert } from "node:assert";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { once } from "node:events";
import { serve } from "./serve.ts";
import { gzipSync } from "node:zlib";
const docs = JSON.parse(readFileSync("dist/search.json", "utf8")) as Array<{
  url: string;
}>;
const routes = [
  "/",
  "/examples/",
  ...["river", "diagram", "essay"].map((name) => "/examples/" + name + "/"),
  ...docs.map((d) => d.url),
];
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM_PATH ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
});
const server = serve(0);
try {
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address !== "string");
  const origin = "http://127.0.0.1:" + address.port;
  const context = await browser.newContext({
    baseURL: origin,
    reducedMotion: "reduce",
    permissions: ["clipboard-write", "clipboard-read"],
  });
  const page = await context.newPage();
  page.setDefaultTimeout(3500);
  const issues = new Set<string>();
  page.on("pageerror", (error) => issues.add(page.url() + " " + error.message));
  page.on("response", (resp) => {
    if (resp.status() >= 400 && !resp.url().endsWith("/not-found/"))
      issues.add(resp.url());
  });
  for (const url of routes) {
    await page.goto(url);
    const result = await page.evaluate(() => {
      const ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
      return {
        dupes: ids.filter((id, i) => ids.indexOf(id) !== i),
        links: [...document.links]
          .map((a) => a.href)
          .filter((h) => h.startsWith(location.origin)),
      };
    });
    if (result.dupes.length) issues.add("Duplicate IDs " + url + result.dupes);
    for (const link of result.links) {
      const { pathname, hash } = new URL(link);
      const file =
        "dist" + pathname + (pathname.endsWith("/") ? "index.html" : "");
      if (
        !existsSync(file) ||
        (hash &&
          !readFileSync(file, "utf8").includes('id="' + hash.slice(1) + '"'))
      )
        issues.add(url + " links to missing " + pathname + hash);
    }
    for (const width of [1440, 375]) {
      await page.setViewportSize({ width, height: 900 });
      const extra = await page.evaluate(async () => {
        await document.fonts.ready;
        return document.documentElement.scrollWidth - innerWidth;
      });
      if (extra > 1) issues.add(url + " overflow " + width + " by " + extra);
    }
  }
  await page.goto("/docs/deploy/");
  await page.locator("#origins input").first().fill("reviews.team.test");
  assert.match(await page.locator("#origins + div code").innerText(), /--app reviews.team.test/);
  assert.match(await page.locator("#callback").innerText(), /reviews.team.test\/auth\/callback\/google/);
  await page.selectOption("#origins [name=provider]", "local");
  await page.selectOption("#origins [name=proxy]", "external");
  await page.fill("#origins [name=issuer]", "https://sso.team.test/oidc");
  assert.match(await page.locator("#callback").innerText(), /callback\/local/);
  const plan = await page.locator("#origins + div code").innerText();
  assert(plan.includes("--external-proxy") && plan.includes("https://sso.team.test/oidc"));
  const app = page.locator("#origins input").first();
  await app.fill("my--dry-run.team.test");
  assert((await page.locator("#origins + div code").innerText()).includes("--app my--dry-run.team.test"));
  await app.fill("reviews.team.test");
  await page.fill("#origins [name=issuer]", "https://sso.team.test/$(id)");
  assert(await page.locator("#origins + div button").isDisabled());
  await page.selectOption("#origins [name=provider]", "google");
  await page.fill("#origins [name=preview]", "reviews.team.test");
  assert(await page.locator("#origins + div button").isDisabled());

  // The mobile reader must reserve the correct space even on a slow connection.
  const mobile = await context.newPage();
  await mobile.setViewportSize({ width: 390, height: 844 });
  await mobile.route("**/*.js", (route) => route.abort());
  await mobile.goto("/docs/");
  assert.equal(await mobile.locator(".layout details[open]").count(), 0);
  await mobile.locator(".chapters summary").click();
  assert(await mobile.locator('.chapters a[href="/docs/install/"]').isVisible());
  await mobile.close();

  await page.goto("/docs/install/");
  await page.click("#search");
  await page.fill("dialog input", "self-hosting");
  await page.waitForSelector("dialog a");
  await page.keyboard.press("Enter");
  await page.waitForURL("**/docs/self-hosting/");
  await page.selectOption("select", "dark");
  await page.reload();
  assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
  await page.locator(".example button").first().click();
  assert.match(
    await page.evaluate(() => navigator.clipboard.readText()),
    /docker build/,
  );
  await page.fill(
    "#origins input:first-of-type >> nth=0",
    "scena-preview.example.lan",
  );
  assert(await page.locator("#origins + div button").isDisabled());
  await page.locator("#origins input").first().fill("team.example.lan");
  assert.match(
    await page.locator("#origins + div code").innerText(),
    /SCENA_REMOTE=https:\/\/team.example.lan/,
  );
  await page.click(".outline summary");
  await page.click("button[data-markdown]");
  await page.waitForSelector('button[data-markdown]:has-text("Copied")');
  assert.match(
    await page.evaluate(() => navigator.clipboard.readText()),
    /^# Self-hosting/,
  );
  for (const slug of ["river", "diagram", "essay"]) {
    await page.goto("/examples/" + slug + "/");
    const preview = page.frameLocator("iframe");
    if (slug === "river") {
      const level = preview.locator("input");
      await level.press("End");
      assert.equal(await level.inputValue(), "100");
    } else if (slug === "diagram") {
      await preview.getByText("Cache miss", { exact: true }).click();
      assert.match(
        await preview.locator(".routeFoot p").innerText(),
        /no fresh copy/,
      );
    } else {
      await preview.getByText("Original", { exact: true }).click();
      assert.match(await preview.locator("mark").innerText(), /different/);
    }
    const download = page.waitForEvent("download");
    await page.locator("a[download]").click();
    assert.equal(await (await download).failure(), null);
  }
  await page.goto("/");
  for (const i of [1, 2, 3, 4, 0]) {
    await page.locator(".tasteList button").nth(i).click();
    assert.equal(
      await page.locator(".specimen").getAttribute("data-look"),
      String(i),
    );
  }
  for (const id of ["formats", "works"]) {
    for (const i of [1, 2, 0])
      await page
        .locator("#" + id + " button")
        .nth(i)
        .click();
  }
  await page.click("#copyTaste");
  assert.match(
    await page.evaluate(() => navigator.clipboard.readText()),
    /--taste paper/,
  );
  await page.click("#copy");
  assert.match(
    await page.evaluate(() => navigator.clipboard.readText()),
    /--with-skill/,
  );
  await page.goto("/?example=diagram#demo");
  assert.equal(
    await page.locator("#demo .stage").getAttribute("data-kind"),
    "diagram",
  );
  await page.click("#cache button:first-child");
  await page.click("#annotate");
  await page.fill("textarea", "Show the response");
  await page.click(".post");
  assert.match(
    await page.locator(".personal").innerText(),
    /Show the response/,
  );
  const response = await page.goto("/not-found/");
  assert.equal(response?.status(), 404);
  for (const { url } of docs) {
    const markdown = readFileSync("dist" + url + "index.md", "utf8");
    assert.match(markdown, /^# /, url);
  }
  const files = readdirSync("dist", { recursive: true, encoding: "utf8" });
  for (const file of files.filter((f) => f.endsWith(".js"))) {
    const bytes = gzipSync(readFileSync("dist/" + file)).byteLength;
    console.log(file, bytes, "bytes gzip");
    assert(bytes < 24000);
  }
  for (const [url, budget] of [["/", 7000], ["/docs/", 2400]] as const) {
    const html = readFileSync("dist" + url + "index.html", "utf8");
    const entries = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)];
    assert.equal(entries.length, 1, url + " should load one browser script");
    const script = readFileSync("dist" + entries[0][1], "utf8");
    assert.doesNotMatch(script, /\bimport\s*[{'"*]/, "Unexpected JS request");
    assert(gzipSync(script).byteLength <= budget, url + " exceeds its JS budget");
  }
  assert.deepEqual([...issues], []);
  console.log(
    "Verified " +
      routes.length +
      " pages, links, desktop and mobile layout, search, theme, clipboard, demo and 404.",
  );
} finally {
  server.close();
  await browser.close();
}
