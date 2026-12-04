import { expect, test } from "bun:test"
import { createEvent, eventInternals } from "./event.ts"
import { appendLinks, capLinks, MAX_LINK_BYTES, preloadLinks, writeEarlyHints } from "./early-hints.ts"

const assets = {
  entry: "/_hamur/entry.js",
  js: ["/_hamur/a.js", "/_hamur/entry.js"],
  css: ["/_hamur/app.css"],
  routeCss: ["/_hamur/route.css", "/_hamur/app.css"],
}

test("preloadLinks lists stylesheets as preload as=style and scripts as modulepreload with crossorigin, each once", () => {
  expect(preloadLinks(assets, false)).toEqual([
    "</_hamur/app.css>; rel=preload; as=style",
    "</_hamur/route.css>; rel=preload; as=style",
    "</_hamur/entry.js>; rel=modulepreload; crossorigin",
    "</_hamur/a.js>; rel=modulepreload; crossorigin",
  ])
})

test("a bare page has no modulepreload, and app.crossOrigin goes on stylesheets and modules", () => {
  expect(preloadLinks(assets, true)).toEqual([
    "</_hamur/app.css>; rel=preload; as=style",
    "</_hamur/route.css>; rel=preload; as=style",
  ])
  expect(preloadLinks({ ...assets, js: [], routeCss: [] }, false, "use-credentials")).toEqual([
    "</_hamur/app.css>; rel=preload; as=style; crossorigin=use-credentials",
    "</_hamur/entry.js>; rel=modulepreload; crossorigin=use-credentials",
  ])
})

test("a URL with a space, angle bracket or line break is left out of the header", () => {
  const links = preloadLinks({ entry: "/ok.js", js: ["/a b.js", "/x>.js", "/y\r\nSet-Cookie: a=b"], css: [] }, false)
  expect(links).toEqual(["</ok.js>; rel=modulepreload; crossorigin"])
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
  expect(preloadLinks(assets, true, false, { "/_hamur/route.css": "p{q:r}" })).toEqual([
    "</_hamur/app.css>; rel=preload; as=style",
  ])
  expect(preloadLinks(assets, true, false, { "/_hamur/app.css": "a{b:c}", "/_hamur/route.css": "p{q:r}" })).toEqual([])
})
