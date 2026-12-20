import { readdir, realpath, stat } from "node:fs/promises"
import { join, relative, sep } from "node:path"

export interface FileRules {
  enters(dir: string): boolean
  counts(file: string): boolean
}

export interface Listing {
  files: Set<string>
  /** Each link to a folder, with the folder it leads to, relative to the link's own. */
  links: Map<string, string>
  /** The first folder that could not be read: the listing is not whole. */
  unread?: { dir: string; code: string }
}

const GONE = new Set(["ENOENT", "ENOTDIR"])
const codeOf = (error: unknown): string => (error as NodeJS.ErrnoException).code ?? String(error)

/** Adds the files below `dir` that `rules` count to `into`. Links are followed after the folders themselves, and no folder is read twice. */
export async function listFiles(dir: string, rules: FileRules, into: Listing): Promise<void> {
  const visited = new Set<string>()
  const links: Array<{ link: string; real: string }> = []
  const failed = (path: string, error: unknown) => {
    const code = codeOf(error)
    if (!GONE.has(code)) into.unread ??= { dir: path, code }
  }

  async function read(start: string): Promise<void> {
    for (const open = [start]; open.length;) {
      const path = open.pop()!
      let entries
      let real: string
      try {
        real = await realpath(path)
        if (visited.has(real)) continue
        visited.add(real)
        entries = await readdir(path, { withFileTypes: true })
      } catch (error) {
        failed(path, error)
        continue
      }
      for (const entry of entries) {
        const file = join(path, entry.name)
        if (entry.isDirectory()) {
          if (rules.enters(file)) open.push(file)
        } else if (entry.isFile()) {
          if (rules.counts(file)) into.files.add(file)
        } else if (entry.isSymbolicLink()) {
          const target = await stat(file).catch((error: unknown) => {
            if (codeOf(error) !== "ELOOP") failed(file, error)
            return undefined
          })
          if (target?.isDirectory()) {
            if (!rules.enters(file)) continue
            into.files.add(file)
            try {
              const to = await realpath(file)
              into.links.set(file, relative(real, to).split(sep).join("/") || ".")
              links.push({ link: file, real: to })
            } catch (error) {
              failed(file, error)
            }
          } else if (rules.counts(file)) into.files.add(file)
        }
      }
    }
  }

  await read(dir)
  while (links.length) {
    links.sort((a, b) => (a.link < b.link ? 1 : -1))
    const { link, real } = links.pop()!
    if (!visited.has(real)) await read(link)
  }
}
