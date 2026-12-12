import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { OVERLAY_HOOK_SCRIPT } from "../packages/hamur/src/dev/overlay.ts"
import { freePort, linkPackages, writeDoorFiles } from "./utils/app.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
let root: string
let proc: Bun.Subprocess<"ignore", "pipe", "pipe">
let base: string
let output = ""

async function drain(stream: ReadableStream<Uint8Array>): Promise<void> {
  const decoder = new TextDecoder()
  for await (const chunk of stream) output += decoder.decode(chunk)
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-dev-vue-"))
  await cp(join(import.meta.dir, "fixtures/conformance-vue"), root, { recursive: true })
  await writeDoorFiles(root, { "GET /api/pid": `export default () => ({ pid: process.pid });\n` })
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
  void drain(proc.stdout)
  void drain(proc.stderr)
  for (let i = 0; i < 300 && !output.includes("Local:"); i++) await Bun.sleep(100)
  expect(output).toContain("Local:")
}, 40_000)

afterAll(async () => {
  if (proc) await stopProcess(proc)
  await rm(root, { recursive: true, force: true })
})

const ssrPid = async () => ((await (await fetch(`${base}/api/pid`)).json()) as { pid: number }).pid
const payload = (html: string) =>
  JSON.parse(html.match(/<script type="application\/json" id="__hamur_payload">([\s\S]*?)<\/script>/)![1]!)

test("a throw while a vue component sets up answers the error page in dev, and the SSR process keeps running", async () => {
  const from = output.length
  const pid = await ssrPid()
  const cases: Array<[string, number, string]> = [
    ["/setup-throw", 418, "418 setup teapot"],
    ["/setup-throw", 418, "418 setup teapot"],
    ["/setup-throw", 418, "418 setup teapot"],
    ["/setup-boom", 500, "500 setup secret"],
    ["/setup-await", 418, "418 setup teapot"],
    ["/setup-child", 404, "404 setup missing"],
    ["/setup-layout", 418, "418 layout teapot"],
  ]
  for (const [path, status, text] of cases) {
    const response = await fetch(`${base}${path}`, { headers: { accept: "text/html" } })
    expect(response.status).toBe(status)
    const html = await response.text()
    expect(html).toContain("Conformance error page")
    expect(html.replace(/<!--[\s\S]*?-->/g, "")).toContain(text)
    expect(html).toContain(OVERLAY_HOOK_SCRIPT)
    expect(payload(html).error).toMatchObject({
      status,
      stack: expect.stringContaining(path === "/setup-layout" ? "broken.vue" : ""),
    })
    expect(output.slice(from)).not.toContain("The server process exited")
  }
  expect((await fetch(`${base}/about`, { headers: { accept: "text/html" } })).status).toBe(200)
  expect(await ssrPid()).toBe(pid)
  expect(output.slice(from)).not.toContain("The server process exited")
  expect(output.slice(from)).not.toContain("Unhandled error")
  expect(proc.exitCode).toBeNull()
}, 60_000)
