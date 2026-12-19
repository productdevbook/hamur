import type { FileHandle } from "node:fs/promises"

/** Writes all of `chunk`: one write of the system may take a part of it, as on a disk that is almost full, and reports only how much. */
export async function writeWhole(handle: Pick<FileHandle, "write">, chunk: Uint8Array): Promise<void> {
  for (let at = 0; at < chunk.length;) {
    const { bytesWritten } = await handle.write(chunk, at, chunk.length - at)
    if (bytesWritten === 0) throw new Error("The file system took no more bytes")
    at += bytesWritten
  }
}
