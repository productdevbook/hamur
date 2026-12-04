import { readFile } from "node:fs/promises"
import { join } from "node:path"

const [dir, mode, count, maps] = process.argv.slice(2) as [string, "client" | "ssr", string, "maps" | undefined]
const plugins: Bun.BunPlugin[] = Array.from({ length: Number(count) }, (_, i) => ({
  name: `noop-${i}`,
  setup(build) {
    build.onLoad({ filter: /\.tsx$/, namespace: "file" }, async ({ path }) => {
      await readFile(path, "utf8")
      return undefined
    })
  },
}))
const define = { "process.env.NODE_ENV": '"production"' }

const client = await Bun.build({
  entrypoints: [join(dir, "src/main.tsx")],
  outdir: join(dir, maps ? "floor-dist-maps" : "floor-dist"),
  target: "browser",
  format: "esm",
  splitting: true,
  minify: true,
  sourcemap: maps ? "external" : "none",
  plugins,
  define,
})
if (!client.success) throw new AggregateError(client.logs, "client build failed")
if (mode === "ssr") {
  const server = await Bun.build({
    entrypoints: [join(dir, "src/entry-server.tsx")],
    outdir: join(dir, "floor-dist-server"),
    target: "bun",
    format: "esm",
    plugins,
    define,
  })
  if (!server.success) throw new AggregateError(server.logs, "server build failed")
}
