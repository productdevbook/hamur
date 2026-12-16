import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import type { Manifest } from "../packages/hamur/src/build/context.ts"
import { buildFixture, type Fixture } from "./utils/app.ts"

const STYLE_FILES: Record<string, string> = {
  "app/assets/global.css": `body { margin: 3px; }\n`,
  "app/assets/about.css": `.about-only { color: rgb(1, 2, 3); }\n`,
  "app/plugins/css-global.ts": `import "../assets/global.css";\nimport { definePlugin } from "hamur/app";\n\nexport default definePlugin(() => {});\n`,
  "app/pages/css-about.tsx": `import "../assets/about.css";\n\nexport default function CssAbout() {\n  return <main><h1>CSS about</h1><p className="about-only">Only about</p></main>;\n}\n`,
}

const ATTRIBUTE = /([a-z-]+)="([^"]*)"/g
const attributesOf = (tag: string) =>
  Object.fromEntries(
    [...tag.matchAll(ATTRIBUTE)].map(([, name, value]) => [
      name!,
      value!.replaceAll("&#39;", "'").replaceAll("&quot;", '"').replaceAll("&amp;", "&"),
    ]),
  )

const digest = (algorithm: "sha256" | "sha384" | "sha512", bytes: Bun.BlobOrStringOrBuffer) =>
  `${algorithm}-${new Bun.CryptoHasher(algorithm).update(bytes).digest("base64")}`

describe("build.sri with a hash policy: the digests of the served files, crossorigin, 'strict-dynamic'", () => {
  let fixture: Fixture
  const served = async (url: string) => {
    const response = await fixture.fetch(url)
    expect({ url, status: response.status }).toEqual({ url, status: 200 })
    return response.arrayBuffer()
  }

  beforeAll(async () => {
    fixture = await buildFixture("conformance-react", {
      config: { server: { csp: { mode: "hash" } } },
      prepare: async (root) => {
        for (const [file, source] of Object.entries(STYLE_FILES)) await Bun.write(join(root, file), source)
      },
    })
  }, 180_000)
  afterAll(() => fixture?.close())

  test('each integrity is sha384- and the base64 digest of the file the server answers, and each tag carries crossorigin="anonymous"', async () => {
    const answer = await fixture.fetch("/css-about", { headers: { accept: "text/html" } })
    const html = await answer.text()
    const tags = [
      ...html.matchAll(/<script type="module"[^>]*><\/script>|<link rel="(?:modulepreload|stylesheet)"[^>]*>/g),
    ].map(([tag]) => tag)
    const rels = tags.map((tag) => attributesOf(tag).rel ?? "script")
    expect(rels.filter((rel) => rel === "script")).toHaveLength(1)
    expect(rels).toContain("modulepreload")
    expect(rels.filter((rel) => rel === "stylesheet").length).toBeGreaterThanOrEqual(2)
    for (const tag of tags) {
      const attributes = attributesOf(tag)
      const url = attributes.src ?? attributes.href!
      expect({ tag, integrity: attributes.integrity, crossorigin: attributes.crossorigin }).toEqual({
        tag,
        integrity: digest("sha384", await served(url)),
        crossorigin: "anonymous",
      })
    }

    const map = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)![1]!) as {
      imports: Record<string, string>
      integrity: Record<string, string>
    }
    const manifest = JSON.parse(await readFile(join(fixture.root, ".output/server/manifest.json"), "utf8")) as Manifest
    const page = await (await fixture.fetch("/page-script", { headers: { accept: "text/html" } })).text()
    const pageScripts = [...page.matchAll(/<(?:script|link)\b[^>]*\bdata-hamur-script\b[^>]*>/g)].map(([tag]) =>
      attributesOf(tag),
    )
    expect(pageScripts).toHaveLength(1)
    const pageScript = pageScripts[0]!
    const pageScriptUrl = pageScript.src ?? pageScript.href!
    expect(pageScriptUrl).toMatch(/^\/_hamur\/copy-[0-9a-f]{16}\.js$/)
    expect(pageScript).toMatchObject({
      integrity: digest("sha384", await served(pageScriptUrl)),
      crossorigin: "anonymous",
    })
    expect(Object.keys(map.integrity)).not.toContain(pageScriptUrl)
    expect(Object.keys(manifest.integrity!)).not.toContain(pageScriptUrl)
    const files = (await readdir(join(fixture.root, ".output/public/_hamur"))).filter(
      (file) => file.endsWith(".js") && `/_hamur/${file}` !== pageScriptUrl,
    )
    expect(files.length).toBeGreaterThan(Object.keys(map.imports).length)
    for (const file of files) expect(Object.keys(map.integrity)).toContain(`/_hamur/${file}`)
    expect(Object.keys(map.integrity).sort()).toEqual(Object.keys(manifest.integrity!).sort())
    for (const [url, integrity] of Object.entries(map.integrity))
      expect({ url, integrity }).toEqual({ url, integrity: digest("sha384", await served(url)) })

    for (const [url, integrity] of Object.entries(manifest.integrity!)) {
      expect({ url, integrity }).toEqual({
        url,
        integrity: digest("sha384", await readFile(join(fixture.root, ".output/public", url))),
      })
    }
  })

  test("the hash policy lists the entry's and every modulepreload's digest with 'strict-dynamic'", async () => {
    const answer = await fixture.fetch("/css-about", { headers: { accept: "text/html" } })
    const policy = answer.headers.get("content-security-policy")!
    const html = await answer.text()
    const scriptSrc = policy
      .split("; ")
      .find((directive) => directive.startsWith("script-src "))!
      .split(" ")
    expect(scriptSrc).toContain("'strict-dynamic'")
    const entry = attributesOf(html.match(/<script type="module"[^>]*>/)![0])
    expect(scriptSrc).toContain(`'${entry.integrity}'`)
    for (const [tag] of html.matchAll(/<link rel="modulepreload"[^>]*>/g))
      expect(scriptSrc).toContain(`'${attributesOf(tag).integrity}'`)
    for (const [tag] of html.matchAll(/<link rel="stylesheet"[^>]*>/g))
      expect(scriptSrc).not.toContain(`'${attributesOf(tag).integrity}'`)
  })
})

describe("app.crossOrigin without build.sri", () => {
  let fixture: Fixture

  beforeAll(async () => {
    fixture = await buildFixture("conformance-react", { config: { app: { crossOrigin: "use-credentials" } } })
  }, 180_000)
  afterAll(() => fixture?.close())

  test("every Hamur script and link tag carries crossorigin and none carries integrity", async () => {
    const html = await fixture.html("/about")
    const tags = [
      ...html.matchAll(/<script type="module"[^>]*><\/script>|<link rel="(?:modulepreload|stylesheet)"[^>]*>/g),
    ].map(([tag]) => tag)
    expect(tags.length).toBeGreaterThan(1)
    for (const tag of tags) expect({ tag, ...attributesOf(tag) }).toMatchObject({ tag, crossorigin: "use-credentials" })
    for (const tag of tags) expect(tag).not.toContain("integrity=")
    expect(html).not.toContain('"integrity":')
  })
})
