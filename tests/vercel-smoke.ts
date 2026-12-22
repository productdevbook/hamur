export {}

const base = process.argv[2]?.replace(/\/+$/, "")
if (!base) {
  console.error("usage: bun tests/vercel-smoke.ts <deployment-url>")
  process.exit(2)
}

const ATTEMPTS = 30
const DELAY = 4_000

async function get(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(base + path, { redirect: "manual", ...init })
}

/** A fresh deployment answers 404, 5xx, or 200 with Vercel's own preview page for a few seconds while it propagates. */
const placeholder = (response: Response) =>
  response.headers.get("content-security-policy")?.includes("instant-preview-site") === true
async function warm(path: string, accept: (response: Response) => boolean): Promise<Response> {
  let last: Response | undefined
  let error: unknown
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    try {
      last = await get(path)
      if (accept(last) && !placeholder(last)) return last
      await last.body?.cancel()
    } catch (cause) {
      error = cause
    }
    await Bun.sleep(DELAY)
  }
  if (last) return get(path)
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
  if (actual !== wanted) throw new Error(`${what}: wanted ${JSON.stringify(wanted)}, got ${JSON.stringify(actual)}`)
}

function expectIncludes(text: string, wanted: string, what: string): void {
  if (!text.includes(wanted))
    throw new Error(`${what}: ${JSON.stringify(wanted)} not in ${JSON.stringify(text.slice(0, 200))}`)
}

const ok = (response: Response) => response.status === 200

await check("SSR page / answers 200 with its body", async () => {
  const response = await warm("/", ok)
  expectEqual(response.status, 200, "status")
  expectIncludes(response.headers.get("content-type") ?? "", "text/html", "content-type")
  expectIncludes(await response.text(), 'id="ssr"', "body")
})

await check("every answer carries x-vercel-id", async () => {
  expectEqual(Boolean((await get("/")).headers.get("x-vercel-id")), true, "x-vercel-id on /")
})

await check("prerendered page /about answers 200 with its body", async () => {
  const response = await warm("/about", ok)
  expectEqual(response.status, 200, "status")
  expectIncludes(await response.text(), 'id="prerendered"', "body")
})

await check("prerendered page /about carries the headers route (x-hamur-smoke: static)", async () => {
  expectEqual((await get("/about")).headers.get("x-hamur-smoke"), "static", "x-hamur-smoke")
})

await check("API /api/hello answers 200 JSON with its body", async () => {
  const response = await warm("/api/hello", ok)
  expectEqual(response.status, 200, "status")
  expectIncludes(response.headers.get("content-type") ?? "", "application/json", "content-type")
  expectIncludes(await response.text(), "vercel", "body")
})

await check("the function runs on Node 26", async () => {
  expectIncludes(await (await get("/api/hello")).text(), '"node":"v26.', "body")
})

await check("API /api/hello carries the headers route (x-hamur-smoke: api)", async () => {
  expectEqual((await get("/api/hello")).headers.get("x-hamur-smoke"), "api", "x-hamur-smoke")
})

await check("a path under a function rule still answers 200 JSON: /api/long/status", async () => {
  const response = await warm("/api/long/status", ok)
  expectEqual(response.status, 200, "status")
  expectIncludes(await response.text(), "vercel", "body")
})

await check("redirect /old answers 308 with location /about", async () => {
  const response = await warm("/old", (r) => r.status === 308)
  expectEqual(response.status, 308, "status")
  const location = response.headers.get("location") ?? ""
  expectEqual(new URL(location, base).pathname, "/about", "location")
})

await check("a literal redirect target drops the query: /old?a=1 answers location /about", async () => {
  const location = (await get("/old?a=1")).headers.get("location") ?? ""
  const url = new URL(location, base)
  expectEqual(url.pathname + url.search, "/about", "location")
})

await check("a ** redirect target keeps the query: /moved/x?a=1 answers 308 with location /about/x?a=1", async () => {
  const response = await warm("/moved/x?a=1", (r) => r.status === 308)
  expectEqual(response.status, 308, "status")
  const url = new URL(response.headers.get("location") ?? "", base)
  expectEqual(url.pathname + url.search, "/about/x?a=1", "location")
})

await check(
  "an external proxy rule is answered by the CDN: /ext has example.com's body and no function ran",
  async () => {
    const response = await warm("/ext", ok)
    const body = await response.text()
    const hops = (response.headers.get("x-vercel-id") ?? "").split("::").filter(Boolean)
    const matched = response.headers.get("x-matched-path")
    if (!body.includes("Example Domain") || hops.length > 2 || matched === "/__hamur") explain(response, body)
    expectIncludes(body, "Example Domain", "body")
    expectEqual(matched === "/__hamur", false, "x-matched-path names the function")
    expectEqual(
      hops.length <= 2,
      true,
      `x-vercel-id ${JSON.stringify(response.headers.get("x-vercel-id"))} has a function region`,
    )
  },
)

/** Whether Vercel answered without a function: no function region in `x-vercel-id` and no match on the catch-all. */
const atCdn = (response: Response) =>
  (response.headers.get("x-vercel-id") ?? "").split("::").filter(Boolean).length <= 2 &&
  response.headers.get("x-matched-path") !== "/__hamur"

await check(
  "a ** redirect is answered by the CDN: /moved/y?b=2 answers 308 to /about/y?b=2 and no function ran",
  async () => {
    const response = await warm("/moved/y?b=2", (r) => r.status === 308)
    if (!atCdn(response)) explain(response, "")
    const url = new URL(response.headers.get("location") ?? "", base)
    expectEqual(url.pathname + url.search, "/about/y?b=2", "location")
    expectEqual(atCdn(response), true, "answered without a function")
  },
)

await check(
  "a rewrite to a file of static/ is answered by the CDN: /mirror/smoke.txt has /smoke.txt's body",
  async () => {
    const response = await warm("/mirror/smoke.txt", ok)
    const body = await response.text()
    if (!body.includes("hamur smoke file") || !atCdn(response)) explain(response, body)
    expectIncludes(body, "hamur smoke file", "body")
    expectEqual(atCdn(response), true, "answered without a function")
  },
)

await check("a rewrite to a prerendered page answers its body: /mirror/about has /about's body", async () => {
  const response = await warm("/mirror/about", ok)
  const body = await response.text()
  if (!body.includes('id="prerendered"')) explain(response, body)
  expectIncludes(body, 'id="prerendered"', "body")
})

await check("a proxy with a path before ** is answered by the CDN: /extp/x has example.com's body", async () => {
  const response = await warm("/extp/x", (r) => r.status < 500)
  const body = await response.text()
  if (!body.includes("Example Domain") || !atCdn(response)) explain(response, body)
  expectIncludes(body, "Example Domain", "body")
  expectEqual(atCdn(response), true, "answered without a function")
})

await check(
  "a proxy whose target starts with a static env() value is answered by the CDN: /exte/ has example.com's body",
  async () => {
    const response = await warm("/exte/", ok)
    const body = await response.text()
    if (!body.includes("Example Domain") || !atCdn(response)) explain(response, body)
    expectIncludes(body, "Example Domain", "body")
    expectEqual(atCdn(response), true, "answered without a function")
  },
)

await check("unknown path answers 404", async () => {
  expectEqual((await warm("/no-such-page", (r) => r.status === 404)).status, 404, "status")
})

/** What Vercel answered, for a failed check of a route it routes: the status, its routing headers and the start of the body. */
function explain(response: Response, body: string): void {
  console.log(`     status ${response.status}`)
  for (const [name, value] of response.headers) {
    if (name.startsWith("x-vercel-") || name === "x-matched-path" || name === "content-type")
      console.log(`     ${name}: ${value}`)
  }
  console.log(`     body: ${JSON.stringify(body.slice(0, 300))}`)
}

await check("ISR /news answers 200 with its body", async () => {
  const response = await warm("/news", ok)
  const body = await response.text()
  if (response.status !== 200 || !body.includes('id="isr"')) explain(response, body)
  expectEqual(response.status, 200, "status")
  expectIncludes(body, 'id="isr"', "body")
})

await check("ISR /news: x-vercel-cache is MISS then HIT, or STALE", async () => {
  const first = await get("/news")
  await first.body?.cancel()
  const firstCache = first.headers.get("x-vercel-cache")
  if (!["MISS", "HIT", "STALE", "PRERENDER"].includes(firstCache ?? ""))
    throw new Error(`first request: x-vercel-cache ${JSON.stringify(firstCache)}`)
  let secondCache: string | null = null
  for (let attempt = 0; attempt < 5; attempt++) {
    const second = await get("/news")
    await second.body?.cancel()
    secondCache = second.headers.get("x-vercel-cache")
    if (secondCache === "HIT" || secondCache === "STALE") break
    await Bun.sleep(2_000)
  }
  if (secondCache !== "HIT" && secondCache !== "STALE")
    throw new Error(`first ${firstCache}, later requests never HIT or STALE (last ${secondCache})`)
  console.log(`     x-vercel-cache ${firstCache} then ${secondCache}`)
})

process.exit(failed ? 1 : 0)
