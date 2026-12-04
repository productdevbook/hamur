import { realpathSync } from "node:fs"
import { sep } from "node:path"

/** Where a server build puts each `.wasm` file, below its output directory. */
export const WASM_DIR = "wasm"

/** The path with every symlink resolved, as Bun's bundler reports it (`/private/var/…` for `/var/…` on macOS); the path itself when it does not exist. */
export function realPath(path: string): string {
  try {
    return realpathSync(path)
  } catch {
    return path
  }
}

/** Maps a real path under one of `dirs` back under that dir as Hamur was given it, so paths from Bun match and read like the app's own. */
export function fromRealPath(dirs: Iterable<string>): (file: string) => string {
  const pairs = [...dirs]
    .map((dir) => [realPath(dir), dir] as const)
    .filter(([real, dir]) => real !== dir)
    .sort(([a], [b]) => b.length - a.length)
  return (file) => {
    for (const [real, dir] of pairs)
      if (file === real || file.startsWith(real + sep)) return dir + file.slice(real.length)
    return file
  }
}
