import { createError, createStorageHandler, defineHandler, useRuntimeConfig } from "hamur/server"

const storageHandler = createStorageHandler("shared", {
  authorize(event) {
    const token = (useRuntimeConfig(event) as { storageToken?: string }).storageToken
    if (!token || event.request.headers.get("authorization") !== `Bearer ${token}`) throw createError({ status: 401 })
  },
})

export const storage = defineHandler({
  method: "*",
  route: "/_storage/**:key?",
  raw: true,
  handler: ({ key }: { key?: string[] }, { event }) => storageHandler(event, key),
})
