import { defineHandler } from "hamur/server";

const GET = () => {
  return Response.json({ greeting: "hello from the endpoint" });
};

export const getApiHello = defineHandler({
  route: "/api/hello",
  method: "GET",
  raw: true,
  handler: (_, { event }) => GET({ params: event.params, url: event.url, request: event.request }),
});

const POST = async ({ request }) =>
  Response.json({ greeting: `hello ${await request.text()}` }, { status: 201 });

export const postApiHello = defineHandler({
  route: "/api/hello",
  method: "POST",
  raw: true,
  handler: (_, { event }) => POST({ params: event.params, url: event.url, request: event.request }),
});

const DELETE = () => new Response(null, { status: 204 })

export const deleteApiHello = defineHandler({
  route: "/api/hello",
  method: "DELETE",
  raw: true,
  handler: (_, { event }) => DELETE({ params: event.params, url: event.url, request: event.request }),
});
