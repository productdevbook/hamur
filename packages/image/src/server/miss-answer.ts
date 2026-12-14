import { useLogger, type HamurEvent } from "hamur/server"

const logged = new Set<string>()

/** The 404 of a variant the build did not make, for a door with the route of `image.endpoint.path`. */
export function answerMiss(event: HamurEvent): Response {
  const { pathname } = new URL(event.request.url)
  if (!logged.has(pathname)) {
    logged.add(pathname)
    useLogger().warn(`[image] ${pathname} was not generated at build`)
  }
  return new Response("image variant not generated at build; add its source to image.prerender or use a provider", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8", "x-content-type-options": "nosniff" },
  })
}
