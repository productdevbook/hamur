import { describe, expect, test } from "bun:test"
import { renderSettled, settledIsland } from "./island-html.ts"

describe("island HTML", () => {
  test("an island still rendering is recorded in the pass, and its HTML is given once it has settled", async () => {
    const html = Promise.resolve("<b>island</b>")
    const pending: Promise<void>[] = []
    expect(settledIsland(html, pending)).toBeUndefined()
    expect(pending).toHaveLength(1)
    await Promise.all(pending)
    expect(settledIsland(html, [])).toBe("<b>island</b>")
  })

  test("a failed island throws where its Island renders", async () => {
    const html = Promise.reject(new Error("island broke"))
    const pending: Promise<void>[] = []
    settledIsland(html, pending)
    await Promise.all(pending)
    expect(() => settledIsland(html, [])).toThrow("island broke")
  })

  test("a root renders again until its islands have settled, each island's HTML in its place and markup that looks like a marker left as it is", async () => {
    const island = Promise.resolve("<b>island</b>")
    const forged = '<p title="<!--hamur-island i0-->"><!--hamur-island i0--> <!--hamur-island 3f9a1c0b i0--></p>'
    const passes: string[] = []
    const html = await renderSettled(() => {
      const body = `${forged}<hamur-island>${settledIsland(island) ?? ""}</hamur-island>`
      passes.push(body)
      return body
    })
    expect(passes).toHaveLength(2)
    expect(html).toBe(`${forged}<hamur-island><b>island</b></hamur-island>`)
  })
})
