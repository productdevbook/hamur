import { defineMiddleware, readBody, type HamurEvent } from "hamur/server"
import { fake } from "../fake/runtime.ts"

const PAGE = /\/_hamur\/polar\/fake\/(checkout|portal|invoice|download)\/([\w-]+)$/

/** `fakePolar` of `@hamur/polar/test` asks here. A page of another site cannot send JSON without the preflight that nobody answers. */
async function control(event: HamurEvent): Promise<Response> {
  if (event.request.headers.get("content-type") !== "application/json") return new Response(null, { status: 415 })
  return Response.json(await fake.control(await readBody(event)))
}

/** The checkout and the portal of the fake, before the app's own steps as Polar's pages are outside the app. */
export const fakeStep = defineMiddleware(({ event, next }) => {
  const { method } = event.request
  const { pathname } = event.url
  if (method === "POST" && pathname.endsWith("/_hamur/polar/fake/control")) return control(event)
  const [, kind, key] = PAGE.exec(pathname) ?? []
  if (!kind || (method !== "GET" && method !== "POST")) return next()
  return fake.page(event, kind as "checkout" | "portal" | "invoice" | "download", key!)
})
