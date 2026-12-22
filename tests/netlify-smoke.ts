export {}

const base = process.argv[2]?.replace(/\/+$/, "")
if (!base) {
  console.error("usage: bun tests/netlify-smoke.ts <deploy-url>")
  process.exit(2)
}

const ATTEMPTS = 30
const DELAY = 4_000

async function get(path: string, init: RequestInit = {}): Promise<Response> {
  return (lastResponse = await fetch(base + path, { redirect: "manual", ...init }))
}

/** A fresh deploy answers 404 or 5xx, or does not resolve, for a while after the upload. */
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
let lastResponse: Response | undefined
async function check(name: string, run: () => Promise<void>): Promise<void> {
  try {
    await run()
    console.log(`ok   ${name}`)
  } catch (error) {
    failed++
    console.log(`FAIL ${name}: ${error instanceof Error ? error.message : String(error)}`)
    if (lastResponse)
      console.log(`     ${lastResponse.status} ${lastResponse.url} location: ${lastResponse.headers.get("location")}`)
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

await check(
  "prerendered page /about answers 200 with its body, after Netlify's pretty-URL redirect to /about/",
  async () => {
    const first = await warm("/about", (r) => r.status === 301 || r.status === 200)
    if (first.status === 301) {
      await first.body?.cancel()
      expectEqual(new URL(first.headers.get("location") ?? "", base).pathname, "/about/", "location")
    }
    const response = await warm("/about/", ok)
    expectEqual(response.status, 200, "status")
    expectIncludes(await response.text(), 'id="prerendered"', "body")
  },
)

await check("prerendered page /about/ carries the headers rule (x-hamur-smoke: static)", async () => {
  expectEqual((await get("/about/")).headers.get("x-hamur-smoke"), "static", "x-hamur-smoke")
})

await check("API /api/hello answers 200 JSON with its body", async () => {
  const response = await warm("/api/hello", ok)
  expectEqual(response.status, 200, "status")
  expectIncludes(response.headers.get("content-type") ?? "", "application/json", "content-type")
  expectIncludes(await response.text(), "netlify", "body")
})

await check("the function runs on Node 26", async () => {
  expectIncludes(await (await get("/api/hello")).text(), '"node":"v26.', "body")
})

await check("API /api/hello carries the headers rule (x-hamur-smoke: api)", async () => {
  expectEqual((await get("/api/hello")).headers.get("x-hamur-smoke"), "api", "x-hamur-smoke")
})

await check("redirect /old answers 308 with location /about", async () => {
  const response = await warm("/old", (r) => r.status === 308)
  expectEqual(response.status, 308, "status")
  expectEqual(new URL(response.headers.get("location") ?? "", base).pathname, "/about", "location")
})

await check("redirect keeps the query: /old?a=1 answers location /about?a=1", async () => {
  const location = (await get("/old?a=1")).headers.get("location") ?? ""
  const url = new URL(location, base)
  expectEqual(url.pathname + url.search, "/about?a=1", "location")
})

await check("a rewrite line answers /mirror/about/ with the prerendered /about/", async () => {
  const response = await warm("/mirror/about/", ok)
  expectIncludes(await response.text(), 'id="prerendered"', "body")
})

await check("a proxy line with a path before ** answers /extp/x with example.com's body", async () => {
  const response = await warm("/extp/x", (r) => r.status < 500)
  expectIncludes(await response.text(), "Example Domain", "body")
})

await check("unknown path answers 404", async () => {
  expectEqual((await warm("/no-such-page", (r) => r.status === 404)).status, 404, "status")
})

await check("cached /news answers 200 with its body", async () => {
  const response = await warm("/news", ok)
  expectEqual(response.status, 200, "status")
  expectIncludes(await response.text(), 'id="isr"', "body")
})

// Netlify consumes Netlify-CDN-Cache-Control and Netlify-Cache-Tag at its edge and never forwards them, so a client sees only cache-status.
await check("cached /news answers 200 twice and a later request is served from Netlify's cache", async () => {
  let cacheStatus = ""
  for (const request of ["first", "second"]) {
    const response = await get("/news")
    await response.body?.cancel()
    expectEqual(response.status, 200, `${request} status`)
    cacheStatus = response.headers.get("cache-status") ?? ""
    console.log(`     ${request}: cache-status ${cacheStatus}; cache-control ${response.headers.get("cache-control")}`)
  }
  for (let attempt = 0; attempt < 5 && !/hit/i.test(cacheStatus); attempt++) {
    await Bun.sleep(2_000)
    const later = await get("/news")
    await later.body?.cancel()
    cacheStatus = later.headers.get("cache-status") ?? ""
  }
  console.log(`     cache-status ${cacheStatus}`)
  if (!/hit/i.test(cacheStatus))
    throw new Error(`later requests never hit the cache (cache-status ${JSON.stringify(cacheStatus)})`)
})

if (failed) {
  const direct = await get("/.netlify/functions/server")
  console.log(`probe /.netlify/functions/server answers ${direct.status}`)
}

process.exit(failed ? 1 : 0)
