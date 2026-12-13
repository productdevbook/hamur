import { join } from "node:path"
import { loadConfig } from "../../config/load.ts"
import { CliError, defineCommand } from "../types.ts"
import { diagnostic } from "../../shared/diagnostics/index.ts"

const TIMEOUT_MS = 30_000

function parseOrigin(value: string): string {
  const bad = new CliError("HAMUR_E0107", `hamur warm needs an origin such as https://example.com (got ${value})`)
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw bad
  }
  if (
    (url.protocol !== "http:" && url.protocol !== "https:") ||
    url.pathname !== "/" ||
    url.search !== "" ||
    url.hash !== "" ||
    /\/\/[^/]*\/./.test(value)
  )
    throw bad
  return url.origin
}

function parseConcurrency(value: string | boolean | undefined): number {
  if (value === undefined) return 8
  const count = Number(value)
  if (typeof value !== "string" || !Number.isInteger(count) || count < 1)
    throw new CliError("HAMUR_E0108", diagnostic("HAMUR_E0108", { value: String(value) }))
  return count
}

async function routesFile(file: string): Promise<string[]> {
  const text = await Bun.file(file)
    .text()
    .catch(() => {
      throw new CliError("HAMUR_E0109", diagnostic("HAMUR_E0109", { file }))
    })
  const paths: string[] = []
  text.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim()
    if (line === "" || line.startsWith("#")) return
    if (!line.startsWith("/"))
      throw new CliError("HAMUR_E0110", diagnostic("HAMUR_E0110", { line }), { at: `${file}:${index + 1}` })
    paths.push(line)
  })
  return paths
}

/** Requests every path of `hamur.json` `prerendered`, `isr` and `cached`, or the `--routes` file's lines, so caches fill after a deploy. */
export const warm = defineCommand({
  name: "warm",
  summary: "Request every prerendered, isr and cached path of a deployment",
  usage: "hamur warm <origin> [root] [--routes <file>] [--concurrency <n>] [--debug]",
  positional: "origin",
  positionals: 2,
  rootOf: (positionals) => positionals[1],
  loadsConfig: true,
  options: { routes: { type: "string" }, concurrency: { type: "string" } },
  async run({ positionals, values, config: flags, out }) {
    const [given = "", root = "."] = positionals
    if (given === "") throw new CliError("HAMUR_E0107", "hamur warm needs an origin such as https://example.com")
    const origin = parseOrigin(given)
    const concurrency = parseConcurrency(values.concurrency)
    const config = await loadConfig({ rootDir: root, dev: false, ...flags, rc: false })
    let paths: string[]
    if (typeof values.routes === "string") {
      paths = await routesFile(values.routes)
    } else {
      const info = await Bun.file(join(config.outputDir, "hamur.json"))
        .json()
        .catch(() => {
          throw new CliError("HAMUR_E0111", diagnostic("HAMUR_E0111", {}))
        })
      const listed = (key: string): string[] =>
        Array.isArray(info[key]) ? info[key].filter((path: unknown): path is string => typeof path === "string") : []
      paths = [...listed("prerendered"), ...listed("isr"), ...listed("cached")]
    }
    paths = [...new Set(paths)]

    const base = config.app.baseURL.replace(/\/+$/, "")
    let failed = 0
    const started = performance.now()
    let next = 0
    const worker = async () => {
      for (let path = paths[next++]; path !== undefined; path = paths[next++]) {
        const at = performance.now()
        let line: string
        try {
          const response = await fetch(`${origin}${base}${path}`, {
            headers: { accept: "text/html", "x-hamur-warm": "1" },
            redirect: "manual",
            signal: AbortSignal.timeout(TIMEOUT_MS),
          })
          await response.arrayBuffer()
          if (response.status >= 500) failed++
          line = `${response.status} ${Math.round(performance.now() - at)} ms ${path}`
        } catch (error) {
          failed++
          line = `ERR ${Math.round(performance.now() - at)} ms ${path} (${error instanceof Error ? error.message : String(error)})`
        }
        out.line(line)
      }
    }
    await Promise.all(Array.from({ length: Math.min(concurrency, paths.length) }, worker))
    out.line(`Warmed ${paths.length} paths in ${((performance.now() - started) / 1000).toFixed(1)} s, ${failed} failed`)
    return failed > 0 ? 1 : 0
  },
})
