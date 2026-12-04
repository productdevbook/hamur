import { defineHandler, rewriteHTML } from "hamur/server"

export const page = defineHandler({
  route: "/links",
  raw: true,
  handler: () => {
    const upstream = new Response(`<p><a href="https://example.com">a link</a></p>`, {
      headers: { "content-type": "text/html; charset=utf-8" },
    })
    return rewriteHTML(upstream, {
      "a[href^='http']": { element: (element) => void element.setAttribute("rel", "noopener noreferrer") },
    })
  },
})
