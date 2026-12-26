import { describe, expect, test } from "bun:test"
import { checkStandalone, freeNames, functionSource } from "./prehydrate.ts"

describe("freeNames", () => {
  test("a function that reads only its parameters, its own declarations and page globals reads nothing from a closure", () => {
    const sources = [
      `(el) => { if (el instanceof HTMLInputElement) el.value = ""; }`,
      `(el) => el instanceof SVGPathElement || el instanceof HTMLTextAreaElement`,
      `(el) => { el.dataset.theme = localStorage.getItem("theme") ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); }`,
      `function (el) { const { dataset: d, classList } = el; let [a, b = 2] = [1]; for (const key of Object.keys(d)) classList.add(key + a + b); }`,
      `(el) => { try { JSON.parse(el.textContent); } catch (error) { console.warn(error.message); } }`,
      `(el) => { const o = { theme: 1, mode() { return 2; }, get size() { return 3; } }; el.title = \`\${o.theme}/\${o.mode()}\`; }`,
      `(el) => { const re = /theme"|'x/g; el.className = el.className.replace(re, "") /* theme */; // theme
      }`,
      `async function run(el, { label = "x" } = {}) { await new Promise((done) => setTimeout(done, 0)); el.ariaLabel = label; }`,
    ]
    for (const source of sources) expect(freeNames(source), source).toEqual([])
  })

  test("a read of a name the function does not declare is found once, in order", () => {
    expect(freeNames(`(el) => { el.dataset.theme = theme; el.title = theme + suffix; }`)).toEqual(["theme", "suffix"])
    expect(freeNames(`(el) => { el.title = \`\${prefix}-x\`; }`)).toEqual(["prefix"])
    expect(freeNames(`(el) => { const o = { theme }; apply(o); }`)).toEqual(["theme", "apply"])
    expect(freeNames(`(el = fallback) => el`)).toEqual(["fallback"])
    expect(freeNames(`(el) => el.dataset[key]`)).toEqual(["key"])
    expect(freeNames(`(el) => { if (ok) { setTheme(el); } }`)).toEqual(["ok", "setTheme"])
  })

  test("property names after a dot, object keys and the page's globals are not reads", () => {
    expect(freeNames(`() => { document.documentElement.dataset.theme = window.theme?.name; }`)).toEqual([])
    expect(freeNames(`() => ({ theme: 1, mode: "x" })`)).toEqual([])
  })

  test("a server runtime's own globals are reads from outside the page", () => {
    expect(
      freeNames(`(el) => { el.title = process.env.THEME + Bun.version + Buffer.from("x") + require("y"); }`),
    ).toEqual(["process", "Bun", "Buffer", "require"])
  })
})

describe("functionSource and checkStandalone", () => {
  test("functionSource gives an arrow, a function and a method as an expression", () => {
    expect(functionSource((el: Element) => el.remove())).toMatch(/^\(el\)\s*=>\s*el\.remove\(\)$/)
    expect(functionSource(function named() {})).toMatch(/^function named\(\)\s*\{\s*\}$/)
    const host = {
      prehydrate(el: Element) {
        el.remove()
      },
    }
    expect(functionSource(host.prehydrate)).toStartWith("function prehydrate(el)")
    expect(() => checkStandalone(functionSource(host.prehydrate), "onPrehydrate callback")).not.toThrow()
  })

  test("a closure read throws, naming the variable", () => {
    const make = (theme: string) => (el: Element) => el.setAttribute("data-theme", theme)
    expect(() => checkStandalone(functionSource(make("dark")), "onPrehydrate callback")).toThrow(
      'onPrehydrate callback reads "theme" from its closure; it runs as a standalone script before hydration',
    )
    const head = (
      (theme: string) => () =>
        document.documentElement.setAttribute("data-theme", theme)
    )("dark")
    expect(() => checkStandalone(functionSource(head), "head script innerHTML")).toThrow(
      'head script innerHTML reads "theme" from its closure; it runs as a standalone script before hydration',
    )
  })

  test("a bound function has no source to inline", () => {
    const bound = function (this: unknown) {}.bind(null)
    expect(() => checkStandalone(functionSource(bound), "onPrehydrate callback")).toThrow(
      "onPrehydrate callback has no source to inline (a bound or native function); pass a function written in place",
    )
  })
})

test("a function with no source, or one that reads its closure, throws a coded error", () => {
  expect(() => checkStandalone("function () { [native code] }", "head script")).toThrow(
    /^HAMUR_E2467 head script has no source to inline/,
  )
  expect(() => checkStandalone("(el) => { el.title = outside }", "head script")).toThrow(
    /^HAMUR_E2468 head script reads "outside" from its closure/,
  )
})
