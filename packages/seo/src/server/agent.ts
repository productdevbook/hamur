/// <reference path="../env.d.ts" />
import { baseURL, enabled, rootId, trailingSlash } from "#hamur/seo/llms"
import { defineMiddleware, definePlugin, useSiteConfig } from "hamur/server"
import { absoluteUrl, slashForm } from "hamur/server/internal"
import { pageOfMarkdown, pathBelow, prefersMarkdown } from "../llms/paths.ts"
import { htmlToMarkdown } from "../runtime/markdown.ts"
import { render } from "./render.ts"

const isFile = (path: string): boolean => path.lastIndexOf(".") > path.lastIndexOf("/")

/** `<path>.md` and a page asked with `Accept: text/markdown` answer the Markdown of the page's rendered HTML. */
export const agentMarkdown = defineMiddleware(async ({ event }) => {
  if (!enabled || (event.method !== "GET" && event.method !== "HEAD")) return undefined
  const path = pathBelow(event.url.pathname, baseURL)
  if (path === undefined || path.startsWith("//") || path.startsWith("/_hamur/")) return undefined
  const asked = pageOfMarkdown(path)
  const page = asked ?? (!isFile(path) && prefersMarkdown(event.request.headers.get("accept")) ? path : undefined)
  if (page === undefined) return undefined
  const target = trailingSlash === "always" ? (slashForm(page, "/") ?? page) : page
  const answer = await render(target, "text/html")
  if (!answer) return undefined
  if (answer.status >= 300 && answer.status < 400) {
    const location = answer.headers.get("location")
    return new Response(null, { status: answer.status, headers: location ? { location } : {} })
  }
  if (asked === undefined && !(answer.headers.get("content-type") ?? "").toLowerCase().startsWith("text/html"))
    return undefined
  const origin = useSiteConfig(event).url ?? event.url.origin
  const markdown = htmlToMarkdown(answer.body, { base: absoluteUrl(origin, baseURL, target), rootId })
  return new Response(event.method === "HEAD" ? null : markdown, {
    status: answer.status,
    headers: { "content-type": "text/markdown; charset=utf-8", vary: "Accept" },
  })
})

/** Every HTML answer of a page names `Accept` in `Vary`, since the same URL answers Markdown to an agent. */
export const varyAccept = definePlugin((server) => {
  server.hooks.hook("beforeResponse", (_event, response) => {
    if (!enabled) return
    if (!(response.headers.get("content-type") ?? "").toLowerCase().startsWith("text/html")) return
    const vary = response.headers.get("vary")
    if (vary?.split(",").some((name) => ["accept", "*"].includes(name.trim().toLowerCase()))) return
    response.headers.set("vary", vary ? `${vary}, Accept` : "Accept")
  })
})
