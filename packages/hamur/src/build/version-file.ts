import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildIdOf } from "../runtime/build-id.ts"
import type { HamurContext } from "./context.ts"
import { findPublicFile } from "./layers.ts"
import { sourceDateEpoch } from "./source-date.ts"

/** The version file in the public directory and at `<baseURL>`, outside `buildAssetsDir` whose files are all `immutable`. */
export const VERSION_FILE = "_version.json"

/** A `public/_version.json` of the app would be overwritten by the one Hamur writes. */
export function checkVersionFile(hamur: HamurContext): void {
  if (findPublicFile(hamur.options, VERSION_FILE) !== undefined)
    throw new DiagnosticError("HAMUR_E1380", diagnostic("HAMUR_E1380", {}))
}

const TIMES_FILE = "version-times.json"
const TIMES_KEPT = 20

/** The build id's first build time, kept in `<cacheDir>/version-times.json`, so a rebuild of the same client writes the same bytes. */
async function firstTime(dir: string, buildId: string, now: number): Promise<number> {
  const file = join(dir, TIMES_FILE)
  let times: Record<string, number> = {}
  try {
    times = JSON.parse(await readFile(file, "utf8")) as Record<string, number>
  } catch {
    times = {}
  }
  if (typeof times[buildId] === "number") return times[buildId]
  const kept = Object.entries(times).slice(-(TIMES_KEPT - 1))
  await mkdir(dir, { recursive: true })
  await writeFile(file, `${JSON.stringify(Object.fromEntries([...kept, [buildId, now]]))}\n`)
  return now
}

/** Writes `<outputDir>/public/_version.json`, `{ buildId, time }`, with `time` the ms at which this build id was first built, or `SOURCE_DATE_EPOCH` seconds × 1000 when that is set (the cache file is then neither read nor written); returns that `time`. */
export async function writeVersionFile(hamur: HamurContext, time: number): Promise<number | undefined> {
  if (!hamur.manifest) return undefined
  const dir = join(hamur.options.outputDir, "public")
  await mkdir(dir, { recursive: true })
  const buildId = hamur.buildId ?? (await buildIdOf(hamur.manifest))
  const epoch = sourceDateEpoch(process.env)
  const written = epoch !== undefined ? epoch * 1000 : await firstTime(hamur.options.cacheDir, buildId, time)
  await writeFile(join(dir, VERSION_FILE), `${JSON.stringify({ buildId, time: written })}\n`)
  return written
}
