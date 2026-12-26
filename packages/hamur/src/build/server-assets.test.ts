import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, truncate, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { buildFixture } from "../../../../tests/utils/app.ts"
import type { HamurContext } from "./context.ts"
import { INLINE_LIMIT, scanServerAssets, serverAssetMounts, serverAssetsWarning } from "./server-assets.ts"

const roots: string[] = []
afterEach(async () => {
  await Promise.all(roots.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function context(preset: string): Promise<HamurContext> {
  const root = await mkdtemp(join(tmpdir(), "hamur-server-assets-"))
  roots.push(root)
  const layer = join(root, "layer")
  for (const dir of [join(root, "server/assets"), join(layer, "server/assets")]) await mkdir(dir, { recursive: true })
  await writeFile(join(root, "server/assets/a.txt"), "app")
  await writeFile(join(layer, "server/assets/a.txt"), "layer")
  await writeFile(join(layer, "server/assets/b.txt"), "layer b")
  return {
    options: {
      preset,
      rootDir: root,
      srcDir: join(root, "app"),
      serverDir: join(root, "server"),
      layers: [{ rootDir: layer, srcDir: join(layer, "app"), serverDir: join(layer, "server") }],
    },
  } as unknown as HamurContext
}

test("the app's server/assets wins over a layer's by path; keys turn / into :", async () => {
  const hamur = await context("bun")
  const [server] = serverAssetMounts(hamur)
  expect(server!.mount).toBe("assets:server")
  const files = await scanServerAssets(server!)
  expect(files.map((file) => [file.key, file.size])).toEqual([
    ["a.txt", 3],
    ["b.txt", 7],
  ])
  expect(files[0]!.file).toBe(join(hamur.options.rootDir, "server/assets/a.txt"))
})

test("copied server assets retain literal URL characters in their names", async () => {
  const data = new Uint8Array(INLINE_LIMIT + 1).fill(42)
  const fixture = await buildFixture("server-assets", {
    preset: "node",
    async prepare(root) {
      await writeFile(join(root, "server/assets/Issue#2.pdf"), data)
      await writeFile(join(root, "server/assets/100%23.pdf"), data)
    },
  })
  try {
    for (const name of ["Issue#2.pdf", "100%23.pdf"]) {
      const response = await fixture.fetch(`/api/asset/server/${encodeURIComponent(name)}`)
      expect(response.status).toBe(200)
      expect(new Uint8Array(await response.arrayBuffer())).toEqual(data)
    }
  } finally {
    await fixture.close()
  }
}, 60_000)

test("a cloudflare build warns once past 32 MiB of server assets, naming the total", async () => {
  const hamur = await context("cloudflare")
  expect(await serverAssetsWarning(hamur)).toBeUndefined()
  const big = join(hamur.options.rootDir, "server/assets/big.bin")
  await writeFile(big, "")
  await truncate(big, Math.round(40.1 * 1024 * 1024))
  expect(await serverAssetsWarning(hamur)).toBe(
    "server assets add 40.1 MiB to the worker; Workers allow 64 MiB uncompressed",
  )
  expect(
    await serverAssetsWarning({ ...hamur, options: { ...hamur.options, preset: "bun" } } as HamurContext),
  ).toBeUndefined()
})
