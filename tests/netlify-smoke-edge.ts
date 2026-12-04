export {}

const base = process.argv[2]?.replace(/\/+$/, "")
if (!base) {
  console.error("usage: bun tests/netlify-smoke-edge.ts <deploy-url>")
  process.exit(2)
}

const ATTEMPTS = 30
const DELAY = 4_000

/** A fresh deploy answers 404 or 5xx, or does not resolve, for a while after the upload. */
let last: { status: number; url: string; headers: string; body: string } | undefined
async function record(response: Response): Promise<void> {
  last = {
    status: response.status,
    url: response.url,
    headers: [...response.headers].map(([name, value]) => `${name}: ${value}`).join("\n       "),
    body: (await response.clone().text()).slice(0, 500),
  }
}

async function warm(path: string): Promise<Response> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    try {
      const response = await fetch(base + path)
      await record(response)
      if (response.status === 200) return response
    } catch {}
    await Bun.sleep(DELAY)
  }
  const response = await fetch(base + path)
  await record(response)
  return response
}

let failed = 0
async function check(name: string, run: () => Promise<void>): Promise<void> {
  try {
    await run()
    console.log(`ok   ${name}`)
  } catch (error) {
    failed++
    console.log(`FAIL ${name}: ${error instanceof Error ? error.message : String(error)}`)
    if (last)
      console.log(`     ${last.status} ${last.url}\n       ${last.headers}\n     body: ${JSON.stringify(last.body)}`)
  }
}

await check("SSR page / answers 200 from the Edge Function", async () => {
  const response = await warm("/")
  if (response.status !== 200) throw new Error(`status: wanted 200, got ${response.status}`)
  const body = await response.text()
  if (!body.includes('id="ssr"')) throw new Error(`body: no id="ssr" in ${JSON.stringify(body.slice(0, 200))}`)
  console.log(`     x-nf-edge-functions: ${response.headers.get("x-nf-edge-functions")}`)
})

await check("handler /api/runtime runs on Deno, which only Edge Functions do", async () => {
  const response = await warm("/api/runtime")
  const answer = (await response.json()) as { deno: boolean }
  if (answer.deno !== true) throw new Error(`wanted { deno: true }, got ${JSON.stringify(answer)}`)
})

await check("prerendered /about is served as a file, not by the function", async () => {
  const response = await warm("/about/")
  const body = await response.text()
  if (!body.includes('id="prerendered"'))
    throw new Error(`body: no id="prerendered" in ${JSON.stringify(body.slice(0, 200))}`)
})

process.exit(failed ? 1 : 0)
