import { DiagnosticError, diagnostic } from "../../shared/diagnostics/index.ts"
import { accessSync, constants, statSync } from "node:fs"
import { delimiter, join, sep } from "node:path"

export type Backend = "chrome" | "webkit" | "cdp"

export const BACKENDS: readonly Backend[] = ["chrome", "webkit", "cdp"]

const NAMES = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"]
const BUNDLES = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
]

function executable(file: string): boolean {
  try {
    accessSync(file, constants.X_OK)
    return statSync(file).isFile()
  } catch {
    return false
  }
}

function which(name: string): string | undefined {
  if (name.includes("/") || name.includes(sep)) return executable(name) ? name : undefined
  for (const dir of (process.env.PATH ?? "").split(delimiter)) {
    if (dir && executable(join(dir, name))) return join(dir, name)
  }
  return undefined
}

/** `BUN_CHROME_PATH`, `CHROME_PATH`, the usual names on `PATH`, then the macOS app bundles; one lookup for both Chrome backends. */
export function findChrome(): string | undefined {
  for (const variable of ["BUN_CHROME_PATH", "CHROME_PATH"]) {
    const value = process.env[variable]
    const found = value ? which(value) : undefined
    if (found) return found
  }
  for (const name of NAMES) {
    const found = which(name)
    if (found) return found
  }
  return BUNDLES.find(executable)
}

export function checkBackend(backend: unknown): Backend | undefined {
  if (backend === undefined) return undefined
  if (!BACKENDS.includes(backend as Backend))
    throw new DiagnosticError(
      "HAMUR_E1332",
      diagnostic("HAMUR_E1332", {
        subject: "backend",
        problem: `must be "chrome", "webkit" or "cdp" (got ${typeof backend === "string" ? JSON.stringify(backend) : String(backend)})`,
      }),
    )
  return backend as Backend
}

/** Whether `createPage` finds a browser for `backend`, without starting one. */
export function hasBrowser(backend?: Backend): boolean {
  if (checkBackend(backend) === "webkit") return process.platform === "darwin" && typeof Bun !== "undefined"
  return findChrome() !== undefined
}
