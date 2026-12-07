import { readdir, stat } from "node:fs/promises"
import { join, relative, sep } from "node:path"
import { gzipBytes } from "../build/gzip.ts"

const BLOCK = 512
const encoder = new TextEncoder()

function put(header: Uint8Array, at: number, length: number, value: string): void {
  header.set(encoder.encode(value).subarray(0, length), at)
}

function octal(value: number, length: number): string {
  return `${value.toString(8).padStart(length - 1, "0")}\0`
}

function header(path: string, size: number, mode: number, type: string): Uint8Array {
  const block = new Uint8Array(BLOCK)
  put(block, 0, 100, path)
  put(block, 100, 8, octal(mode, 8))
  put(block, 108, 8, octal(0, 8))
  put(block, 116, 8, octal(0, 8))
  put(block, 124, 12, octal(size, 12))
  put(block, 136, 12, octal(0, 12))
  put(block, 148, 8, "        ")
  put(block, 156, 1, type)
  put(block, 257, 8, "ustar\u000000")
  let sum = 0
  for (const byte of block) sum += byte
  put(block, 148, 8, `${sum.toString(8).padStart(6, "0")}\0 `)
  return block
}

function pad(length: number): Uint8Array {
  return new Uint8Array((BLOCK - (length % BLOCK)) % BLOCK)
}

function paxPath(path: string): Uint8Array {
  const record = ` path=${path}\n`
  const body = encoder.encode(record)
  let length = body.length + 1
  while (String(length).length + body.length !== length) length = String(length).length + body.length
  return encoder.encode(String(length) + record)
}

/** A ustar tar of regular files in the given order, keeping each file's permission bits; time, owner and group are zero so the same files give the same bytes. */
export function tarFiles(files: { path: string; mode: number; bytes: Uint8Array }[]): Uint8Array<ArrayBuffer> {
  const parts: Uint8Array[] = []
  for (const file of files) {
    if (encoder.encode(file.path).length > 100) {
      const pax = paxPath(file.path)
      parts.push(header("PaxHeader", pax.length, 0o644, "x"), pax, pad(pax.length))
    }
    parts.push(header(file.path, file.bytes.length, file.mode, "0"), file.bytes, pad(file.bytes.length))
  }
  parts.push(new Uint8Array(BLOCK * 2))
  const tar = new Uint8Array(parts.reduce((total, part) => total + part.length, 0))
  let at = 0
  for (const part of parts) {
    tar.set(part, at)
    at += part.length
  }
  return tar
}

/** Writes `<outputDir>.tar.gz`, the regular files under `outputDir` by their path below it in path order, and returns its path and size. */
export async function archiveOutput(outputDir: string): Promise<{ file: string; size: number }> {
  const found = await readdir(outputDir, { recursive: true, withFileTypes: true })
  const files: { path: string; mode: number; bytes: Uint8Array }[] = []
  for (const entry of found) {
    const full = join(entry.parentPath, entry.name)
    const info = await stat(full).catch(() => undefined)
    if (!info?.isFile()) continue
    files.push({
      path: relative(outputDir, full).split(sep).join("/"),
      mode: info.mode & 0o7777,
      bytes: await Bun.file(full).bytes(),
    })
  }
  files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
  const gzip = gzipBytes(tarFiles(files))
  const file = `${outputDir}.tar.gz`
  await Bun.write(file, gzip)
  return { file, size: gzip.length }
}
