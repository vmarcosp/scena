import type { APIRoute, GetStaticPaths } from "astro";
import { examples, portableArtifact } from "../../../../examples.ts";

export const getStaticPaths = (() =>
  examples.map((example) => ({ params: { slug: example.slug } }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) => {
  const example = examples.find(({ slug }) => slug === params.slug);
  if (!example) return new Response(null, { status: 404 });
  return new Response(portableArtifact(example), {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
};
