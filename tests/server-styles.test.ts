import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "./utils/app.ts"

process.env.HAMUR_KEY ??= Buffer.from(new Uint8Array(32).fill(9)).toString("base64url")

async function filesHolding(dir: string, text: string): Promise<string[]> {
  const found: string[] = []
  for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name)
    if ((await readFile(path, "utf8")).includes(text)) found.push(path)
  }
  return found
}

describe("the stylesheets of server-only components and server islands", () => {
  let app: Fixture
  const sheet = async (url: string) =>
    (await Bun.file(join(app.root, ".output/public", url)).text()).replace(/\s+/g, "")

  beforeAll(async () => {
    app = await buildFixture("server-styles-react")
  }, 120_000)
  afterAll(() => app?.close())

  test("a server-only component's endpoint answers its stylesheet file, which holds its rules", async () => {
    const answer = (await (await app.fetch("/_hamur/components/Note")).json()) as { html: string; css: string[] }
    expect(answer.html).toContain("HAMUR_NOTE_MARKER")
    expect(answer.css).toHaveLength(1)
    const text = await sheet(answer.css[0]!)
    expect(text).toContain("padding-top:11px")
    expect(text).toContain("letter-spacing:3px")
  })

  test("a server island's endpoint answers its stylesheet file, which holds its rules", async () => {
    const answer = (await (await app.fetch("/_hamur/islands/Cart")).json()) as { html: string; css: string[] }
    expect(answer.html).toContain("HAMUR_CART_MARKER")
    expect(answer.css).toHaveLength(1)
    const text = await sheet(answer.css[0]!)
    expect(text).toContain("padding-top:13px")
    expect(text).toContain("letter-spacing:4px")
  })

  test("the page that renders the component links its rules, and no page links the island's", async () => {
    const html = await app.html("/")
    const links = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((match) => match[1]!)
    const linked = (await Promise.all(links.map(sheet))).join("\n")
    expect(linked).toContain("padding-top:11px")
    expect(linked).not.toContain("padding-top:13px")
    const island = ((await (await app.fetch("/_hamur/islands/Cart")).json()) as { css: string[] }).css[0]!
    expect(links).not.toContain(island)
    expect(new Set(links).size).toBe(links.length)
  })

  test("a page without the component links none of its rules", async () => {
    const links = [...(await app.html("/plain")).matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(
      (match) => match[1]!,
    )
    expect((await Promise.all(links.map(sheet))).join("\n")).not.toContain("padding-top:11px")
  })

  test("no client file holds the code of the component or of the island, and no script ships for the stylesheets", async () => {
    const client = join(app.root, ".output/public")
    expect(await filesHolding(client, "HAMUR_NOTE_MARKER")).toEqual([])
    expect(await filesHolding(client, "HAMUR_CART_MARKER")).toEqual([])
    const names = await readdir(client, { recursive: true })
    expect(names.filter((name) => /(?:component|island)-(?:Note|Cart)-\w+\.js/.test(name))).toEqual([])
  })
})
