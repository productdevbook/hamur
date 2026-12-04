import { cp } from "node:fs/promises"
import { join } from "node:path"

const [workerDir, siteDir] = process.argv.slice(2)
if (!workerDir || !siteDir) throw new Error("usage: add-worker.ts <cloudflare output> <cloudflare-static output>")

const worker = await Bun.file(join(workerDir, "wrangler.json")).json()
const site = await Bun.file(join(siteDir, "wrangler.json")).json()

await cp(join(workerDir, "server"), join(siteDir, "server"), { recursive: true })
const config = {
  ...site,
  main: worker.main,
  compatibility_flags: worker.compatibility_flags,
  no_bundle: worker.no_bundle,
  assets: { ...site.assets, binding: "ASSETS", run_worker_first: ["/api/mcp"] },
}
await Bun.write(join(siteDir, "wrangler.json"), `${JSON.stringify(config, null, 2)}\n`)
