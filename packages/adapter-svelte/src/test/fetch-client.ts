// Run by index.test.ts as `bun --conditions=browser`, so `svelte` resolves to its client runtime; prints JSON.
import { createAsyncData } from "hamur/adapter"
import { compileSvelte, compileSvelteModule } from "../plugin.ts"

Bun.plugin({
  name: "hamur-svelte-client-test",
  setup(build) {
    build.onLoad({ filter: /adapter-svelte[\\/]src[\\/].*\.svelte\.ts$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelteModule(path, await Bun.file(path).text(), "client"),
      loader: "js",
    }))
    build.onLoad({ filter: /adapter-svelte[\\/]src[\\/].*\.svelte$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelte(path, await Bun.file(path).text(), "client").code,
      loader: "js",
    }))
  },
})

const { flushSync } = await import("svelte")
const { root, queryState } = await import("./rekey-root.svelte.ts")
const { default: FetchQuery } = (await import("./FetchQuery.svelte")) as unknown as {
  default: (anchor: null, props: object) => unknown
}

const settle = async () => {
  for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve, 0))
  flushSync()
}

async function run(defaults: Record<string, unknown>): Promise<unknown[]> {
  const seen: unknown[] = []
  const client = Object.assign(
    async (_url: string, options: { query?: unknown }) => (seen.push({ ...(options.query as object) }), {}),
    { raw: () => {} },
  )
  const query = queryState(1)
  const dispose = root(() => {
    FetchQuery(null, {
      app: { asyncData: createAsyncData(), config: { public: {} } },
      query,
      defaults,
      client,
    })
  })
  await settle()
  query.page = 2
  flushSync()
  await settle()
  dispose()
  return seen
}

console.log(JSON.stringify({ plain: await run({ baseURL: "/api" }), merged: await run({ query: { fixed: "f" } }) }))
