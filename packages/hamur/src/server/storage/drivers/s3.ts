import { DiagnosticError } from "../../../shared/diagnostic-link.ts"
import { HAMUR_E2172 } from "../../../shared/diagnostics/server/HAMUR_E2172.ts"
import { HEADER_MAX, unwrap, wrap, wrappedMeta } from "../envelope.ts"
import { namedDriver, type StorageDriver } from "../index.ts"
import { underPrefix } from "../keys.ts"
import { xmlTag } from "../xml.ts"
import { signS3Request, type S3Credentials } from "../sigv4.ts"

export interface S3DriverOptions extends Partial<S3Credentials> {
  /** Prefix of every object key of the mount, e.g. `cache/` (default none). */
  base?: string
}

/** The object operations the driver needs, from `Bun.S3Client` on bun or Hamur's SigV4 client elsewhere. */
interface S3Backend {
  get(key: string): Promise<Uint8Array | undefined>
  /** The first `HEADER_MAX` bytes, the object's whole size and its last write time. */
  head(key: string): Promise<{ bytes: Uint8Array; size: number; mtime?: Date } | undefined>
  put(key: string, bytes: Uint8Array): Promise<void>
  delete(key: string): Promise<void>
  list(prefix: string, continuationToken?: string): Promise<{ keys: string[]; next?: string }>
}

function bunBackend(connection: Partial<S3Credentials>): S3Backend {
  let client: Bun.S3Client | undefined
  const s3 = () => (client ??= new Bun.S3Client(connection))
  const isMissing = (error: unknown) =>
    (error as { code?: string })?.code === "NoSuchKey" || (error as { code?: string })?.code === "ENOENT"
  return {
    async get(key) {
      try {
        return await s3().file(key).bytes()
      } catch (error) {
        if (isMissing(error)) return undefined
        throw error
      }
    },
    async head(key) {
      let bytes: Uint8Array
      try {
        bytes = await s3().file(key).slice(0, HEADER_MAX).bytes()
      } catch (error) {
        if (isMissing(error)) return undefined
        throw error
      }
      const info = await s3().file(key).stat()
      return { bytes, size: info.size, mtime: info.lastModified }
    },
    async put(key, bytes) {
      await s3().write(key, bytes)
    },
    async delete(key) {
      await s3().delete(key)
    },
    async list(prefix, continuationToken) {
      const page = await s3().list({ prefix, ...(continuationToken ? { continuationToken } : {}) })
      return {
        keys: (page.contents ?? []).map(({ key }) => key),
        next: page.isTruncated ? page.nextContinuationToken : undefined,
      }
    },
  }
}

function credentialsFromEnv(options: Partial<S3Credentials>): S3Credentials {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {}
  const pick = <K extends keyof S3Credentials>(option: K, name: string) =>
    (options[option] as string | undefined) ?? env[`S3_${name}`] ?? env[`AWS_${name}`]
  const credentials = {
    ...options,
    bucket: pick("bucket", "BUCKET"),
    region: pick("region", "REGION"),
    endpoint: pick("endpoint", "ENDPOINT"),
    accessKeyId: pick("accessKeyId", "ACCESS_KEY_ID"),
    secretAccessKey: pick("secretAccessKey", "SECRET_ACCESS_KEY"),
    sessionToken: pick("sessionToken", "SESSION_TOKEN"),
  }
  for (const [option, name] of [
    ["bucket", "BUCKET"],
    ["accessKeyId", "ACCESS_KEY_ID"],
    ["secretAccessKey", "SECRET_ACCESS_KEY"],
  ] as const) {
    if (!credentials[option])
      throw new DiagnosticError(HAMUR_E2172, {
        driver: "s3",
        option: `"${option}" (or S3_${name} / AWS_${name} in the environment)`,
      })
  }
  return credentials as S3Credentials
}

function fetchBackend(options: Partial<S3Credentials>): S3Backend {
  let resolved: S3Credentials | undefined
  const credentials = () => (resolved ??= credentialsFromEnv(options))

  async function send(
    method: string,
    key: string,
    init: { query?: Record<string, string>; body?: Uint8Array<ArrayBuffer>; headers?: Record<string, string> } = {},
  ): Promise<Response> {
    return fetch(await signS3Request(credentials(), { method, key, ...init }))
  }

  async function failure(method: string, key: string, response: Response): Promise<Error> {
    const body = method === "HEAD" ? "" : await response.text()
    const code = xmlTag(body, "Code")
    const message = xmlTag(body, "Message")
    const error = new Error(
      `S3 ${method} s3://${credentials().bucket}/${key} failed: ${response.status} ${code ?? response.statusText}${message ? `: ${message}` : ""}`,
    )
    return Object.assign(error, { code: code ?? `HTTP${response.status}`, status: response.status })
  }

  return {
    async get(key) {
      const response = await send("GET", key)
      if (response.ok) return new Uint8Array(await response.arrayBuffer())
      const error = await failure("GET", key, response)
      if ((error as Error & { code: string }).code === "NoSuchKey") return undefined
      throw error
    },
    async head(key) {
      const response = await send("GET", key, { headers: { range: `bytes=0-${HEADER_MAX - 1}` } })
      if (!response.ok) {
        const error = await failure("GET", key, response)
        if ((error as Error & { code: string }).code === "NoSuchKey") return undefined
        throw error
      }
      const bytes = new Uint8Array(await response.arrayBuffer())
      const total = /\/(\d+)$/.exec(response.headers.get("content-range") ?? "")?.[1]
      const modified = response.headers.get("last-modified")
      return {
        bytes,
        size: response.status === 206 && total !== undefined ? Number(total) : bytes.length,
        ...(modified ? { mtime: new Date(modified) } : {}),
      }
    },
    async put(key, bytes) {
      const response = await send("PUT", key, { body: bytes as Uint8Array<ArrayBuffer> })
      if (!response.ok) throw await failure("PUT", key, response)
      await response.body?.cancel()
    },
    async delete(key) {
      const response = await send("DELETE", key)
      if (!response.ok && response.status !== 404) throw await failure("DELETE", key, response)
      await response.body?.cancel()
    },
    async list(prefix, continuationToken) {
      const query: Record<string, string> = {
        "list-type": "2",
        "encoding-type": "url",
        prefix,
        ...(continuationToken ? { "continuation-token": continuationToken } : {}),
      }
      const response = await send("GET", "", { query })
      if (!response.ok) throw await failure("GET", "", response)
      const xml = await response.text()
      // encoding-type=url lets a key hold characters XML 1.0 cannot; S3 writes a space as "+"
      const keys = [...xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)]
        .map((match) => xmlTag(match[1]!, "Key"))
        .filter((key): key is string => key !== undefined)
        .map((key) => decodeURIComponent(key.replace(/\+/g, " ")))
      return { keys, next: xmlTag(xml, "IsTruncated") === "true" ? xmlTag(xml, "NextContinuationToken") : undefined }
    },
  }
}

/**
 * One object per key at `<base><key>`, stored as `<expires ms or 0>\n<bytes>` (S3 has no per-object expiry time); an
 * expired object reads as absent and stays until a write, `removeItem`, `clear` or a bucket lifecycle rule removes it.
 * `Bun.S3Client` on bun, Hamur's SigV4 client over `fetch` elsewhere; options not given come from the `S3_*`/`AWS_*` env.
 */
export function s3Driver(
  options: S3DriverOptions = {},
  client: "bun" | "fetch" = typeof Bun === "undefined" ? "fetch" : "bun",
): StorageDriver {
  const { base = "", ...connection } = options
  const s3 = client === "bun" ? bunBackend(connection) : fetchBackend(connection)
  const full = (key: string) => `${base}${key}`

  async function read(key: string): Promise<Uint8Array | undefined> {
    const bytes = await s3.get(full(key))
    return bytes === undefined ? undefined : unwrap(bytes, `s3://${full(key)}`)
  }

  async function keysUnder(prefix: string): Promise<string[]> {
    const keys: string[] = []
    let continuationToken: string | undefined
    do {
      const page = await s3.list(full(prefix), continuationToken)
      for (const key of page.keys) {
        const own = key.slice(base.length)
        if (underPrefix(own, prefix)) keys.push(own)
      }
      continuationToken = page.next
    } while (continuationToken)
    return keys.sort()
  }

  return namedDriver("s3", {
    getItem: read,
    async setItem(key, value, expires) {
      await s3.put(full(key), wrap(value, expires))
    },
    hasItem: async (key) => (await read(key)) !== undefined,
    async removeItem(key) {
      await s3.delete(full(key))
    },
    async getKeys(prefix) {
      const keys: string[] = []
      for (const key of await keysUnder(prefix)) if ((await read(key)) !== undefined) keys.push(key)
      return keys
    },
    async clear(prefix) {
      for (const key of await keysUnder(prefix)) await s3.delete(full(key))
    },
    async getMeta(key) {
      const head = await s3.head(full(key))
      if (!head) return undefined
      const meta = wrappedMeta(head.bytes, head.size, `s3://${full(key)}`)
      return meta && { ...meta, ...(head.mtime ? { mtime: head.mtime } : {}) }
    },
  })
}

export default s3Driver
