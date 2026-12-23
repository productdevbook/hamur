import { afterAll, expect, test } from "bun:test"
import { cp, mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createApp, linkPackages } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { parse } from "../shared/serialize.ts"
import { ruleFiles } from "./rule-files.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const roots: string[] = []
afterAll(async () => {
  for (const root of roots) await rm(root, { recursive: true, force: true })
})

test("a prerendered island page's payload names the build's URL of each chunk its islands load", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-static-islands-"))
  roots.push(root)
  await cp(join(import.meta.dir, "../../../../tests/fixtures/islands-only"), root, {
    recursive: true,
    filter: (source) => !/(^|\/)(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  await Bun.write(join(root, "app/pages/index.tsx"), `export default function Home() {\n  return <h1>Home</h1>\n}\n`)
  const hamur = await createContext({ rootDir: root, dev: false, overrides: { preset: "static" } })
  await build(hamur)
  await hamur.hooks.callHook("close")
  const html = await readFile(join(root, ".output/public/visible/index.html"), "utf8")
  const text = html.match(/<script type="application\/json" id="__hamur_payload"[^>]*>(.*?)<\/script>/s)![1]!
  const { chunks: islandChunks } = parse(text) as { chunks: Record<string, string> }
  expect(Object.keys(islandChunks).sort()).toEqual(
    [
      ...["vue", "svelte", "solid", "html"].flatMap((library) => [
        `#hamur-chunk/islands/${library}/Shown`,
        `#hamur-chunk/island-libraries/${library}`,
      ]),
      "#hamur-chunk/island-directives/visible",
      "#hamur-chunk/chunk-graph",
      "#hamur-chunk/island-app",
      "#hamur-chunk/island-waiting",
      "#hamur-chunk/swap",
    ].sort(),
  )
  for (const [specifier, url] of Object.entries(islandChunks)) {
    expect(url, specifier).toBe(hamur.chunkURLs![specifier]!)
    expect(await Bun.file(join(root, ".output/public", url)).exists(), url).toBe(true)
  }
}, 240_000)

test("_redirects names a target outside ASCII percent-encoded", async () => {
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home"` },
    `import { defineConfig } from ${DEFINE_CONFIG}
export default defineConfig(() => ({
  framework: "fake",
  preset: "static",
  routeRules: { "/old": { redirect: "/日本" }, "/blog/**": { redirect: "/ürün/**" } },
}))`,
  )
  try {
    const hamur = await createContext({ rootDir: app.root })
    expect(ruleFiles(hamur).redirects.split("\n")).toEqual(
      expect.arrayContaining(["/old /%E6%97%A5%E6%9C%AC 307", "/blog/* /%C3%BCr%C3%BCn/:splat 307"]),
    )
    await hamur.hooks.callHook("close")
  } finally {
    await app.cleanup()
  }
})
