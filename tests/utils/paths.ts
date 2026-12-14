import { realpathSync } from "node:fs"

/** `path` with `/` separators, whatever the platform wrote it with. */
export function posix(path: string): string
export function posix(path: string | undefined): string | undefined
export function posix(path: string | undefined): string | undefined {
  return path?.replaceAll("\\", "/")
}

/** `path` as the file system names it: symlinks resolved, and on Windows the long form of a `RUNNER~1` short name. */
export function real(path: string): string {
  return realpathSync.native(path)
}
