import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { writePublicAssets } from "../presets/public-assets.ts"
import { servePublic, type StaticFile } from "../shared/static.ts"
import { staticReader } from "./static-reader.ts"

type Reader = { assetsPath: string; read(path: string): Promise<StaticFile | undefined> }

let root: string
let counter = 0

/** The file reader the bun and node servers are built with, run over `<root>/public` and the table the build wrote. */
async function reader(target: "bun" | "node", withTable = true): Promise<Reader> {
  const dir = join(root, `server${++counter}`)
  await mkdir(dir, { recursive: true })
  if (withTable) await writePublicAssets(join(root, "public"), join(dir, "public-assets.json"))
  const source = staticReader({ options: { app: { buildAssetsDir: "/_hamur/" } } } as never, target)
  await Bun.write(join(dir, "reader.mjs"), `${source}\nexport { files };\n`)
  return (await import(join(dir, "reader.mjs"))).files
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-reader-"))
})
afterAll(() => rm(root, { recursive: true, force: true }))

describe.each(["bun", "node"] as const)("the %s file reader serves only names the asset table lists", (target) => {
  let files: Reader
  let folds = false

  beforeAll(async () => {
    await rm(join(root, "public"), { recursive: true, force: true })
    await mkdir(join(root, "public/admin"), { recursive: true })
    await writeFile(join(root, "public/admin/secret.txt"), "secret file")
    await writeFile(join(root, "public/admin/index.html"), "<p>admin</p>")
    await writeFile(join(root, "public/open.txt"), "open file")
    await writeFile(join(root, "public/open.txt.br"), "br bytes")
    files = await reader(target)
    folds = existsSync(join(root, "public/ADMIN/secret.txt"))
    const alias = async (target: string, name: string) => {
      if (!existsSync(join(root, "public", name))) await symlink(target, join(root, "public", name))
    }
    for (const name of ["ADMIN", "Admin", "ADMINI~1", "admın", "ADMİN"]) await alias("admin", name)
    await alias("admin/secret.txt", "SECRET.TXT")
    await writeFile(join(root, "public/late.txt"), "added after the build")
  })

  test("the aliases resolve on the disk: a case-folding disk finds the upper-case names itself, any other gets symlinks", () => {
    for (const name of ["ADMIN/secret.txt", "ADMINI~1/secret.txt", "admın/secret.txt", "SECRET.TXT"])
      expect([name, existsSync(join(root, "public", name))]).toEqual([name, true])
    expect(existsSync(join(root, "public/OPEN.TXT"))).toBe(folds)
  })

  test("a listed name is served", async () => {
    for (const path of ["admin/secret.txt", "admin/index.html", "open.txt"])
      expect([path, await files.read(path).then((file) => file?.size)]).toEqual([path, expect.any(Number)])
  })

  test("a name the disk resolves but the table does not list is not served: case folds, short names, a dotless i", async () => {
    for (const path of [
      "ADMIN/secret.txt",
      "Admin/secret.txt",
      "ADMINI~1/secret.txt",
      "admın/secret.txt",
      "ADMİN/index.html",
      "SECRET.TXT",
      "admin/SECRET.txt",
      "OPEN.TXT",
    ]) {
      expect([path, await files.read(path)]).toEqual([path, undefined])
    }
  })

  test("through servePublic the aliases answer nothing and the listed file answers", async () => {
    const ask = (path: string) => servePublic(new Request(`http://localhost${path}`), { ...files, baseURL: "/" })
    for (const path of ["/ADMIN/secret.txt", "/ADMINI~1/secret.txt", "/admın/", "/ADMIN/"])
      expect([path, await ask(path)]).toEqual([path, undefined])
    expect(await (await ask("/admin/secret.txt"))!.text()).toBe("secret file")
    expect(await (await ask("/admin/"))!.text()).toBe("<p>admin</p>")
  })

  test("a precompressed variant is served for a listed file and for nothing else", async () => {
    expect((await files.read("open.txt.br"))?.size).toBe(8)
    expect(await files.read("open.txt.gz")).toBeUndefined()
    expect(await files.read("constructor")).toBeUndefined()
    expect(await files.read("__proto__")).toBeUndefined()
  })

  test("a file added after the build is not served: the table is the list of files", async () => {
    expect(await files.read("late.txt")).toBeUndefined()
  })

  test("without a table only the prerender server reads files", async () => {
    const bare = await reader(target, false)
    expect(await bare.read("open.txt")).toBeUndefined()
  })
})
