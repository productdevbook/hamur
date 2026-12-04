import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { ResolveFontOptions } from "../src/types.ts"

export const fixture = (name: string): string => readFileSync(join(import.meta.dir, "fixtures", name), "utf8")

export interface Recorded {
  urls: string[]
  headers: Array<Record<string, string>>
}

/** A `fetch` that answers each URL from a table of `[status, body]` and records what was asked; an unlisted URL fails the test. */
export function stubFetch(answers: Record<string, [number, string] | Error>): {
  fetch: typeof fetch
  recorded: Recorded
} {
  const recorded: Recorded = { urls: [], headers: [] }
  const stub = async (input: Request | string | URL, init?: RequestInit): Promise<Response> => {
    const url = String(input)
    recorded.urls.push(url)
    recorded.headers.push(Object.fromEntries(new Headers(init?.headers).entries()))
    const answer = answers[url]
    if (!answer) throw new Error(`unexpected request ${url}`)
    if (answer instanceof Error) throw answer
    return new Response(answer[1], { status: answer[0] })
  }
  return { fetch: stub as typeof fetch, recorded }
}

export const request = (fetchFn: typeof fetch, over: Partial<ResolveFontOptions> = {}): ResolveFontOptions => ({
  weights: ["400"],
  styles: ["normal"],
  subsets: ["latin", "latin-ext"],
  formats: ["woff2"],
  fetch: fetchFn,
  ...over,
})
