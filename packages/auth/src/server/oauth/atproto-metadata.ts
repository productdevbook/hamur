/// <reference path="../../env.d.ts" />
import { routes } from "#hamur/auth/atproto"
import { defineHandler, getRequestURL } from "hamur/server"
import { atprotoClientMetadata as metadataFor } from "./atproto.ts"

export const atprotoClientMetadata = defineHandler({
  route: "/_hamur/auth/atproto/client-metadata.json",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    await Promise.all(routes.map((route) => route.load()))
    return Response.json(
      metadataFor(
        getRequestURL(event).origin,
        routes.map((route) => route.path),
      ),
      { headers: { "cache-control": "no-cache" } },
    )
  },
})
