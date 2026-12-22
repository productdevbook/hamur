import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { ensureDevCertificate } from "./cert.ts"
import { serveDevHandler } from "./dev-handlers.ts"
import { devSession } from "./index.ts"
import { createDevMiddleware } from "./middleware.ts"
import { devTls } from "./tls.ts"
import { devClientMessage } from "./virtual.ts"

const apps: FakeApp[] = []
const dirs: string[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

function codeOf(run: () => unknown): string | undefined {
  try {
    run()
  } catch (error) {
    return (error as { code?: string }).code
  }
  return undefined
}

async function codeOfAsync(run: Promise<unknown>): Promise<string | undefined> {
  try {
    await run
  } catch (error) {
    return (error as { code?: string }).code
  }
  return undefined
}

async function app(): Promise<FakeApp> {
  const made = await createApp({ "app/pages/index.ts": `export default () => "home";` })
  apps.push(made)
  return made
}

test("devServer.https that is neither a boolean nor key and cert", () => {
  expect(codeOf(() => devTls("yes" as never, "/app", "/app/cert"))).toBe("HAMUR_E1315")
  expect(codeOf(() => devTls({ key: "", cert: "cert.pem" }, "/app", "/app/cert"))).toBe("HAMUR_E1315")
})

test("a dev handler that returns something other than a response answers with the coded message", async () => {
  const entries = [{ route: "/__mock/", source: "test", handler: () => "text" as never }]
  const response = await serveDevHandler(entries, new Request("http://localhost:3000/__mock/"), "/")
  expect(response?.status).toBe(500)
  expect(await response?.text()).toContain("HAMUR_E1311")
})

test("a dev event with a bad name or data that is not JSON", () => {
  expect(codeOf(() => devClientMessage("Bad Name", {}))).toBe("HAMUR_E1316")
  expect(codeOf(() => devClientMessage("content:answer", 1n))).toBe("HAMUR_E1316")
  expect(devClientMessage("content:answer", { ok: true })).toContain("content:answer")
})

test("--qr without a wildcard host, and an inspector port that is taken", async () => {
  const made = await app()
  const qr = devSession({ rootDir: made.root, host: "127.0.0.1", qr: true })
  expect(await codeOfAsync(qr.ready)).toBe("HAMUR_E1312")
  await qr.exited.catch(() => {})
  const taken = Bun.serve({ port: 0, fetch: () => new Response("") })
  try {
    const inspect = devSession({
      rootDir: made.root,
      inspect: { host: "127.0.0.1", port: taken.port!, brk: false },
    })
    expect(await codeOfAsync(inspect.ready)).toBe("HAMUR_E1313")
    await inspect.exited.catch(() => {})
  } finally {
    await taken.stop(true)
  }
}, 30_000)

test("createDevMiddleware in a process that Bun did not start with the generated config", async () => {
  const made = await app()
  expect(await codeOfAsync(createDevMiddleware({ rootDir: made.root }))).toBe("HAMUR_E1314")
})

test("a dev certificate lock held by a live process", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-cert-lock-"))
  dirs.push(dir)
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, ".lock"), String(process.pid))
  expect(await codeOfAsync(ensureDevCertificate({ dir, names: ["localhost"] }))).toBe("HAMUR_E1310")
}, 20_000)
