import { mkdir, readdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildIdOf } from "../runtime/build-id.ts"
import type { FixedParams, FixedValue } from "../shared/fixed-params.ts"
import type { HamurContext } from "./context.ts"
import { paramsOf, type EntryParams } from "./entries.ts"
import { assetsPath } from "./shared.ts"

export const FIXED_PARAMS_PLACEHOLDER = "__HAMUR_FIXED_PARAMS__"

/** The sets of a `dynamicParams = false` page as the rows of its pattern's params. */
export function fixedParamsOf(path: string, sets: EntryParams[]): FixedParams {
  const names = paramsOf(path).map((info) => info.name)
  return { names, sets: sets.map((set): FixedValue[] => names.map((name) => set[name] ?? null)) }
}

async function jsFiles(dir: string): Promise<string[]> {
  const found = await readdir(dir, { recursive: true, withFileTypes: true })
  return found
    .filter((entry) => entry.isFile() && /\.m?js$/.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name))
}

/**
 * After the prerender has run the entries, the table goes into the server bundle in place of the placeholder of
 * `#hamur/fixed-params` and, per route, into `<buildAssetsDir>params/<build id>/<route name>.json` for the navigator.
 */
export async function writeFixedParams(hamur: HamurContext, serverDir: string): Promise<void> {
  const table = hamur.fixedParams
  if (!table || !Object.keys(table).length) return
  const buildId = hamur.buildId ?? (await buildIdOf(hamur.manifest))
  const dir = join(hamur.options.outputDir, "public", assetsPath(hamur), "params", buildId)
  await mkdir(dir, { recursive: true })
  await Promise.all(
    Object.entries(table).map(([name, fixed]) => writeFile(join(dir, `${name}.json`), JSON.stringify(fixed))),
  )

  const literal = new RegExp(`(["'\`])${FIXED_PARAMS_PLACEHOLDER}\\1`, "g")
  const text = JSON.stringify(JSON.stringify(table))
  let replaced = 0
  for (const file of await jsFiles(serverDir)) {
    const code = await readFile(file, "utf8")
    if (!code.includes(FIXED_PARAMS_PLACEHOLDER)) continue
    await writeFile(
      file,
      code.replace(literal, () => (replaced++, text)),
    )
  }
  if (!replaced) throw new Error("The server build lost the fixed params placeholder.")
}
