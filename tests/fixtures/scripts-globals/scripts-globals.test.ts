import { afterAll, beforeAll, expect, test } from "bun:test"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("scripts-globals", { preset: "bun" })
}, 180_000)

afterAll(() => fixture.close())

const preloads = (html: string): string[] =>
  [...html.matchAll(/<link\b[^>]*\brel="preload"[^>]*\bhref="([^"]+)"[^>]*>/g)]
    .map((match) => match[1]!)
    .filter((href) => !href.startsWith("/_"))

test("each global loads on every page: a client global's preload link and a server global's tag are in the head of both pages, and useScripts() gives their status", async () => {
  for (const path of ["/", "/about"]) {
    const html = await fixture.html(path)
    expect(preloads(html)).toEqual(["/global.js"])
    expect(html.match(/<script\b[^>]*\bdata-hamur-script="\/chat\.js"[^>]*>/g)).toHaveLength(1)
    expect(html).toContain("support: awaitingLoad")
  }
  expect(await fixture.html("/")).toContain("chat: loading")
})

test("scripts.d.ts names each global for useScripts()", async () => {
  expect(await readFile(join(fixture.root, ".hamur/types/scripts.d.ts"), "utf8")).toContain(
    'interface HamurScripts {\n    "support": unknown;\n    "chat": unknown;\n  }',
  )
})
