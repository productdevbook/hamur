import { buildHamur, createDevServer, loadHamur, loadHamurConfig, previewHamur } from "hamur/kit"
import type { BuildOutputs, ResolvedConfig } from "hamur/kit"

const config: ResolvedConfig = await loadHamurConfig({ rootDir: "." })
console.log(`preset ${config.preset}`)

const outputs: BuildOutputs = await buildHamur(await loadHamur({ rootDir: ".", overrides: { preset: "node" } }))
console.log(`${outputs.report.routes.length} routes`)

const preview = await previewHamur({ rootDir: ".", port: 0 })
console.log((await fetch(preview.url)).status)
await preview.close()

const dev = await createDevServer({ rootDir: ".", port: 0 })
console.log(`dev server at ${dev.url}`)
await dev.close()
