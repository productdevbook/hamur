import { defineHandler, useGlobalCss } from "hamur/server"

export const admin = defineHandler({
  route: "/admin",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    const links = useGlobalCss(event)
      .map((href) => `<link rel="stylesheet" href="${href}">`)
      .join("")
    return new Response(`<!DOCTYPE html><html><head><meta charset="utf-8">${links}</head><body>Admin</body></html>`, {
      headers: { "content-type": "text/html" },
    })
  },
})
