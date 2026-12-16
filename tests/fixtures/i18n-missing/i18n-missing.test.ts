import { expect, test } from "bun:test"
import { join } from "node:path"
import { buildFixture } from "../../utils/app.ts"
import i18n from "../../../packages/i18n/src/index.ts"

const built = async <T>(
  missingPage: "404" | "redirect" | "rewrite",
  check: (read: (file: string) => Promise<string | undefined>) => Promise<T>,
): Promise<T> => {
  const fixture = await buildFixture("i18n-missing", { config: { use: [i18n({ missingPage })] } })
  try {
    return await check(async (file) => {
      const handle = Bun.file(join(fixture.root, ".output/public", file))
      return (await handle.exists()) ? handle.text() : undefined
    })
  } finally {
    await fixture.close()
  }
}

test('"404" writes nothing at /fr/blog', async () => {
  await built("404", async (read) => {
    expect(await read("fr/blog/index.html")).toBeUndefined()
    expect(await read("blog/index.html")).toContain("<h1>Blog</h1>")
    expect(await read("fr/index.html")).toContain("<h1>Home</h1>")
    expect(await read("404.html")).toBeDefined()
  })
}, 60_000)

test('"redirect" writes a redirect page to /blog', async () => {
  await built("redirect", async (read) => {
    const page = await read("fr/blog/index.html")
    expect(page).toContain('http-equiv="refresh" content="0; url=/blog"')
    expect(page).not.toContain("<h1>Blog</h1>")
  })
}, 60_000)

test('"rewrite" writes the English page at /fr/blog with the canonical of /blog', async () => {
  await built("rewrite", async (read) => {
    const page = (await read("fr/blog/index.html"))!
    expect(page).toContain("<h1>Blog</h1>")
    expect(page).toContain('<html lang="en"')
    expect(page).toContain('rel="canonical" href="https://example.com/blog"')
  })
}, 60_000)

test("/blog lists no French alternate", async () => {
  await built("404", async (read) => {
    const page = (await read("blog/index.html"))!
    expect(page).not.toContain('hreflang="fr-FR"')
    expect(page).toContain('hreflang="x-default" href="https://example.com/blog"')
  })
}, 60_000)
