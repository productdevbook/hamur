import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { definePreset } from "hamur/kit"

export default definePreset({
  name: "my-host",
  runtime: "my-host",
  serverTarget: "node",
  lifetime: "process",
  startup: "load",
  ownsProcess: true,
  entry: fileURLToPath(new URL("./entry.ts", import.meta.url)),
  features: {
    websockets: "unsupported",
    pubsub: "unsupported",
    streaming: "stable",
    metrics: "stable",
    imageTransforms: "unsupported",
    envSecrets: "stable",
    durableObjects: "unsupported",
  },
  async finalize(ctx) {
    const manifest = {
      entry: ctx.serverEntry,
      files: ctx.publicFiles,
      pages: ctx.prerendered.map((page) => page.path),
      functions: ctx.functions,
    }
    await writeFile(join(ctx.options.outputDir, "my-host.json"), `${JSON.stringify(manifest, null, 2)}\n`)
  },
})
