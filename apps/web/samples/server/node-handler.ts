import { defineHandler, fromNodeHandler } from "hamur/server"

const legacy = fromNodeHandler((req, res, next) => {
  if (!req.url?.startsWith("/api/legacy/hello")) return next()
  res.statusCode = 200
  res.setHeader("content-type", "application/json")
  res.end(JSON.stringify({ method: req.method, url: req.url }))
})

export const legacyApi = defineHandler({
  route: "/api/legacy/**:path",
  method: "*",
  raw: true,
  handler: (_, { event }) => legacy(event),
})
