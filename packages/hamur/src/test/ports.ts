import { createServer } from "node:net"

// Browsers refuse port 10080.
const LOW = 11_000
const SPAN = 19_000
const given = new Set<number>()

function taken(port: number, hostname: string): boolean {
  try {
    Bun.serve({ port, hostname, fetch: () => new Response() }).stop(true)
    return false
  } catch (error) {
    return (error as { code?: unknown }).code === "EADDRINUSE"
  }
}

/**
 * A port nothing listens on, below the ports the OS hands to port 0 and to outgoing connections (32768 and up on Linux, 49152 and
 * up on macOS): a port from there can be taken by any socket of the machine before the process that was given it binds it.
 * macOS lets `localhost` bind a port another process holds on the wildcard or on the other loopback family, so all three are tried.
 */
export function freePort(): number {
  while (true) {
    const port = LOW + Math.floor(Math.random() * SPAN)
    if (given.has(port) || ["0.0.0.0", "127.0.0.1", "::1"].some((hostname) => taken(port, hostname))) continue
    given.add(port)
    return port
  }
}

/** A free port of `127.0.0.1` on any runtime; `freePort` needs Bun. */
export function pickPort(): Promise<number> {
  if (typeof Bun !== "undefined") return Promise.resolve(freePort())
  return new Promise((resolve, reject) => {
    const probe = createServer()
    probe.once("error", reject)
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as { port: number }
      probe.close(() => resolve(port))
    })
  })
}

export const PORT_IN_USE = /EADDRINUSE|Failed to start server|is in use/

/** Starts a server on a free port; when the start fails because that port was taken in the meantime, tries again on a new one. */
export async function startOnFreePort<T>(
  start: (port: number) => Promise<T>,
  attempts = 3,
  pick: () => number = freePort,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await start(pick())
    } catch (error) {
      if (attempt >= attempts || !PORT_IN_USE.test(String(error instanceof Error ? error.message : error))) throw error
    }
  }
}
