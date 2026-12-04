import { createServer } from "node:net"

export function freePort(): number {
  const probe = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response() })
  const port = probe.port!
  probe.stop(true)
  return port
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
