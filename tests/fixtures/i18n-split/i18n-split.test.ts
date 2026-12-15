import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test"
import { cp, mkdtemp, readdir, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createContext } from "../../../packages/hamur/src/build/context.ts"
import { buildFixture, linkPackages, type Fixture } from "../../utils/app.ts"
import { diagnostic } from "../../../packages/hamur/src/shared/diagnostics/index.ts"

let fixture: Fixture
beforeAll(async () => {
  fixture = await buildFixture("i18n-split")
})
afterAll(() => fixture.close())

const KEYS = Array.from({ length: 196 }, (_, index) => String(index + 1).padStart(3, "0"))
const SHARED = ["NAV_HOME", "NAV_ABOUT", "NOT_FOUND", "FAILED"]

const marker = (locale: string, name: string) => locale.toUpperCase() + "_MARK_" + name + "_"

/** The JS files the server HTML of `path` preloads or loads: what the client fetches for that page. */
async function loadedJs(path: string): Promise<Map<string, string>> {
  const html = await fixture.html(path)
  const urls = [...html.matchAll(/<(?:link|script)\b[^>]*\b(?:href|src)="([^"]+\.js)"/g)].map((found) => found[1]!)
  const files = new Map<string, string>()
  for (const url of urls)
    files.set(
      url,
      await readFile(join(fixture.root, ".output/public", new URL(url, "http://localhost").pathname), "utf8"),
    )
  return files
}

const joined = (files: Map<string, string>) => [...files.values()].join("\n")
const holding = (files: Map<string, string>, text: string) =>
  [...files].filter(([, source]) => source.includes(text)).map(([url]) => url)
const present = (text: string, locale: string) => KEYS.filter((key) => text.includes(marker(locale, key)))

describe("a page loads only the messages it reads", () => {
  test("the client JS of /fr holds the 3 messages of / and the shared ones, and no other key", async () => {
    const text = joined(await loadedJs("/fr"))
    expect(present(text, "fr")).toEqual(["001", "002", "003"])
    for (const name of SHARED) expect(text).toContain(marker("fr", name))
    expect(text).not.toContain("EN_MARK_")
  })

  test("/fr/a-propos loads its own chunk and the shared one", async () => {
    const files = await loadedJs("/fr/a-propos")
    const text = joined(files)
    expect(present(text, "fr")).toEqual(["004", "005"])
    for (const name of SHARED) expect(text).toContain(marker("fr", name))
    const about = holding(files, marker("fr", "004"))
    expect(about).toHaveLength(1)
    expect(holding(await loadedJs("/fr"), marker("fr", "004"))).toEqual([])
  })

  test("the _shared chunk holds the keys of app.tsx and error.tsx, and is loaded with every route", async () => {
    const home = await loadedJs("/fr")
    const [shared] = holding(home, marker("fr", "NAV_HOME"))
    expect(shared).toBeDefined()
    const source = home.get(shared!)!
    for (const name of SHARED) expect(source).toContain(marker("fr", name))
    expect(present(source, "fr")).toEqual([])
    expect(holding(await loadedJs("/fr/a-propos"), marker("fr", "NAV_HOME"))).toEqual([shared!])
    expect(holding(await loadedJs("/"), marker("en", "NAV_HOME"))).toHaveLength(1)
  })

  test("a route with a non-literal key ships the whole catalog of the locale", async () => {
    const text = joined(await loadedJs("/fr/dynamic"))
    expect(present(text, "fr")).toEqual(KEYS)
    expect(text).not.toContain("EN_MARK_")
  })

  test("server rendering keeps the whole catalog", async () => {
    const html = await fixture.html("/fr/a-propos")
    expect(html).toContain(marker("fr", "004"))
    expect(html).toContain(marker("fr", "NAV_ABOUT"))
    expect(await fixture.html("/fr/dynamic")).toContain(marker("fr", "007"))
  })

  test("the public JS holds each French message of a page only in the chunks of its route", async () => {
    const dir = join(fixture.root, ".output/public")
    const sources = new Map<string, string>()
    for (const name of await readdir(dir, { recursive: true }))
      if (name.endsWith(".js")) sources.set(name, await readFile(join(dir, name), "utf8"))
    expect(holding(sources, marker("fr", "001"))).toHaveLength(2)
    expect(holding(sources, marker("fr", "004"))).toHaveLength(2)
    expect(holding(sources, marker("fr", "100"))).toHaveLength(1)
  })
})

test("the build logs once per file and locale a dynamic message key", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-i18n-split-"))
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    await cp(join(import.meta.dir), root, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
    })
    await linkPackages(root)
    const hamur = await createContext({ rootDir: root })
    for (const template of hamur.templates) await hamur.vfs.source(`#hamur/${template.filename}`, "server")
    for (const template of hamur.templates) await hamur.vfs.source(`#hamur/${template.filename}`, "server")
    const lines = warn.mock.calls.map((call) => String(call[0])).filter((line) => line.includes("dynamic message key"))
    expect(lines.sort()).toEqual([
      "[hamur] " +
        diagnostic(
          {
            code: "HAMUR_W5831",
            message: "i18n: app/pages/dynamic.tsx uses a dynamic message key; its route ships the full en catalog",
          },
          {},
        ),
      "[hamur] " +
        diagnostic(
          {
            code: "HAMUR_W5831",
            message: "i18n: app/pages/dynamic.tsx uses a dynamic message key; its route ships the full fr catalog",
          },
          {},
        ),
    ])
  } finally {
    warn.mockRestore()
    await rm(root, { recursive: true, force: true })
  }
})
