import { existsSync } from "node:fs"
import { copyFile, cp, mkdir, readFile, rm, writeFile } from "node:fs/promises"
import { dirname, join, relative } from "node:path"
import { buildLogger } from "../log/index.ts"
import { buildIdOf } from "../runtime/build-id.ts"
import { clientOutDir } from "./client.ts"
import { assetsPath } from "./asset-name.ts"
import type { HamurContext } from "./context.ts"

/** One saved build in `<cacheDir>/skew/builds.json`, newest first. */
export interface KeptBuild {
  buildId: string
  time: number
}

/** `<cacheDir>/skew/`, which holds a folder of client files per build id and `builds.json`. */
export const skewDir = (cacheDir: string): string => join(cacheDir, "skew")

const BUILDS_FILE = "builds.json"

async function readBuilds(dir: string): Promise<KeptBuild[]> {
  try {
    const list = JSON.parse(await readFile(join(dir, BUILDS_FILE), "utf8")) as unknown
    return Array.isArray(list)
      ? list.filter(
          (entry): entry is KeptBuild =>
            typeof entry?.buildId === "string" &&
            /^[0-9a-f]{16}$/.test(entry.buildId) &&
            typeof entry.time === "number",
        )
      : []
  } catch {
    return []
  }
}

/** Copies every file below `from` into `to` whose name `to` does not hold yet. */
async function addMissing(from: string, to: string): Promise<void> {
  for await (const file of new Bun.Glob("**/*").scan({ cwd: from, dot: true, onlyFiles: true })) {
    const target = join(to, file)
    if (existsSync(target)) continue
    await mkdir(dirname(target), { recursive: true })
    await copyFile(join(from, file), target)
  }
}

/**
 * Saves this build's files below `<outputDir>/public/<buildAssetsDir>` to `<cacheDir>/skew/<build id>/`, records it first
 * in `builds.json`, copies the files of the next `skewProtection.keep` builds into the output (a name already there is skipped) and
 * removes the folders of older ones; `time` is the version file's. `keep: 0` neither saves nor copies anything.
 */
export async function keepBuilds(hamur: HamurContext, time: number): Promise<void> {
  const { keep } = hamur.options.skewProtection
  if (!keep || !hamur.manifest || hamur.options.dev || !assetsPath(hamur)) return
  const dir = skewDir(hamur.options.cacheDir)
  const output = clientOutDir(hamur)
  const buildId = hamur.buildId ?? (await buildIdOf(hamur.manifest))
  const own = join(dir, buildId)
  await rm(own, { recursive: true, force: true })
  await mkdir(own, { recursive: true })
  if (existsSync(output)) await cp(output, own, { recursive: true })
  const earlier = (await readBuilds(dir)).filter(
    (entry) => entry.buildId !== buildId && existsSync(join(dir, entry.buildId)),
  )
  const kept = earlier.slice(0, keep)
  await writeFile(join(dir, BUILDS_FILE), `${JSON.stringify([{ buildId, time }, ...kept])}\n`)
  for (const entry of earlier.slice(keep)) await rm(join(dir, entry.buildId), { recursive: true, force: true })
  if (!kept.length) {
    buildLogger("hamur").info(`skewProtection.keep: no earlier build in ${relative(hamur.options.rootDir, dir) || dir}`)
    return
  }
  for (const entry of kept) await addMissing(join(dir, entry.buildId), output)
}
