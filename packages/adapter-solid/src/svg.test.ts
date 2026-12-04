import { expect, test } from "bun:test"
import type { SvgSource } from "hamur/adapter"
import adapter from "./adapter.ts"
import { compileSolid } from "./plugin.ts"

const SOURCE: SvgSource = {
  attrs: { xmlns: "http://www.w3.org/2000/svg", "xmlns:xlink": "http://www.w3.org/1999/xlink", viewBox: "0 0 24 24" },
  children: [
    {
      tag: "linearGradient",
      attrs: { id: [{ id: "g" }] },
      children: [{ tag: "stop", attrs: { offset: "0", "stop-color": "#f60" }, children: [] }],
    },
    {
      tag: "rect",
      attrs: { width: "24", height: "24", fill: ["url(#", { id: "g" }, ")"], "stroke-width": "2" },
      style: [
        { name: "fill", value: ["url(#", { id: "g" }, ")"] },
        { name: "stroke-width", value: "2" },
      ],
      children: [],
    },
    { tag: "use", attrs: { "xlink:href": ["#", { id: "g" }] }, children: [] },
    { tag: "text", attrs: {}, children: ["a < b"] },
    { tag: "desc", attrs: {}, children: ["1 < 2 & 3"] },
    { tag: "a", attrs: { href: "https://example.com/?a=1&b=2", "aria-label": "x & y" }, children: [] },
  ],
  decorative: true,
  file: "/app/logo.svg",
}

test("the svg component is one <svg> template with the title as an SVG element, and compiles for both targets with its text and attributes escaped", async () => {
  const { contents, extension } = adapter.svgComponent!.module(SOURCE)
  const types = adapter.svgComponent!.types
  expect(extension).toBe(".jsx")
  expect(types).toBe(
    `import("solid-js").Component<import("@solidjs/web").JSX.SvgSVGAttributes<SVGSVGElement> & { title?: string }>`,
  )
  expect(contents).toContain("createUniqueId()")
  expect(contents.match(/<svg/g)).toHaveLength(1)
  expect(contents).toContain(
    'style={isServer ? "fill:url(#" + uid + "-g" + ");stroke-width:2" : undefined} ref={(element) => element.setAttribute("style", "fill:url(#" + uid + "-g" + ");stroke-width:2")}',
  )
  expect(contents).toContain('document.createElementNS("http://www.w3.org/2000/svg", "title")')
  const client = await compileSolid("/app/.hamur/svg/logo.jsx", contents, "client")
  expect(client).not.toContain("innerHTML")
  const server = await compileSolid("/app/.hamur/svg/logo.jsx", contents, "server")
  expect(server).toContain("stroke-width")
  expect(server).toContain("<text>a &lt; b</text>")
  expect(server).toContain("<desc>1 &lt; 2 &amp; 3</desc>")
  expect(server).toContain("a=1&amp;b=2")
  expect(server).toContain("x &amp; y")
})
