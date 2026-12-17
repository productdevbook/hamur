import { defineHandler, useRuntimeConfig } from "hamur/server"
import { readChangelog } from "../lib/changelog.ts"

export const getChangelog = defineHandler({
  method: "GET",
  handler: (_, { event }) => readChangelog((useRuntimeConfig(event) as unknown as { changelog: string }).changelog),
})
