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

export default defineConfig(() => ({
  framework: "html",
  use: [
    mail({
      from: "Acme <hello@acme.dev>",
      transport: { type: "smtp", host: "127.0.0.1", port: 1 },
    }),
  ],
  site: { url: "https://acme.dev" },
}))
`

const SEND = `import { defineHandler } from "hamur/server"
import { sendMail } from "@hamur/mail/server"

export const send = defineHandler({
  route: "/send",
  method: "POST",
  raw: true,
  handler: async () => ({ id: (await sendMail({ to: "ada@x.dev", subject: "From a handler", html: "<p>Hi</p>" })).id }),
})

export const later = defineHandler({
  route: "/later",
  method: "POST",
  raw: true,
  handler: () => sendMail({ to: "ada@x.dev", subject: "Queued", html: "<p>Hi</p>" }, { queue: true, delay: 60 }),
})

export const loadWelcome = defineHandler({
  method: "GET",
  async handler() {
    await sendMail({ to: "ada@x.dev", subject: "From a page", html: "<p>Hi</p>" })
    return { sent: "sent" }
  },
})
`

const PAGE = `import { useData } from "@hamur/adapter-html"

export default function Welcome(): string {
  return \`<main>\${useData<{ sent: string }>().sent}</main>\`
}
`

const PAGE_LOAD = `import { loadWelcome } from "#server"

export const load = () => loadWelcome()
`

const BUILT = `import { fetch, setup } from "hamur/test"
import { clearSentMail, sentMail } from "@hamur/mail/test"
import { expect, test } from "bun:test"

setup({ rootDir: import.meta.dir + "/..", preset: "bun", server: "bun" })

test("a mail sent by the built child is found, though the config says smtp", async () => {
  await clearSentMail()
  expect(await sentMail()).toEqual([])
  const response = await fetch("/send", { method: "POST" })
  expect(response.status).toBe(200)
  const mails = await sentMail()
  expect(mails.map((mail) => mail.subject)).toEqual(["From a handler"])
  expect(mails[0]!.to).toEqual(["ada@x.dev"])
  await clearSentMail()
  expect((await fetch("/later", { method: "POST" })).status).toBe(200)
  expect((await sentMail()).map((mail) => mail.subject)).toEqual(["Queued"])
  await clearSentMail()
  expect(await sentMail()).toEqual([])
})
`

const SOURCE = `import { callHandler, mockEvent, renderPage } from "hamur/test"
import { clearSentMail, sentMail } from "@hamur/mail/test"
import { expect, test } from "bun:test"
import { later, send } from "../server/index.ts"

test("callHandler and renderPage each leave a mail in the outbox of the preload", async () => {
  await clearSentMail()
  const response = await callHandler(send, mockEvent("/send", { method: "POST" }))
  expect(response.status).toBe(200)
  expect((await sentMail()).map((mail) => mail.subject)).toEqual(["From a handler"])
  await renderPage("/welcome")
  expect((await sentMail()).map((mail) => mail.subject)).toEqual(["From a handler", "From a page"])
  await clearSentMail()
  expect(await sentMail()).toEqual([])
})

test("a queued mail of callHandler is in the outbox once the handler answered", async () => {
  const response = await callHandler(later, mockEvent("/later", { method: "POST" }))
  expect(await response.json()).toMatchObject({ queued: true })
  expect((await sentMail()).map((mail) => mail.subject)).toEqual(["Queued"])
  await clearSentMail()
})

test("a dir option reads another outbox", async () => {
  expect(await sentMail({ dir: import.meta.dir + "/no-such-outbox" })).toEqual([])
})
`

const roots: string[] = []
afterAll(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))))

let app: Promise<string> | undefined

function appRoot(): Promise<string> {
  return (app ??= (async () => {
    const root = realpathSync(await mkdtemp(join(tmpdir(), "hamur-mail-test-")))
    roots.push(root)
    await cp(TEMPLATE, root, { recursive: true })
    for (const dir of ["test", "server", "app/pages"]) await rm(join(root, dir), { recursive: true, force: true })
    await linkPackages(root)
    await writeFile(join(root, "package.json"), JSON.stringify({ name: "mail-app", private: true, type: "module" }))
    await writeFile(join(root, "bunfig.toml"), `[test]\npreload = ["hamur/test/preload"]\n`)
    const files: Record<string, string> = {
      "hamur.config.ts": CONFIG,
      "server/send.ts": SEND,
      "server/index.ts": `export { later, loadWelcome, send } from "./send.ts"\n`,
      "app/pages/index.ts": `export default () => "<main>home</main>"\n`,
      "app/pages/welcome.ts": PAGE,
      "app/pages/welcome.load.ts": PAGE_LOAD,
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
  "setup forces the outbox, and sentMail finds the mail of the built child",
  async () => {
    expect(await bunTest("test/built.test.ts")).toMatchObject({ code: 0 })
  },
  TIMEOUT,
)

test(
  "sentMail finds the mail of callHandler and renderPage under the preload",
  async () => {
    expect(await bunTest("test/source.test.ts")).toMatchObject({ code: 0 })
  },
  TIMEOUT,
)
