import { defineHandler, useRuntimeConfig } from "hamur/server"
import type { HomeSource } from "../build/home-source.ts"

export const getHome = defineHandler({
  method: "GET",
  handler: (_, { event }) => (useRuntimeConfig(event) as unknown as { home: HomeSource }).home,
})
