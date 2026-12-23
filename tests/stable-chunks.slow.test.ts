import { afterAll, describe, expect, test } from "bun:test"
import { cp, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, relative } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import type { Manifest } from "../packages/hamur/src/build/context.ts"
import { islandChunkEntries } from "../packages/hamur/src/build/islands.ts"
import { linkPackages } from "./utils/app.ts"

const FIXTURES = join(import.meta.dir, "fixtures")
const LIBRARIES = ["react", "preact", "solid", "vue", "svelte", "html"]
const HASHED_IMPORT = /(?:\bfrom|\bimport)\s*\(?\s*["'`][^"'`]*\/_hamur\/[0-9a-f]{16}\.js/
const ISLAND_SPECIFIER =
  /^#hamur-chunk\/(islands\/|island-directives\/|island-libraries\/|islands-runtime$|island-app$|island-plugins$|island-waiting$|chunk-graph$|replay-taps$|swap$)/

interface Snapshot {
  files: Map<string, string>
  manifest: Manifest
  chunkURLs: Record<string, string>
  islandKeys: string[]
}

async function buildOnce(root: string, minChunkSize = 0): Promise<Snapshot> {
  const hamur = await createContext({ rootDir: root, dev: false, overrides: { build: { minChunkSize } } })
  await build(hamur)
  await hamur.hooks.callHook("close")
  const islandKeys = islandChunkEntries(hamur).map(({ key }) => key)
  const dir = join(root, ".output/public/_hamur")
  const files = new Map<string, string>()
  const entries = await readdir(dir, { recursive: true, withFileTypes: true })
  // A recursive readdir lists a subfolder's files at a place that varies from call to call.
  for (const path of entries
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .sort())
    files.set(relative(dir, path).replaceAll("\\", "/"), await readFile(path, "utf8"))
  return {
    files,
    manifest: JSON.parse(await readFile(join(root, ".output/server/manifest.json"), "utf8")) as Manifest,
    chunkURLs: hamur.chunkURLs!,
    islandKeys,
  }
}

const js = (snapshot: Snapshot) => [...snapshot.files.keys()].filter((file) => /\.(?:js|json)$/.test(file))
/** The files of the chunk graph at `url`: one, or every part in the folder of its `entry.json`. */
const graphFiles = (snapshot: Snapshot, url: string) => {
  const file = url.slice("/_hamur/".length)
  if (!file.endsWith("/entry.json")) return [file]
  return js(snapshot).filter((name) => name.startsWith(file.slice(0, -"entry.json".length)))
}
const others = (snapshot: Snapshot) =>
  [...snapshot.files.keys()].filter((file) => !/\.(?:js(?:\.map)?|json)$/.test(file))

describe.each([0, 16384])(
  "one page edit renames one client chunk and the chunk graph's file or folder (minChunkSize %d)",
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
            filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
          })
          await linkPackages(root)

          const first = await buildOnce(root, minChunkSize)
          const again = await buildOnce(root, minChunkSize)
          expect([...again.files.entries()]).toEqual([...first.files.entries()])

          for (const file of js(first))
            expect({ file, hashed: HASHED_IMPORT.test(first.files.get(file)!) }).toEqual({ file, hashed: false })

          expect(first.islandKeys).toContain("swap")
          expect(
            Object.keys(first.manifest.importMap!).filter((specifier) => ISLAND_SPECIFIER.test(specifier)),
          ).toEqual([])
          for (const key of first.islandKeys) {
            const specifier = `#hamur-chunk/${key}`
            expect(ISLAND_SPECIFIER.test(specifier), key).toBe(true)
            expect(first.manifest.islands!.chunks[key]!.js[0], key).toBe(first.chunkURLs[specifier]!)
          }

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
          const name = (url: string) => url.slice("/_hamur/".length)
          expect(gone.sort()).toEqual([name(oldAbout), ...graphFiles(first, oldGraph)].sort())
          expect(added.sort()).toEqual([name(newAbout), ...graphFiles(edited, newGraph)].sort())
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
