const shapes = {
  file: "M5 2h10l5 5v15H5zM14 2v6h6M9 12h7m-7 4h5",
  review: "M2 4h20v16H2zM2 9h20M6 6.5h.1M9 6.5h.1",
  thread: "M2 4h20v14H10l-5 4v-4H2zM7 9h10M7 13h6",
  host: "M3 4h18v6H3zM3 14h18v6H3zM6 7h1M6 17h1",
  select: "m4 3 17 8-7 2-3 8z",
  check: "m4 13 5 5L20 6",
};
type Node = [keyof typeof shapes, string, string];
export function diagram(name: string) {
  const hosted = name === "hosted";
  const nodes: Node[] = hosted
    ? [
        ["thread", "App origin", "Catalog and threads"],
        ["host", "Scena server", "Persistent storage"],
        ["review", "Preview origin", "Isolated HTML"],
      ]
    : name === "toolbar"
      ? [
          ["select", "Comment", "Pick a target"],
          ["thread", "Threads", "Read the replies"],
          ["check", "Resolve", "Check the change"],
        ]
      : [
          ["file", "HTML file", "Edited by your agent"],
          ["review", "Review", "Open in a browser"],
          ["thread", "Thread", "Feedback in context"],
        ];
  const caption = hosted
    ? "Route both hostnames to the same server. Keep the preview on its own origin."
    : name === "toolbar"
      ? "The floating toolbar keeps comments and conversations next to the artifact."
      : "Give your agent the thread reference. When it saves the file, the open review refreshes.";
  return `<figure class="guide-map"><svg role="img" aria-label="${nodes.map((n) => n[1]).join(", ")}" viewBox="0 0 606 164" fill="none" stroke="var(--accent)" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">
 <rect x="1" y="1" width="604" height="162" rx="14" stroke="var(--line)" fill="var(--tint)"/>
 <path d="M148 52h105m-7-6 7 6-7 6M353 52h105${hosted ? "m-98-6-7 6 7 6" : "m-7-6 7 6-7 6"}"/>
 ${nodes.map(([shape, title, desc], i) => `<g transform="translate(${103 + 200 * i},52)"><circle r="29" stroke="var(--line)" fill="var(--surface)"/><path transform="translate(-14 -14) scale(1.15)" d="${shapes[shape]}"/><g stroke="none" text-anchor="middle"><text y="58" fill="var(--ink)" style="font:600 17px 'DM Sans'">${title}</text><text y="82" fill="var(--muted)" style="font:16px 'DM Sans'">${desc}</text></g></g>`).join("")}
 </svg><figcaption>${caption}</figcaption></figure>`;
}
