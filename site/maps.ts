export const network = `<svg viewBox="0 0 520 322" role="img" aria-label="One Scena server handles two hostnames. The app serves reviews and the preview serves isolated HTML." fill="none" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
  <g stroke="var(--line)" stroke-dasharray="2 7">
    <ellipse cx="260" cy="245" rx="207" ry="60"/>
    <ellipse cx="260" cy="245" rx="246" ry="76"/>
  </g>
  <g class="wires" stroke="var(--accent)" stroke-width="3">
    <path pathLength="1" d="M100 122v34q0 30 30 30h100q30 0 30 30"/>
    <path pathLength="1" d="M420 122v34q0 30-30 30H290q-30 0-30 30"/>
  </g>
  ${[0,1].map(i => `<g class="endpoint" transform="translate(${20+i*320} 9)">
    <rect x="5" y="6" width="160" height="109" rx="10" fill="var(--tint)"/>
    <rect width="160" height="109" rx="10" fill="var(--paper)"/>
    <path d="M0 21h160M12 11h1m7 0h1m7 0h1"/>
    ${i ? `<path stroke="none" fill="#ecab70" d="M33 69l29-31 17 18 13-12 30 25z"/><circle stroke="none" fill="#b24721" cx="105" cy="39" r="8"/>`
      : `<path d="M40 35h79v26H65L54 71V61H40z" fill="var(--tint)"/><path d="M52 44h55M52 52h30"/>`}
    <text x="80" y="95" text-anchor="middle" stroke="none" fill="var(--ink)" font-size="18" font-weight="600">${i ? "Preview" : "Review app"}</text>
  </g>`).join("")}
  <g class="machine">
    <rect x="151" y="222" width="218" height="60" rx="12" fill="var(--accent)"/>
    <rect x="151" y="213" width="218" height="60" rx="12" fill="var(--paper)"/>
    <circle cx="174" cy="243" r="6" fill="#6ba78a"/>
    <text x="193" y="250" font-size="20" font-weight="600" fill="var(--ink)" stroke="none">Scena</text>
    <path d="M309 234v18m9-18v18m9-18v18m9-18v18m9-18v18"/>
  </g>
</svg>`;

const shapes = {
  file: "M5 2h10l5 5v15H5zM14 2v6h6M9 12h7m-7 4h5",
  review: "M2 4h20v16H2zM2 9h20M6 6.5h.1M9 6.5h.1",
  thread: "M2 4h20v14H10l-5 4v-4H2zM7 9h10M7 13h6",
  select: "m4 3 17 8-7 2-3 8z",
  check: "m4 13 5 5L20 6",
};
type Node = [keyof typeof shapes, string, string];
export function diagram(name: string) {
  if (name === "hosted")
    return `<figure class="guide-map topology">${network}<figcaption>Route both hostnames to one server. Only the preview runs the artifact’s HTML.</figcaption></figure>`;
  const nodes: Node[] = name === "toolbar"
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
  const caption = name === "toolbar"
      ? "The floating toolbar keeps comments and conversations next to the artifact."
      : "Give your agent the thread reference. When it saves the file, the open review refreshes.";
  return `<figure class="guide-map"><svg role="img" aria-label="${nodes.map((n) => n[1]).join(", ")}" viewBox="0 0 606 164" fill="none" stroke="var(--accent)" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">
 <rect x="1" y="1" width="604" height="162" rx="14" stroke="var(--line)" fill="var(--tint)"/>
 <path d="M148 52h105m-7-6 7 6-7 6M353 52h105m-7-6 7 6-7 6"/>
 ${nodes.map(([shape, title, desc], i) => `<g transform="translate(${103 + 200 * i},52)"><circle r="29" stroke="var(--line)" fill="var(--surface)"/><path transform="translate(-14 -14) scale(1.15)" d="${shapes[shape]}"/><g stroke="none" text-anchor="middle"><text y="58" fill="var(--ink)" style="font:600 17px 'DM Sans'">${title}</text><text y="82" fill="var(--muted)" style="font:16px 'DM Sans'">${desc}</text></g></g>`).join("")}
 </svg><figcaption>${caption}</figcaption></figure>`;
}
