import type { APIRoute } from "astro";

export const GET: APIRoute = () => {
  return Response.json({ greeting: "hello from the endpoint" });
};
