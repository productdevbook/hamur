export {}

const base = process.argv[2]?.replace(/\/+$/, "")
if (!base) {
  console.error("usage: bun tests/cloudflare-smoke.ts <worker-url>")
  process.exit(2)
}

const ATTEMPTS = 45
const DELAY = 4_000
const WAIT = 10_000
const RANGE_ERROR =
  "Error: HAMUR_E2156 WebSocket peer state of /ws/:who is above Cloudflare's 2048-byte socket attachment; subscribe to fewer topics; see https://server.hamur.dev/errors/HAMUR_E2156"

async function get(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(base + path, { redirect: "manual", ...init })
}

/** A fresh Worker on workers.dev answers 404 or 5xx, or does not resolve, for a while after the deploy. */
async function warm(path: string, accept: (response: Response) => boolean): Promise<Response> {
  let last: Response | undefined
  let error: unknown
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    try {
      last = await get(path)
      if (accept(last)) return last
      await last.body?.cancel()
    } catch (cause) {
      error = cause
    }
    await Bun.sleep(DELAY)
  }
  if (last) return last
  throw error
}

let failed = 0
async function check(name: string, run: () => Promise<void>): Promise<void> {
  try {
    await run()
    console.log(`ok   ${name}`)
  } catch (error) {
    failed++
    console.log(`FAIL ${name}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

function expectEqual(actual: unknown, wanted: unknown, what: string): void {
  if (JSON.stringify(actual) !== JSON.stringify(wanted))
    throw new Error(`${what}: wanted ${JSON.stringify(wanted)}, got ${JSON.stringify(actual)}`)
}

function expectIncludes(text: string, wanted: string, what: string): void {
  if (!text.includes(wanted))
    throw new Error(`${what}: ${JSON.stringify(wanted)} not in ${JSON.stringify(text.slice(0, 200))}`)
}

interface Client {
  ws: WebSocket
  next(): Promise<string>
  closed: Promise<{ code: number; reason: string }>
}

const CONNECT_ATTEMPTS = 5
const CONNECT_DELAY = 1_000

/** A fresh deploy can refuse the first upgrades before its Durable Object is reachable. */
async function connect(who: string): Promise<Client> {
  const url = `${base!.replace(/^http/, "ws")}/ws/${who}`
  const failures: string[] = []
  for (let attempt = 1; attempt <= CONNECT_ATTEMPTS; attempt++) {
    try {
      return await open(url)
    } catch (error) {
      failures.push(`attempt ${attempt}: ${error instanceof Error ? error.message : String(error)}`)
      if (attempt < CONNECT_ATTEMPTS) await Bun.sleep(CONNECT_DELAY)
    }
  }
  throw new Error(`no socket on ${url} (${failures.join("; ")})`)
}

async function open(url: string): Promise<Client> {
  const ws = new WebSocket(url)
  const messages: string[] = []
  const waiting: Array<(message: string) => void> = []
  ws.onmessage = ({ data }) => {
    const waiter = waiting.shift()
    if (waiter) waiter(String(data))
    else messages.push(String(data))
  }
  let opened = false
  let error = ""
  const closed = new Promise<{ code: number; reason: string }>((resolve) => {
    ws.onclose = ({ code, reason }) => resolve({ code, reason })
  })
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(
      () => (ws.close(), reject(new Error(`not open within ${WAIT} ms${error ? `, error ${error}` : ""}`))),
      WAIT,
    )
    ws.onopen = () => ((opened = true), clearTimeout(timer), resolve())
    ws.onerror = (event) => {
      error = (event as ErrorEvent).message || event.type
    }
    void closed.then(({ code, reason }) => {
      if (opened) return
      clearTimeout(timer)
      reject(new Error(`closed ${code}${reason ? ` ${reason}` : ""}${error ? `, error ${error}` : ""}`))
    })
  })
  const next = () =>
    messages.length
      ? Promise.resolve(messages.shift()!)
      : new Promise<string>((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error(`no message on ${url} within ${WAIT} ms`)), WAIT)
          waiting.push((message) => (clearTimeout(timer), resolve(message)))
        })
  return { ws, next, closed }
}

async function withClients(names: string[], run: (clients: Client[]) => Promise<void>): Promise<void> {
  const clients: Client[] = []
  try {
    for (const name of names) {
      const client = await connect(name)
      clients.push(client)
      expectEqual(await client.next(), `hi ${name}`, `open of ${name}`)
    }
    await run(clients)
  } finally {
    for (const client of clients) client.ws.close(1000)
  }
}

const ok = (response: Response) => response.status === 200

const READY_ROUNDS = 5

/** workers.dev serves a new Worker from some machines before others, so one good answer does not mean the next one is good. */
async function settle(): Promise<void> {
  let rounds = 0
  for (let attempt = 0; attempt < ATTEMPTS && rounds < READY_ROUNDS; attempt++) {
    try {
      const response = await get("/api/hello")
      await response.body?.cancel()
      if (!ok(response)) throw new Error(`/api/hello answered ${response.status}`)
      const { ws } = await open(`${base!.replace(/^http/, "ws")}/ws/ready`)
      ws.close(1000)
      rounds++
    } catch {
      rounds = 0
      await Bun.sleep(DELAY)
    }
  }
  console.log(rounds === READY_ROUNDS ? "the Worker is ready" : "the Worker did not settle; checking it anyway")
}

await settle()

await check("SSR page / answers 200 HTML with its body", async () => {
  const response = await warm("/", ok)
  expectEqual(response.status, 200, "status")
  expectIncludes(response.headers.get("content-type") ?? "", "text/html", "content-type")
  expectIncludes(await response.text(), 'id="ssr"', "body")
})

await check("a prerendered page /static answers 200 HTML, and a rewrite answers /mirror/static with it", async () => {
  for (const path of ["/static", "/mirror/static"]) {
    const response = await warm(path, ok)
    expectIncludes(response.headers.get("content-type") ?? "", "text/html", `${path} content-type`)
    expectIncludes(await response.text(), 'id="prerendered"', `${path} body`)
  }
})

await check("API /api/hello answers 200 JSON with its body", async () => {
  const response = await warm("/api/hello", ok)
  expectEqual(response.status, 200, "status")
  expectIncludes(response.headers.get("content-type") ?? "", "application/json", "content-type")
  expectEqual(await response.json(), { hello: "cloudflare" }, "body")
})

await check("a rewrite answers /mirror/smoke.txt with the public file /smoke.txt", async () => {
  const response = await warm("/mirror/smoke.txt", ok)
  expectIncludes(await response.text(), "hamur smoke file", "body")
})

await check("unknown path answers 404", async () => {
  expectEqual((await warm("/no-such-page", (r) => r.status === 404)).status, 404, "status")
})

await check("a plain GET on the WebSocket route answers 426", async () => {
  const response = await warm("/ws/plain", (r) => r.status === 426)
  await response.body?.cancel()
  expectEqual(response.status, 426, "status")
})

await check(
  "WebSocket echo: open greets with the route param, a message is echoed, the client close is 1000",
  async () => {
    const client = await connect("echo")
    expectEqual(await client.next(), "hi echo", "open")
    client.ws.send("x")
    expectEqual(await client.next(), "echo x", "echo")
    client.ws.close(1000, "done")
    expectEqual((await client.closed).code, 1000, "close code")
  },
)

await check("a peer's publish reaches both other subscribers", () =>
  withClients(["a", "b", "c"], async ([a, b, c]) => {
    for (const client of [a!, b!, c!]) {
      client.ws.send("join")
      expectEqual(await client.next(), "joined", "join")
    }
    c!.ws.send("say hi")
    expectEqual([await a!.next(), await b!.next()], ["c: hi", "c: hi"], "published")
  }),
)

await check("a route's publish from /api/announce reaches both subscribers", () =>
  withClients(["d", "e"], async ([d, e]) => {
    for (const client of [d!, e!]) {
      client.ws.send("join")
      expectEqual(await client.next(), "joined", "join")
    }
    const response = await warm("/api/announce", ok)
    expectEqual(await response.json(), { sent: true }, "announce")
    expectEqual([await d!.next(), await e!.next()], ['{"news":1}', '{"news":1}'], "published")
  }),
)

await check("a subscribe above the 2048-byte attachment answers HAMUR_E2156 and adds no topic", () =>
  withClients(["f"], async ([f]) => {
    f!.ws.send("fill")
    const answer = JSON.parse(await f!.next())
    expectEqual([answer.error, answer.added], [RANGE_ERROR, false], "subscribe")
    f!.ws.send("x")
    expectEqual(await f!.next(), "echo x", "the socket stays open")
  }),
)

await check("subscribes of 100-byte topics are kept up to the 2048-byte estimate, then answer HAMUR_E2156", () =>
  withClients(["g"], async ([g]) => {
    g!.ws.send("grow")
    const answer = JSON.parse(await g!.next())
    console.log(`     ${answer.count} topics of 100 bytes kept`)
    expectEqual(answer.error, RANGE_ERROR, "error")
    if (answer.count < 16)
      throw new Error(`only ${answer.count} topics kept; the platform refuses attachments well below 2048 bytes`)
  }),
)

process.exit(failed ? 1 : 0)
