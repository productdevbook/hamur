import { defineMiddleware } from "hamur/server"
import { downloads } from "./runtime.ts"

export const downloadStep = defineMiddleware(({ event, next }) => {
  if (event.request.method !== "GET") return next()
  return downloads.download(event, /\/_hamur\/polar\/download\/([^/]+)$/.exec(event.url.pathname)?.[1] ?? "")
})
