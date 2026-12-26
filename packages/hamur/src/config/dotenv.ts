import { join } from "node:path"
import { ConfigError } from "./errors.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

export function parseDotenv(text: string): Record<string, string> {
  const result: Record<string, string> = {}
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith("#")) continue
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_.-]*)\s*=\s*(.*)$/.exec(line)
    if (!match) continue
    const key = match[1]!
    let value = match[2]!.trim()
    // the second form is for a value whose last character is a backslash, as a Windows folder
    const quoted = /^"((?:\\.|[^"\\])*)"|^"([^"]*)"|^'([^']*)'/.exec(value)
    if (quoted) {
      const double = quoted[1] ?? quoted[2]
      value = double === undefined ? quoted[3]! : double.replace(/\\n/g, "\n").replace(/\\"/g, '"')
    } else {
      const hash = value.search(/\s#/)
      if (hash >= 0) value = value.slice(0, hash).trim()
    }
    result[key] = value
  }
  return result
}

const written = new Map<string, { previous: string | undefined; value: string }>()

function setEnv(env: Record<string, string | undefined>, key: string, value: string): void {
  if (env === process.env) {
    const first = written.get(key)
    written.set(key, { previous: first ? first.previous : env[key], value })
  }
  env[key] = value
}

/** Puts back the variables `loadDotenv` and `loadModeDotenv` set in `process.env`, so a later `loadConfig` starts from what the process had; what other code set is left alone. */
export function resetDotenv(): void {
  for (const [key, { previous, value }] of written) {
    if (process.env[key] !== value) continue
    if (previous === undefined) delete process.env[key]
    else process.env[key] = previous
  }
  written.clear()
}

export async function loadDotenv(file: string, env: Record<string, string | undefined> = process.env): Promise<void> {
  const handle = Bun.file(file)
  if (!(await handle.exists())) throw new ConfigError("HAMUR_E0033", diagnostic("HAMUR_E0033", { file }))
  const parsed = parseDotenv(await handle.text())
  for (const [key, value] of Object.entries(parsed)) {
    if (env[key] === undefined) setEnv(env, key, value)
  }
}

/** The files Bun 1.4.4 loads itself, lowest first: `production` and `test` read their own, any other `NODE_ENV` reads the development files; `.env.local` is skipped under test. */
export function bunDotenvNames(nodeEnv: string | undefined): string[] {
  const kind = nodeEnv === "production" || nodeEnv === "test" ? nodeEnv : "development"
  return [".env", `.env.${kind}`, ...(kind === "test" ? [] : [".env.local"]), `.env.${kind}.local`]
}

/** The variables Bun put into `process.env` at start from its dotenv files (`bunDotenvNames`) in the working directory. */
export async function loadedFromDotenv(env: NodeJS.ProcessEnv, cwd: string): Promise<Record<string, string>> {
  const names = bunDotenvNames(env.NODE_ENV)
  const loaded: Record<string, string> = {}
  for (const name of names) {
    const file = Bun.file(join(cwd, name))
    if (await file.exists()) Object.assign(loaded, parseDotenv(await file.text()))
  }
  return loaded
}

const MODE_NAME = /^[A-Za-z0-9_][A-Za-z0-9_-]*$/

export function assertMode(mode: string): void {
  if (!MODE_NAME.test(mode)) throw new ConfigError("HAMUR_E0034", diagnostic("HAMUR_E0034", { mode }))
}

/** `.env.<mode>` under `.env.<mode>.local`, from `rootDir`; a missing file adds nothing. */
export async function readModeDotenv(rootDir: string, mode: string): Promise<Record<string, string>> {
  const values: Record<string, string> = {}
  for (const name of [`.env.${mode}`, `.env.${mode}.local`]) {
    const file = Bun.file(join(rootDir, name))
    if (await file.exists()) Object.assign(values, parseDotenv(await file.text()))
  }
  return values
}

/** Sets the mode files' values over a variable Bun read from a file and over an unset one, never over a shell value. */
export async function loadModeDotenv(
  rootDir: string,
  mode: string,
  env: NodeJS.ProcessEnv = process.env,
  cwd: string = process.cwd(),
): Promise<void> {
  const values = await readModeDotenv(rootDir, mode)
  if (!Object.keys(values).length) return
  const fromFiles = await loadedFromDotenv(env, cwd)
  for (const [key, value] of Object.entries(values)) {
    if (env[key] === undefined || env[key] === fromFiles[key]) setEnv(env, key, value)
  }
}
