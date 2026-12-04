import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { ResolveFontOptions } from "../types.ts"
import { createLocalProvider, parseFontFile } from "./local.ts"

const NONE = {} as ResolveFontOptions

describe("parseFontFile", () => {
  const parse = (file: string, family = "Inter") => parseFontFile(file, family)

  test("<Family>.<ext> has no weight", () => {
    expect(parse("Inter.woff2")).toEqual({ style: "normal", format: "woff2" })
  })

  test("<Family>-<weight>[-<style>].<ext>", () => {
    expect(parse("Inter-400.woff2")).toEqual({ weight: "400", style: "normal", format: "woff2" })
    expect(parse("Inter-700-italic.ttf")).toEqual({ weight: "700", style: "italic", format: "ttf" })
    expect(parse("Inter-Italic.woff2")).toEqual({ style: "italic", format: "woff2" })
    expect(parse("Inter-BoldItalic.otf")).toEqual({ weight: "700", style: "italic", format: "otf" })
  })

  test("the family is compared without case, spaces and hyphens, and a weight may be a name", () => {
    expect(parse("OpenSans-700.woff2", "Open Sans")).toEqual({ weight: "700", style: "normal", format: "woff2" })
    expect(parse("open-sans-Light.woff", "Open Sans")).toEqual({ weight: "300", style: "normal", format: "woff" })
    expect(parse("Open Sans.woff2", "Open Sans")).toEqual({ style: "normal", format: "woff2" })
  })

  test("another family, an unknown suffix and another extension do not match", () => {
    expect(parse("InterTight.woff2")).toBeUndefined()
    expect(parse("Inter-Display.woff2")).toBeUndefined()
    expect(parse("Inter-VariableFont_wght.ttf")).toBeUndefined()
    expect(parse("Inter.txt")).toBeUndefined()
  })
})

describe("the local provider", () => {
  let root: string
  const files = [
    "assets/fonts/Brand-400.woff2",
    "assets/fonts/Brand-400.woff",
    "assets/fonts/sub/Brand-700-italic.woff2",
    "public/Inter.woff2",
    "public/fonts/Inter-700.woff2",
    "public/fonts/Inter-700.ttf",
    "public/notes.txt",
    "public/my fonts.woff2",
  ]

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), "hamur-fonts-local-"))
    for (const file of files) {
      await mkdir(join(root, file, ".."), { recursive: true })
      await writeFile(join(root, file), "x")
    }
  })

  afterAll(() => rm(root, { recursive: true, force: true }))

  const provider = (kept: boolean, baseURL = "/") =>
    createLocalProvider({
      assetDirs: [join(root, "assets/fonts")],
      publicDirs: [join(root, "public")],
      baseURL,
      publicUrlsKept: async () => kept,
    })

  test("a file of assets/fonts is an absolute path, woff2 before woff, one face per weight and style", async () => {
    expect((await provider(true).resolveFont("Brand", NONE))?.fonts).toEqual([
      {
        src: [
          { url: join(root, "assets/fonts/Brand-400.woff2"), format: "woff2" },
          { url: join(root, "assets/fonts/Brand-400.woff"), format: "woff" },
        ],
        weight: "400",
        style: "normal",
      },
      {
        src: [{ url: join(root, "assets/fonts/sub/Brand-700-italic.woff2"), format: "woff2" }],
        weight: "700",
        style: "italic",
      },
    ])
  })

  test("a public file keeps its public URL when Bun leaves a root-absolute url() alone", async () => {
    expect((await provider(true).resolveFont("Inter", NONE))?.fonts).toEqual([
      { src: [{ url: "/Inter.woff2", format: "woff2" }], style: "normal" },
      {
        src: [
          { url: "/fonts/Inter-700.woff2", format: "woff2" },
          { url: "/fonts/Inter-700.ttf", format: "ttf" },
        ],
        weight: "700",
        style: "normal",
      },
    ])
  })

  test("a public file is written with its absolute path, for the asset pipeline, when Bun does not", async () => {
    expect((await provider(false).resolveFont("Inter", NONE))?.fonts[0]).toEqual({
      src: [{ url: join(root, "public/Inter.woff2"), format: "woff2" }],
      style: "normal",
    })
  })

  test("app.baseURL prefixes a public URL, and a space is encoded", async () => {
    expect((await provider(true, "/app/").resolveFont("Inter", NONE))?.fonts[0]!.src).toEqual([
      { url: "/app/Inter.woff2", format: "woff2" },
    ])
    expect((await provider(true).resolveFont("my fonts", NONE))?.fonts[0]!.src).toEqual([
      { url: "/my%20fonts.woff2", format: "woff2" },
    ])
  })

  test("a family with no file is undefined", async () => {
    expect(await provider(true).resolveFont("Nope", NONE)).toBeUndefined()
  })

  test("the root-absolute probe runs only when a public file is used", async () => {
    let asked = 0
    const counting = createLocalProvider({
      assetDirs: [join(root, "assets/fonts")],
      publicDirs: [join(root, "public")],
      baseURL: "/",
      publicUrlsKept: async () => {
        asked++
        return true
      },
    })
    await counting.resolveFont("Brand", NONE)
    expect(asked).toBe(0)
    await counting.resolveFont("Inter", NONE)
    expect(asked).toBe(1)
  })
})
