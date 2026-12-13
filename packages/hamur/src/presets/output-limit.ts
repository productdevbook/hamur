import { readdir, stat } from "node:fs/promises"
import { join, relative, sep } from "node:path"
import { gzipBytes } from "../build/gzip.ts"
import { buildLogger } from "../log/index.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import type { Preset, PresetLimits } from "./index.ts"

const MIB = 1024 * 1024

/** `250 MiB`, `1.5 MiB`, `512 KiB`: the units the platforms' pages count in. */
export function formatMiB(bytes: number): string {
  const [value, unit] = bytes >= MIB ? [bytes / MIB, "MiB"] : bytes >= 1024 ? [bytes / 1024, "KiB"] : [bytes, "B"]
  return `${Number.isInteger(value) ? value : value.toFixed(1)} ${unit}`
}

/** What the docs page of a preset with `limits` says about it. */
export function limitText(limits: PresetLimits): string {
  return `${formatMiB(limits.serverBytes)}${limits.measure === "gzip" ? " compressed" : " uncompressed"}`
}

interface Measured {
  file: string
  bytes: number
}

async function measureDir(dir: string, root: string, limits: PresetLimits): Promise<Measured[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => [])
  const files = entries.filter(
    (entry) => entry.isFile() && (limits.mapsCounted !== false || !entry.name.endsWith(".map")),
  )
  return Promise.all(
    files.map(async (entry) => {
      const path = join(entry.parentPath, entry.name)
      const bytes =
        limits.measure === "raw"
          ? (await stat(path)).size
          : gzipBytes((await Bun.file(path).bytes()) as Uint8Array<ArrayBuffer>).length
      return { file: relative(root, path).split(sep).join("/"), bytes }
    }),
  )
}

/** The warning for a server output over the preset's limit, or `undefined`; the files are `server/` and, where the server answers them, `public/`, with the source maps unless `limits.mapsCounted` is false. */
export async function outputLimitWarning(
  preset: Pick<Preset, "name" | "limits" | "serveStatic">,
  outputDir: string,
): Promise<string | undefined> {
  const { limits } = preset
  if (!limits) return undefined
  const dirs = preset.serveStatic ? ["server", "public"] : ["server"]
  const files = (await Promise.all(dirs.map((dir) => measureDir(join(outputDir, dir), outputDir, limits)))).flat()
  const total = files.reduce((sum, file) => sum + file.bytes, 0)
  if (total <= limits.serverBytes) return undefined
  const largest = files
    .sort((a, b) => b.bytes - a.bytes || (a.file < b.file ? -1 : 1))
    .slice(0, 5)
    .map((file) => `${file.file} (${formatMiB(file.bytes)})`)
    .join(", ")
  return diagnostic(
    "HAMUR_W2087",
    diagnostic("HAMUR_W2087", {
      size: formatMiB(total),
      preset: preset.name,
      limit: formatMiB(limits.serverBytes),
      source: limits.source,
      five: largest,
    }),
  )
}

export async function warnOutputLimit(preset: Preset, outputDir: string): Promise<void> {
  const warning = await outputLimitWarning(preset, outputDir)
  if (warning) buildLogger("hamur").warn(warning)
}
