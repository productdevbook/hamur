import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"

export const UPDATE_REGISTRY_URL = "https://registry.npmjs.org/hamur/latest"
const DAY_MS = 24 * 60 * 60 * 1000
const TIMEOUT_MS = 2000

export interface UpdateCheckOptions {
  fetch: (url: string, init: { signal: AbortSignal }) => Promise<{ ok: boolean; json(): Promise<unknown> }>
  now: () => number
  env: Record<string, string | undefined>
  cacheDir: string
  current: string
  onFailure?: (message: string) => void
}

const parts = (version: string): [number, number, number] | undefined => {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(version)
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : undefined
}

export const isNewer = (latest: string, current: string): boolean => {
  const a = parts(latest)
  const b = parts(current)
  if (!a || !b) return false
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i]! > b[i]!
  return false
}

/** Resolves to the line to print, or undefined; never rejects. */
export async function checkForUpdate(options: UpdateCheckOptions): Promise<string | undefined> {
  const { env, cacheDir, current } = options
  if (env.CI || env.HAMUR_NO_UPDATE_CHECK === "1") return undefined
  const stamp = join(cacheDir, "update-check.json")
  try {
    const seen = JSON.parse(await readFile(stamp, "utf8")) as { checkedAt?: unknown }
    if (typeof seen.checkedAt === "number" && options.now() - seen.checkedAt < DAY_MS) return undefined
  } catch {}
  try {
    const response = await options.fetch(UPDATE_REGISTRY_URL, { signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (!response.ok) throw new Error(`the registry answered with a failure status`)
    const body = (await response.json()) as { version?: unknown }
    if (typeof body.version !== "string") throw new Error(`the registry answer has no version`)
    await mkdir(cacheDir, { recursive: true })
    await writeFile(stamp, JSON.stringify({ checkedAt: options.now(), latest: body.version }))
    return isNewer(body.version, current) ? `Hamur ${body.version} is available (you have ${current})` : undefined
  } catch (error) {
    options.onFailure?.(error instanceof Error ? error.message : String(error))
    return undefined
  }
}

/** Called after `Local:` and not awaited there, so the start never waits for the registry; resolves once the line is logged. */
export async function startUpdateCheck(
  enabled: boolean,
  options: UpdateCheckOptions,
  log: (line: string) => void,
): Promise<void> {
  if (!enabled) return
  const line = await checkForUpdate(options)
  if (line) log(line)
}
