import { expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { SvgSource } from "hamur/adapter"
import adapter from "./adapter.ts"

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

/** Imports the module text with its library imports pointed at this package's copies, so the test's renderer shares them. */
async function load(contents: string, specifiers: string[]): Promise<unknown> {
  let code = contents
  for (const specifier of specifiers)
    code = code.replaceAll(`from "${specifier}"`, `from ${JSON.stringify(Bun.resolveSync(specifier, import.meta.dir))}`)
  const dir = await mkdtemp(join(tmpdir(), "hamur-svg-"))
  try {
    await writeFile(join(dir, "logo.js"), code)
    return (await import(join(dir, "logo.js"))).default
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

/** Two copies: the titled one is labelled, the other hidden, and each copy's ids and references carry its own prefix. */
function expectCopies(html: string): void {
  expect(html.match(/<title>/g)).toHaveLength(1)
  expect(html.match(/aria-hidden="true"/g)).toHaveLength(1)
  expect(html.match(/class="logo"/g)).toHaveLength(2)
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((found) => found[1]!)
  expect(ids).toHaveLength(2)
  expect(new Set(ids).size).toBe(2)
  for (const id of ids) {
    expect(id).toEndWith("-g")
    expect(html).toContain(`fill="url(#${id})"`)
    expect(html).toContain(`xlink:href="#${id}"`)
    expect(html).toContain(`style="fill:url(#${id});stroke-width:2"`)
  }
  expect(html).toContain('stroke-width="2"')
  expect(html).toContain('viewBox="0 0 24 24"')
  expect(html).toContain("a &lt; b")
  expect(html).toContain("1 &lt; 2 &amp; 3")
  expect(html).toContain('href="https://example.com/?a=1&amp;b=2"')
  expect(html).toContain('aria-label="x &amp; y"')
  expect(html).toContain("<title>Hamur &amp; &lt;co</title>")
}

test("the svg component returns the file's markup with a counted id prefix, title and aria-hidden", async () => {
  const { contents, extension } = adapter.svgComponent!.module(SOURCE)
  const types = adapter.svgComponent!.types
  expect(extension).toBe(".js")
  expect(types).toBe(`(props?: Record<string, string | number | boolean> & { title?: string }) => string`)
  const Logo = (await load(contents, [])) as (props?: Record<string, unknown>) => string
  expectCopies(`<div>${Logo({ class: "logo", title: "Hamur & <co" })}${Logo({ class: "logo" })}</div>`)
  expect(Logo({ title: "<b>", width: 10, hidden: true, "aria-label": undefined })).toStartWith(
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 24 24" width="10" hidden><title>&lt;b&gt;</title>',
  )
})
