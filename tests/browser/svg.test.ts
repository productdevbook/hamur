import { afterAll, beforeAll, expect } from "bun:test"
import {
  browserDescribe,
  browserTest,
  LIBRARIES,
  libraryDescribe,
  type Page,
  previewFixture,
  SERVER_TIMEOUT,
} from "./runner.ts"

/** Each `<svg>` under `<main>` as its elements, their namespace, attributes and text; comments and Solid's `_hk` are hydration bookkeeping. */
const SHAPE = `(root) => {
  const walk = (node) => {
    if (node.nodeType === 3) return node.data === "" ? null : node.data;
    if (node.nodeType !== 1) return null;
    const attrs = [...node.attributes].filter((attribute) => attribute.name !== "_hk").map((attribute) => [attribute.name, attribute.value]).sort();
    return { tag: node.localName, ns: node.namespaceURI, attrs, children: [...node.childNodes].map(walk).filter((child) => child !== null) };
  };
  return [...root.querySelectorAll("main svg")].filter((svg) => !svg.parentElement.closest("svg")).map(walk);
}`

interface Shape {
  tag: string
  ns: string
  attrs: Array<[string, string]>
  children: Array<Shape | string>
}

const SVG_NS = "http://www.w3.org/2000/svg"

const elements = (shape: Shape): Shape[] => [
  shape,
  ...shape.children.flatMap((child) => (typeof child === "string" ? [] : elements(child))),
]
const attr = (shape: Shape, name: string) => shape.attrs.find(([key]) => key === name)?.[1]
/** Solid's server writes `class="logo "`; the class list is what counts. */
const classes = (shape: Shape) => attr(shape, "class")?.split(/\s+/).filter(Boolean)
const ids = (shape: Shape) =>
  elements(shape)
    .map((element) => attr(element, "id"))
    .filter((id): id is string => id !== undefined)
const REFERENCE = /url\(\s*["']?#([^"')\s]+)["']?\s*\)/g

/** The ids an attribute of the copy points at that no element of the same copy has. */
function dangling(shape: Shape): string[] {
  const own = new Set(ids(shape))
  const missing: string[] = []
  for (const element of elements(shape)) {
    for (const [name, value] of element.attrs) {
      for (const found of value.matchAll(REFERENCE)) if (!own.has(found[1]!)) missing.push(`${name}=${value}`)
      if ((name === "href" || name === "xlink:href") && value.startsWith("#") && !own.has(value.slice(1)))
        missing.push(`${name}=${value}`)
    }
  }
  return missing
}

/** The three copies of `/svg`: a titled logo, an untitled one and the sanitised file; each check holds after SSR, hydration and a client render. */
function expectCopies(shapes: Shape[], library: string): void {
  // An Angular component has no `class` input: `NgComponentOutlet` passes `title` alone.
  const named = library !== "angular"
  expect(shapes).toHaveLength(3)
  const [titled, hidden, evil] = shapes as [Shape, Shape, Shape]
  for (const shape of shapes) expect(elements(shape).every((element) => element.ns === SVG_NS)).toBe(true)
  if (named) expect(classes(titled)).toEqual(["logo"])
  expect(attr(titled, "viewBox")).toBe("0 0 24 24")
  expect(attr(titled, "aria-hidden")).toBeUndefined()
  expect(titled.children[0]).toEqual({ tag: "title", ns: SVG_NS, attrs: [], children: ["Hamur"] })
  if (named) expect(classes(hidden)).toEqual(["logo"])
  expect(attr(hidden, "aria-hidden")).toBe("true")
  expect(elements(hidden).some((element) => element.tag === "title")).toBe(false)
  const all = [...ids(titled), ...ids(hidden)]
  expect(all).toHaveLength(4)
  expect(new Set(all).size).toBe(4)
  expect(ids(titled).every((id) => id.endsWith("-fill") || id.endsWith("-shape"))).toBe(true)
  expect(dangling(titled)).toEqual([])
  expect(dangling(hidden)).toEqual([])
  if (named) expect(classes(evil)).toEqual(["evil"])
  expect(attr(evil, "aria-hidden")).toBe("true")
  const evilElements = elements(evil)
  expect(evilElements.map((element) => element.tag)).toEqual(["svg", "a", "rect"])
  expect(
    evilElements
      .flatMap((element) => element.attrs)
      .filter(([name, value]) => /^on/i.test(name) || /javascript:/i.test(value)),
  ).toEqual([])
  expect(
    evilElements
      .slice(1)
      .flatMap((element) => element.attrs)
      .filter(([name]) => name === "class"),
  ).toEqual([])
}

const shapesOf = (page: Page, html?: string) =>
  page.evaluate<Shape[]>(
    html === undefined
      ? `(${SHAPE})(document)`
      : `(${SHAPE})(new DOMParser().parseFromString(${JSON.stringify(html)}, "text/html"))`,
  )

browserDescribe("svg ?component", () => {
  for (const library of LIBRARIES) {
    libraryDescribe(library, `svg-${library} · preview`, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      beforeAll(async () => void (server = await previewFixture(`svg-${library}`, `svg-${library}`)), SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = {
        label: `svg-${library}-preview`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "/svg hydrates the server's markup unchanged, two copies keep distinct ids, and the sanitised file runs nothing",
        target,
        async (page) => {
          const html = await (await fetch(new URL("/svg", page.origin))).text()
          expect(html).not.toContain("<script>window.svgEvil")
          expect(html).not.toContain("foreign")
          expect(html).not.toContain("display: none")
          const ssr = await shapesOf(page, html)
          expectCopies(ssr, library)

          await page.goto("/svg")
          await page.waitForPage("SVG", "/svg")
          await page.settle()
          const hydrated = await shapesOf(page)
          expect(hydrated).toEqual(ssr)
          expect(await page.evaluate("window.svgEvil")).toBeUndefined()
          expect(page.problems()).toEqual([])
        },
      )

      browserTest("a client render of /svg makes SVG elements with distinct, resolving ids", target, async (page) => {
        await page.goto("/")
        await page.waitForPage("Home", "/")
        await page.settle()
        await page.click("SVG page")
        await page.waitForPage("SVG", "/svg")
        expectCopies(await shapesOf(page), library)
        expect(await page.evaluate("window.svgEvil")).toBeUndefined()
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      })
    })
  }
})
