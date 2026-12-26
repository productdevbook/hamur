import { afterAll, beforeAll, expect, test } from "bun:test"
import { appendFile, cp, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "./utils/app.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
let root: string
let proc: Bun.Subprocess<"ignore", "pipe", "pipe">
let base: string
let output = ""

function freePort(): number {
  const probe = Bun.serve({ port: 0, fetch: () => new Response() })
  const { port } = probe
  probe.stop(true)
  return port!
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-dev-pretty-"))
  await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
  await writeFile(
    join(root, "server/api/built.ts"),
    `import { defineHandler } from "hamur/server";

export const apiBuilt = defineHandler({
  route: "/api/built",
  method: "GET",
  raw: true,
  handler() {
    return new Response('{"a":1}', { headers: { "content-type": "application/json" } });
  },
});
`,
  )
  await writeFile(
    join(root, "server/api/open.ts"),
    `import { defineHandler } from "hamur/server";

export const apiOpen = defineHandler({
  route: "/api/open",
  method: "GET",
  raw: true,
  handler() {
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("<p>first</p>"));
      },
    });
    return new Response(body, { headers: { "content-type": "text/html; charset=utf-8" } });
  },
});
`,
  )
  await appendFile(
    join(root, "server/index.ts"),
    `export { apiBuilt } from "./api/built.ts";\nexport { apiOpen } from "./api/open.ts";\n`,
  )
  await linkPackages(root)
  const port = freePort()
  base = `http://localhost:${port}`
  proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port)], {
    env: cliEnv(),
    cwd: root,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  const decoder = new TextDecoder()
  for (const stream of [proc.stdout, proc.stderr]) {
    void (async () => {
      for await (const chunk of stream) output += decoder.decode(chunk)
    })()
  }
  const end = Date.now() + 20_000
  while (!output.includes("Local:")) {
    if (Date.now() > end) throw new Error(`the dev server did not start\n${output}`)
    await Bun.sleep(100)
  }
}, 30_000)

afterAll(async () => {
  if (proc) await stopProcess(proc)
  await rm(root, { recursive: true, force: true })
})

test("hamur dev indents a JSON answer 2 spaces for ?pretty or Accept: text/html, and leaves other requests compact", async () => {
  const pretty = '{\n  "hello": "route-1"\n}'
  const query = await fetch(`${base}/api/hello?pretty`)
  expect(query.headers.get("content-type")).toBe("application/json; charset=utf-8")
  expect(await query.text()).toBe(pretty)
  expect(await (await fetch(`${base}/api/hello`, { headers: { accept: "text/html" } })).text()).toBe(pretty)
  expect(await (await fetch(`${base}/api/hello`)).text()).toBe('{"hello":"route-1"}')
})

test("a Response the handler built passes through byte for byte, ?pretty and Accept: text/html included", async () => {
  expect(await (await fetch(`${base}/api/built?pretty`)).text()).toBe('{"a":1}')
  expect(await (await fetch(`${base}/api/built`, { headers: { accept: "text/html" } })).text()).toBe('{"a":1}')
})

test("a text/html stream of a handler that stays open sends its first bytes", async () => {
  const stop = new AbortController()
  const response = await fetch(`${base}/api/open`, {
    signal: AbortSignal.any([stop.signal, AbortSignal.timeout(4000)]),
  })
  const { value } = await response.body!.getReader().read()
  expect(new TextDecoder().decode(value)).toBe("<p>first</p>")
  stop.abort()
})
