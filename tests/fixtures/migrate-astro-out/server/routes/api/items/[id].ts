import { defineHandler } from "hamur/server";

const GET = ({ params, url }) => {
  return Response.json({ id: params.id, path: url.pathname });
};

export const getApiItemsId = defineHandler({
  route: "/api/items/:id",
  method: "GET",
  raw: true,
  handler: (_, { event }) => GET({ params: event.params, url: event.url, request: event.request }),
});

async function POST({ params, request }) {
  const body = await request.json();
  return Response.json({ id: params.id, received: body });
}

export const postApiItemsId = defineHandler({
  route: "/api/items/:id",
  method: "POST",
  raw: true,
  handler: (_, { event }) => POST({ params: event.params, url: event.url, request: event.request }),
});
