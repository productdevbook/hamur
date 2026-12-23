import type { APIRoute } from "astro";

export const GET: APIRoute = () => {
  return Response.json({ greeting: "hello from the endpoint" });
};

export const POST: APIRoute = async ({ request }) =>
  Response.json({ greeting: `hello ${await request.text()}` }, { status: 201 });

export const DELETE = () => new Response(null, { status: 204 })
