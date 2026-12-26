import { afterEach, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { join } from "node:path"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createDevAssets } from "../packages/hamur/src/dev/assets.ts"
import { writeDevBunfig } from "../packages/hamur/src/dev/bunfig.ts"
import { createPublicPatches, EDIT_FAILED, type PublicPatches } from "../packages/hamur/src/dev/public-patches.ts"
import { createSsrWorkers, type DevSocket, type DevSocketData } from "../packages/hamur/src/dev/ssr.ts"
import { createApp } from "./utils/app.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))
const cleanup: Array<() => unknown> = []
afterEach(async () => {
  for (const step of cleanup.splice(0).reverse()) await step()
})

/** The generations of an app whose server starts once the test's gate lets its `mode` pass: `held` waits for `open()`. */
async function start() {
  const opened = Promise.withResolvers<void>()
  const arrived = Array.from({ length: 3 }, () => Promise.withResolvers<string>())
  let count = 0
  const gate = Bun.serve({
    port: 0,
    idleTimeout: 60,
    async fetch(request) {
      const mode = new URL(request.url).pathname.slice(1)
      arrived[count++]?.resolve(mode)
      if (mode === "held") await opened.promise
      return new Response("go")
    },
  })
  cleanup.push(() => gate.stop(true))
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "page";`,
      "server/text.ts": `export const text = "first";`,
      "plugin gate": `import { definePlugin, useRuntimeConfig } from "hamur/server";
export default definePlugin(async () => {
  await fetch(${JSON.stringify(gate.url.href)} + useRuntimeConfig().public.mode);
});`,
      "/api/state": `import { useRuntimeConfig } from "hamur/server";
import { text } from "../text.ts";
export default () => ({ text, mode: useRuntimeConfig().public.mode });`,
      "server/crash.ts": `import { defineHandler } from "hamur/server";
export const crash = defineHandler({ route: "/crash", websocket: { message: () => process.exit(3) } });`,
      "server/index.ts": `export { crash } from "./crash.ts";\n`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}
export default defineConfig(() => ({ framework: "fake", runtimeConfig: { public: { mode: "open" } } }));`,
  )
  cleanup.push(app.cleanup)
  const hamur = await createContext({ rootDir: app.root, dev: true })
  const devDir = join(app.root, ".hamur/dev")
  await writeDevBunfig(app.root, devDir)
  const assets = createDevAssets(hamur)
  const patches: PublicPatches = createPublicPatches(
    () => ssr.rebuild(),
    () => ssr.servingPatchVersion(),
  )
  const ssr = createSsrWorkers(hamur, devDir, [assets.plugin], () => {}, undefined, assets.url, patches.snapshot)
  cleanup.push(ssr.close)
  expect(await ssr.rebuild()).toBe(true)
  const state = async () => (await ssr.fetch(new Request("http://localhost/api/state"), ""))!.json()
  return { app, ssr, patches, state, open: opened.resolve, started: (nth: number) => arrived[nth - 1]!.promise }
}

test("a retired server process that crashes closes its open sockets with 1012 and is removed", async () => {
  const { ssr, state } = await start()
  let data!: DevSocketData
  const upgraded = await ssr.fetch(
    new Request("http://localhost/crash", { headers: { upgrade: "websocket" } }),
    "",
    (given) => {
      data = given
      return true
    },
  )
  expect(upgraded).toBeUndefined()
  const closed = Promise.withResolvers<[code?: number, reason?: string]>()
  const socket: DevSocket = { data, send: () => {}, close: (...args) => closed.resolve(args) }
  ssr.websocket.open(socket)
  expect(await ssr.rebuild()).toBe(true)
  expect(data.generation.retired).toBe(true)
  expect(data.generation.exited).toBe(false)
  ssr.websocket.message(socket, "go")
  expect(await closed.promise).toEqual([1012, "Server restarting"])
  await data.generation.ended
  expect(existsSync(data.generation.outdir)).toBe(false)
  expect(await state()).toEqual({ text: "first", mode: "open" })
}, 60_000)

test("servers that get ready after their config edit was rolled back do not serve, and a save made meanwhile is kept", async () => {
  const { app, ssr, patches, state, open, started } = await start()
  expect(await state()).toEqual({ text: "first", mode: "open" })
  const edit = patches.edit(["mode"], "held")
  edit.catch(() => {})
  expect(await started(2)).toBe("held")
  await app.write("server/text.ts", `export const text = "second";`)
  const saved = ssr.rebuild()
  expect(await started(3)).toBe("held")
  await expect(edit).rejects.toThrow(EDIT_FAILED)
  expect(await state()).toEqual({ text: "first", mode: "open" })
  open()
  await saved
  const end = Date.now() + 20_000
  while (ssr.servingPatchVersion() === 0 && Date.now() < end) await Bun.sleep(20)
  expect(await state()).toEqual({ text: "second", mode: "open" })
}, 60_000)
