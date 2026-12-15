import { afterAll, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fontTables, sfnt } from "../../test/sfnt.ts"
import { createSubsetter } from "./subset.ts"

const TTF = new Uint8Array(readFileSync(join(import.meta.dir, "../../test/fixtures/Poppins-Regular.ttf")))
const tables = fontTables({
  unitsPerEm: 1000,
  ascender: 900,
  descender: -250,
  lineGap: 0,
  advances: [500],
  numGlyphs: 28,
  cmap: "format4",
})
const FILES: Record<string, Uint8Array> = {
  "/fonts/Poppins.ttf": TTF,
  "/fonts/broken.woff2": new Uint8Array(16),
  "/fonts/Foo.otf": sfnt(new Map([...tables, ["CFF ", new Uint8Array(8)]]), 0x4f54544f),
  "/fonts/Foo-Bold.otf": sfnt(new Map([...tables, ["CFF ", new Uint8Array(8)]]), 0x4f54544f),
  "/fonts/Bar.ttf": sfnt(new Map([...tables, ["gvar", new Uint8Array(8)]])),
}

const dirs: string[] = []
afterAll(() => Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true }))))

async function subsetter() {
  const dir = await mkdtemp(join(tmpdir(), "hamur-fonts-subset-"))
  dirs.push(dir)
  const reports: string[] = []
  return {
    dir,
    reports,
    subsetter: createSubsetter(
      dir,
      async (url) => FILES[url],
      (problem) => void reports.push(problem.error.text),
    ),
  }
}

test("a TrueType face gets one WOFF2 subset in place of its files; local() sources stay", async () => {
  const { dir, reports, subsetter: cut } = await subsetter()
  const [face] = await cut.subset(
    "Poppins",
    [
      {
        src: [
          { name: "Poppins" },
          { url: "/fonts/broken.woff2", format: "woff2" },
          { url: "/fonts/Poppins.ttf", format: "ttf" },
        ],
        weight: "400",
      },
    ],
    "Hello",
  )
  expect(face!.weight).toBe("400")
  expect(face!.src).toEqual([
    { name: "Poppins" },
    {
      url: expect.stringMatching(new RegExp(`^${RegExp.escape(join(dir, "Poppins-"))}[0-9a-f]{8}\\.woff2$`)),
      format: "woff2",
    },
  ])
  const written = new Uint8Array(await readFile((face!.src[1] as { url: string }).url))
  expect(String.fromCharCode(...written.subarray(0, 4))).toBe("wOF2")
  expect(written.byteLength).toBeLessThan(TTF.byteLength * 0.1)
  expect(reports).toEqual([])
})

test("a face with no file the subsetter can read is kept whole and logs nothing", async () => {
  const { reports, subsetter: cut } = await subsetter()
  const face = { src: [{ url: "https://fonts.example/x.woff2" }, { url: "/fonts/broken.woff2" }] }
  expect(await cut.subset("Baz", [face], "Hello")).toEqual([face])
  expect(reports).toEqual([])
})

test("a CFF font is kept whole and logs its line once", async () => {
  const { reports, subsetter: cut } = await subsetter()
  const faces = [{ src: [{ url: "/fonts/Foo.otf" }] }, { src: [{ url: "/fonts/Foo-Bold.otf" }], weight: "700" }]
  expect(await cut.subset("Foo", faces, "Hello")).toEqual(faces)
  expect(reports).toEqual(["Font Foo is CFF; glyphs applies to TrueType outlines only"])
})

test("a variable font with gvar is kept whole and logs its line", async () => {
  const { reports, subsetter: cut } = await subsetter()
  const faces = [{ src: [{ url: "/fonts/Bar.ttf" }], weight: "100 900" }]
  expect(await cut.subset("Bar", faces, "Hello")).toEqual(faces)
  expect(reports).toEqual(["Font Bar is a variable font with gvar; glyphs does not subset it"])
})
