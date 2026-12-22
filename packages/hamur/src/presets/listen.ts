import { lstatSync, readFileSync, unlinkSync } from "node:fs"
import { DiagnosticError } from "../shared/diagnostics/index.ts"
import { HAMUR_E2084 } from "../shared/diagnostics/server/HAMUR_E2084.ts"
import { HAMUR_E2085 } from "../shared/diagnostics/server/HAMUR_E2085.ts"
import { HAMUR_E2159 } from "../shared/diagnostics/server/HAMUR_E2159.ts"
import { HAMUR_E2160 } from "../shared/diagnostics/server/HAMUR_E2160.ts"
import { HAMUR_E2161 } from "../shared/diagnostics/server/HAMUR_E2161.ts"
import type { RenderedPage, RenderPageOptions } from "../runtime/handler.ts"

/** `server.https`: each of `key`, `cert` and `ca` is PEM text, or a path when it does not start with `-----BEGIN`. */
export interface HttpsConfig {
  key?: string
  cert?: string
  ca?: string
  passphrase?: string
}

/** The files read: what `Bun.serve` takes as `tls` and `node:https` as options. */
export interface TlsMaterial {
  key: string
  cert: string
  ca?: string
  passphrase?: string
}

/** What `listen` of the bun and node entries takes; unset values are `PORT` (else 3000) and `HOST`. */
export interface ListenOptions {
  port?: number
  host?: string
}

/** A server `listen` started; `close` stops it and leaves the process and the app handler running. */
export interface Listening {
  url: string
  close(): Promise<void>
}

/** The named exports of the bun and node entries beside the default export. */
export interface EntryExports {
  fetch(request: Request): Promise<Response>
  listen(options?: ListenOptions): Promise<Listening>
  renderPage(request: Request, options?: RenderPageOptions): Promise<RenderedPage>
}

/** The URL of a server on `host` and `port`; an unset or wildcard host is reached as `localhost`. */
export function listenUrl(secure: boolean, host: string | undefined, port: number): string {
  const name =
    !host || host === "0.0.0.0" || host === "::"
      ? "localhost"
      : host.includes(":") && !host.startsWith("[")
        ? `[${host}]`
        : host
  return `${secure ? "https" : "http"}://${name}:${port}/`
}

/** Where the bun and node entries listen beyond `PORT` and `HOST`: set by `server.https` and `server.unix`. */
export interface ListenConfig {
  https?: HttpsConfig
  unix?: string
}

function pem(field: "key" | "cert" | "ca", value: string): string {
  if (value.trimStart().startsWith("-----BEGIN")) return value
  try {
    return readFileSync(value, "utf8")
  } catch (error) {
    throw new DiagnosticError(HAMUR_E2159, {
      field,
      value,
      reason: error instanceof Error ? error.message : String(error),
    })
  }
}

/** `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT` win over `server.https`; one of the two without the other is an error, neither is plain HTTP. */
export function resolveHttps(env: Record<string, string | undefined>, config?: HttpsConfig): TlsMaterial | undefined {
  const key = env.HAMUR_SSL_KEY || config?.key
  const cert = env.HAMUR_SSL_CERT || config?.cert
  if (!key && !cert) return undefined
  if (!key || !cert)
    throw new DiagnosticError(HAMUR_E2160, {
      missing: key ? "cert" : "key",
      variable: key ? "CERT" : "KEY",
    })
  return {
    key: pem("key", key),
    cert: pem("cert", cert),
    ...(config?.ca ? { ca: pem("ca", config.ca) } : {}),
    ...(config?.passphrase !== undefined ? { passphrase: config.passphrase } : {}),
  }
}

/** The protocols the bun server answers besides HTTP/1.1. */
export interface Protocols {
  http2: boolean
  http3: boolean
}

export function flag(env: Record<string, string | undefined>, name: string, config: boolean | undefined): boolean {
  const value = env[name]
  if (value === undefined || value === "") return config === true
  if (value === "1" || value === "true") return true
  if (value === "0" || value === "false") return false
  throw new DiagnosticError(HAMUR_E2161, { name, value: JSON.stringify(value) })
}

/** `HAMUR_HTTP2` and `HAMUR_HTTP3` win over `server.http2` and `server.http3`; HTTP/3 needs TLS and no Unix socket. */
export function resolveProtocols(
  env: Record<string, string | undefined>,
  config: Partial<Protocols> | undefined,
  listening: { tls: TlsMaterial | undefined; unix: string | undefined },
): Protocols {
  const http2 = flag(env, "HAMUR_HTTP2", config?.http2)
  const http3 = flag(env, "HAMUR_HTTP3", config?.http3)
  if (http3 && listening.unix) throw new DiagnosticError(HAMUR_E2085, {})
  if (http3 && !listening.tls) throw new DiagnosticError(HAMUR_E2084, {})
  return { http2, http3 }
}

/** `HAMUR_UNIX_SOCKET` wins over `server.unix`. */
export function unixSocketPath(env: Record<string, string | undefined>, config?: string): string | undefined {
  return env.HAMUR_UNIX_SOCKET || config || undefined
}

/** Removes a socket file nothing listens on; a live one, or a file that is not a socket, is left and rejected. */
export function claimUnixSocket(path: string): Promise<void> {
  let stat: ReturnType<typeof lstatSync>
  try {
    stat = lstatSync(path)
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "ENOENT" ? Promise.resolve() : Promise.reject(error)
  }
  if (!stat.isSocket()) return Promise.reject(new Error(`unix socket ${path} exists and is not a socket`))
  return import("node:net").then(
    ({ connect }) =>
      new Promise((resolve, reject) => {
        const probe = connect(path)
        probe.once("connect", () => {
          probe.destroy()
          reject(new Error(`unix socket ${path} is in use`))
        })
        probe.once("error", (error: NodeJS.ErrnoException) => {
          probe.destroy()
          if (error.code !== "ECONNREFUSED") return reject(error)
          try {
            unlinkSync(path)
            resolve()
          } catch (unlinkError) {
            if ((unlinkError as NodeJS.ErrnoException).code === "ENOENT") resolve()
            else reject(unlinkError)
          }
        })
      }),
  )
}
