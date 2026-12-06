import { readFile, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"

/** Every build of the scenario, so two outputs of one tree are equal byte for byte but for `report.json` and `trace.json`. */
export const BUILD_ENV = { SOURCE_DATE_EPOCH: "1767225600" }

export const fmt = (n: number, digits = 0) =>
  n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })

export const row = (cells: (string | number)[]) => `| ${cells.join(" | ")} |`

export interface Edit {
  apply: (run: number) => Promise<void>
  restore: () => Promise<void>
}

export async function editor(dir: string, file: string): Promise<Edit> {
  const path = join(dir, file)
  const original = await readFile(path, "utf8")
  if (original.split("LA-EDIT:0").length !== 2) throw new Error(`${file} must hold LA-EDIT:0 once`)
  return {
    apply: (run: number) => writeFile(path, original.replace("LA-EDIT:0", `LA-EDIT:${run}`)),
    restore: () => writeFile(path, original),
  }
}

export async function removeBuilt(dir: string) {
  for (const name of [".hamur", ".output", "node_modules/.cache"])
    await rm(join(dir, name), { recursive: true, force: true })
}
