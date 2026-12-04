import { afterAll, beforeAll, describe, expect } from "bun:test"
import { browserDescribe, browserTest, dev, SERVER_TIMEOUT } from "./runner.ts"

const OVERLAY = `document.getElementById("__hamur_overlay")?.innerText ?? ""`

browserDescribe("server log in the client overlay", () => {
  describe("conformance-react · dev", () => {
    let server: Awaited<ReturnType<typeof dev>>
    beforeAll(async () => void (server = await dev("react")), SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: "react-dev-server-log", origin: () => server.origin, output: () => server?.output() ?? "" }

    browserTest(
      "a client error opens the overlay, and opening Server log lists the document request's lines",
      target,
      async (page) => {
        await page.goto("/")
        const id = await page.evaluate<string>(`document.querySelector('meta[name="hamur-request-id"]')?.content ?? ""`)
        expect(id).not.toBe("")

        await page.evaluate(`setTimeout(() => { throw new Error("overlay-server-log") })`)
        const shown = await page.waitFor(
          () => page.evaluate<string>(OVERLAY),
          (text) => text.includes("overlay-server-log"),
          "the overlay",
        )
        expect(shown).toContain("Server log")
        expect(await page.evaluate<boolean>(`document.querySelector("[data-hamur-server-log]").open`)).toBe(false)

        await page.evaluate(`document.querySelector("[data-hamur-server-log]").open = true`)
        const lines = await page.waitFor(
          () => page.evaluate<string>(`document.querySelector("[data-hamur-server-log] pre").textContent`),
          Boolean,
          "the server log lines",
        )
        expect(lines).toMatch(/^\d\d:\d\d:\d\d\.\d{3} info \[hamur\] GET \/ 200 \d+(\.\d)?ms/m)
      },
    )
  })
})
