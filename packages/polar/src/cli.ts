import { DiagnosticError, readEnvValues, useLogger, type HamurContext } from "hamur/kit"
import { absoluteUrl } from "hamur/server/internal"
import { checkPolar } from "./build/check.ts"
import { CONNECTION, connectionOf, dbCli } from "./build/migrations.ts"
import { chooseServer, requireSecrets, siteUrlOf } from "./build/server.ts"
import { resolvedOptions } from "./module.ts"
import type { ResolvedPolarOptions } from "./options.ts"
import { isAboutOne } from "./server/asking.ts"
import { createDeletions } from "./server/deletions.ts"
import { createEvents } from "./server/events.ts"
import { createOrders } from "./server/orders.ts"
import { createProducts } from "./server/products.ts"
import { readState } from "./server/read-state.ts"
import { callPolar, type PolarAccess, type PolarCall, type PolarDeps } from "./server/request.ts"
import { SETTLE } from "./server/settle.ts"
import { createSync } from "./server/sync.ts"
import { createUsage } from "./server/usage.ts"
import { HAMUR_E7207 } from "./diagnostics/HAMUR_E7207.ts"
import { HAMUR_E7228 } from "./diagnostics/HAMUR_E7228.ts"
import { HAMUR_E7229 } from "./diagnostics/HAMUR_E7229.ts"
import { HAMUR_E7230 } from "./diagnostics/HAMUR_E7230.ts"

export interface PolarCommand {
  command: "check" | "sync"
  /** `sync`: lists every customer of Polar first. */
  all?: boolean
  out(line: string): void
}

/** The milliseconds between two requests of `sync`: 300 a minute, and 60 in the sandbox, which leaves the app the rest of its calls. */
const PACE = { production: 200, sandbox: 1000 }
/** How long a Polar that answers no more is left alone, and how many times in a row. */
const PAUSE = 60_000
const MOST_PAUSES = 3
/** How long to wait before looking again whether another process is done with the list of customers. */
const HELD_PAUSE = 10_000

const DEPS: PolarDeps = {
  fetch: (url, init) => fetch(url, init),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  timeout: (ms) => AbortSignal.timeout(ms),
  now: () => performance.now(),
}

const plural = (count: number, one: string, many = `${one}s`): string => `${count} ${count === 1 ? one : many}`

interface Run {
  options: ResolvedPolarOptions
  hamur: HamurContext
  access: Extract<PolarAccess, { env?: unknown }>
  deps: PolarDeps
  out(line: string): void
}

async function runCheck({ options, hamur, access, deps, out }: Run): Promise<number> {
  const { dev, app } = hamur.options
  const siteUrl = siteUrlOf(hamur)
  if (!dev && siteUrl === undefined) throw new DiagnosticError(HAMUR_E7207, {})
  const { server } = access
  const differences = await checkPolar({
    notice: out,
    server,
    products: options.products,
    meters: options.meters,
    call: (method, path, request) => callPolar(access, method, path, request, deps),
    webhookUrl: dev || siteUrl === undefined ? undefined : absoluteUrl(siteUrl, app.baseURL, "/_hamur/polar/webhook"),
  })
  for (const { what, fix } of differences) {
    out(what)
    for (const line of fix) out(`  ${line}`)
  }
  if (dev) out("The webhook endpoint is not checked without --prod: Polar does not reach hamur dev")
  if (differences.length) {
    out(`${plural(differences.length, "difference")} between the config and Polar's ${server}`)
    return 1
  }
  out(`Polar's ${server} has what the config names`)
  return 0
}

/** Requests that start at least `pace` ms after one another. */
function paced(deps: PolarDeps, pace: number): PolarDeps {
  let next = 0
  return {
    ...deps,
    async fetch(url, init) {
      const wait = next - deps.now()
      next = Math.max(next, deps.now()) + pace
      if (wait > 0) await deps.sleep(wait)
      return deps.fetch(url, init)
    },
  }
}

async function runSync({ options, hamur, access, deps, out }: Run, all: boolean): Promise<number> {
  if ((await connectionOf(hamur)).connector === "d1")
    throw new DiagnosticError(HAMUR_E7230, { payload: all ? ' with { "payload": { "all": true } }' : "" })
  const { server } = access
  const slow = paced(deps, PACE[server])
  const databases = (await dbCli(hamur)).commandDatabases(hamur)!
  const stop = new AbortController()
  const interrupted = new Promise<void>((resolve) => stop.signal.addEventListener("abort", () => resolve()))
  const interrupt = () => stop.abort()
  process.once("SIGINT", interrupt)
  process.once("SIGTERM", interrupt)
  try {
    const db = databases.use(CONNECTION)
    const log = useLogger("polar")
    const done = new Set<string>()
    const missed = new Set<string>()
    const call: PolarCall = (method, path, request) => callPolar(access, method, path, request, slow)
    const base = {
      server,
      names: { products: options.products, meters: options.meters },
      database: () => db,
      call,
      async read(id: string) {
        try {
          const state = await readState(
            access,
            id,
            slow,
            Object.values(options.products).some((p) => p.per === "seat"),
          )
          done.add(id)
          missed.delete(id)
          return state
        } catch (error) {
          if (isAboutOne(error) && !done.has(id)) missed.add(id)
          throw error
        }
      },
      now: () => Date.now(),
      settle: SETTLE,
    }
    // The listeners are the app's, so its own next run of polar:sync tells what is written here.
    const events = {
      ...createEvents({ ...base, emit: async () => {}, later: () => {}, log: () => log }),
      tellDue: async () => {},
    }
    const products = createProducts(base)
    const orders = createOrders({ ...base, externalIdOf: products.externalIdOf, events, log: () => log })
    // Nobody asks here for whom to count or to delete; the run sends what the app wrote down.
    const sending = { ...base, later: () => {}, log: () => log }
    const usage = createUsage({ ...sending, sleep: deps.sleep, asked: async () => undefined })
    const deletions = createDeletions({ ...sending, usage })
    const sync = createSync({ ...base, events, orders, products, usage, deletions })
    const pause = (ms: number) => Promise.race([deps.sleep(ms), interrupted])
    // `--all` reads those again who were read before it was stopped.
    const again = all ? "run it again without --all" : "run it again"
    let pauses = 0
    let isTold = false
    for (let first = true; ; first = false) {
      const before = done.size
      const { read, stopped } = await sync.run({ signal: stop.signal, log, all: all && first })
      if (stop.signal.aborted) {
        out(`Stopped after ${plural(done.size, "customer")}; ${again} and it goes on from there`)
        return 1
      }
      const list = await sync.listLeft()
      const waiting = (await sync.due()).filter((id) => !done.has(id)).length
      // A clock ahead of Polar's has whoever was read due again at once.
      const isRepeated = read > 0 && done.size === before && !waiting
      if (!stopped && !list && (isRepeated || !(await sync.isDue()))) break
      if (!stopped && list === "held" && !waiting) {
        if (!isTold) out("Another polar:sync is at the list of Polar's customers; waiting until it is done")
        isTold = true
        await pause(HELD_PAUSE)
        continue
      }
      pauses = stopped && read === 0 ? pauses + 1 : 0
      if (pauses > MOST_PAUSES) {
        out(`Polar answers no more after ${plural(done.size, "customer")}; ${again} later and it goes on from there`)
        return 1
      }
      out(
        `Read ${plural(done.size, "customer")}, ${waiting} waiting${stopped ? "; Polar does not answer now, trying again in a minute" : ""}`,
      )
      if (stopped) await pause(PAUSE)
    }
    if (missed.size) {
      out(
        `Read ${plural(done.size, "customer")}; Polar did not answer for ${missed.size}, who are due again within an hour`,
      )
      return 1
    }
    out(`Read ${plural(done.size, "customer")}; nothing is due`)
    return 0
  } finally {
    process.off("SIGINT", interrupt)
    process.off("SIGTERM", interrupt)
    await databases.close()
  }
}

/**
 * The body of `hamur polar`, on a context `createContext` made with the dev config (or the production one for `--prod`).
 * Resolves to the exit code; a failure rejects with the message the CLI prints. `deps` is what a test puts in the place of the network.
 */
export async function runPolarCommand(
  { command, all = false, out }: PolarCommand,
  hamur: HamurContext,
  deps: PolarDeps = DEPS,
): Promise<number> {
  const options = resolvedOptions.get(hamur)
  if (!options) throw new DiagnosticError(HAMUR_E7229, {})
  const server = chooseServer(options.server, {
    dev: hamur.options.dev,
    testBuild: process.env.HAMUR_TEST_BUILD === "1",
  })
  if (server === "fake") throw new DiagnosticError(HAMUR_E7228, {})
  requireSecrets(options, ["accessToken"])
  const access = { server, accessToken: options.accessToken, env: await readEnvValues(hamur) }
  const run: Run = { options, hamur, access, deps, out }
  try {
    return await (command === "check" ? runCheck(run) : runSync(run, all))
  } catch (error) {
    // A visitor reads "Service Unavailable"; whoever runs the command reads why.
    const cause = error instanceof Error ? error.cause : undefined
    throw cause instanceof DiagnosticError ? cause : error
  }
}
