import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { diagnostic } from "hamur/kit"
import { notificationTypes, readNotifications, scanNotifications, type ChannelSupport } from "./scan.ts"

const roots: string[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

async function appOf(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-notifications-"))
  roots.push(root)
  for (const [file, text] of Object.entries(files)) {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await writeFile(join(root, file), text)
  }
  return root
}

const all: ChannelSupport = {
  mail: true,
  db: true,
  publish: true,
  topics: true,
  inbox: { table: "notifications", connection: "default" },
}
const define = (body: string) => `export default defineNotification({ input, ${body} })\n`

async function errorOf(text: string, support: Partial<ChannelSupport> = {}, file = "invoice-paid.ts"): Promise<string> {
  const root = await appOf({ [`server/notifications/${file}`]: text })
  try {
    readNotifications(scanNotifications([join(root, "server")]), root, { ...all, ...support })
    return ""
  } catch (error) {
    return (error as Error).message
  }
}

test("names are the paths below server/notifications, folders joined with a colon; the app wins over a layer", async () => {
  const root = await appOf({
    "server/notifications/invoice-paid.ts": define("mail: () => ({ subject: 's' })"),
    "server/notifications/team/invited.ts": define("webhook: () => 1"),
    "server/notifications/invoice-paid.test.ts": "",
    "server/notifications/_shared.ts": "",
    "layer/server/notifications/invoice-paid.ts": define("webhook: () => 1"),
    "layer/server/notifications/welcome.ts": define("webhook: () => 1"),
  })
  const files = scanNotifications([join(root, "server"), join(root, "layer/server")])
  expect(readNotifications(files, root, all)).toEqual([
    { name: "invoice-paid", file: join(root, "server/notifications/invoice-paid.ts"), channels: ["mail"] },
    { name: "team:invited", file: join(root, "server/notifications/team/invited.ts"), channels: ["webhook"] },
    { name: "welcome", file: join(root, "layer/server/notifications/welcome.ts"), channels: ["webhook"] },
  ])
})

test("the channels are the keys of the literal, however they are written, and not those inside a value", async () => {
  const root = await appOf({
    "server/notifications/a.ts": `import { defineNotification } from "@hamur/notifications/server"
export default defineNotification({
  input,
  // broadcast: never
  async mail(input) { return { subject: "s", text: \`
  webhook: \${input}\` } },
  "database": (input) => ({ webhook: 1 }),
  via: () => ["mail"],
})
`,
  })
  expect(readNotifications(scanNotifications([join(root, "server")]), root, all)[0]!.channels).toEqual([
    "mail",
    "database",
  ])
})

test("a channel is read beside comments, as a computed string and as a generic method; a key the code computes is refused", async () => {
  for (const text of [
    "mail // note\n",
    "mail /* x */: f",
    '["mail"]: f',
    "async mail /* x */ (input) {}",
    "mail<T>(input: T) {}",
  ]) {
    const root = await appOf({ "server/notifications/a.ts": define(`webhook, ${text}`) })
    expect(readNotifications(scanNotifications([join(root, "server")]), root, all)[0]!.channels).toEqual([
      "mail",
      "webhook",
    ])
  }
  expect(await errorOf(define("webhook, [channel]: f"))).toContain("HAMUR_E6808")
})

test("the build errors, word for word", async () => {
  const file = "server/notifications/invoice-paid.ts"
  expect(await errorOf("export default { mail: 1 }")).toBe(
    diagnostic({ code: "HAMUR_E6802", message: `${file} must default-export defineNotification({{ ... }})` }, {}),
  )
  expect(await errorOf(define("via: () => []"))).toBe(
    diagnostic(
      { code: "HAMUR_E6803", message: `${file} has no channel: give it mail, database, broadcast or webhook` },
      {},
    ),
  )
  expect(await errorOf(define("mail: () => 1"), { mail: false })).toBe(
    diagnostic({ code: "HAMUR_E6804", message: `${file}: the mail channel needs @hamur/mail in modules` }, {}),
  )
  expect(await errorOf(define("database: () => 1"), { db: false })).toBe(
    diagnostic(
      {
        code: "HAMUR_E6805",
        message: `${file}: the database channel needs @hamur/db and the table "notifications" in db "default"; add a migration that creates it`,
      },
      {},
    ),
  )
  expect(await errorOf(define("broadcast: () => 1"), { publish: false })).toBe(
    diagnostic(
      {
        code: "HAMUR_E6806",
        message: `${file}: the broadcast channel needs a preset that publishes (bun, node, cloudflare)`,
      },
      {},
    ),
  )
  expect(await errorOf(define("broadcast: () => 1"), { topics: false })).toBe(
    diagnostic(
      { code: "HAMUR_E6806", message: `${file}: the broadcast channel needs cloudflare.websocket: "durable"` },
      {},
    ),
  )
})

test("a name no task could have and a spread are refused", async () => {
  expect(await errorOf(define("mail: () => 1"), {}, "invoice paid.ts")).toBe(
    diagnostic(
      {
        code: "HAMUR_E6807",
        message:
          'server/notifications/invoice paid.ts: a notification name segment holds A-Z, a-z, 0-9, _ and - (got "invoice paid")',
      },
      {},
    ),
  )
  expect(await errorOf(define("...channels"))).toBe(
    diagnostic(
      {
        code: "HAMUR_E6808",
        message:
          "server/notifications/invoice-paid.ts: the options of defineNotification are written out (the build reads them)",
      },
      {},
    ),
  )
})

test("typegen writes the input of each notification", () => {
  expect(notificationTypes([], "/app/.hamur/types")).toBe("export {};\n")
  const types = notificationTypes(
    [{ name: "team:invited", file: "/app/server/notifications/team/invited.ts" }],
    "/app/.hamur/types",
  )
  expect(types).toContain('declare module "@hamur/notifications" {\n  interface HamurNotifications {\n')
  expect(types).toContain(
    '"team:invited": NotificationTypes<typeof import("../../server/notifications/team/invited.ts").default>;',
  )
})
