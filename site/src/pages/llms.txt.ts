import type { APIRoute } from "astro";
import { pages } from "../../guides.ts";

export const GET: APIRoute = ({ site }) => new Response(
  "# Scena\n\nLocal-first HTML review for coding agents.\n\n" +
    pages.map(p =>
      `- [${p.title}](${site?.origin ?? ""}${p.url}index.md) — ${p.description}`
    ).join("\n"),
);
