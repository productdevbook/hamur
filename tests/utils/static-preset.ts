import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { loadPreset } from "../../packages/hamur/src/presets/index.ts"

const DEFINE_PRESET = pathToFileURL(join(import.meta.dir, "../../packages/hamur/src/presets/define.ts")).href

/** Loads a preset of its own that is none of the built-in ones and has `runtime: "static"`, as a third-party package's preset would; returns its name. */
export async function loadStaticPreset(name: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-static-preset-"))
  const features = Object.fromEntries(
    ["websockets", "pubsub", "streaming", "metrics", "imageTransforms", "envSecrets", "durableObjects"].map((key) => [
      key,
      "unsupported",
    ]),
  )
  try {
    await writeFile(
      join(dir, "preset.ts"),
      `import { definePreset } from ${JSON.stringify(DEFINE_PRESET)}\nexport default definePreset({ name: ${JSON.stringify(name)}, runtime: "static", serverTarget: "bun", lifetime: "process", startup: "load", ownsProcess: false, entry: ${JSON.stringify(join(dir, "entry.ts"))}, features: ${JSON.stringify(features)} })\n`,
    )
    return await loadPreset("./preset.ts", dir)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
