import { readSecret, type Secret } from "../server/storage/secrets.ts"

/** The text of a credential; an `env("NAME")` one is read from the `app/env.ts` values. */
export function purgeSecret(secret: Secret, where: string): string {
  return readSecret(secret, where)
}

const DETAIL_LENGTH = 300
const CALL_TIMEOUT = 10_000

/**
 * Posts `tags` in batches of at most `size`, one after another, each as `body(batch)` with the bearer token. A call that
 * throws or answers other than 2xx goes to `fail` and the next batch is still sent; none is retried.
 */
export async function postPurge(
  host: string,
  url: string,
  token: string,
  tags: string[],
  size: number,
  body: (batch: string[]) => unknown,
  fail: (error: unknown) => void,
): Promise<void> {
  for (let start = 0; start < tags.length; start += size) {
    const batch = tags.slice(start, start + size)
    const what = `the purge of ${batch.length} cache tags (${batch.slice(0, 3).join(", ")}${batch.length > 3 ? ", …" : ""})`
    let response: Response
    try {
      response = await fetch(url, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify(body(batch)),
        signal: AbortSignal.timeout(CALL_TIMEOUT),
      })
    } catch (error) {
      fail(new Error(`${host} could not be reached for ${what}`, { cause: error }))
      continue
    }
    if (response.ok) {
      await response.body?.cancel().catch(() => {})
      continue
    }
    const text = (await response.text().catch(() => "")).trim().slice(0, DETAIL_LENGTH)
    fail(new Error(`${host} answered ${response.status} to ${what}${text ? `: ${text}` : ""}`))
  }
}
