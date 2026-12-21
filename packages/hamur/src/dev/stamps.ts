/** File → a hash of what it holds; `"none"` for one that does not exist, `CHANGED` for one saved after its reader started. */
export type FileStamps = Record<string, string>

/** Equals no stamp of a file, so a comparison always reports it. */
export const CHANGED = "changed"

async function stampOf(file: string): Promise<string> {
  try {
    return Bun.hash(await Bun.file(file).bytes()).toString(36)
  } catch {
    return "none"
  }
}

export const fileStamps = async (files: string[]): Promise<FileStamps> =>
  Object.fromEntries(await Promise.all(files.map(async (file) => [file, await stampOf(file)] as const)))

/** The files whose content is another than `stamps` says. */
export async function changedSince(stamps: FileStamps): Promise<string[]> {
  const now = await fileStamps(Object.keys(stamps))
  return Object.keys(stamps).filter((file) => now[file] !== stamps[file])
}

export const sameStamps = (a: FileStamps, b: FileStamps): boolean =>
  Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([file, stamp]) => b[file] === stamp)
