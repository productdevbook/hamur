import { afterEach, expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { basename, join } from "node:path"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { pluginName, pluginsFor, scanPlugins } from "./plugins.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function scan(files: string[]) {
  const dir = await mkdtemp(join(tmpdir(), "hamur-plugins-"))
  dirs.push(dir)
  for (const file of files) await writeFile(join(dir, file), "")
  return { dir, plugins: await scanPlugins({ pluginsDir: dir }) }
}

test("plugins are in file name order with their .server/.client side; other files are ignored", async () => {
  const { dir, plugins } = await scan([
    "b.ts",
    "track.client.ts",
    "auth.server.ts",
    "_skip.ts",
    "a.test.ts",
    "notes.md",
    "types.d.ts",
  ])
  expect(plugins).toEqual([
    { src: join(dir, "auth.server.ts"), mode: "server" },
    { src: join(dir, "b.ts") },
    { src: join(dir, "track.client.ts"), mode: "client" },
  ])
})

test("a number prefix in a plugin file name fails the scan and names the file to write", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-plugins-"))
  dirs.push(dir)
  for (const file of ["01.auth.ts", "02.analytics.client.ts"]) await writeFile(join(dir, file), "")
  await expect(scanPlugins({ pluginsDir: dir, rootDir: dir })).rejects.toThrow(
    `01.auth.ts: ${diagnostic("HAMUR_E1247", "a plugin is ordered by order or dependsOn in definePlugin, not by a number in its file name; rename it auth.ts")}`,
  )
})

test("a name that only starts with digits, or an ignored file, is not a prefix", async () => {
  const { plugins } = await scan(["3d.ts", "_01.draft.ts", "01.a.test.ts"])
  expect(plugins.map((plugin) => basename(plugin.src))).toEqual(["3d.ts"])
})

test("a missing directory has no plugins", async () => {
  expect(await scanPlugins({ pluginsDir: "/nonexistent/plugins" })).toEqual([])
})

test("pluginsFor keeps universal plugins and the target's own side", () => {
  const plugins = [
    { src: "/p/a.server.ts", mode: "server" as const },
    { src: "/p/b.ts" },
    { src: "/p/c.client.ts", mode: "client" as const },
    { src: "/p/d.ts", mode: "all" as const },
  ]
  expect(pluginsFor(plugins, "server").map((plugin) => plugin.src)).toEqual(["/p/a.server.ts", "/p/b.ts", "/p/d.ts"])
  expect(pluginsFor(plugins, "client").map((plugin) => plugin.src)).toEqual(["/p/b.ts", "/p/c.client.ts", "/p/d.ts"])
})

test("pluginName drops the directory, the side and the extension", () => {
  expect(pluginName("/app/plugins/analytics.client.ts")).toBe("analytics")
  expect(pluginName("/app/plugins/auth.ts")).toBe("auth")
  expect(pluginName("C:\\app\\plugins\\track.server.ts")).toBe("track")
})
