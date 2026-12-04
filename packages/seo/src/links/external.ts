export const EXTERNAL_TIMEOUT_MS = 5000
export const EXTERNAL_CONCURRENCY = 8

const REASONS = new Set([405, 501])

async function ask(url: string, method: "HEAD" | "GET"): Promise<number> {
  const response = await globalThis.fetch(url, {
    method,
    headers: { "user-agent": "hamur-link-checker" },
    signal: AbortSignal.timeout(EXTERNAL_TIMEOUT_MS),
    redirect: "follow",
  })
  await response.body?.cancel()
  return response.status
}

/** The finding text of one external URL, or `undefined` when it answers below 400; `HEAD`, then `GET` once for a 405 or 501. */
export async function probe(url: string): Promise<string | undefined> {
  try {
    let status = await ask(url, "HEAD")
    if (REASONS.has(status)) status = await ask(url, "GET")
    return status >= 400 ? `external link ${url} answered ${status}` : undefined
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")
    return `external link ${url} failed: ${timedOut ? `no answer in ${EXTERNAL_TIMEOUT_MS / 1000} s` : error instanceof Error ? error.message : String(error)}`
  }
}

/** Each distinct URL once, at most `EXTERNAL_CONCURRENCY` at a time; the map holds the finding text of the URLs that failed. */
export async function probeAll(urls: Iterable<string>): Promise<Map<string, string>> {
  const queue = [...new Set(urls)]
  const failed = new Map<string, string>()
  const worker = async () => {
    for (let url = queue.shift(); url !== undefined; url = queue.shift()) {
      const message = await probe(url)
      if (message !== undefined) failed.set(url, message)
    }
  }
  await Promise.all(Array.from({ length: Math.min(EXTERNAL_CONCURRENCY, queue.length) }, worker))
  return failed
}
