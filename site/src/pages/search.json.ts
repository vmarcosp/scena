import { pages, stripped } from "../../guides.ts";

export function GET() {
  return Response.json(
    pages.map(({ title, url, description, group, html }) => ({
      title, url, description, group, text: stripped(html),
    })),
  );
}
