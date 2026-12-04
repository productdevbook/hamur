import { afterAll, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { linkPackages } from "./utils/app.ts"
import { track } from "./utils/processes.ts"

const TEMPLATE = join(import.meta.dir, "../packages/hamur/templates/html")
const TIMEOUT = 60_000

const CONFIG = `import { defineConfig } from "hamur"
import mail from "@hamur/mail"
import notifications from "@hamur/notifications"

export default defineConfig({
  framework: "html",
  modules: [mail, notifications],
  site: { url: "https://acme.dev" },
  mail: { from: "hello@acme.dev", transport: { type: "smtp", host: "127.0.0.1", port: 1 } },
})
`

const NOTIFICATION = `import { defineNotification } from "@hamur/notifications/server"
import type { StandardSchemaV1 } from "hamur/server"

const input: StandardSchemaV1<{ invoiceId: string }> = {
  "~standard": { version: 1, vendor: "test", validate: (value) => ({ value: value as { invoiceId: string } }) },
}

export default defineNotification({
  input,
  mail: ({ invoiceId }) => ({ subject: "Invoice " + invoiceId, html: "<p>Paid</p>" }),
  webhook: ({ invoiceId }) => ({ type: "invoice.paid", invoiceId }),
})
`

const SEND = `import { defineHandler } from "hamur/server"
import { notify } from "@hamur/notifications/server"

const webhook = { url: "https://hooks.example.com", secret: "whsec_c2VjcmV0" }

export const pay = defineHandler({
  route: "/pay",
  method: "POST",
  raw: true,
  async handler() {
    await notify({ type: "User", id: "7", email: "ada@x.dev", webhook }, "invoice-paid", { invoiceId: "1" })
    return { paid: true }
  },
})
`

const EXPECTED = `[
    {
      name: "invoice-paid",
      channel: "mail",
      recipient: { type: "User", id: "7" },
      payload: { subject: "Invoice 1", html: "<p>Paid</p>" },
    },
    {
      name: "invoice-paid",
      channel: "webhook",
      recipient: { type: "User", id: "7" },
      payload: { type: "invoice.paid", invoiceId: "1" },
    },
  ]`

const BUILT = `import { fetch, setup } from "hamur/test"
import { sentMail } from "@hamur/mail/test"
import { sentNotifications } from "@hamur/notifications/test"
import { expect, test } from "bun:test"

setup({ rootDir: import.meta.dir + "/..", preset: "bun", server: "bun" })

test("the built child records each delivery, posts nothing and sends mail to the outbox", async () => {
  expect(await sentNotifications()).toEqual([])
  expect((await fetch("/pay", { method: "POST" })).status).toBe(200)
  const byChannel = (await sentNotifications()).sort((a, b) => (a.channel < b.channel ? -1 : 1))
  expect(byChannel).toEqual(${EXPECTED})
  expect(await sentNotifications({ name: "other" as never })).toEqual([])
  expect((await sentMail()).map((mail) => mail.subject)).toEqual(["Invoice 1"])
})
`

const SOURCE = `import { callHandler, mockEvent } from "hamur/test"
import { sentNotifications } from "@hamur/notifications/test"
import { expect, test } from "bun:test"
import { pay } from "../server/index.ts"

test("callHandler records the deliveries before the handler answered", async () => {
  expect((await callHandler(pay, mockEvent("/pay", { method: "POST" }))).status).toBe(200)
  const byChannel = (await sentNotifications()).sort((a, b) => (a.channel < b.channel ? -1 : 1))
  expect(byChannel).toEqual(${EXPECTED})
})
`

const roots: string[] = []
afterAll(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))))

let app: Promise<string> | undefined

function appRoot(): Promise<string> {
  return (app ??= (async () => {
    const root = realpathSync(await mkdtemp(join(tmpdir(), "hamur-notifications-test-")))
    roots.push(root)
    await cp(TEMPLATE, root, { recursive: true })
    for (const dir of ["test", "server", "app/pages"]) await rm(join(root, dir), { recursive: true, force: true })
    await linkPackages(root)
    await writeFile(
      join(root, "package.json"),
      JSON.stringify({ name: "notifications-app", private: true, type: "module" }),
    )
    await writeFile(join(root, "bunfig.toml"), `[test]\npreload = ["hamur/test/preload"]\n`)
    const files: Record<string, string> = {
      "hamur.config.ts": CONFIG,
      "server/send.ts": SEND,
      "server/index.ts": `export { pay } from "./send.ts"\n`,
      "server/notifications/invoice-paid.ts": NOTIFICATION,
      "app/pages/index.ts": `export default () => "<main>home</main>"\n`,
      "test/built.test.ts": BUILT,
      "test/source.test.ts": SOURCE,
    }
    for (const [file, source] of Object.entries(files)) {
      await mkdir(dirname(join(root, file)), { recursive: true })
      await writeFile(join(root, file), source)
    }
    return root
  })())
}

async function bunTest(file: string): Promise<{ code: number; output: string }> {
  const root = await appRoot()
  const env: Record<string, string | undefined> = { ...process.env }
  for (const name of ["VITEST", "HAMUR_TEST_ROOT", "HAMUR_TEST_TARGET"]) delete env[name]
  const child = track(Bun.spawn([process.execPath, "test", file], { cwd: root, env, stdout: "pipe", stderr: "pipe" }))
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  return { code, output: `${stdout}\n${stderr}` }
}

test(
  "sentNotifications finds the deliveries of the built child",
  async () => {
    expect(await bunTest("test/built.test.ts")).toMatchObject({ code: 0 })
  },
  TIMEOUT,
)

test(
  "sentNotifications finds the deliveries of callHandler under the preload",
  async () => {
    expect(await bunTest("test/source.test.ts")).toMatchObject({ code: 0 })
  },
  TIMEOUT,
)
