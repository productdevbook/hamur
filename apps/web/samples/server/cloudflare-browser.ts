import puppeteer from "@cloudflare/puppeteer"
import { createError, defineHandler, getQuery } from "hamur/server"
import type { HamurEvent } from "hamur/server"

interface Env {
  BROWSER: Parameters<typeof puppeteer.launch>[0]
}

const bindings = (event: HamurEvent): Env => {
  const env = event.runtime.env as unknown as Partial<Env> | undefined
  if (!env?.BROWSER) throw createError({ status: 501, message: "The BROWSER binding is not configured" })
  return env as Env
}

export const screenshot = defineHandler({
  route: "/api/screenshot",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    const { BROWSER } = bindings(event)
    const url = String(getQuery(event).url ?? "https://example.com")
    const browser = await puppeteer.launch(BROWSER)
    try {
      const page = await browser.newPage()
      await page.goto(url, { waitUntil: "load" })
      return new Response(new Uint8Array(await page.screenshot({ type: "png" })), {
        headers: { "content-type": "image/png" },
      })
    } finally {
      await browser.close()
    }
  },
})
