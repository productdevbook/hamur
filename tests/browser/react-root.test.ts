import { afterAll, beforeAll, describe, expect } from "bun:test"
import { rootProbe } from "../react-root.ts"
import { browserDescribe, browserTest, dev, type Page, previewChanged, SERVER_TIMEOUT } from "./runner.ts"

type Started = Awaited<ReturnType<typeof dev>>

const probe = async (page: Page) => {
  await page.goto("/root-probe")
  await page.waitForText("Root probe")
  await Bun.sleep(300)
  return {
    id: (await page.evaluate(`document.getElementById("probe").textContent`)) as string,
    mounts: (await page.evaluate("window.__mounts")) as number,
  }
}

browserDescribe("react.strictMode and react.identifierPrefix", () => {
  describe("hamur dev", () => {
    for (const [label, react, mounts] of [
      ["default", undefined, 2],
      ["strictMode: true", "{ strictMode: true }", 2],
      ["strictMode: false", "{ strictMode: false }", 1],
    ] as const) {
      describe(label, () => {
        let server: Started | undefined
        const target = {
          label: `react-root-dev-${label.replace(/\W+/g, "-")}`,
          origin: () => server!.origin,
          output: () => server?.output() ?? "",
        }
        beforeAll(async () => void (server = await dev("react", rootProbe(react))), SERVER_TIMEOUT)
        afterAll(() => server?.stop())

        browserTest(`an effect runs ${mounts === 2 ? "twice" : "once"} on mount`, target, async (page) => {
          expect((await probe(page)).mounts).toBe(mounts)
          expect(page.problems()).toEqual([])
        })
      })
    }

    describe("identifierPrefix", () => {
      let server: Started | undefined
      const target = {
        label: "react-root-dev-prefix",
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }
      beforeAll(async () => void (server = await dev("react", rootProbe(`{ identifierPrefix: "x-" }`))), SERVER_TIMEOUT)
      afterAll(() => server?.stop())

      browserTest(
        "the useId() of the server HTML and of the hydrated root carry it, with no mismatch",
        target,
        async (page) => {
          const served = (await (await fetch(new URL("/root-probe", server!.origin))).text()).match(
            /<p id="probe">([^<]*)<\/p>/,
          )?.[1]
          expect(served).toContain("x-")
          expect((await probe(page)).id).toBe(served!.replace(/&amp;/g, "&"))
          expect(page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )
    })
  })

  describe("hamur build", () => {
    let server: Started | undefined
    const target = { label: "react-root-build", origin: () => server!.origin, output: () => server?.output() ?? "" }
    beforeAll(
      async () =>
        void (server = await previewChanged(
          "react",
          "react-root",
          rootProbe(`{ strictMode: true, identifierPrefix: "x-" }`),
        )),
      SERVER_TIMEOUT,
    )
    afterAll(() => server?.stop())

    browserTest(
      "a build ignores strictMode, and its useId() keeps identifierPrefix after hydration with no mismatch",
      target,
      async (page) => {
        const served = (await (await fetch(new URL("/root-probe", server!.origin))).text()).match(
          /<p id="probe">([^<]*)<\/p>/,
        )?.[1]
        expect(served).toContain("x-")
        const { id, mounts } = await probe(page)
        expect(mounts).toBe(1)
        expect(id).toBe(served!.replace(/&amp;/g, "&"))
        expect(page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )
  })
})
