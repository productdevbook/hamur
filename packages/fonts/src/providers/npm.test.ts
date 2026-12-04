import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fixture, request } from "../../test/fixtures.ts"
import { createNpmProvider } from "./npm.ts"

interface Recorded {
  files: string[]
  unicode: Record<string, string>
  metadata?: unknown
}
const recorded = JSON.parse(fixture("npm-fontsource-inter.json")) as { static: Recorded; variable: Recorded }

async function install(root: string, scope: string, pkg: Recorded): Promise<void> {
  const dir = join(root, "node_modules", scope, "inter")
  await mkdir(join(dir, "files"), { recursive: true })
  for (const file of pkg.files) await writeFile(join(dir, "files", file), "")
  await writeFile(join(dir, "unicode.json"), JSON.stringify(pkg.unicode))
  if (pkg.metadata) await writeFile(join(dir, "metadata.json"), JSON.stringify(pkg.metadata))
}

describe("the npm provider", () => {
  let both: string
  let staticOnly: string
  let variableOnly: string
  let none: string
  const ask = (root: string, over = {}) =>
    createNpmProvider({ rootDir: join(root, "app") }).resolveFont("Inter", request(fetch, over))

  beforeAll(async () => {
    both = await mkdtemp(join(tmpdir(), "fonts-npm-"))
    staticOnly = await mkdtemp(join(tmpdir(), "fonts-npm-"))
    variableOnly = await mkdtemp(join(tmpdir(), "fonts-npm-"))
    none = await mkdtemp(join(tmpdir(), "fonts-npm-"))
    await Promise.all(
      [both, staticOnly, variableOnly, none].map((root) => mkdir(join(root, "app"), { recursive: true })),
    )
    await install(both, "@fontsource", recorded.static)
    await install(both, "@fontsource-variable", recorded.variable)
    await install(staticOnly, "@fontsource", recorded.static)
    await install(variableOnly, "@fontsource-variable", recorded.variable)
  })

  afterAll(() =>
    Promise.all([both, staticOnly, variableOnly, none].map((root) => rm(root, { recursive: true, force: true }))),
  )

  test("static package: a face per weight and subset, files as absolute paths, the unicode-range of the subset", async () => {
    const result = await ask(staticOnly, { weights: ["400", "700"], formats: ["woff2", "woff"] })
    expect(result!.fonts.map((face) => `${face.weight}:${face.subset}`)).toEqual([
      "400:latin",
      "400:latin-ext",
      "700:latin",
      "700:latin-ext",
    ])
    expect(result!.fonts[0]).toEqual({
      src: [
        { url: join(staticOnly, "node_modules/@fontsource/inter/files/inter-latin-400-normal.woff2"), format: "woff2" },
        { url: join(staticOnly, "node_modules/@fontsource/inter/files/inter-latin-400-normal.woff"), format: "woff" },
      ],
      weight: "400",
      style: "normal",
      subset: "latin",
      unicodeRange: recorded.static.unicode.latin,
    })
  })

  test("a weight the package lacks gives no answer", async () => {
    expect(await ask(staticOnly, { weights: ["950"] })).toBeUndefined()
  })

  test("a weight range takes the variable package when it is installed", async () => {
    const result = await ask(both, { weights: ["100 900"] })
    expect(result!.fonts.map((face) => `${face.weight}:${face.subset}`)).toEqual(["100 900:latin", "100 900:latin-ext"])
    expect(result!.fonts[0]!.src).toEqual([
      {
        url: join(both, "node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2"),
        format: "woff2",
      },
    ])
  })

  test("a single weight takes the static package when both are installed", async () => {
    const result = await ask(both, { weights: ["400"] })
    expect(result!.fonts[0]!.weight).toBe("400")
  })

  test("only the variable package: any weight is served by it", async () => {
    const result = await ask(variableOnly, { weights: ["400"], styles: ["normal", "italic"], subsets: ["latin"] })
    expect(result!.fonts.map((face) => `${face.weight}:${face.style}`)).toEqual(["100 900:normal", "100 900:italic"])
  })

  test("no package installed is no answer; a package above the app root is found", async () => {
    expect(await ask(none)).toBeUndefined()
    expect(
      await createNpmProvider({ rootDir: join(staticOnly, "app", "src") }).resolveFont("Inter", request(fetch)),
    ).toBeDefined()
  })
})
