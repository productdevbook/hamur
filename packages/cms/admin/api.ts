/** Why a write was refused, at `path` of what was sent. */
export interface Issue {
  message: string
  path: Array<string | number>
}

/** An answer of the admin's API: its JSON, or the `message` of a refusal and its `issues`, with status 0 for a request that got no answer. */
export type Answer<T> =
  { ok: true; status: number; data: T } | { ok: false; status: number; message: string; issues?: Issue[] }

/** `fetch`, as the admin calls it. */
export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>

export interface AdminApi {
  get<T>(path: string, query?: URLSearchParams): Promise<Answer<T>>
  /** A write: JSON, as every CMS write must be. */
  send<T>(method: "POST" | "PATCH" | "DELETE", path: string, body: unknown): Promise<Answer<T>>
}

/** A segment of an API path, encoded. */
export const segment = (value: string) => encodeURIComponent(value)

/** The API at `<base>/api/`, through `fetcher`. */
export function createApi(base: string, fetcher: Fetcher): AdminApi {
  const call = async <T>(path: string, init: RequestInit): Promise<Answer<T>> => {
    let response: Response | undefined
    let text: string
    try {
      response = await fetcher(`${base}/api/${path}`, { credentials: "same-origin", ...init })
      text = await response.text()
    } catch {
      const message = "The server did not answer; check the connection and try again"
      return { ok: false, status: response?.status ?? 0, message }
    }
    let data: unknown
    try {
      data = text === "" ? undefined : JSON.parse(text)
    } catch {
      data = undefined
    }
    if (response.ok) return { ok: true, status: response.status, data: data as T }
    const { message, issues } = (data ?? {}) as { message?: unknown; issues?: Issue[] }
    return {
      ok: false,
      status: response.status,
      message: typeof message === "string" ? message : response.statusText,
      ...(issues ? { issues } : {}),
    }
  }
  return {
    get: (path, query) =>
      call(query && [...query].length ? `${path}?${query}` : path, { headers: { accept: "application/json" } }),
    send: (method, path, body) =>
      call(path, {
        method,
        headers: { accept: "application/json", "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
  }
}
