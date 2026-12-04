import { afterAll, beforeAll, describe, expect } from "bun:test"
import {
  browserDescribe,
  browserTest,
  dev,
  eachPreview,
  LIBRARIES,
  SERVER_TIMEOUT,
  type Page,
  type Target,
} from "./runner.ts"

const NAME = `box_box_${new Bun.CryptoHasher("sha256").update("app/pages/box.module.css:box").digest("hex").slice(0, 8)}`
const H1 = `document.querySelector("h1")`

async function checkBox(page: Page, origin: string): Promise<void> {
  const server = await (await fetch(new URL("/box-module", origin), { headers: { accept: "text/html" } })).text()
  expect(server.match(/<h1[^>]*class="([^"]+)"/)?.[1]).toBe(NAME)
  await page.goto("/box-module")
  expect(await page.heading()).toBe("Box module")
  await page.waitFor(
    () => page.evaluate<string>(`getComputedStyle(${H1}).color`),
    (color) => color === "rgb(0, 128, 128)",
    "the teal rule of box.module.css",
  )
  expect(await page.evaluate<string>(`${H1}.className`)).toBe(NAME)
  expect(page.console.filter((entry) => entry.level !== "log" && /mismatch|hydrat/i.test(entry.text))).toEqual([])
  expect(page.problems()).toEqual([])
}

browserDescribe("CSS modules", () => {
  eachPreview((_library, target: Target) => {
    browserTest(
      "/box-module has Hamur's class in the server HTML and the hydrated DOM, styled by the rule, with no mismatch",
      target,
      (page) => checkBox(page, target.origin()),
    )
  })
  for (const library of LIBRARIES) {
    describe(`conformance-${library} · dev`, () => {
      let server: Awaited<ReturnType<typeof dev>> | undefined
      beforeAll(async () => void (server = await dev(library)), SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = {
        label: `${library}-dev-css-modules`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }
      browserTest(
        "/box-module has Hamur's class in the server HTML and the hydrated DOM, styled by the rule, with no mismatch",
        target,
        (page) => checkBox(page, target.origin()),
      )
    })
  }
})
