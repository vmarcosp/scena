import { portableGuide } from "../../../../self-hosting.ts";

export const GET = () => new Response(portableGuide(), {
  headers: { "Content-Type": "text/html; charset=utf-8" },
});
