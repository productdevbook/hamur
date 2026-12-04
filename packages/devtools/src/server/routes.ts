import { defineHandler } from "hamur/server"
import { answerDecisions, answerExplain } from "./authz.ts"
import { answerItem, answerKeys, answerMounts, answerUnknown } from "./storage.ts"

export const devtoolsStorageMounts = defineHandler({
  route: "/_hamur/devtools/api/storage/mounts",
  method: "*",
  raw: true,
  meta: { hidden: true },
  handler: (_, { event }) => answerMounts(event.request),
})

export const devtoolsStorageKeys = defineHandler({
  route: "/_hamur/devtools/api/storage/keys",
  method: "*",
  raw: true,
  meta: { hidden: true },
  handler: (_, { event }) => answerKeys(event.request),
})

export const devtoolsStorageItem = defineHandler({
  route: "/_hamur/devtools/api/storage/item",
  method: "*",
  raw: true,
  meta: { hidden: true },
  handler: (_, { event }) => answerItem(event.request),
})

export const devtoolsAuthzDecisions = defineHandler({
  route: "/_hamur/devtools/api/authz/decisions",
  method: "*",
  raw: true,
  meta: { hidden: true },
  handler: (_, { event }) => answerDecisions(event.request),
})

export const devtoolsAuthzExplain = defineHandler({
  route: "/_hamur/devtools/api/authz/explain",
  method: "*",
  raw: true,
  meta: { hidden: true },
  handler: (_, { event }) => answerExplain(event.request, event),
})

export const devtoolsUnknown = defineHandler({
  route: "/_hamur/devtools/api/**:name",
  method: "*",
  raw: true,
  meta: { hidden: true },
  handler: (_, { event }) => answerUnknown(event.request),
})
