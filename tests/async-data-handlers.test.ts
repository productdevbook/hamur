import { expect, spyOn, test } from "bun:test"
import { existsSync } from "node:fs"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture } from "./utils/app.ts"
import { diagnostic } from "../packages/hamur/src/shared/diagnostics/index.ts"

const FIXTURE = "async-chunks-html"

async function clientFiles(root: string): Promise<Array<{ file: string; code: string }>> {
  const dir = join(root, ".output/public/_hamur")
  const files = (await readdir(dir)).filter((file) => file.endsWith(".js"))
  return Promise.all(files.map(async (file) => ({ file, code: await Bun.file(join(dir, file)).text() })))
}

const warnings = (calls: unknown[][], text: string) =>
  calls.map((call) => call.map(String).join(" ")).filter((line) => line.includes(text))

test("a static build moves the inline useAsyncData handler into a chunk of its own; a closure over a component local stays and is logged", async () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const app = await buildFixture(FIXTURE)
    try {
      const files = await clientFiles(app.root)
      const handlers = files.filter(({ code }) => code.includes("c765-handler-marker"))
      const pages = files.filter(({ code }) => code.includes("<h1>Moved</h1>"))
      expect(handlers).toHaveLength(1)
      expect(pages).toHaveLength(1)
      expect(pages[0]!.file).not.toBe(handlers[0]!.file)
      expect(pages[0]!.code).not.toContain("c765-handler-marker")
      expect(await app.html("/moved")).toContain("<p>Data: C765-HANDLER-MARKER</p>")
      expect(await Bun.file(join(app.root, ".output/public/moved/_payload.json")).text()).toContain(
        "C765-HANDLER-MARKER",
      )

      const local = files.filter(({ code }) => code.includes("<h1>Local</h1>"))
      expect(local).toHaveLength(1)
      expect(local[0]!.code).toContain("c765-local-marker-")
      expect(warnings(warn.mock.calls, "useAsyncData")).toEqual([
        expect.stringContaining(
          '[hamur] app/pages/local.ts: HAMUR_W1216 useAsyncData("local") handler is not extracted: it uses "count"',
        ),
      ])
    } finally {
      await app.close()
    }
  } finally {
    warn.mockRestore()
  }
}, 120_000)

test("on a server preset build.extractAsyncDataHandlers logs once and moves nothing", async () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const app = await buildFixture(FIXTURE, { preset: "bun" })
    try {
      expect(warnings(warn.mock.calls, "extractAsyncDataHandlers")).toEqual([
        expect.stringContaining(
          "[hamur] " + diagnostic("HAMUR_W1188", "build.extractAsyncDataHandlers applies to the static preset only"),
        ),
      ])
      expect(warnings(warn.mock.calls, "useAsyncData")).toEqual([])
      const files = await clientFiles(app.root)
      expect(
        files.filter(({ code }) => code.includes("c765-handler-marker") && code.includes("<h1>Moved</h1>")),
      ).toHaveLength(1)
      expect(existsSync(join(app.root, ".hamur/async-data"))).toBe(false)
    } finally {
      await app.close()
    }
  } finally {
    warn.mockRestore()
  }
}, 120_000)
