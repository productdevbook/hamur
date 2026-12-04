import { expect, test } from "bun:test"
import { buildFixture } from "../../utils/app.ts"

const text = (html: string) =>
  html
    .replace(/<script[\s\S]*?<\/script>/g, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim()

async function home(minifyHtml: boolean): Promise<string> {
  const fixture = await buildFixture("minify-html", { preset: "static", config: { build: { minifyHtml } } })
  try {
    return await fixture.html("/")
  } finally {
    await fixture.close()
  }
}

test("build.minifyHtml makes an html page smaller, keeps its text and the space between inline tags, and leaves pre alone", async () => {
  const plain = await home(false)
  const small = await home(true)
  expect(small.length).toBeLessThan(plain.length)
  expect(text(small)).toBe(text(plain))
  expect(small).toContain("<span>a</span>\n<span>b</span>")
  expect(small).toContain('<pre id="pre">\n  one\n\n    two\n</pre>')
  expect(small).toContain("<ul><li>x</li><li>y</li></ul>")
  expect(plain).toContain("<ul>\n    <li>x</li>")
}, 120_000)
