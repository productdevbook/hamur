import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { iconNodes, iconView, resolveIcon, svgMarkup } from "../render.ts"
import { isCustomFile, readCustomCollection, readSvgIcon } from "./custom.ts"

describe("readSvgIcon", () => {
  test("the viewBox gives left, top, width and height; the body is the inner content", () => {
    expect(
      readSvgIcon('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 4 20 18"><path d="M0 0h10"/></svg>', "a.svg"),
    ).toEqual({
      body: '<path d="M0 0h10"></path>',
      width: 20,
      height: 18,
      left: -2,
      top: 4,
    })
  })

  test("without a viewBox the width and height attributes are used, else 24", () => {
    expect(readSvgIcon('<svg width="32px" height="16"><g/></svg>', "a.svg")).toMatchObject({ width: 32, height: 16 })
    expect(readSvgIcon('<svg width="100%"><g/></svg>', "a.svg")).toMatchObject({ width: 24, height: 24 })
  })

  test("an xml declaration, a doctype and comments before the root are skipped", () => {
    const icon = readSvgIcon(
      '<?xml version="1.0"?><!DOCTYPE svg><!-- c --><svg viewBox="0 0 8 8"><circle r="4"/></svg>',
      "a.svg",
    )
    expect(icon.body).toBe('<circle r="4"></circle>')
  })

  test("the paint attributes of the root stay on a <g>", () => {
    expect(
      readSvgIcon(
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="x"><path d="M1 1"/></svg>',
        "a.svg",
      ).body,
    ).toBe('<g fill="none" stroke="currentColor" stroke-width="2"><path d="M1 1"></path></g>')
  })

  test("a script, an on* attribute, a foreignObject, a style element and an external href are removed", () => {
    const icon = readSvgIcon(
      '<svg viewBox="0 0 24 24" onload="alert(1)"><script>alert(2)</script><style>*{}</style><foreignObject><div/></foreignObject><path d="M0 0" onclick="alert(3)"/><a href="https://x.test"><use href="x.svg#a"/></a><image href="https://x.test/a.png"/></svg>',
      "a.svg",
    )
    expect(icon.body).not.toMatch(/script|onload|onclick|foreignObject|style|alert|x\.svg|a\.png/)
    expect(icon.body).toContain('<path d="M0 0"></path>')
  })

  test("an id and its references stay together", () => {
    const icon = readSvgIcon(
      '<svg viewBox="0 0 24 24"><defs><linearGradient id="g"><stop offset="0"/></linearGradient></defs><rect fill="url(#g)"/></svg>',
      "a.svg",
    )
    expect(icon.body).toContain('id="g"')
    expect(icon.body).toContain('fill="url(#g)"')
  })

  test("a file with no <svg> element fails naming the file", () => {
    expect(() => readSvgIcon("<html><body/></html>", "app/assets/icons/a.svg")).toThrow(
      "app/assets/icons/a.svg: HAMUR_E5905 not an SVG file (no <svg> element)",
    )
    expect(() => readSvgIcon("", "app/assets/icons/a.svg")).toThrow(
      "app/assets/icons/a.svg: HAMUR_E5905 not an SVG file (no <svg> element)",
    )
  })

  test("an SVG with <script> and onload renders without either, as svg and as css", () => {
    const icon = readSvgIcon(
      '<svg viewBox="0 0 24 24" onload="alert(1)"><script>alert(2)</script><path d="M0 0h24"/></svg>',
      "a.svg",
    )
    const collection = { prefix: "brand", icons: { x: icon } }
    const data = resolveIcon(collection, "x")!
    const options = {
      prefixes: ["brand"],
      serverBundle: [],
      provider: "server" as const,
      iconifyApiEndpoint: "https://api.iconify.design",
      fetchTimeout: 1500,
      cssSelectorPrefix: "i-",
      cssWherePseudo: true,
    }
    const view = iconView({ name: "brand:x" }, { prefix: "brand", name: "x" }, data, options)
    const markup = view.mode === "svg" ? svgMarkup(view.nodes, "u") : ""
    expect(markup).toBe('<path d="M0 0h24"></path>')
    const css = iconView({ name: "brand:x", mode: "css" }, { prefix: "brand", name: "x" }, data, options)
    expect(css.mode === "css" && css.rule ? css.rule.text : "").not.toMatch(/script|onload/)
    expect(svgMarkup(iconNodes(data.body), "u")).not.toMatch(/script|onload/)
  })
})

describe("readCustomCollection", () => {
  let root: string
  const svg = (name: string) => `<svg viewBox="0 0 24 24"><path d="M${name.length} 0"/></svg>`

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), "hamur-icon-custom-"))
    mkdirSync(join(root, "icons/social/deep"), { recursive: true })
    writeFileSync(join(root, "icons/logo.svg"), svg("logo"))
    writeFileSync(join(root, "icons/arrow-left.SVG"), svg("arrow-left"))
    writeFileSync(join(root, "icons/readme.txt"), "not an icon")
    writeFileSync(join(root, "icons/.hidden.svg"), svg("hidden"))
    writeFileSync(join(root, "icons/social/x.svg"), svg("x"))
    writeFileSync(join(root, "icons/social/deep/y.svg"), svg("y"))
  })

  afterAll(() => rmSync(root, { recursive: true, force: true }))

  test("each .svg of dir is an icon named by its file name; subfolders are left out", () => {
    const collection = readCustomCollection(root, { prefix: "brand", dir: join(root, "icons"), recursive: false })
    expect(collection.prefix).toBe("brand")
    expect(Object.keys(collection.icons)).toEqual(["arrow-left", "logo"])
  })

  test("with recursive the path segments are joined with -", () => {
    const collection = readCustomCollection(root, { prefix: "brand", dir: join(root, "icons"), recursive: true })
    expect(Object.keys(collection.icons)).toEqual(["arrow-left", "logo", "social-deep-y", "social-x"])
  })

  test("a file name that is not an icon name fails naming the file", () => {
    mkdirSync(join(root, "bad"), { recursive: true })
    writeFileSync(join(root, "bad/Arrow_Left.svg"), svg("a"))
    expect(() => readCustomCollection(root, { prefix: "brand", dir: join(root, "bad"), recursive: false })).toThrow(
      'bad/Arrow_Left.svg: HAMUR_E5906 custom icon name "Arrow_Left" must match /^[a-z0-9]+(-[a-z0-9]+)*$/',
    )
  })

  test("two files with one name fail", () => {
    mkdirSync(join(root, "dup/a"), { recursive: true })
    writeFileSync(join(root, "dup/a-b.svg"), svg("a"))
    writeFileSync(join(root, "dup/a/b.svg"), svg("b"))
    expect(() => readCustomCollection(root, { prefix: "brand", dir: join(root, "dup"), recursive: true })).toThrow(
      'dup/a-b.svg: HAMUR_E5907 icon name "a-b" is also the name of dup/a/b.svg',
    )
  })

  test("a file with no <svg> element fails with its path from the app root", () => {
    mkdirSync(join(root, "app/assets/icons"), { recursive: true })
    writeFileSync(join(root, "app/assets/icons/a.svg"), "<div/>")
    expect(() =>
      readCustomCollection(root, { prefix: "brand", dir: join(root, "app/assets/icons"), recursive: false }),
    ).toThrow("app/assets/icons/a.svg: HAMUR_E5905 not an SVG file (no <svg> element)")
  })
})

test("isCustomFile finds the collection whose dir holds an .svg", () => {
  const entries = [
    { prefix: "a", dir: "/app/icons", recursive: false },
    { prefix: "b", dir: "/app/other", recursive: true },
  ]
  expect(isCustomFile(entries, "/app/icons/x.svg").map((entry) => entry.prefix)).toEqual(["a"])
  expect(isCustomFile(entries, "/app/other/deep/x.svg").map((entry) => entry.prefix)).toEqual(["b"])
  expect(isCustomFile(entries, "/app/icons/x.txt")).toEqual([])
  expect(isCustomFile(entries, "/app/iconsx/x.svg")).toEqual([])
})
