import { redirect } from "hamur/app"
import { defineHandler, setCookie, setHeader } from "hamur/server"

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const userOf = (request: Request): string => request.headers.get("x-user") ?? "nobody"

/** Reads the visitor and says nothing of caches. */
export const getMe = defineHandler({
  method: "GET",
  async handler(_input, { event }) {
    await wait(5)
    return { user: userOf(event.request) }
  },
})

/** The same for everyone, and says so after an await of each kind. */
export const listPosts = defineHandler({
  method: "GET",
  async handler(_input, { event }) {
    setHeader(event, "cache-control", "public, max-age=60")
    await wait(1)
    setHeader(event, "etag", '"posts"')
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode("posts"))
    setHeader(event, "last-modified", "Thu, 01 Jan 2026 00:00:00 GMT")
    await new Response("posts").text()
    setHeader(event, "cdn-cache-control", "public, max-age=60")
    await Promise.all([wait(1), Promise.resolve()])
    event.response.headers.append("cache-control", "s-maxage=60")
    setHeader(event, "x-total", "2")
    return ["one", "two"]
  },
})

/** Reads the visitor and takes the answer out of every cache once `listPosts` ended. */
export const hideMe = defineHandler({
  method: "GET",
  async handler(_input, { event }) {
    await wait(30)
    setHeader(event, "cache-control", "private")
    setCookie(event, "seen", userOf(event.request))
    return { user: userOf(event.request) }
  },
})

export const getAway = defineHandler({
  method: "GET",
  handler(_input, { event }) {
    if (event.request.headers.has("x-user")) throw redirect(`/home?user=${userOf(event.request)}`)
    return "stays"
  },
})

export const getLate = defineHandler({
  method: "GET",
  async handler(_input, { event }) {
    await wait(300)
    setHeader(event, "cache-control", "private")
    setCookie(event, "late", "1")
    return "the late value"
  },
})
