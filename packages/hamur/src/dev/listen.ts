import { networkInterfaces } from "node:os"

/** A `Bun.serve` failure with a message for the user and no stack. */
export class ListenError extends Error {}

const FALLBACK_PORTS = 10

const codeOf = (error: unknown) => (error as { code?: unknown } | undefined)?.code
const PROBE_HOSTS = ["0.0.0.0", "127.0.0.1", "::1"]

/**
 * macOS lets `localhost` bind a port another process holds on the wildcard or on the other loopback family, so a
 * successful bind proves nothing there; the port counts as in use when any of these binds is refused.
 */
export function inUse(port: number): boolean {
  for (const hostname of PROBE_HOSTS) {
    try {
      Bun.serve({ port, hostname, reusePort: false, fetch: () => new Response() }).stop(true)
    } catch (error) {
      if (codeOf(error) === "EADDRINUSE") return true
    }
  }
  return false
}

const busy = () => Object.assign(new Error("EADDRINUSE"), { code: "EADDRINUSE" })

/**
 * Calls `serve` with `port`. A busy explicit port (`--port`, `devServer.port`, `PORT`) is an error; a busy default port
 * moves up, at most 10 ports, then takes a port from the operating system; `log` names the port used.
 */
export function serveOnPort<T extends { port?: number }>(
  serve: (port: number) => T,
  options: { port: number; explicit: boolean; hostname?: string; log: (line: string) => void },
): T {
  const { port, explicit, hostname, log } = options
  const fixed = explicit || port === 0
  const last = fixed ? port : Math.min(port + FALLBACK_PORTS, 65535)
  for (let candidate = port; ; candidate++) {
    try {
      if (candidate !== 0 && inUse(candidate)) throw busy()
      const server = serve(candidate)
      if (candidate !== port) log(`Port ${port} is in use, using ${candidate}`)
      return server
    } catch (error) {
      const code = codeOf(error)
      if (code === "EADDRINUSE" && candidate < last) continue
      if (code === "EADDRINUSE" && !fixed)
        return serveOnFreePort(serve, `Ports ${port} – ${last} are in use; using `, log)
      if (code === "EADDRINUSE") throw new ListenError(`Port ${port} is in use; pick another with --port`)
      if (code === "EACCES") throw new ListenError(`Cannot listen on port ${candidate}: permission denied`)
      if (code === "EADDRNOTAVAIL") throw new ListenError(`Cannot listen on ${hostname}: address not available`)
      throw error
    }
  }
}

function serveOnFreePort<T extends { port?: number }>(
  serve: (port: number) => T,
  prefix: string,
  log: (line: string) => void,
): T {
  const server = serve(0)
  log(`${prefix}${server.port}.`)
  return server
}

export const isWildcardHost = (hostname: string | undefined) => hostname === "0.0.0.0" || hostname === "::"

/** The non-internal IPv4 addresses of this machine. */
export function networkAddresses(): string[] {
  return Object.values(networkInterfaces())
    .flat()
    .filter((address) => address?.family === "IPv4" && !address.internal)
    .map((address) => address!.address)
}

/** One URL per non-internal IPv4 address of this machine, for a server listening on a wildcard host. */
export function networkUrls(protocol: string, port: number): string[] {
  return networkAddresses().map((address) => `${protocol}//${address}:${port}/`)
}
