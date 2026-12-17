import { afterEach, beforeEach, expect, test } from "bun:test"
import { linkFlag, linkHref, linkOf, linkOption, type LinkOptionCarrier } from "./anchor.ts"

class Anchor {
  constructor(readonly attributes: Record<string, string>) {}
  getAttribute(name: string) {
    return this.attributes[name] ?? null
  }
}
class Area extends Anchor {}
class SvgAnchor extends Anchor {
  get href() {
    return { baseVal: this.attributes.href ?? this.attributes["xlink:href"] ?? "" }
  }
}
const CLASSES = { HTMLAnchorElement: Anchor, HTMLAreaElement: Area, SVGAElement: SvgAnchor }

beforeEach(() => void Object.assign(globalThis, CLASSES))
afterEach(() => {
  for (const name of Object.keys(CLASSES)) delete (globalThis as Record<string, unknown>)[name]
})

const on = (...path: unknown[]) => linkOf({ composedPath: () => path } as never) as unknown

test("the link of an event is the first a, area or SVG a with an href on its composed path", () => {
  const outer = new Anchor({ href: "/outer" })
  const area = new Area({ href: "/area" })
  const svg = new SvgAnchor({ "xlink:href": "/svg" })
  expect(on({}, area, outer)).toBe(area)
  expect(on({}, svg, outer)).toBe(svg)
  expect(on({}, new Anchor({}), new SvgAnchor({}), outer)).toBe(outer)
  expect(on({}, {})).toBeUndefined()
  expect(linkHref(svg)).toBe("/svg")
  expect(linkHref(new SvgAnchor({}))).toBeNull()
  expect(linkHref(outer)).toBe("/outer")
})

test("an option is read up through the hosts of shadow roots, the closest carrier first", () => {
  const element = (attributes: Record<string, string>, root: object = {}): LinkOptionCarrier => {
    const self: LinkOptionCarrier = {
      getAttribute: (name) => attributes[name] ?? null,
      closest: (selector) => (selector.slice(1, -1) in attributes ? self : null),
      getRootNode: () => root,
    }
    return self
  }
  const outer = element({ "data-hamur-reload": "", "data-hamur-scroll": "false" })
  const inner = element({ "data-hamur-reload": "false" }, { host: outer })
  const link = element({}, { host: inner })
  expect(linkFlag(link, "data-hamur-reload")).toBe(false)
  expect(linkOption(link, "data-hamur-scroll")).toBe("false")
  expect(linkOption(link, "data-hamur-replace")).toBeNull()
  expect(linkOption(element({}, { host: "site.test" }), "data-hamur-scroll")).toBeNull()
})
