export {}

const base = process.argv[2]?.replace(/\/+$/, "")
if (!base) {
  console.error("usage: bun tests/vercel-smoke-edge.ts <deployment-url>")
  process.exit(2)
}

const ATTEMPTS = 30
const DELAY = 4_000

/** A fresh deployment answers 404, 5xx, or 200 with Vercel's own preview page for a few seconds while it propagates. */
const placeholder = (response: Response) =>
  response.headers.get("content-security-policy")?.includes("instant-preview-site") === true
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
      if (response.status === 200 && !placeholder(response)) return response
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

await check("SSR page / answers 200 with its body", async () => {
  const response = await warm("/")
  if (response.status !== 200) throw new Error(`status: wanted 200, got ${response.status}`)
  const body = await response.text()
  if (!body.includes('id="ssr"')) throw new Error(`body: no id="ssr" in ${JSON.stringify(body.slice(0, 200))}`)
})

await check("handler /api/runtime runs in the Edge runtime, not on Node", async () => {
  const response = await warm("/api/runtime")
  const answer = (await response.json()) as { edge: boolean; node: boolean }
  if (answer.edge !== true || answer.node !== false)
    throw new Error(`wanted { edge: true, node: false }, got ${JSON.stringify(answer)}`)
})

process.exit(failed ? 1 : 0)
