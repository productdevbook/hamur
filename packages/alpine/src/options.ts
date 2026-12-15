import { isAbsolute, resolve } from "node:path"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E5001 } from "./diagnostics/HAMUR_E5001.ts"
import { HAMUR_E5002 } from "./diagnostics/HAMUR_E5002.ts"

/** The `alpine` config key. */
export interface AlpineOptions {
  /** A file from `rootDir` whose default export is `(Alpine) => void | Promise<void>`, run before `Alpine.start()`. */
  entrypoint?: string
}

export interface ResolvedAlpineOptions {
  /** The absolute path of the entrypoint. */
  entrypoint?: string
}

const show = (value: unknown): string => JSON.stringify(value) ?? String(value)

export function resolveOptions(
  input: AlpineOptions | undefined,
  ctx: { rootDir: string; exists(path: string): boolean },
): ResolvedAlpineOptions {
  const { entrypoint } = input ?? {}
  if (entrypoint === undefined) return {}
  if (typeof entrypoint !== "string") throw new DiagnosticError(HAMUR_E5001, { show: show(entrypoint) })
  const file = isAbsolute(entrypoint) ? entrypoint : resolve(ctx.rootDir, entrypoint)
  if (!ctx.exists(file)) throw new DiagnosticError(HAMUR_E5002, { show: show(entrypoint) })
  return { entrypoint: file }
}
