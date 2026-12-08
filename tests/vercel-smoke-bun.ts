export {}

const base = process.argv[2]?.replace(/\/+$/, "")
if (!base) {
  console.error("usage: bun tests/vercel-smoke-bun.ts <deployment-url>")
  process.exit(2)
}

const ATTEMPTS = 30
const DELAY = 4_000

/** A fresh deployment answers 404, 5xx, or 200 with Vercel's own preview page for a few seconds while it propagates. */
const placeholder = (response: Response) =>
  response.headers.get("content-security-policy")?.includes("instant-preview-site") === true
async function warm(path: string): Promise<Response> {
  let last: Response | undefined
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    try {
      last = await fetch(base + path)
      if (last.status === 200 && !placeholder(last)) return last
      await last.body?.cancel()
    } catch {}
    await Bun.sleep(DELAY)
  }
  return fetch(base + path)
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

await check("SSR page / answers 200 with its body", async () => {
  const response = await warm("/")
  if (response.status !== 200) throw new Error(`status: wanted 200, got ${response.status}`)
  const body = await response.text()
  if (!body.includes('id="ssr"')) throw new Error(`body: no id="ssr" in ${JSON.stringify(body.slice(0, 200))}`)
})

await check("handler /api/runtime runs on Bun", async () => {
  const response = await warm("/api/runtime")
  if (response.status !== 200) throw new Error(`status: wanted 200, got ${response.status}`)
  const answer = (await response.json()) as { bun: boolean; version: string | null }
  if (answer.bun !== true || !answer.version)
    throw new Error(`wanted { bun: true, version }, got ${JSON.stringify(answer)}`)
  console.log(`     Bun ${answer.version}`)
})

process.exit(failed ? 1 : 0)
