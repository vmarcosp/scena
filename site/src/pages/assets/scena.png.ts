import { readFile } from "node:fs/promises";

export async function GET() {
  const image = await readFile("../docs/brand/assets/scena-lockup-light.png");
  return new Response(image, { headers: { "Content-Type": "image/png" } });
}
