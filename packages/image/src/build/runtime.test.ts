import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { assetsDirOf, readSources } from "./runtime.ts"
import { diagnostic } from "hamur/kit"

const jpeg = (width: number, height: number): Uint8Array<ArrayBuffer> =>
  new Uint8Array([
    0xff,
    0xd8,
    0xff,
    0xc0,
    0,
    17,
    8,
    height >> 8,
    height & 255,
    width >> 8,
    width & 255,
    3,
    1,
    0x22,
    0,
    2,
    0x11,
    1,
    3,
    0x11,
    1,
    0xff,
    0xd9,
  ])

let dir: string

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-image-sources-"))
  await writeFile(join(dir, "a.jpg"), jpeg(120, 80))
  await writeFile(join(dir, "truncated.png"), new Uint8Array([0x89, 0x50, 0x4e, 0x47]))
  await writeFile(join(dir, "plain.svg"), '<svg xmlns="http://www.w3.org/2000/svg"></svg>')
})

afterAll(() => rm(dir, { recursive: true, force: true }))

test("a file whose header cannot be read is left out with one warning naming it", async () => {
  const warnings: string[] = []
  const sources = await readSources([dir], (message) => void warnings.push(message))
  expect(Object.keys(sources)).toEqual(["/a.jpg"])
  expect(sources["/a.jpg"]!.slice(0, 3)).toEqual([120, 80, "jpeg"])
  expect(warnings.sort()).toEqual([
    "[image] " +
      diagnostic(
        { code: "HAMUR_W6007", message: "/plain.svg is not an image source: SVG has no size in pixels and no viewBox" },
        {},
      ),
    "[image] " +
      diagnostic(
        { code: "HAMUR_W6007", message: "/truncated.png is not an image source: not a PNG file (no IHDR chunk)" },
        {},
      ),
  ])
})

test.skipIf(process.platform === "win32")(
  "a file whose path holds a colon is left out with one warning naming it (skipped on Windows: a file name cannot hold a colon)",
  async () => {
    const colon = await mkdtemp(join(tmpdir(), "hamur-image-colon-"))
    try {
      await writeFile(join(colon, "a:b.jpg"), jpeg(10, 10))
      const warnings: string[] = []
      expect(await readSources([colon], (message) => void warnings.push(message))).toEqual({})
      expect(warnings).toEqual([
        "[image] " +
          diagnostic(
            {
              code: "HAMUR_W6007",
              message: '/a:b.jpg is not an image source: a path with ":" cannot be a storage key',
            },
            {},
          ),
      ])
    } finally {
      await rm(colon, { recursive: true, force: true })
    }
  },
)

test("assetsDirOf is app.buildAssetsDir below baseURL ending in a slash, and empty for the root", () => {
  expect(["/_hamur/", "/_site/", "assets", "/a/b", "/", ""].map(assetsDirOf)).toEqual([
    "_hamur/",
    "_site/",
    "assets/",
    "a/b/",
    "",
    "",
  ])
})
