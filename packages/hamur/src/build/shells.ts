import { readdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import type { HamurContext } from "./context.ts"

export const SHELLS_PLACEHOLDER = "__HAMUR_SHELLS__"

async function jsFiles(dir: string): Promise<string[]> {
  const found = await readdir(dir, { recursive: true, withFileTypes: true })
  return found
    .filter((entry) => entry.isFile() && /\.m?js$/.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name))
}

/** After the prerender has rendered the shells, the table goes into the server bundle in place of the placeholder of `#hamur/shells`. */
export async function writeShells(hamur: HamurContext, serverDir: string): Promise<void> {
  const table = hamur.shells
  if (!table || !Object.keys(table).length) return
  const literal = new RegExp(`(["'\`])${SHELLS_PLACEHOLDER}\\1`, "g")
  const text = JSON.stringify(JSON.stringify(table))
  let replaced = 0
  for (const file of await jsFiles(serverDir)) {
    const code = await readFile(file, "utf8")
    if (!code.includes(SHELLS_PLACEHOLDER)) continue
    await writeFile(
      file,
      code.replace(literal, () => (replaced++, text)),
    )
  }
  if (!replaced) throw new Error("The server build lost the shells placeholder.")
}
