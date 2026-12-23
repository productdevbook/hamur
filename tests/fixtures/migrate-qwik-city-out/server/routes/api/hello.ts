import { defineHandler } from "hamur/server";

const onGet = async ({ json }) => {
  json(200, { greeting: "hello from the endpoint" });
};

export const getApiHello = defineHandler({
  route: "/api/hello",
  method: "GET",
  raw: true,
  handler: async (_, { event }) => {
    let response: Response | undefined;
    await onGet({
      params: event.params,
      url: event.url,
      query: event.url.searchParams,
      json: (status, data) => {
        response = Response.json(data, { status });
      },
    });
    return response ?? new Response(null, { status: 204 });
  },
});
