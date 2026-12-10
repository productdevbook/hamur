import { afterAll, describe, expect, test } from "bun:test"
import { cp, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import type { Manifest } from "../packages/hamur/src/build/context.ts"
import { linkPackages } from "./utils/app.ts"

const FIXTURES = join(import.meta.dir, "fixtures")
const LIBRARIES = ["react", "preact", "solid", "vue", "svelte", "html"]
const HASHED_IMPORT = /(?:\bfrom|\bimport)\s*\(?\s*["'`][^"'`]*\/_hamur\/[0-9a-f]{16}\.js/

interface Snapshot {
  files: Map<string, string>
  manifest: Manifest
}

async function buildOnce(root: string, minChunkSize = 0): Promise<Snapshot> {
  const hamur = await createContext({ rootDir: root, dev: false, overrides: { build: { minChunkSize } } })
  await build(hamur)
  await hamur.hooks.callHook("close")
  const dir = join(root, ".output/public/_hamur")
  const files = new Map<string, string>()
  for (const file of (await readdir(dir)).sort()) files.set(file, await readFile(join(dir, file), "utf8"))
  return { files, manifest: JSON.parse(await readFile(join(root, ".output/server/manifest.json"), "utf8")) as Manifest }
}

const js = (snapshot: Snapshot) => [...snapshot.files.keys()].filter((file) => file.endsWith(".js"))
const others = (snapshot: Snapshot) => [...snapshot.files.keys()].filter((file) => !/\.js(\.map)?$/.test(file))

describe.each([0, 16384])(
  "one page edit renames one client chunk and the chunk graph's file (minChunkSize %d)",
  (minChunkSize) => {
    const roots: string[] = []
    afterAll(async () => {
      for (const root of roots) await rm(root, { recursive: true, force: true })
    })

    for (const library of LIBRARIES) {
      test(
        library,
        async () => {
          const root = await mkdtemp(join(tmpdir(), `hamur-stable-${library}-`))
          roots.push(root)
          await cp(join(FIXTURES, `conformance-${library}`), root, {
            recursive: true,
            filter: (source) => !/(^|\/)(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
          })
          await linkPackages(root)

          const first = await buildOnce(root, minChunkSize)
          const again = await buildOnce(root, minChunkSize)
          expect([...again.files.entries()]).toEqual([...first.files.entries()])

          for (const file of js(first))
            expect({ file, hashed: HASHED_IMPORT.test(first.files.get(file)!) }).toEqual({ file, hashed: false })

          const page = join(root, "app/pages/about.md")
          const source = await readFile(page, "utf8")
          expect(source).toContain("# About\n")
          await writeFile(page, source.replace("# About\n", "# About changed\n"))
          const edited = await buildOnce(root, minChunkSize)

          const gone = js(first).filter((file) => !edited.files.has(file))
          const added = js(edited).filter((file) => !first.files.has(file))
          const oldAbout = first.manifest.routes.about!.js.at(-1)!
          const newAbout = edited.manifest.routes.about!.js.at(-1)!
          const oldGraph = first.manifest.importMap!["#hamur-chunk/graph"]!
          const newGraph = edited.manifest.importMap!["#hamur-chunk/graph"]!
          const name = (url: string) => url.split("/").at(-1)!
          expect(gone.sort()).toEqual([name(oldAbout), name(oldGraph)].sort())
          expect(added.sort()).toEqual([name(newAbout), name(newGraph)].sort())
          expect(others(edited)).toEqual(others(first))
          expect(
            JSON.parse(JSON.stringify(first.manifest).replaceAll(oldAbout, newAbout).replaceAll(oldGraph, newGraph)),
          ).toEqual(edited.manifest)
          const stem = (url: string) => name(url).slice(0, -".js".length)
          expect(edited.files.get(name(newGraph))).toContain(stem(newAbout))
          expect(first.files.get(name(oldGraph))).toContain(stem(oldAbout))
        },
        180_000,
      )
    }
  },
)
