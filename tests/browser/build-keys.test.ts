import { afterAll, beforeAll, describe, expect } from "bun:test"
import { KEYLESS_MESSAGES } from "../utils/keys.ts"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT } from "./runner.ts"

const EXPECTED: Record<string, Record<string, string>> = {
  react: { first: "10", second: "20", name: "Ada" },
  solid: { first: "10", second: "20", third: "30" },
  vue: { first: "10", second: "20", third: "from-ref" },
  svelte: { first: "10", second: "20", third: "30" },
}

browserDescribe("useState keys come from the call; a call without one shows its error", () => {
  for (const [library, ids] of Object.entries(EXPECTED)) {
    describe(`keys-${library}`, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      const target = { label: `${library}-keys`, origin: () => server!.origin, output: () => server?.output() ?? "" }

      beforeAll(async () => void (server = await previewFixture(`keys-${library}`, "keys")), SERVER_TIMEOUT)
      afterAll(() => void server?.stop())

      for (const [path, texts] of [
        ["/", ids],
        ["/keyless", KEYLESS_MESSAGES],
      ] as const) {
        browserTest(
          `${path} keeps the server's text after hydration, with no mismatch message`,
          target,
          async (page) => {
            await page.goto(path)
            await Bun.sleep(500)
            for (const [id, value] of Object.entries(texts)) {
              expect(
                await page.evaluate<string>(`document.getElementById(${JSON.stringify(id)})?.textContent ?? ""`),
                `#${id}`,
              ).toBe(value)
            }
            expect(
              page.console.filter((entry) => /hydrat|mismatch/i.test(entry.text)),
              "hydration messages",
            ).toEqual([])
            expect(page.problems()).toEqual([])
          },
        )
      }
    })
  }
})
