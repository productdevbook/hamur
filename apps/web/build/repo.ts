import { dirname, join } from "node:path"

// The docs app is also built from a copy outside apps/web (versions.slow.test.ts), where only the package specifier resolves.
export const hamurSource = dirname(Bun.resolveSync("hamur", import.meta.dir))
const repo = join(hamurSource, "../../..")

/** A file of the repository, by its path from the root. */
export async function repoText(path: string): Promise<string> {
  const file = Bun.file(join(repo, path))
  if (!(await file.exists())) throw new Error(`${path} does not exist`)
  return file.text()
}
