import { freePort as anyFreePort, startOnFreePort as startOn } from "../../packages/hamur/src/test/ports.ts"

export { PORT_IN_USE } from "../../packages/hamur/src/test/ports.ts"

const WORKERS = 16
const given = new Set<number>()

/**
 * A free port that no other start of this run gets. Bun binds a production server with `SO_REUSEPORT`, so a second one on the
 * same port does not fail: the two share the requests.
 */
export function freePort(worker = Number(process.env.BUN_TEST_WORKER_ID ?? 0)): number {
  for (;;) {
    const port = anyFreePort()
    // Linux hands out ports of one parity first, so the lowest bit does not tell workers apart.
    if ((port >> 1) % WORKERS !== worker % WORKERS || given.has(port)) continue
    given.add(port)
    return port
  }
}

export const startOnFreePort = <T>(start: (port: number) => Promise<T>, attempts?: number): Promise<T> =>
  startOn(start, attempts, freePort)
