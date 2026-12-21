/** How long a browser may keep a URL, or why that could not be read. */
export type Lifetime = { seconds: number } | { reason: string }

const AT_ONCE = 6
const TIMEOUT_MS = 10_000
const REDIRECTS = 3
const HEADERS = { accept: "*/*", "user-agent": "hamur-audit" }

/** The seconds a `cache-control` lets a browser keep an answer; `undefined` when it names no lifetime. */
export function maxAgeOf(value: string): number | undefined {
  if (/(?:^|[\s,])no-(?:store|cache)\s*(?:,|$)/i.test(value)) return 0
  const seconds = /(?:^|[\s,])max-age\s*=\s*"?(\d+)/i.exec(value)?.[1]
  return seconds === undefined ? undefined : Number(seconds)
}

function secondsOf(headers: Headers): number {
  const maxAge = maxAgeOf(headers.get("cache-control") ?? "")
  if (maxAge !== undefined) return maxAge
  const expires = Date.parse(headers.get("expires") ?? "")
  if (Number.isNaN(expires)) return 0
  const date = Date.parse(headers.get("date") ?? "")
  return Math.max(0, Math.floor((expires - (Number.isNaN(date) ? Date.now() : date)) / 1000))
}

async function request(url: string, signal: AbortSignal): Promise<Response> {
  const init = { credentials: "omit", redirect: "manual", signal } as const
  const head = await fetch(url, { ...init, method: "HEAD", headers: HEADERS })
  if (head.status !== 405 && head.status !== 501) return head
  const get = await fetch(url, { ...init, headers: { ...HEADERS, range: "bytes=0-0" } })
  await get.body?.cancel()
  return get
}

function redirectOf(response: Response, from: string): string | undefined {
  const location = response.headers.get("location")
  if (response.status < 300 || response.status > 399 || location === null) return undefined
  const to = URL.parse(location, from)
  return to?.protocol === "http:" || to?.protocol === "https:" ? to.href : undefined
}

async function readLifetime(url: string, timeout: number): Promise<Lifetime> {
  const signal = AbortSignal.timeout(timeout)
  try {
    let from = url
    for (let hop = 0; ; hop++) {
      const response = await request(from, signal)
      const to = redirectOf(response, from)
      if (to === undefined || hop === REDIRECTS)
        return response.status < 300 ? { seconds: secondsOf(response.headers) } : { reason: `HTTP ${response.status}` }
      from = to
    }
  } catch (error) {
    if (signal.aborted) return { reason: `timed out after ${timeout / 1000} s` }
    return { reason: error instanceof Error ? error.message : String(error) }
  }
}

/** Asks each URL once, six at a time; nothing of the app goes with a request. */
export async function readLifetimes(urls: string[], timeout = TIMEOUT_MS): Promise<Map<string, Lifetime>> {
  const found = new Map<string, Lifetime>()
  const queue = [...urls]
  const worker = async () => {
    for (let url = queue.shift(); url !== undefined; url = queue.shift())
      found.set(url, await readLifetime(url, timeout))
  }
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, queue.length) }, worker))
  return found
}
