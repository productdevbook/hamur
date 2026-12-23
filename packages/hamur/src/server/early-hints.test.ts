import { expect, test } from "bun:test"
import { createEvent, eventInternals } from "./event.ts"
import { appendLinks, capLinks, MAX_LINK_BYTES, preloadLinks, writeEarlyHints } from "./early-hints.ts"

const assets = {
  css: ["/_hamur/app.css"],
  routeCss: ["/_hamur/route.css", "/_hamur/app.css"],
}

test("preloadLinks lists each stylesheet once as preload as=style, with app.crossOrigin", () => {
  expect(preloadLinks(assets)).toEqual([
    "</_hamur/app.css>; rel=preload; as=style",
    "</_hamur/route.css>; rel=preload; as=style",
  ])
  expect(preloadLinks({ css: assets.css }, "anonymous")).toEqual([
    "</_hamur/app.css>; rel=preload; as=style; crossorigin",
  ])
  expect(preloadLinks({ css: assets.css }, "use-credentials")).toEqual([
    "</_hamur/app.css>; rel=preload; as=style; crossorigin=use-credentials",
  ])
})

test("a URL with a space, angle bracket or line break is left out of the header", () => {
  const links = preloadLinks({ css: ["/ok.css", "/a b.css", "/x>.css", "/y\r\nSet-Cookie: a=b"] })
  expect(links).toEqual(["</ok.css>; rel=preload; as=style"])
})

test("links past 8 KiB are dropped, later ones first", () => {
  const links = Array.from({ length: 400 }, (_, i) => `</_hamur/chunk-${i}.js>; rel=modulepreload; crossorigin`)
  const kept = capLinks(links, 0)
  expect(kept.length).toBeLessThan(links.length)
  expect(kept).toEqual(links.slice(0, kept.length))
  expect(kept.join(", ").length).toBeLessThanOrEqual(MAX_LINK_BYTES)
  expect(capLinks(links, 0).length).toBeGreaterThan(capLinks(links, 4000).length)
})

test("appendLinks adds to an existing Link header", () => {
  const headers = new Headers({ link: "</a>; rel=preload; as=image" })
  appendLinks(headers, ["</b.css>; rel=preload; as=style"])
  expect(headers.get("link")).toBe("</a>; rel=preload; as=image, </b.css>; rel=preload; as=style")
})

test("writeEarlyHints sends the hints where the preset can and always sets Link on the answer", () => {
  const sent: string[][] = []
  const event = createEvent(new Request("http://localhost/"))
  eventInternals(event).earlyHints = (link) => void sent.push(link)
  writeEarlyHints(event, { link: "</a.css>; rel=preload; as=style" })
  writeEarlyHints(event, { link: ["</b.js>; rel=modulepreload"] })
  expect(sent).toEqual([["</a.css>; rel=preload; as=style"], ["</b.js>; rel=modulepreload"]])
  expect(event.response.headers.get("link")).toBe("</a.css>; rel=preload; as=style, </b.js>; rel=modulepreload")
})

test("writeEarlyHints on a preset without 103 support only sets Link", () => {
  const event = createEvent(new Request("http://localhost/"))
  writeEarlyHints(event, { link: "</a.css>; rel=preload; as=style" })
  expect(event.response.headers.get("link")).toBe("</a.css>; rel=preload; as=style")
})

test("preloadLinks lists no stylesheet the document inlines", () => {
  expect(preloadLinks(assets, false, { "/_hamur/route.css": "p{q:r}" })).toEqual([
    "</_hamur/app.css>; rel=preload; as=style",
  ])
  expect(preloadLinks(assets, false, { "/_hamur/app.css": "a{b:c}", "/_hamur/route.css": "p{q:r}" })).toEqual([])
})
