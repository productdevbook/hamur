import { mkdir, stat, symlink, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"

/** A link at `path` to the file or directory `target`: a junction for a directory on Windows, where a symlink needs a privilege a test run lacks. */
export async function link(target: string, path: string): Promise<void> {
  if (process.platform !== "win32") return symlink(target, path)
  await symlink(target, path, (await stat(target)).isDirectory() ? "junction" : "file")
}

/** The executable `name` in `node_modules/.bin` of `dir` that runs `target` with `runtime`; on Windows a `.cmd` shim, as `bun run` finds no extensionless link there. */
export async function linkBin(dir: string, name: string, target: string, runtime = process.execPath): Promise<void> {
  const bin = join(dir, "node_modules/.bin")
  await mkdir(bin, { recursive: true })
  if (process.platform !== "win32") return symlink(target, join(bin, name))
  await writeFile(join(bin, `${name}.cmd`), `@"${runtime}" "${target}" %*\r\n`)
}

/** `link`, but a path that exists already is left as it is. */
export async function linkOnce(target: string, path: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true })
  await link(target, path).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "EEXIST") throw error
  })
}
