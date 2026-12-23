import { fetchStorage } from "../fetch.ts"
import { DiagnosticError } from "../../../shared/diagnostic-link.ts"
import { HAMUR_E2172 } from "../../../shared/diagnostics/texts/server.ts"
import { EXPIRES_HEADER } from "../handler.ts"
import { namedDriver, type StorageDriver } from "../index.ts"

export interface HttpDriverOptions {
  base: string
  headers?: Record<string, string>
}

export function httpDriver(options: HttpDriverOptions): StorageDriver {
  const given = (options as Partial<HttpDriverOptions> | undefined)?.base
  let base: URL | undefined
  try {
    base = typeof given === "string" ? new URL(given.endsWith("/") ? given : `${given}/`) : undefined
  } catch {}
  if (!base)
    throw new DiagnosticError(HAMUR_E2172, {
      driver: "http",
      option: `base, the absolute URL of a createStorageHandler route (got ${JSON.stringify(given)})`,
    })
  const headers = options.headers ?? {}
  const pathOf = (key: string, listing: boolean) => {
    const path = key.split(":").filter(Boolean).map(encodeURIComponent).join("/")
    return listing && path ? `${path}/` : path
  }

  async function call(
    method: string,
    key: string,
    init: { listing?: boolean; body?: Uint8Array; expires?: number } = {},
  ): Promise<Response> {
    const path = pathOf(key, init.listing === true)
    const sent = new Headers(headers)
    if (init.body) sent.set("content-type", "application/octet-stream")
    if (init.expires !== undefined) sent.set(EXPIRES_HEADER, String(init.expires))
    const response = await fetchStorage(new URL(path, base), {
      method,
      headers: sent,
      redirect: "manual",
      ...(init.body ? { body: init.body as Uint8Array<ArrayBuffer> } : {}),
    })
    if (response.ok || (response.status === 404 && !init.listing && (method === "GET" || method === "HEAD")))
      return response
    await response.body?.cancel()
    throw Object.assign(
      new Error(
        `http storage: ${method} ${JSON.stringify(path)} failed with ${response.status} ${response.statusText}`.trimEnd(),
      ),
      { upstreamStatus: response.status },
    )
  }

  const atOrBelow = (prefix: string) => prefix !== "" && !prefix.endsWith(":")

  const done = async (response: Response) => {
    await response.body?.cancel()
    return response.status !== 404
  }

  return namedDriver("http", {
    async getItem(key) {
      const response = await call("GET", key)
      if (response.status === 404) return done(response).then(() => undefined)
      return new Uint8Array(await response.arrayBuffer())
    },
    async setItem(key, value, expires) {
      await done(await call("PUT", key, { body: value, expires }))
    },
    hasItem: async (key) => done(await call("HEAD", key)),
    async removeItem(key) {
      await done(await call("DELETE", key))
    },
    async getKeys(prefix) {
      const below = (await (await call("GET", prefix, { listing: true })).json()) as string[]
      return atOrBelow(prefix) && (await done(await call("HEAD", prefix))) ? [prefix, ...below] : below
    },
    async clear(prefix) {
      await done(await call("DELETE", prefix, { listing: true }))
      if (atOrBelow(prefix)) await done(await call("DELETE", prefix))
    },
    async getMeta(key) {
      const response = await call("HEAD", key)
      if (!(await done(response))) return undefined
      const size = response.headers.get("content-length")
      const expires = response.headers.get(EXPIRES_HEADER)
      return {
        ...(size === null ? {} : { size: Number(size) }),
        ...(expires === null ? {} : { expires: Number(expires) }),
      }
    },
  })
}

export default httpDriver
