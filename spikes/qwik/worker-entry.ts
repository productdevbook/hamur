import { render } from "./server-entry.ts"

export default {
  async fetch(): Promise<Response> {
    const { html } = await render("/build/")
    return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } })
  },
}
