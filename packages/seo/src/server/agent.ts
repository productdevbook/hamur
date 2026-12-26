/// <reference path="../env.d.ts" />
import { baseURL, rootId, trailingSlash } from "#hamur/seo/llms"
import { defineMiddleware, definePlugin, type HamurEvent, noStore, useSiteConfig } from "hamur/server"
import { absoluteUrl, appAnswers, slashForm } from "hamur/server/internal"
import { pageOfMarkdown, pathBelow, prefersMarkdown } from "../llms/paths.ts"
import { htmlToMarkdown } from "../runtime/markdown.ts"
import { render } from "./render.ts"

const VISITOR = ["cookie", "authorization", "x-forwarded-for"]

/** The headers an access rule and a session know the visitor by. */
function visitorHeaders(request: Request): Record<string, string> {
  const own: Record<string, string> = {}
  for (const name of VISITOR) {
    const value = request.headers.get(name)
    if (value !== null) own[name] = value
  }
  return own
}

const isFile = (path: string): boolean => path.lastIndexOf(".") > path.lastIndexOf("/")

/** `<path>.md`, unless a route of the app has that path, and a page asked with `Accept: text/markdown` answer the Markdown of the page's rendered HTML. */
export const agentMarkdown = defineMiddleware(({ event }) => {
  if (event.method !== "GET" && event.method !== "HEAD") return undefined
  const path = pathBelow(event.url.pathname, baseURL)
  if (path === undefined || path.startsWith("//") || path.startsWith("/_hamur/")) return undefined
  const asked = pageOfMarkdown(path)
  if (asked !== undefined && appAnswers(path)) return undefined
  const page = asked ?? (!isFile(path) && prefersMarkdown(event.request.headers.get("accept")) ? path : undefined)
  if (page === undefined) return undefined
  const target = trailingSlash === "always" ? (slashForm(page, "/") ?? page) : page
  return markdownResponse(event, target, asked !== undefined)
})

async function markdownResponse(event: HamurEvent, target: string, explicit: boolean) {
  const own = visitorHeaders(event.request)
  const answer = await render(`${target}${event.url.search}`, "text/html", own)
  if (!answer) return undefined
  const moved = answer.status >= 300 && answer.status < 400
  const isPage = (answer.headers.get("content-type") ?? "").toLowerCase().startsWith("text/html")
  if (!moved && !isPage && (!explicit || answer.status < 300)) return undefined
  const headers = new Headers()
  if (Object.keys(own).length > 0) {
    noStore(event)
    for (const cookie of answer.headers.getSetCookie()) headers.append("set-cookie", cookie)
  }
  for (const name of ["location", "www-authenticate"]) {
    const value = answer.headers.get(name)
    if (value !== null) headers.set(name, value)
  }
  if (moved) return new Response(null, { status: answer.status, headers })
  const origin = useSiteConfig(event).url ?? event.url.origin
  const markdown = htmlToMarkdown(answer.body, { base: absoluteUrl(origin, baseURL, target), rootId })
  headers.set("content-type", "text/markdown; charset=utf-8")
  headers.set("vary", "Accept")
  return new Response(event.method === "HEAD" ? null : markdown, { status: answer.status, headers })
}

/** Every HTML answer of a page names `Accept` in `Vary`, since the same URL answers Markdown to an agent. */
export const varyAccept = definePlugin((server) => {
  server.hooks.hook("beforeResponse", (_event, response) => {
    if (!(response.headers.get("content-type") ?? "").toLowerCase().startsWith("text/html")) return
    const vary = response.headers.get("vary")
    if (vary?.split(",").some((name) => ["accept", "*"].includes(name.trim().toLowerCase()))) return
    response.headers.set("vary", vary ? `${vary}, Accept` : "Accept")
  })
})
