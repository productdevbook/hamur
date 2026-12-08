import { afterAll, expect, test } from "bun:test"
import { cp, mkdtemp, readdir, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { mdxModule } from "../packages/hamur/src/build/mdx.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { buildFixture, linkPackages } from "./utils/app.ts"

const CHILDREN = "HAMUR_DEVONLY_MDX_MARKER"
const SAMPLE = "HAMUR_DEVONLY_SAMPLE_MARKER"
const roots: string[] = []
afterAll(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))))

async function holding(dir: string, text: string): Promise<string[]> {
  const found: string[] = []
  for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name)
    if ((await readFile(path, "utf8")).includes(text)) found.push(path)
  }
  return found
}

for (const framework of ["react", "preact", "vue", "solid"]) {
  const fixture = `mdx-dev-only-${framework}`

  test(`${framework}: a production build of an MDX page leaves the children of DevOnly out of the server HTML and the bundles, and a code sample keeps them`, async () => {
    const app = await buildFixture(fixture)
    try {
      const html = await app.html("/")
      expect(html).toContain("<h1")
      expect(html).not.toContain(CHILDREN)
      expect(html).toContain(SAMPLE)
      expect(await holding(join(app.root, ".output/public"), CHILDREN)).toEqual([])
      expect(await holding(join(app.root, ".output/server"), CHILDREN)).toEqual([])
    } finally {
      await app.close()
    }
  }, 120_000)

  test(`${framework}: the dev compile of the same page keeps them`, async () => {
    const root = await mkdtemp(join(tmpdir(), `hamur-${fixture}-`))
    roots.push(root)
    await cp(join(import.meta.dir, "fixtures", fixture), root, { recursive: true })
    await linkPackages(root)
    const file = join(root, "app/pages/index.mdx")
    const source = await readFile(file, "utf8")
    const dev = await mdxModule(await createContext({ rootDir: root, dev: true }), file, source, true)
    const production = await mdxModule(await createContext({ rootDir: root }), file, source, false)
    expect(dev).toContain(CHILDREN)
    expect(production).not.toContain(CHILDREN)
    expect(production).toContain(SAMPLE)
  }, 120_000)
}
