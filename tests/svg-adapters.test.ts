import { expect, test } from "bun:test"
import { join } from "node:path"
import { parseSvg } from "../packages/hamur/src/build/svg.ts"

const PACKAGES = join(import.meta.dir, "../packages")
const LIBRARIES = ["html", "preact", "react", "solid", "svelte", "vue"]

interface SvgComponent {
  types: string
  module(svg: ReturnType<typeof parseSvg>): { contents: string; extension: string }
}

const adapterOf = async (library: string): Promise<SvgComponent> =>
  ((await import(join(PACKAGES, `adapter-${library}/src/adapter.ts`))).default as { svgComponent: SvgComponent })
    .svgComponent

const HOSTILE = [
  "innerHTML",
  "textContent",
  "dangerouslySetInnerHTML",
  "ref",
  "children",
  "key",
  "class:active",
  "on:click",
  "bind:this",
  "use:action",
  "Href",
  "VIEWBOX",
  "srcdoc",
  "formaction",
]
  .map((name, index) => `${name}="PWNED${index}"`)
  .join(" ")

test.each(LIBRARIES)("%s: no attribute outside SVG 2's list reaches the module", async (library) => {
  const svg = parseSvg(
    `<svg viewBox="0 0 1 1" ${HOSTILE}><rect ${HOSTILE}/><g><path d="M0 0" ${HOSTILE}/></g></svg>`,
    "/app/a.svg",
    "app/a.svg",
  )
  const { contents } = (await adapterOf(library)).module(svg)
  expect(contents).not.toContain("PWNED")
})

test.each(LIBRARIES)("%s: aria-hidden comes only from the core's decorative flag", async (library) => {
  const component = await adapterOf(library)
  const decorative = parseSvg(`<svg viewBox="0 0 1 1"><rect/></svg>`, "/app/a.svg", "app/a.svg")
  expect(decorative.decorative).toBe(true)
  expect(component.module(decorative).contents).toContain("aria-hidden")
  for (const file of [
    `<svg aria-label="Logo"><rect/></svg>`,
    `<svg aria-hidden="false"><rect/></svg>`,
    `<svg role="img" aria-labelledby="t"><title id="t">Logo</title></svg>`,
    `<svg><title>Logo</title></svg>`,
  ]) {
    const labelled = parseSvg(file, "/app/a.svg", "app/a.svg")
    expect(labelled.decorative).toBe(false)
    expect(
      component.module(labelled).contents.replace(/"aria-hidden": "false"|aria-hidden=\{"false"\}/g, ""),
    ).not.toContain("aria-hidden")
  }
})

const BYPASSES = [
  `<style>@import url(https://example.com/a.css); main { display: none }</style>`,
  `<style>a{background:url(data:image/svg+xml,&lt;svg onload=alert(1)&gt;)}</style>`,
  `<style>a{background:u&#92;72l(https://example.com/x.png)}</style>`,
  `<style>@scope (body) { * { display: none } }</style>`,
  `<rect class="cover" fill="url(https://example.com/a.svg#p)" mask="u&#92;72l(https://example.com)" style="background: url(https://example.com/x.png); fill: image-set('https://example.com/x.png' 1x)"/>`,
  `<image href="https://example.com/a.png"/><feImage href="https://example.com/a.png"/><use href="https://example.com/a.svg#x"/><use href="data:image/svg+xml,x"/>`,
  `<a href="#x" href="javascript:alert(1)"/><set attributeName="fill" attributeName="href" to="javascript:alert(2)"/>`,
  `<set attributeName="id" to="x"/><set attributeName="class" to="cover"/><set attributeName="style" to="display:none"/><animate attributeName="fill" values="red;url(https://example.com/a.svg)"/>`,
  `<rect style="fill:[a;position:fixed;pointer-events:all;x:]" fill="url('#x) url(https://example.com/x)')" stroke="url(#host-id)"/><use href="#host-id"/>`,
  `<text font-family="'a&#13;);filter:url(https://example.com/x);y:'">t</text><set attributeName="overflow" to="visible"/><animateTransform attributeName="transform" type="scale" to="500"/>`,
  `<g><use href=" #host-id"/><set xlink:href="&#9;#host-id" attributeName="fill" to="red"/><mpath href="&#10;#host-id"/></g>`,
  `<g><set attributeName="fill" to="red" begin="host-id.click" end="0s; host-id.end"/><set attributeName="fill" to="red" begin="accessKey(a)"/></g>`,
  `<g aria-owns="host-id" aria-controls="host-id" aria-activedescendant="host-id" aria-details="host-id" aria-errormessage="host-id" aria-flowto="host-id"><set attributeName="fill" to="red" begin="x.click"/></g>`,
].join("")

test.each(LIBRARIES)(
  "%s: no style element, class, javascript:, outside URL, host page id, injected declaration or root animation reaches the module",
  async (library) => {
    const svg = parseSvg(
      `<svg viewBox="0 0 1 1" class="cover" style="position:fixed;inset:0" transform="scale(100)">${BYPASSES}<rect id="x"/></svg>`,
      "/app/a.svg",
      "app/a.svg",
    )
    const { contents } = (await adapterOf(library)).module(svg)
    for (const found of [
      "javascript:",
      "example.com",
      "<style",
      '"style"',
      "class",
      "@scope",
      "@import",
      "display",
      "position",
      "data:",
      "host-id",
      "overflow",
      "scale",
      "accessKey",
      "begin",
    ])
      expect(contents).not.toContain(found)
  },
)
