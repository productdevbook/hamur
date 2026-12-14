import { expect, test } from "bun:test"
import { join } from "node:path"
import { render } from "svelte/server"
import { createAppContext, createHead, createState } from "hamur/adapter"
import { compileSvelte, compileSvelteModule } from "./plugin.ts"

Bun.plugin({
  name: "hamur-svelte-runtime-hook-test",
  setup(build) {
    build.onLoad({ filter: /adapter-svelte[\\/]src[\\/].*\.svelte\.ts$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelteModule(path, await Bun.file(path).text(), "server"),
      loader: "js",
    }))
    build.onLoad({ filter: /adapter-svelte[\\/]src[\\/].*\.svelte$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelte(path, await Bun.file(path).text(), "server").code,
      loader: "js",
    }))
  },
})

const { default: RuntimeHook } = await import("./test/RuntimeHook.svelte")

test("on the server onAppReady does nothing", async () => {
  const app = createAppContext({ state: createState(), config: { public: {} }, head: createHead() })
  let ran = 0
  await Promise.resolve(render(RuntimeHook as never, { props: { app, order: [], ready: () => void ran++ } as never }))
  await app.hooks.callHook("app:mounted", app)
  await new Promise((resolve) => setTimeout(resolve, 10))
  expect(ran).toBe(0)
})

test("a component's hooks stop with it, page:data comes before page:finish, onAppReady fires once after app:mounted and a throw is logged", async () => {
  const run = Bun.spawn(["bun", "--conditions=browser", join(import.meta.dir, "test/runtime-hook-client.ts")], {
    stdout: "pipe",
    stderr: "pipe",
  })
  const [out, err, code] = await Promise.all([
    new Response(run.stdout).text(),
    new Response(run.stderr).text(),
    run.exited,
  ])
  expect(err).toBe("")
  expect(code).toBe(0)
  const result = JSON.parse(out)
  expect(result.readyBefore).toBe(0)
  expect(result.ready).toBe(1)
  expect(result.whileMounted).toEqual(['data {"index":{"n":1}}', "finish"])
  expect(result.order).toEqual(result.whileMounted)
  expect(result.errors).toEqual(["boom"])
})
