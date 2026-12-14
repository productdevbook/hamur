import { DiagnosticError } from "../../../shared/diagnostic-link.ts"
import { HAMUR_E2172 } from "../../../shared/diagnostics/server/HAMUR_E2172.ts"
import { HAMUR_E2180 } from "../../../shared/diagnostics/server/HAMUR_E2180.ts"
import { HAMUR_E2181 } from "../../../shared/diagnostics/server/HAMUR_E2181.ts"
import { HAMUR_E2182 } from "../../../shared/diagnostics/server/HAMUR_E2182.ts"
import { azureAuthorization } from "../azure-shared-key.ts"
import { HEADER_MAX, unwrap, wrap, wrappedMeta } from "../envelope.ts"
import { namedDriver, type StorageDriver } from "../index.ts"
import { underPrefix } from "../keys.ts"
import { xmlTag, xmlText } from "../xml.ts"

export interface AzureBlobDriverOptions {
  /** `AZURE_STORAGE_ACCOUNT` when not given. */
  accountName?: string
  /** The container, which must exist. */
  containerName: string
  /** The base64 account key, signed with Shared Key; `AZURE_STORAGE_KEY` when neither it nor `sasToken` is given. */
  accountKey?: string
  /** A SAS token (`sv=…&sig=…`, with or without the leading `?`) added to every request; `AZURE_STORAGE_SAS_TOKEN` when neither it nor `accountKey` is given. */
  sasToken?: string
  /** Prefix of every blob name of the mount, e.g. `cache/` (default none). */
  base?: string
  /** Default `https://<accountName>.blob.core.windows.net`; Azurite gives `http://127.0.0.1:10000/<accountName>`. */
  endpoint?: string
}

const SERVICE_VERSION = "2026-04-06"
const LIST_PAGE = 5000

function connectionFrom(options: AzureBlobDriverOptions) {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {}
  const accountName = options.accountName ?? env.AZURE_STORAGE_ACCOUNT
  if (!accountName)
    throw new DiagnosticError(HAMUR_E2172, {
      driver: "azure-blob",
      option: '"accountName" (or AZURE_STORAGE_ACCOUNT in the environment)',
    })
  if (!options.containerName)
    throw new DiagnosticError(HAMUR_E2172, { driver: "azure-blob", option: '"containerName"' })
  if (options.accountKey && options.sasToken) throw new DiagnosticError(HAMUR_E2180, {})
  const explicit = options.accountKey || options.sasToken
  const accountKey = options.accountKey || (explicit ? undefined : env.AZURE_STORAGE_KEY)
  const sasToken = options.sasToken || (explicit || accountKey ? undefined : env.AZURE_STORAGE_SAS_TOKEN)
  if (!accountKey && !sasToken)
    throw new DiagnosticError(HAMUR_E2172, {
      driver: "azure-blob",
      option: '"accountKey" or "sasToken" (or AZURE_STORAGE_KEY / AZURE_STORAGE_SAS_TOKEN in the environment)',
    })
  if (accountKey && !/^[A-Za-z0-9+/]+={0,2}$/.test(accountKey)) throw new DiagnosticError(HAMUR_E2181, {})
  const endpoint = (options.endpoint ?? `https://${accountName}.blob.core.windows.net`).replace(/\/+$/, "")
  return {
    accountName,
    containerName: options.containerName,
    accountKey,
    sasToken: sasToken?.replace(/^\?/, ""),
    endpoint,
  }
}

/**
 * One block blob per key at `<base><key>` in the container, stored as `<expires ms or 0>\n<bytes>` (Blob has no per-blob
 * expiry time here): an expired blob reads as absent and stays until a write, `removeItem`, `clear` or a lifecycle rule
 * removes it. The Blob REST API over `fetch`, signed with Shared Key by `crypto.subtle` or authorized by a SAS token.
 */
export function azureBlobDriver(options: AzureBlobDriverOptions): StorageDriver {
  const { base = "" } = options
  let resolved: ReturnType<typeof connectionFrom> | undefined
  const connection = () => (resolved ??= connectionFrom(options))
  const full = (key: string) => `${base}${key}`

  async function send(
    method: string,
    blob: string,
    init: { query?: Record<string, string>; body?: Uint8Array<ArrayBuffer>; headers?: Record<string, string> } = {},
  ): Promise<Response> {
    const { accountName, containerName, accountKey, sasToken, endpoint } = connection()
    if (blob.split("/").some((segment) => segment === "." || segment === "..")) {
      throw new DiagnosticError(HAMUR_E2182, { what: "Azure blob name", key: blob })
    }
    const path = blob === "" ? "" : `/${blob.split("/").map(encodeURIComponent).join("/")}`
    const url = new URL(`${endpoint}/${encodeURIComponent(containerName)}${path}`)
    const query = [
      ...Object.entries(init.query ?? {}).map(
        ([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`,
      ),
      ...(sasToken ? [sasToken] : []),
    ]
    if (query.length) url.search = query.join("&")
    const headers = new Headers({
      "x-ms-version": SERVICE_VERSION,
      "x-ms-date": new Date().toUTCString(),
      ...init.headers,
    })
    if (accountKey) {
      const signed = new Headers(headers)
      if (init.body) signed.set("content-length", String(init.body.length))
      headers.set("authorization", await azureAuthorization({ method, url, headers: signed, accountName }, accountKey))
    }
    return fetch(url, { method, headers, ...(init.body ? { body: init.body } : {}) })
  }

  async function failure(
    method: string,
    blob: string,
    response: Response,
  ): Promise<Error & { code: string; status: number }> {
    const body = method === "HEAD" ? "" : await response.text()
    const code = response.headers.get("x-ms-error-code") ?? xmlTag(body, "Code")
    const message = xmlTag(body, "Message")?.split("\n")[0]
    const error = new Error(
      `Azure Blob ${method} ${connection().containerName}/${blob} failed: ${response.status} ${code ?? response.statusText}${message ? `: ${message}` : ""}`,
    )
    return Object.assign(error, { code: code ?? `HTTP${response.status}`, status: response.status })
  }

  async function missingOr(method: string, blob: string, response: Response): Promise<undefined> {
    const error = await failure(method, blob, response)
    if (error.code === "BlobNotFound") return undefined
    throw error
  }

  async function get(blob: string): Promise<Uint8Array | undefined> {
    const response = await send("GET", blob)
    return response.ok ? new Uint8Array(await response.arrayBuffer()) : missingOr("GET", blob, response)
  }

  async function live(key: string): Promise<Uint8Array | undefined> {
    const bytes = await get(full(key))
    return bytes === undefined ? undefined : unwrap(bytes, `azure-blob:${connection().containerName}/${full(key)}`)
  }

  async function keysUnder(prefix: string): Promise<string[]> {
    const keys: string[] = []
    let marker: string | undefined
    do {
      const response = await send("GET", "", {
        query: {
          restype: "container",
          comp: "list",
          maxresults: String(LIST_PAGE),
          prefix: full(prefix),
          ...(marker ? { marker } : {}),
        },
      })
      if (!response.ok) throw await failure("GET", "", response)
      const xml = await response.text()
      for (const match of xml.matchAll(/<Blob>\s*<Name( Encoded="true")?>([\s\S]*?)<\/Name>/g)) {
        const text = xmlText(match[2]!)
        const own = (match[1] ? decodeURIComponent(text) : text).slice(base.length)
        if (underPrefix(own, prefix)) keys.push(own)
      }
      marker = xmlTag(xml, "NextMarker") || undefined
    } while (marker)
    return keys.sort()
  }

  async function remove(key: string): Promise<void> {
    const response = await send("DELETE", full(key))
    if (!response.ok) await missingOr("DELETE", full(key), response)
    else await response.body?.cancel()
  }

  return namedDriver("azure-blob", {
    getItem: live,
    async setItem(key, value, expires) {
      const response = await send("PUT", full(key), {
        body: wrap(value, expires) as Uint8Array<ArrayBuffer>,
        headers: { "x-ms-blob-type": "BlockBlob", "content-type": "application/octet-stream" },
      })
      if (!response.ok) throw await failure("PUT", full(key), response)
      await response.body?.cancel()
    },
    hasItem: async (key) => (await live(key)) !== undefined,
    removeItem: remove,
    async getKeys(prefix) {
      const keys: string[] = []
      for (const key of await keysUnder(prefix)) if ((await live(key)) !== undefined) keys.push(key)
      return keys
    },
    async clear(prefix) {
      for (const key of await keysUnder(prefix)) await remove(key)
    },
    async getMeta(key) {
      const response = await send("GET", full(key), { headers: { "x-ms-range": `bytes=0-${HEADER_MAX - 1}` } })
      if (!response.ok) return missingOr("GET", full(key), response)
      const bytes = new Uint8Array(await response.arrayBuffer())
      const total = /\/(\d+)$/.exec(response.headers.get("content-range") ?? "")?.[1]
      const meta = wrappedMeta(
        bytes,
        response.status === 206 && total !== undefined ? Number(total) : bytes.length,
        `azure-blob:${connection().containerName}/${full(key)}`,
      )
      const modified = response.headers.get("last-modified")
      return meta && { ...meta, ...(modified ? { mtime: new Date(modified) } : {}) }
    },
  })
}

export default azureBlobDriver
