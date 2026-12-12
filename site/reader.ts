export type Page = {
  url: string;
  title: string;
  group: string;
  description: string;
  html: string;
  source: string;
};

function escape(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

const paths = {
  external: "M6 18 18 6M6 6h12v12",
  arrow: "M3 12h18m-7-7 7 7-7 7",
  down: "m6 9 6 6 6-6",
  search: "M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5",
  close: "M5 5l14 14M5 19 19 5",
  link: "m9 15 6-6M11 6l2-2a5 5 0 0 1 7 7l-2 2m-5 5-2 2a5 5 0 0 1-7-7l2-2",
  copy: "M9 9h12v12H9zM15 5V3H3v12h2",
  system: "M2 4h20v13H2zM12 17v3M8 20h8",
  light:
    "M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5",
  dark: "M21 14A9.5 9.5 0 0 1 10 3 9.2 9.2 0 1 0 21 14Z",
};

function icon(name: keyof typeof paths) {
  return `<svg class="icon ${name}" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
}

function chapters(page: Page, pages: Page[]) {
  return [...new Set(pages.map((p) => p.group))]
    .map((group) => {
      const links = pages
        .filter((p) => p.group === group)
        .map(
          (p) =>
            `<a href="${escape(p.url)}"${p.url === page.url ? ' aria-current="page"' : ""}>${escape(p.title)}</a>`,
        );
      return `<section><h2>${escape(group)}</h2>${links.join("")}</section>`;
    })
    .join("");
}

function article(html: string) {
  const entries: string[] = [];
  const body = html
    .replace(
      /<h([23]) id="([^"]+)">([\s\S]*?)<\/h\1>/g,
      (_, level, id, label) => {
        const title = label.replace(/<[^>]+>/g, "");
        entries.push(`<a class="level-${level}" href="#${id}">${title}</a>`);
        return `<h${level} id="${id}">${label}<a class="anchor" href="#${id}" aria-label="Link to ${title.replaceAll('"', "&quot;")}">${icon("link")}</a></h${level}>`;
      },
    )
    .replace(
      /<pre><code(?: class="language-([\w+-]+)")?>[\s\S]*?<\/code><\/pre>/g,
      (pre, language) =>
        `<div class="example"><div><span>${language === "sh" ? "Shell" : language || "Code"}</span>
      <button class="copy" aria-label="Copy code">${icon("copy")}<span>Copy</span></button></div>${pre}</div>`,
    )
    .replaceAll("<table>", '<div class="table-scroll"><table>')
    .replaceAll("</table>", "</table></div>");
  return { body, outline: entries.join("") };
}

function neighbor(page: Page | undefined, direction: "prev" | "next") {
  if (!page) return "";
  return `<a rel="${direction}" href="${escape(page.url)}"><span>${direction === "prev" ? "Previous" : "Next"} ${icon("arrow")}</span>${escape(page.title)}</a>`;
}

export function reader(page: Page, pages: Page[]): string {
  const { body, outline } = article(page.html);
  const index = pages.findIndex((p) => p.url === page.url);
  const markdown = escape(page.url + "index.md");
  return `<a class="skip" href="#main">Skip to content</a>
  <header>
    <div class="toolbar">
      <a href="/" class="brand" aria-label="Scena home">
        <img src="/assets/light.svg" alt="Scena" width="160" height="26">
        <img src="/assets/dark.svg" alt="Scena" width="160" height="26">
      </a>
      <a href="/docs/" class="docs">Docs</a>
      <button id="search" aria-label="Search docs" aria-haspopup="dialog" aria-keyshortcuts="Control+k Meta+k">
        ${icon("search")}<span>Search docs</span><kbd>Ctrl K</kbd>
      </button>
      <a class="history" href="/changelog/">Changelog</a>
      <a class="repo" href="https://github.com/vmarcosp/scena">GitHub ${icon("external")}</a>
      <label class="theme" title="Color theme">
        ${icon("system")}${icon("light")}${icon("dark")}${icon("down")}
        <select aria-label="Color theme"><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select>
      </label>
    </div>
  </header>
  <div class="layout">
    <details open class="chapters">
      <summary>All docs ${icon("down")}</summary>
      <nav aria-label="Documentation">${chapters(page, pages)}</nav>
    </details>
    <main id="main">
      <article>${body}</article>
      <footer>
        <a href="#main">Back to top</a>
        ${page.source ? `<a href="${escape(page.source)}">Edit on GitHub ${icon("external")}</a>` : ""}
      </footer>
      <nav aria-label="More pages" class="neighbors">${neighbor(pages[index - 1], "prev")}${neighbor(pages[index + 1], "next")}</nav>
    </main>
    <details open class="outline">
      <summary>On this page ${icon("down")}</summary>
      <nav aria-label="On this page">
        ${outline ? `<h2>On this page</h2>${outline}` : ""}
        <div class="tools">
          <button class="copy" data-markdown="${markdown}">${icon("copy")}<span>Copy page</span></button>
          <a href="${markdown}">View Markdown ${icon("external")}</a>
        </div>
      </nav>
    </details>
  </div>
  <dialog aria-label="Search documentation">
    <div class="query">${icon("search")}
      <input type="search" aria-label="Search docs" placeholder="Search docs" autocomplete="off" autofocus>
      <button aria-label="Close search">${icon("close")}</button>
    </div>
    <p role="status"></p>
    <nav aria-label="Search results"></nav>
  </dialog>`;
}
