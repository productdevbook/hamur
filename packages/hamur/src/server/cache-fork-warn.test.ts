import { expect, test } from "bun:test"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { trackDirectory } from "../../../../tests/utils/processes.ts"

const here = (name: string) => JSON.stringify(join(import.meta.dir, name))

const ENTRY = [
  `import { cachedHandler } from ${here("cache.ts")}`,
  `import { createEvent, eventInternals } from ${here("event.ts")}`,
  `import { runHandler } from ${here("handler.ts")}`,
  `import { getCookie } from ${here("cookie.ts")}`,
  `import { getRequestHeader, getRequestIP } from ${here("utils.ts")}`,
  `import { getUserAgent } from ${here("user-agent.ts")}`,
  `import { getRequestGeo } from ${here("geo.ts")}`,
  `import { useSession } from ${here("session.ts")}`,
  `import { memoryDriver } from ${here("storage/drivers/memory.ts")}`,
  `import { mountStorage } from ${here("storage/index.ts")}`,
  `import { createLogger } from ${here("../log/index.ts")}`,
  `mountStorage("fork-warn", memoryDriver())`,
  `const records = []`,
  `const logger = createLogger({ level: "trace", sink: { write: (record) => void records.push(record) } })`,
  `let own = true`,
  `const attempt = async (read) => { try { await read() } catch {} }`,
  `const handler = cachedHandler(async (event) => {`,
  `  own = Object.getOwnPropertyDescriptor(event.request, "headers") !== undefined`,
  `  await attempt(() => getCookie(event, "sid"))`,
  `  await attempt(() => getRequestHeader(event, "Accept-Language"))`,
  `  await attempt(() => getRequestHeader(event, "x-keep"))`,
  `  await attempt(() => event.request.headers.get("x-direct"))`,
  `  await attempt(() => useSession(event, { password: "p".repeat(32) }))`,
  `  await attempt(() => getRequestIP(event))`,
  `  await attempt(() => getUserAgent(event))`,
  `  await attempt(() => getRequestGeo(event))`,
  `  return "ok"`,
  `}, { maxAge: 60, base: "fork-warn", varies: ["x-keep"], getKey: () => String(Math.random()) })`,
  `for (let round = 0; round < 2; round++) {`,
  `  const event = createEvent(new Request("http://localhost/x", { headers: { cookie: "sid=1", "x-keep": "1" } }), { telemetry: { logger, requestIdHeader: "x-request-id" } })`,
  `  eventInternals(event).cachePattern = "/x"`,
  `  await runHandler(handler, event)`,
  `}`,
  `console.log(JSON.stringify({ own, warned: records.filter((record) => record.level === "warn").map((record) => record.msg) }))`,
].join("\n")

async function run(dev: boolean): Promise<{ own: boolean; warned: string[] }> {
  const dir = trackDirectory(join(tmpdir(), `hamur-fork-warn-${crypto.randomUUID()}`))
  const entry = join(dir, "entry.ts")
  await Bun.write(entry, ENTRY)
  const ran = Bun.spawnSync([process.execPath, ...(dev ? ["--define", "import.meta.dev:true"] : []), entry])
  expect(ran.stderr.toString()).toBe("")
  return JSON.parse(ran.stdout.toString())
}

const message = (what: string) =>
  diagnostic(
    "HAMUR_W2088",
    `/x read ${what} in a cached render, which drops it; list it in routeRules["/x"].cache.varies or read it outside the cached render`,
  )
const runs = { dev: run(true), production: run(false) }

test("hamur dev warns for exactly the reads the user made, once each across two renders", async () => {
  expect(await runs.dev).toEqual({
    own: true,
    warned: [
      message('the cookie "sid"'),
      message('the header "accept-language"'),
      message('the header "x-direct"'),
      message("the session"),
      message("the client address"),
      message("the user agent"),
      message("the request geolocation"),
    ],
  })
})

test("a build watches nothing: the fork keeps its own headers and nothing warns", async () => {
  expect(await runs.production).toEqual({ own: false, warned: [] })
})
