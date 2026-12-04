import type { APIRoute } from "astro";

export const GET: APIRoute = ({ params, url }) => {
  return Response.json({ id: params.id, path: url.pathname });
};

export async function POST({ params, request }) {
  const body = await request.json();
  return Response.json({ id: params.id, received: body });
}
