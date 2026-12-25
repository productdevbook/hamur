import { readFile, stat } from "node:fs/promises"
import { readImageMeta } from "hamur/kit"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E6202 } from "../diagnostics/HAMUR_E6202.ts"
import { HAMUR_E6203 } from "../diagnostics/HAMUR_E6203.ts"
import { HAMUR_E6204 } from "../diagnostics/HAMUR_E6204.ts"
import { HAMUR_E6205 } from "../diagnostics/HAMUR_E6205.ts"

export const APPLE_SIZE = 180

type Key = "source" | "maskable"

const FORMATS = ["png", "jpeg", "webp"]

/** Reads `file` and refuses it, in the words of the design, unless it is a square PNG, JPEG or WebP of at least `largest` px. */
export async function readSource(
  key: Key,
  shown: string,
  file: string,
  largest: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const at = `pwa.icons.${key}: ${shown}`
  let bytes: Uint8Array<ArrayBuffer>
  try {
    if (!(await stat(file)).isFile()) throw new Error("not a file")
    bytes = new Uint8Array(await readFile(file))
  } catch {
    throw new DiagnosticError(HAMUR_E6202, { at })
  }
  let size: { width: number; height: number } | undefined
  for (const format of FORMATS) {
    try {
      size = readImageMeta(bytes, format, shown)
      break
    } catch {}
  }
  if (!size) throw new DiagnosticError(HAMUR_E6203, { at })
  if (size.width !== size.height) throw new DiagnosticError(HAMUR_E6204, { at, width: size.width, height: size.height })
  if (size.width < largest)
    throw new DiagnosticError(HAMUR_E6205, { at, width: size.width, height: size.height, largest })
  return bytes
}

const resized = new Map<string, { digest: string; bytes: Uint8Array<ArrayBuffer> }>()

/** `new Bun.Image(source).resize(n, n).png()`; a result is kept per file and size for unchanged source bytes so `hamur dev` restarts do not decode again. */
export async function resizeIcon(
  file: string,
  digest: string,
  bytes: Uint8Array,
  size: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const key = `${file}\0${size}`
  const known = resized.get(key)
  if (known?.digest === digest) return known.bytes
  Bun.Image.backend = "bun"
  const out = new Uint8Array(await new Bun.Image(bytes).resize(size, size).png().bytes())
  resized.set(key, { digest, bytes: out })
  return out
}
