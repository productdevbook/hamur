import { afterEach, expect, spyOn, test } from "bun:test"
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../../../tests/utils/app.ts"
import { loadConfig } from "../config/load.ts"
import type { HamurContext } from "./context.ts"
import { collectLicenses, licenseFile, writeLicenses } from "./license.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const dirs: string[] = []
let fixture: Fixture | undefined
afterEach(async () => {
  await fixture?.close()
  fixture = undefined
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function layout(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-license-"))
  dirs.push(root)
  const put = async (file: string, content: string) => {
    await mkdir(join(root, file, ".."), { recursive: true })
    await writeFile(join(root, file), content)
  }
  await put("node_modules/zed/package.json", JSON.stringify({ name: "zed", version: "2.0.0", license: "ISC" }))
  await put("node_modules/zed/LICENSE", "zed license\n")
  await put("node_modules/zed/index.js", "")
  await put(
    "node_modules/.bun/alpha@1.0.0+abc/node_modules/alpha/package.json",
    JSON.stringify({ name: "alpha", version: "1.0.0", license: { type: "MIT" } }),
  )
  await put("node_modules/.bun/alpha@1.0.0+abc/node_modules/alpha/LICENCE.md", "alpha licence")
  await put(
    "node_modules/.bun/alpha@1.0.0+abc/node_modules/alpha/cjs/package.json",
    JSON.stringify({ type: "commonjs" }),
  )
  await put("node_modules/.bun/alpha@1.0.0+abc/node_modules/alpha/cjs/index.js", "")
  await put("node_modules/bare/package.json", JSON.stringify({ name: "bare", version: "0.1.0", license: "MIT" }))
  await put("node_modules/bare/index.js", "")
  await put("src/app.ts", "")
  return root
}

const INPUTS = [
  "src/app.ts",
  "node_modules/zed/index.js",
  "node_modules/.bun/alpha@1.0.0+abc/node_modules/alpha/cjs/index.js",
  "node_modules/bare/index.js",
]

test("packages come sorted by name with the nearest named package.json, and a workspace file is left out", async () => {
  const packages = await collectLicenses(await layout(), INPUTS)
  expect(packages).toEqual([
    { name: "alpha", version: "1.0.0", identifier: "MIT", text: "alpha licence" },
    { name: "bare", version: "0.1.0", identifier: "MIT", text: "" },
    { name: "zed", version: "2.0.0", identifier: "ISC", text: "zed license" },
  ])
})

test("a workspace package compiled under the published cache is left out", async () => {
  const root = await layout()
  const cached = "node_modules/.cache/hamur-published/0123456789abcdef/node_modules/@hamur/content"
  await mkdir(join(root, cached, "src"), { recursive: true })
  await writeFile(join(root, cached, "package.json"), JSON.stringify({ name: "@hamur/content", version: "1.0.0" }))
  await writeFile(join(root, cached, "src/index.ts"), "")
  const packages = await collectLicenses(root, [...INPUTS, `${cached}/src/index.ts`])
  expect(packages.map((entry) => entry.name)).toEqual(["alpha", "bare", "zed"])
})

test("the JSON file is the package array and any other name is Markdown", async () => {
  const packages = await collectLicenses(await layout(), INPUTS)
  const json = licenseFile(packages, "licenses.json")
  expect(json.path).toBe("public/licenses.json")
  expect(JSON.parse(json.text)).toEqual(packages)
  const md = licenseFile(packages, "THIRD-PARTY.txt")
  expect(md.path).toBe("public/THIRD-PARTY.txt")
  expect(md.text).toContain("## alpha@1.0.0 (MIT)\n\nalpha licence")
  expect(licenseFile(packages, undefined).path).toBe(".hamur-license.md")
})

test('a package without a license file warns and is listed with text ""', async () => {
  const root = await layout()
  const hamur = {
    options: { rootDir: root, outputDir: join(root, ".output"), build: { license: true } },
  } as unknown as HamurContext
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    await writeLicenses(hamur, [
      { inputs: Object.fromEntries(INPUTS.map((input) => [input, { bytes: 0, imports: [] }])), outputs: {} },
    ])
    expect(
      warn.mock.calls.map((call) => String(call[0])).filter((line) => line.includes("has no license file")),
    ).toEqual([expect.stringContaining(diagnostic("HAMUR_W1224", "bare@0.1.0 has no license file"))])
  } finally {
    warn.mockRestore()
  }
  const text = await readFile(join(root, ".output/.hamur-license.md"), "utf8")
  expect(text).toContain("## bare@0.1.0 (MIT)")
})

test("build.license errors", async () => {
  const root = await layout()
  const load = (license: unknown) =>
    loadConfig({ rootDir: root, overrides: { framework: "fake", build: { license } } as never })
  await expect(load("yes")).rejects.toThrow(
    'build.license must be a boolean or { fileName?, includeServer? } (got "yes")',
  )
  await expect(load({ fileName: "../x" })).rejects.toThrow(
    'build.license.fileName must be a file name such as "licenses.json" (got "../x")',
  )
  await expect(load({ includeServer: "yes" })).rejects.toThrow(
    'build.license.includeServer must be a boolean (got "yes")',
  )
})

test("conformance-react lists react and react-dom with their MIT text and no workspace package", async () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    fixture = await buildFixture("conformance-react", { config: { build: { license: { fileName: "licenses.json" } } } })
  } finally {
    warn.mockRestore()
  }
  const packages: Array<{ name: string; version: string; identifier: string; text: string }> = JSON.parse(
    await readFile(join(fixture.root, ".output/public/licenses.json"), "utf8"),
  )
  for (const name of ["react", "react-dom"]) {
    const entry = packages.find((item) => item.name === name)
    expect(entry?.identifier).toBe("MIT")
    expect(entry?.text).not.toBe("")
  }
  expect(packages.filter((item) => item.name === "hamur" || item.name.startsWith("@hamur/"))).toEqual([])
  expect(packages.map((item) => item.name)).toEqual(packages.map((item) => item.name).toSorted())
}, 120_000)
