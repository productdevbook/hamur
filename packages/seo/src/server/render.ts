import { $fetch } from "hamur/server"

/** One leading `/`, no backslash or control character before the query, and the same origin once resolved: the call never leaves the app. */
export function isAppPath(path: string): boolean {
  if (!path.startsWith("/") || path.startsWith("//") || /^[^?]*[\\\u0000-\u001f]/.test(path)) return false
  try {
    return new URL(path, "http://x").origin === "http://x"
  } catch {
    return false
  }
}

export interface Rendered {
  status: number
  headers: Headers
  body: string
}

/** A page answered in process by the bare `$fetch`, which sends only `accept` and `own`; `undefined` when the call itself failed. */
export async function render(
  path: string,
  accept: string,
  own: Record<string, string> = {},
): Promise<Rendered | undefined> {
  if (!isAppPath(path)) return undefined
  try {
    const { response, data } = await $fetch.raw<string>(path, {
      headers: { ...own, accept },
      responseType: "text",
      ignoreResponseError: true,
      retry: 0,
    })
    return { status: response.status, headers: response.headers, body: typeof data === "string" ? data : "" }
  } catch {
    return undefined
  }
}
