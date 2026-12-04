import { expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { SvgSource } from "hamur/adapter"
import type { Component } from "svelte"
import { render } from "svelte/server"
import adapter from "./adapter.ts"
import { compileSvelte } from "./plugin.ts"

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

const WRAPPER = `<script>\n  import Logo from "./logo.js";\n</script>\n\n<div><Logo class="logo" title={"Hamur & <co"} /><Logo class="logo" /></div>\n`

/** Compiled server code with its `svelte` imports pointed at this package's copy, so `render` shares the runtime. */
const pointed = (code: string) =>
  code.replace(
    /(\bfrom\s*|\bimport\s*)(["'])(svelte(?:\/[^"']*)?)\2/g,
    (_, keyword: string, _quote: string, specifier: string) =>
      `${keyword}${JSON.stringify(Bun.resolveSync(specifier, import.meta.dir))}`,
  )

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

test("the svg component compiles for both targets and renders the file inline with $props.id()-prefixed ids, title and aria-hidden", async () => {
  const { contents, extension } = adapter.svgComponent!.module(SOURCE)
  const types = adapter.svgComponent!.types
  expect(extension).toBe(".svelte")
  expect(types).toBe(
    `import("svelte").Component<import("svelte/elements").SVGAttributes<SVGSVGElement> & { title?: string }>`,
  )
  expect(compileSvelte("/app/.hamur/svg/logo.svelte", contents, "client").code).not.toContain("innerHTML")
  const dir = await mkdtemp(join(tmpdir(), "hamur-svg-"))
  try {
    await writeFile(join(dir, "logo.js"), pointed(compileSvelte(join(dir, "logo.svelte"), contents, "server").code))
    await writeFile(
      join(dir, "wrapper.js"),
      pointed(compileSvelte(join(dir, "wrapper.svelte"), WRAPPER, "server").code),
    )
    const Wrapper = (await import(join(dir, "wrapper.js"))).default as Component
    expectCopies(render(Wrapper).body)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
