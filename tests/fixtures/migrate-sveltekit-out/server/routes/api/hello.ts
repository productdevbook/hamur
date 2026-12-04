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
