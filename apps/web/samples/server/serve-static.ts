import { defineHandler, html, serveStatic, unsafeHTML, useStorage } from "hamur/server"

export const uploads = defineHandler({
  route: "/uploads/**:path",
  method: "*",
  raw: true,
  handler(_, { event }) {
    const files = useStorage("uploads")
    return serveStatic(event, {
      async getMeta(id) {
        return (await files.hasItem(id)) ? await files.getMeta(id) : undefined
      },
      async getContents(id) {
        return (await files.getItemRaw(id))!
      },
      fallthrough: false,
    })
  },
})

export const welcome = defineHandler({
  route: "/welcome",
  method: "GET",
  raw: true,
  handler() {
    const name = "<Ada>"
    const items = ["one", "two & three"].map((item) => html`<li>${item}</li>`)
    return html`<h1>Hello ${name}</h1><ul>${items}</ul>${unsafeHTML("<hr>")}`
  },
})
