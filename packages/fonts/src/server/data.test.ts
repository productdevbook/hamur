import { describe, expect, test } from "bun:test"
import { mkdtemp } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { HamurContext } from "hamur/kit"
import { builtFontData, createFontRegistry } from "../build/data.ts"
import { createFontData } from "./data.ts"
import { trackDirectory } from "../../../../tests/utils/processes.ts"

const table = {
  "Inter Tight": [{ src: "/_hamur/a.woff2", weight: "400", style: "normal", format: "woff2" }],
  "Fira Code": [],
}

describe("getFontData", () => {
  test("returns a copy of the faces of the family", () => {
    const get = createFontData(table)
    expect(get("Inter Tight")).toEqual(table["Inter Tight"])
    get("Inter Tight")[0]!.src = "changed"
    expect(table["Inter Tight"][0]!.src).toBe("/_hamur/a.woff2")
  })

  test("an unknown name throws with the resolved names", () => {
    expect(() => createFontData(table)("Inter")).toThrow(
      'fonts: "Inter" is not a resolved family (Inter Tight, Fira Code)',
    )
    expect(() => createFontData({})("Inter")).toThrow('fonts: "Inter" is not a resolved family (none)')
    expect(() => createFontData({})("Inter")).toThrow(expect.objectContaining({ code: "HAMUR_E5706" }))
    expect(() => createFontData(table)("constructor")).toThrow('"constructor" is not a resolved family')
  })
})

describe("builtFontData", () => {
  const css = [
    `@font-face{font-family:"Inter";src:url(/_hamur/Inter-400-a1b2c3d4.woff2) format("woff2");font-weight:400;font-style:normal;font-display:swap}`,
    `@font-face{font-family:Inter;src:url(/_hamur/Inter-700-e5f6a7b8.woff2) format("woff2"),url(/_hamur/Inter-700-e5f6a7b8.woff);font-weight:700;font-style:italic}`,
    `@font-face{font-family:"Inter Fallback";src:local("Arial");size-adjust:105%}`,
    `@font-face{font-family:"Own";src:url(/own.woff2) format("woff2")}`,
    `@font-face{font-family:"Inter";src:url(data:font/woff2;base64,AAAA) format("woff2")}`,
  ].join("\n")
  const hamur = {
    manifest: { css: ["/_hamur/main.css"], inline: { "/_hamur/main.css": css } },
    options: { outputDir: "/none", app: { buildAssetsDir: "/_hamur/" } },
  } as unknown as HamurContext

  test("lists each url of the registered families from the built CSS, with the format and descriptors", async () => {
    expect(await builtFontData(hamur, new Map([["inter", "Inter"]]))).toEqual({
      Inter: [
        { src: "/_hamur/Inter-400-a1b2c3d4.woff2", weight: "400", style: "normal", format: "woff2" },
        { src: "/_hamur/Inter-700-e5f6a7b8.woff2", weight: "700", style: "italic", format: "woff2" },
        { src: "/_hamur/Inter-700-e5f6a7b8.woff", weight: "700", style: "italic", format: "woff" },
      ],
    })
  })
})

describe("the registry", () => {
  test("keeps each family once, by its normalised name", async () => {
    const dir = trackDirectory(await mkdtemp(join(tmpdir(), "fonts-registry-")))
    const registry = createFontRegistry(dir)
    registry.record("Inter", [])
    registry.record("inter", [])
    await registry.flush()
    expect([...registry.names.values()]).toEqual(["inter"])
    expect(JSON.parse(await Bun.file(join(dir, "families.json")).text())).toEqual(["inter"])
  })

  test("families recorded by concurrent transforms are all written, by one flush", async () => {
    const dir = trackDirectory(await mkdtemp(join(tmpdir(), "fonts-registry-")))
    const registry = createFontRegistry(dir)
    await Promise.all(["Alpha", "Beta", "Gamma"].map(async (name) => registry.record(name, [])))
    await Promise.all([registry.flush(), registry.flush()])
    expect(JSON.parse(await Bun.file(join(dir, "families.json")).text())).toEqual(["Alpha", "Beta", "Gamma"])
  })
})
