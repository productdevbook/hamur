import { expect, test } from "bun:test"
import { sanitizeSvg } from "../adapter/index.ts"

test("an icon body is read as the children of an <svg> root", () => {
  expect(sanitizeSvg('<path fill="currentColor" d="M10 20v-6h4v6"/>')).toEqual([
    { tag: "path", attrs: { fill: "currentColor", d: "M10 20v-6h4v6" }, children: [] },
  ])
})

test("<script>, on* attributes, <foreignObject> and an external href are dropped from a body", () => {
  const nodes = sanitizeSvg(
    '<g onload="alert(1)"><script>alert(2)</script><foreignObject><div/></foreignObject><use href="https://example.com/a.svg#x"/><rect/></g>',
  )
  expect(nodes).toEqual([
    {
      tag: "g",
      attrs: {},
      children: [
        { tag: "use", attrs: {}, children: [] },
        { tag: "rect", attrs: {}, children: [] },
      ],
    },
  ])
})

test("a body keeps transform, clip-path and mask, which only the root loses", () => {
  const nodes = sanitizeSvg(
    '<g transform="rotate(90 12 12)" clip-path="url(#a)"><clipPath id="a"><rect/></clipPath></g>',
  )
  expect(nodes).toEqual([
    {
      tag: "g",
      attrs: { transform: "rotate(90 12 12)", "clip-path": ["url(#", { id: "a" }, ")"] },
      children: [
        { tag: "clipPath", attrs: { id: [{ id: "a" }] }, children: [{ tag: "rect", attrs: {}, children: [] }] },
      ],
    },
  ])
})

test("an animation of the root a body would reach is dropped", () => {
  expect(sanitizeSvg('<animate attributeName="width" to="9999"/><animate attributeName="opacity" to="0"/>')).toEqual([
    { tag: "animate", attrs: { attributeName: "opacity", to: "0" }, children: [] },
  ])
})

test("a parse error names the text as shown", () => {
  expect(() => sanitizeSvg("<path d='M0", "mdi:home")).toThrow("mdi:home: unterminated <path> tag on line 1")
  expect(() => sanitizeSvg("<path d='M0")).toThrow("svg: unterminated <path> tag on line 1")
})

test("an unterminated tag and a file nested too deep throw a coded error", () => {
  expect(() => sanitizeSvg("<path d='M0", "mdi:home")).toThrow(
    /^HAMUR_E1475 mdi:home: unterminated <path> tag on line 1/,
  )
  expect(() => sanitizeSvg("<g>".repeat(300), "deep.svg")).toThrow(/^HAMUR_E1476 deep.svg: nested too deep on line 1/)
})
