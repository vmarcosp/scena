import type { APIRoute } from "astro";
import { pages } from "../../../guides.ts";

export function getStaticPaths() {
  return pages.map(({ url, markdown }) => ({
    params: { guide: url.slice(1, -1) },
    props: { markdown },
  }));
}

export const GET: APIRoute<{ markdown: string }> = ({ props }) =>
  new Response(props.markdown, { headers: { "Content-Type": "text/markdown" } });
