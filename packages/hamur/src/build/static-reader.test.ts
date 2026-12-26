import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { writePublicAssets } from "../presets/public-assets.ts"
import { servePublic, type StaticFile } from "../shared/static.ts"
import { guardedReader, staticReader } from "./static-reader.ts"

type Reader = {
  assetsPath: string
  table?: Record<string, { encodings?: string[] }>
  read(path: string): Promise<StaticFile | undefined>
}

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

  test("the reader hands on the table the server finds its files in", () => {
    expect(Object.keys(files.table!).toSorted()).toEqual(["admin/index.html", "admin/secret.txt", "open.txt"])
    expect(files.table!["open.txt"]!.encodings).toEqual(["br"])
  })

  test("a file added after the build is not served: the table is the list of files", async () => {
    expect(await files.read("late.txt")).toBeUndefined()
  })

  test("a listed file replaced on disk serves the new bytes even at the same size, then sees a new size and removal", async () => {
    const path = join(root, "public/open.txt")
    const ask = () => servePublic(new Request("http://localhost/open.txt"), files)
    try {
      const first = (await ask())!
      expect(await first.text()).toBe("open file")
      await writeFile(path, "next file")
      const same = (await ask())!
      expect(await same.text()).toBe("next file")
      expect(same.headers.get("etag")).toBe(first.headers.get("etag"))
      await writeFile(path, "new")
      const changed = (await ask())!
      expect([changed.headers.get("content-length"), await changed.text()]).toEqual(["3", "new"])
      expect(changed.headers.get("etag")).not.toBe(first.headers.get("etag"))
      await rm(path)
      expect(await ask()).toBeUndefined()
    } finally {
      await writeFile(path, "open file")
    }
  })

  test("without a table only the prerender server reads files", async () => {
    const bare = await reader(target, false)
    expect(bare.table).toBeUndefined()
    expect(await bare.read("open.txt")).toBeUndefined()
  })
})

describe.each(["bun", "node", "browser"] as const)("the %s reader of guarded files", (target) => {
  let files: Reader
  const bytes = (text: string) => btoa(text)

  beforeAll(async () => {
    const dir = join(root, `guarded-${target}`)
    await mkdir(join(dir, "guarded/admin"), { recursive: true })
    await mkdir(join(dir, "guarded/_hamur"), { recursive: true })
    await writeFile(join(dir, "guarded/admin/secret.txt"), "secret file")
    await writeFile(join(dir, "guarded/admin/secret.txt.br"), "br bytes")
    await writeFile(join(dir, "guarded/admin/unlisted.txt"), "not in the table")
    await writeFile(join(dir, "guarded/_hamur/app.js"), "app")
    const entry = (text: string, extra: object = {}) => ({
      size: text.length,
      mtimeMs: 1,
      ...extra,
      ...(target === "browser" ? { body: bytes(text) } : {}),
    })
    const table = {
      "admin/secret.txt": entry("secret file", { etag: '"e1"', encodings: ["br"] }),
      "admin/secret.txt.br": entry("br bytes"),
      "_hamur/app.js": entry("app", { etag: '"e2"', encodings: [] }),
    }
    await writeFile(join(dir, "guarded-files.mjs"), `export default ${JSON.stringify(table)};\n`)
    const source = guardedReader({ options: { app: { buildAssetsDir: "/_hamur/" } } } as never, target)
    await Bun.write(join(dir, "reader.mjs"), `${source}\nexport { guardedFiles };\n`)
    files = (await import(join(dir, "reader.mjs"))).guardedFiles
  })

  test("a listed file answers with its table entry and its bytes, without the base64 body", async () => {
    const file = await files.read("admin/secret.txt")
    expect(file).toMatchObject({ size: 11, mtimeMs: 1, etag: '"e1"', encodings: ["br"] })
    expect(Object.keys(files.table!)).toEqual(["admin/secret.txt", "admin/secret.txt.br", "_hamur/app.js"])
    expect(file).not.toHaveProperty("body")
    expect(await new Response(await file!.open()).text()).toBe("secret file")
    expect(await new Response(await file!.open({ start: 0, end: 5 })).text()).toBe("secret")
    expect(await new Response(await (await files.read("admin/secret.txt.br"))!.open()).text()).toBe("br bytes")
  })

  test("a name the table does not list is not served, whatever the disk holds", async () => {
    for (const path of ["admin/unlisted.txt", "ADMIN/secret.txt", "admin/secret.TXT", "constructor", "__proto__", ""])
      expect([path, await files.read(path)]).toEqual([path, undefined])
  })

  test("through servePublic a guarded file answers private, immutable under the build assets", async () => {
    const ask = (path: string) =>
      servePublic(new Request(`http://localhost${path}`), { ...files, baseURL: "/", guarded: true })
    const secret = (await ask("/admin/secret.txt"))!
    expect([await secret.text(), secret.headers.get("cache-control")]).toEqual([
      "secret file",
      "private, max-age=0, must-revalidate",
    ])
    expect((await ask("/_hamur/app.js"))!.headers.get("cache-control")).toBe("private, max-age=31536000, immutable")
  })
})
