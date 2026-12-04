/// <reference path="../env.d.ts" />
import endpoint from "#hamur/icon/endpoint"
import { defineHandler, useLogger } from "hamur/server"
import { loadServerCollections } from "../runtime/bundle.ts"
import { getServerCollection } from "../runtime/icons.ts"
import { createIconEndpoint } from "./endpoint.ts"

const answer = createIconEndpoint({
  dev: endpoint.dev,
  collection: getServerCollection,
  ...(endpoint.fallbackToApi
    ? {
        fallback: {
          iconifyApiEndpoint: endpoint.iconifyApiEndpoint,
          fetchTimeout: endpoint.fetchTimeout,
          warn: (message: string) => useLogger().warn(message),
        },
      }
    : {}),
})

export const iconEndpoint = defineHandler({
  route: "/_hamur/icons/**:path",
  method: "*",
  raw: true,
  async handler(_, { event }) {
    await loadServerCollections()
    return answer(event.request)
  },
})
