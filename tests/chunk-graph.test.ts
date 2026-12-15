import { afterAll, expect, test } from "bun:test"
import { cp, mkdtemp, readdir, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import type { Manifest } from "../packages/hamur/src/build/context.ts"
import { islandChunkEntries } from "../packages/hamur/src/build/islands.ts"
import type { ChunkGraph } from "../packages/hamur/src/runtime/preload.ts"
import { linkPackages } from "./utils/app.ts"

const roots: string[] = []
afterAll(async () => {
  for (const root of roots) await rm(root, { recursive: true, force: true })
})

test("the production client of basic-react maps its chunk graph's own JSON file, which names every other chunk's file, with its integrity under build.sri, and no JS file holds any of it", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-chunk-graph-"))
  roots.push(root)
  await cp(join(import.meta.dir, "fixtures/basic-react"), root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  const hamur = await createContext({ rootDir: root, dev: false, overrides: { build: { sri: "sha384" } } })
  await build(hamur)
  await hamur.hooks.callHook("close")
  const manifest = JSON.parse(await readFile(join(root, ".output/server/manifest.json"), "utf8")) as Manifest
  const file = (url: string) => join(root, ".output/public", url)

  const url = manifest.importMap!["#hamur-chunk/graph"]!
  expect(url).toMatch(/^\/_hamur\/[0-9a-f]{16}\.json$/)
  const graph = JSON.parse(await readFile(file(url), "utf8")) as ChunkGraph
  const files = (await readdir(join(root, ".output/public/_hamur"))).filter((name) => name.endsWith(".js"))
  expect(graph.files.map((name) => `${name}.js`).toSorted()).toEqual(
    files.filter((name) => name !== manifest.entry.slice("/_hamur/".length)).toSorted(),
  )
  const mapped = Object.keys(manifest.importMap!)
    .filter((specifier) => /^#hamur-chunk\/(?!entry$|graph$)/.test(specifier))
    .map((specifier) => specifier.slice("#hamur-chunk/".length))
  for (const key of mapped) expect(graph.keys).toContain(key)
  expect(graph.keys.length).toBeGreaterThan(mapped.length)
  expect(graph.imports).toHaveLength(graph.keys.length)
  expect(graph.imports.flat().length).toBeGreaterThan(0)
  for (const [from, targets] of Object.entries(graph.dynamic)) {
    expect(graph.keys[Number(from)]).toBeDefined()
    for (const to of targets) expect(graph.keys[to]).toBeDefined()
  }

  const text = await readFile(file(url))
  expect(manifest.integrity![url]).toBe(`sha384-${new Bun.CryptoHasher("sha384").update(text).digest("base64")}`)

  const entry = await readFile(file(manifest.entry), "utf8")
  expect(entry).not.toContain("__HAMUR_CHUNK_GRAPH__")
  expect(entry).not.toContain("__HAMUR_DYNAMIC_IMPORTS__")
  for (const key of graph.keys) expect(entry).not.toContain(`"#hamur-chunk/${key}":[`)
  for (const name of files) {
    const code = await readFile(join(root, ".output/public/_hamur", name), "utf8")
    expect(code, name).not.toContain('"imports":[[')
    expect(code, name).not.toContain(url.slice("/_hamur/".length))
  }

  const keyed = manifest.chunks!.keys.flatMap((key, at) => (key ? [[key, manifest.chunks!.urls[at]!] as const] : []))
  expect(manifest.chunks!.keys).toHaveLength(manifest.chunks!.urls.length)
  expect(keyed.length).toBeGreaterThan(0)
  for (const [key, chunkURL] of keyed) expect(`/_hamur/${graph.files[graph.keys.indexOf(key)]}.js`, key).toBe(chunkURL)
}, 180_000)

test("the import map of islands-only names no island chunk, directive, library entry, islands-runtime or swap, and the chunk graph's files name each", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-chunk-graph-islands-"))
  roots.push(root)
  await cp(join(import.meta.dir, "fixtures/islands-only"), root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  const hamur = await createContext({ rootDir: root, dev: false })
  await build(hamur)
  await hamur.hooks.callHook("close")
  const manifest = JSON.parse(await readFile(join(root, ".output/server/manifest.json"), "utf8")) as Manifest
  const url = manifest.importMap!["#hamur-chunk/graph"]!
  const graph = JSON.parse(await readFile(join(root, ".output/public", url), "utf8")) as ChunkGraph

  const keys = islandChunkEntries(hamur).map(({ key }) => key)
  expect(keys).toContain("islands-runtime")
  expect(keys).toContain("swap")
  expect(keys.some((key) => key.startsWith("island-directives/"))).toBe(true)
  expect(keys.some((key) => key.startsWith("island-libraries/"))).toBe(true)
  expect(
    Object.keys(manifest.importMap!).filter((specifier) =>
      /^#hamur-chunk\/(islands\/|island-directives\/|island-libraries\/|islands-runtime$|swap$)/.test(specifier),
    ),
  ).toEqual([])
  for (const key of keys) {
    const at = graph.keys.indexOf(key)
    expect(at, key).toBeGreaterThanOrEqual(0)
    expect(`/_hamur/${graph.files[at]}.js`, key).toBe(manifest.islands!.chunks[key]!.js[0]!)
  }
}, 180_000)
