import { expect, test } from "bun:test"
import type { AppContext } from "hamur/app"
import { attributesMarkup, iconNodes, iconRule, iconStyle, iconView, resolveIcon, svgMarkup } from "./render.ts"
import { createIcons, iconHead } from "./runtime/icons.ts"
import type { IconifyJSON, IconRuntimeOptions } from "./types.ts"

const DOT = '<circle cx="12" cy="12" r="6" fill="currentColor"/>'
const FLAG = '<rect width="24" height="12" fill="#c00"/><rect y="12" width="24" height="12" fill="#fff"/>'

const TEST: IconifyJSON = {
  prefix: "test",
  width: 24,
  height: 24,
  icons: {
    dot: { body: DOT },
    flag: { body: FLAG },
    wide: { body: DOT, width: 48 },
    unsafe: { body: '<path d="M0 0h24" onload="alert(1)"/><script>alert(2)</script>' },
  },
  aliases: {
    "dot-flipped": { parent: "dot", hFlip: true },
    "dot-wide": { parent: "dot", width: 32 },
    loop: { parent: "loop" },
  },
}

const OPTIONS: IconRuntimeOptions = {
  prefixes: ["test"],
  serverBundle: ["test"],
  provider: "server",
  iconifyApiEndpoint: "https://api.iconify.design",
  fetchTimeout: 1500,
  cssSelectorPrefix: "i-",
  cssWherePseudo: true,
}

const app = (modulePayload: Record<string, unknown> = {}) => ({ modulePayload }) as unknown as AppContext

const dataUrl = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`

test("an icon takes the collection's size, an alias its own size and its flips over the parent's body", () => {
  expect(resolveIcon(TEST, "dot")).toEqual({ body: DOT, left: 0, top: 0, width: 24, height: 24 })
  expect(resolveIcon(TEST, "dot-wide")).toEqual({ body: DOT, left: 0, top: 0, width: 32, height: 24 })
  expect(resolveIcon(TEST, "dot-flipped")).toEqual({
    body: `<g transform="translate(24 0) scale(-1 1)">${DOT}</g>`,
    left: 0,
    top: 0,
    width: 24,
    height: 24,
  })
  expect(resolveIcon({ prefix: "x", icons: { a: { body: DOT, rotate: 1, width: 24, height: 12 } } }, "a")).toEqual({
    body: `<g transform="rotate(90 6 6)">${DOT}</g>`,
    left: 0,
    top: 0,
    width: 12,
    height: 24,
  })
  expect(resolveIcon({ prefix: "x", icons: { a: { body: DOT } } }, "a")).toEqual({
    body: DOT,
    left: 0,
    top: 0,
    width: 16,
    height: 16,
  })
})

test("a missing icon and an alias loop resolve to nothing", () => {
  expect(resolveIcon(TEST, "nope")).toBeUndefined()
  expect(resolveIcon(TEST, "loop")).toBeUndefined()
})

test("SVG mode: the root's attributes, and the body as sanitised nodes", () => {
  const view = iconView({ name: "test:dot" }, { prefix: "test", name: "dot" }, resolveIcon(TEST, "dot"), OPTIONS)
  expect(view).toEqual({
    mode: "svg",
    attrs: {
      xmlns: "http://www.w3.org/2000/svg",
      viewBox: "0 0 24 24",
      width: "1em",
      height: "1em",
      "aria-hidden": "true",
      focusable: "false",
      "data-hamur-icon": "test:dot",
    },
    nodes: [{ tag: "circle", attrs: { cx: "12", cy: "12", r: "6", fill: "currentColor" }, children: [] }],
  })
})

test("a title labels the icon; a number size is pixels; a class goes on the root", () => {
  const view = iconView(
    { name: "i-test-dot", title: "Dot", size: 24, class: "big" },
    { prefix: "test", name: "dot" },
    resolveIcon(TEST, "dot"),
    OPTIONS,
  )
  expect(view.attrs).toEqual({
    xmlns: "http://www.w3.org/2000/svg",
    viewBox: "0 0 24 24",
    width: "24",
    height: "24",
    role: "img",
    focusable: "false",
    "data-hamur-icon": "test:dot",
    class: "big",
  })
  expect(view.mode === "svg" && view.title).toBe("Dot")
})

test("a body with <script> and onload is drawn without either", () => {
  const view = iconView(
    { name: "test:unsafe" },
    { prefix: "test", name: "unsafe" },
    resolveIcon(TEST, "unsafe"),
    OPTIONS,
  )
  expect(view.mode === "svg" && view.nodes).toEqual([{ tag: "path", attrs: { d: "M0 0h24" }, children: [] }])
  expect(view.mode === "svg" && svgMarkup(view.nodes, "u")).toBe('<path d="M0 0h24"></path>')
})

test("customize runs on the body before the sanitiser", () => {
  const view = iconView(
    { name: "test:dot", customize: (content) => content.replace("<circle", '<circle stroke-width="2"') },
    { prefix: "test", name: "dot" },
    resolveIcon(TEST, "dot"),
    OPTIONS,
  )
  expect(view.mode === "svg" && view.nodes).toEqual([
    { tag: "circle", attrs: { "stroke-width": "2", cx: "12", cy: "12", r: "6", fill: "currentColor" }, children: [] },
  ])
})

test("an unknown icon is an empty <svg> or <span> of the icon's size", () => {
  expect(iconView({ name: "test:nope" }, { prefix: "test", name: "nope" }, undefined, OPTIONS)).toEqual({
    mode: "svg",
    attrs: {
      xmlns: "http://www.w3.org/2000/svg",
      width: "1em",
      height: "1em",
      "aria-hidden": "true",
      focusable: "false",
      "data-hamur-icon": "test:nope",
    },
    nodes: [],
  })
  expect(
    iconView({ name: "test:nope", mode: "css", size: "2em" }, { prefix: "test", name: "nope" }, undefined, OPTIONS),
  ).toEqual({
    mode: "css",
    attrs: {
      class: "i-test:nope",
      role: "img",
      "aria-hidden": "true",
      style: "display:inline-block;width:2em;height:2em",
    },
  })
})

test("CSS mode: a mask in currentColor for a body that uses it, a background for a coloured one, :where() unless turned off", () => {
  const dot = resolveIcon(TEST, "dot")!
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><circle cx="12" cy="12" r="6" fill="currentColor"></circle></svg>`
  const view = iconView({ name: "test:dot", mode: "css" }, { prefix: "test", name: "dot" }, dot, OPTIONS)
  expect(view.attrs).toEqual({ class: "i-test:dot", role: "img", "aria-hidden": "true" })
  expect(view.mode === "css" && view.rule).toEqual({
    className: "i-test:dot",
    text: `:where(.i-test\\:dot) { display: inline-block; width: 1em; height: 1em; background-color: currentColor; -webkit-mask: var(--svg) no-repeat center / 100% 100%; mask: var(--svg) no-repeat center / 100% 100%; --svg: ${dataUrl(svg)}; }`,
  })
  const flag = iconRule("i-test:flag", resolveIcon(TEST, "flag")!, [], false)
  expect(flag).toStartWith(
    ".i-test\\:flag { display: inline-block; width: 1em; height: 1em; background: var(--svg) no-repeat center / 100% 100%; --svg: url(",
  )
  expect(flag).not.toContain("mask")
})

test("cssLayer wraps the rules", () => {
  expect(iconStyle(["a{}", "b{}"], "icons")).toBe("@layer icons {\na{}\nb{}\n}")
  expect(iconStyle(["a{}"], undefined)).toBe("a{}")
})

test("the server render puts the icons it drew in the module payload, and the browser draws the same from it", () => {
  const server = createIcons(OPTIONS, () => {}, new Map([["test", TEST]]))
  const rendered = app()
  const drawn = server.view(rendered, { name: "test:dot" })
  expect(rendered.modulePayload.icon).toEqual({ test: { icons: { dot: { body: DOT, width: 24, height: 24 } } } })
  const browser = createIcons(OPTIONS, () => {}, new Map())
  expect(browser.view(app(JSON.parse(JSON.stringify(rendered.modulePayload))), { name: "test:dot" })).toEqual(drawn)
})

test("two CSS-mode icons of one name give one rule; the head holds every rule recorded", () => {
  const icons = createIcons(OPTIONS, () => {}, new Map([["test", TEST]]))
  const rendered = app()
  const first = icons.view(rendered, { name: "test:dot", mode: "css" })
  const second = icons.view(rendered, { name: "i-test-dot", mode: "css" })
  expect(second.head).toBe(first.head!)
  expect(second.head!.match(/\.i-test\\:dot/g)).toHaveLength(1)
  const third = icons.view(rendered, { name: "test:flag", mode: "css" })
  expect(third.head!.split("\n")).toHaveLength(2)
  expect(iconHead(third)).toEqual({ style: [{ key: "hamur-icons", innerHTML: third.head! }] })
  expect(iconHead(icons.view(rendered, { name: "test:dot" }))).toEqual({})
})

test("an unknown name logs once", () => {
  const warnings: string[] = []
  const icons = createIcons(OPTIONS, (message) => warnings.push(message), new Map([["test", TEST]]))
  icons.view(app(), { name: "test:nope" })
  icons.view(app(), { name: "test:nope", mode: "css" })
  icons.view(app(), { name: "mdi:nope" })
  icons.view(app(), { name: "MyLogo" })
  expect(warnings).toEqual([
    '[icon] icon "test:nope" not found',
    '[icon] collection "mdi" is not installed; add @iconify-json/mdi, or set icon.provider "iconify"',
    '[icon] Icon name "MyLogo" is not "prefix:name" or "i-prefix-name"; import a component, or put the SVG in a custom collection',
  ])
})

test("a size that is not a number or a CSS length is 1em, never written into style, and logs once", () => {
  const warnings: string[] = []
  const icons = createIcons(OPTIONS, (message) => warnings.push(message), new Map([["test", TEST]]))
  const injected = "1em;background:url(//x)"
  const css = icons.view(app(), { name: "test:dot", mode: "css", size: injected })
  expect(css.attrs.style).toBeUndefined()
  const svg = icons.view(app(), { name: "test:dot", size: injected })
  expect([svg.attrs.width, svg.attrs.height]).toEqual(["1em", "1em"])
  const missing = icons.view(app(), { name: "test:nope", mode: "css", size: injected })
  expect(missing.attrs.style).toBe("display:inline-block;width:1em;height:1em")
  expect(warnings.filter((message) => message.includes("size"))).toEqual([
    '[icon] Icon size "1em;background:url(//x)" is not a number or a CSS length; 1em is used',
  ])
  for (const size of ["1.5rem", "24px", ".5em", "100%", "2"])
    expect(icons.view(app(), { name: "test:dot", size }).attrs.width).toBe(size)
  expect(icons.view(app(), { name: "test:dot", mode: "css", size: Number.NaN }).attrs.style).toBeUndefined()
})

test("an attribute name HTML cannot hold is left out of the markup", () => {
  expect(
    attributesMarkup({
      "data-x": "1",
      'onload="alert(1)" x': "",
      "a/b": "",
      "c=d": "",
      "<e": "",
      "aria-label": "Home",
    }),
  ).toBe(' data-x="1" aria-label="Home"')
})

test("the sanitised bodies kept in memory are bounded", () => {
  const first = '<path d="M0 0"/>'
  const nodes = iconNodes(first)
  for (let index = 0; index < 600; index++) iconNodes(`<path d="M${index} 0"/>`)
  expect(iconNodes(first)).not.toBe(nodes)
  expect(iconNodes(first)).toEqual(nodes)
})
