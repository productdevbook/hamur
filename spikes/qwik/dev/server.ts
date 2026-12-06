import { join } from "node:path"
import type { RenderToStreamOptions } from "@qwik.dev/core/server"
import { buildServer } from "../lib/build.ts"
import { ROOT } from "../lib/optimizer.ts"
import { record } from "./plugin.ts"
import shell from "./shell.html"

type Render = (base: string, options?: Partial<RenderToStreamOptions>) => Promise<{ html: string }>

const PAGE = join(ROOT, "app/pages/index.tsx")
const OUT = join(ROOT, "dist/q2")
const SYMBOL_URL = /^\/_hamur\/qwik\/(\w+)\.js$/
const CLIENT_TAGS = /<link\b[^>]*>|<script\b[^>]*>[\s\S]*?<\/script>/g
const DEV_MANIFEST = { manifestHash: "dev", mapping: {} }

let ssr: { key: string; render: Render } | undefined
let generation = 0

/** The dev SSR, built again when the page's text changed. */
async function renderer(): Promise<Render> {
  const key = String(Bun.hash(await Bun.file(PAGE).text()))
  if (ssr?.key === key) return ssr.render
  const outdir = join(OUT, `ssr-${++generation}`)
  const { build } = await buildServer({
    entry: join(ROOT, "server-entry.ts"),
    outdir,
    manifest: DEV_MANIFEST,
    dev: true,
  })
  if (!build.success) throw new AggregateError(build.logs, "the dev SSR build failed")
  const { render } = (await import(join(outdir, "index.mjs"))) as { render: Render }
  ssr = { key, render }
  console.log(`ssr generation ${generation}`)
  return render
}

const server = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  development: { hmr: true, console: false },
  routes: { "/__shell": shell },
  async fetch(request) {
    const { pathname } = new URL(request.url)
    const symbol = SYMBOL_URL.exec(pathname)?.[1]
    if (symbol)
      return new Response(`export const ${symbol} = await globalThis.__hamurQwik.get(${JSON.stringify(symbol)});\n`, {
        headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store" },
      })
    if (pathname === "/__step")
      return Response.json({
        registered: Object.fromEntries(record.registered),
        selfImports: [...record.selfImports],
        replaced: Object.fromEntries(record.replaced),
      })
    if (pathname !== "/") return new Response("Not found", { status: 404 })
    const shellHtml = await (await fetch(new URL("/__shell", request.url))).text()
    const tags = shellHtml.match(CLIENT_TAGS)?.join("") ?? ""
    const render = await renderer()
    const { html } = await render("/", {
      symbolMapper: (name: string) => [name, `/_hamur/qwik/${name}.js`] as const,
    })
    return new Response(
      `<!doctype html>\n<html lang="en">\n<head><meta charset="utf-8"><link rel="icon" href="data:,"><title>Qwik dev spike</title></head>\n<body>${html}${tags}</body>\n</html>\n`,
      { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } },
    )
  },
})

console.log(`READY ${server.url}`)
for (const signal of ["SIGTERM", "SIGINT"] as const)
  process.on(signal, () => {
    void server.stop(true)
    process.exit(0)
  })
