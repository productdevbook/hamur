import { afterAll, beforeAll, test } from "bun:test"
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
  root = await mkdtemp(join(tmpdir(), "hamur-dev-cancel-"))
  await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
  await writeFile(
    join(root, "server/api/wait.ts"),
    `import { defineHandler } from "hamur/server";

const seen = { waiting: 0, aborted: 0 };

export const apiWait = defineHandler({
  route: "/api/wait",
  method: "GET",
  raw: true,
  async handler(_input: unknown, { event }) {
    seen.waiting++;
    await new Promise((done) => event.request.signal.addEventListener("abort", done, { once: true }));
    seen.aborted++;
    return "done";
  },
});

export const apiSeen = defineHandler({
  route: "/api/seen",
  method: "GET",
  raw: true,
  handler: () => seen,
});
`,
  )
  await appendFile(join(root, "server/index.ts"), `export { apiWait, apiSeen } from "./api/wait.ts";\n`)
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

async function seen(key: "waiting" | "aborted", count: number): Promise<void> {
  const end = Date.now() + 10_000
  while (((await (await fetch(`${base}/api/seen`)).json()) as Record<string, number>)[key] !== count) {
    if (Date.now() > end) throw new Error(`no ${key} request\n${output}`)
    await Bun.sleep(100)
  }
}

test("a client that leaves before the answer aborts the handler's request signal", async () => {
  const gone = new AbortController()
  const asked = fetch(`${base}/api/wait`, { signal: gone.signal }).catch(() => {})
  await seen("waiting", 1)
  gone.abort()
  await asked
  await seen("aborted", 1)
}, 30_000)
