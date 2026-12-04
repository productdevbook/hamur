import { defineHandler, useLogger } from "hamur/server"

const logged = new Set<string>()

export const imageMiss = defineHandler({
  route: "/_hamur/image/**:path",
  method: "GET",
  raw: true,
  handler: (_, { event }) => {
    const { pathname } = new URL(event.request.url)
    if (!logged.has(pathname)) {
      logged.add(pathname)
      useLogger().warn(`[image] ${pathname} was not generated at build`)
    }
    return new Response("image variant not generated at build; add its source to image.prerender or use a provider", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8", "x-content-type-options": "nosniff" },
    })
  },
})
