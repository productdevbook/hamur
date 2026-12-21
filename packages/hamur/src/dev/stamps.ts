import { basename, dirname, join, resolve } from "node:path"
import { CONFIG_FILE_NAMES } from "../config/file-names.ts"
import { IGNORE_FILE } from "../scan/ignore.ts"
import { DEPENDENCY_FILES, dotenvFiles, type RunnerOptions } from "./runner-protocol.ts"

/** File → a hash of what it holds; `"none"` for one that does not exist. */
export type FileStamps = Record<string, string>

async function stampOf(file: string): Promise<string> {
  try {
    return Bun.hash(await Bun.file(file).bytes()).toString(36)
  } catch {
    return "none"
  }
}

export const fileStamps = async (files: Iterable<string>): Promise<FileStamps> =>
  Object.fromEntries(await Promise.all([...new Set(files)].map(async (file) => [file, await stampOf(file)] as const)))

/** The files whose content is another than `stamps` says. */
export async function changedSince(stamps: FileStamps): Promise<string[]> {
  const now = await fileStamps(Object.keys(stamps))
  return Object.keys(stamps).filter((file) => now[file] !== stamps[file])
}

export const sameStamps = (a: FileStamps, b: FileStamps): boolean =>
  Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([file, stamp]) => b[file] === stamp)

/** Folder → the names in it that restart the runner, as far as they are known before the config is read. */
export function knownNames(options: RunnerOptions, rootDir: string): Map<string, Set<string>> {
  const names = new Map([
    [
      rootDir,
      new Set([
        ...(options.configFile === undefined ? CONFIG_FILE_NAMES : []),
        "bunfig.toml",
        IGNORE_FILE,
        ...DEPENDENCY_FILES,
      ]),
    ],
  ])
  for (const file of dotenvFiles(rootDir, options.dotenv, options.mode))
    if (dirname(file) === rootDir) addNames(names, rootDir, [basename(file)])
  if (options.configFile !== undefined) {
    const configFile = resolve(rootDir, options.configFile)
    addNames(names, dirname(configFile), [basename(configFile)])
  }
  return names
}

export function addNames(names: Map<string, Set<string>>, dir: string, files: readonly string[]): void {
  names.set(dir, new Set([...(names.get(dir) ?? []), ...files]))
}

/** Every file of `names`, and a `--dotenv` file elsewhere. */
export const restartFiles = (names: Map<string, Set<string>>, options: RunnerOptions, rootDir: string): string[] => [
  ...[...names].flatMap(([dir, files]) => [...files].map((file) => join(dir, file))),
  ...dotenvFiles(rootDir, options.dotenv, options.mode),
]

/** What a process about to start will read: the files known without the config, and those of `last`, the process before it. */
export function baseline(options: RunnerOptions, last: FileStamps = {}): Promise<FileStamps> {
  const rootDir = resolve(options.rootDir)
  return fileStamps([...restartFiles(knownNames(options, rootDir), options, rootDir), ...Object.keys(last)])
}
