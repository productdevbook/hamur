import { afterAll, expect, spyOn, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { diagnostic } from "hamur/kit"
import { createApp, linkPackages, serveOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../../../hamur/src/build/build.ts"
import { createContext } from "../../../hamur/src/build/context.ts"
import { adasStream, broadcastApp, broadcastConfig, LIVE_PATH } from "../../test/broadcast-app.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../hamur/src/config/use.ts"))

const apps: FakeApp[] = []
const saved = process.env.MAILGUN_API_KEY
afterAll(async () => {
  if (saved === undefined) delete process.env.MAILGUN_API_KEY
  else process.env.MAILGUN_API_KEY = saved
  for (const app of apps) await app.cleanup()
})

const notification = (channels: string) => `import { defineNotification } from "@hamur/notifications/server";
const input = { "~standard": { version: 1, vendor: "test", validate: (value) => ({ value }) } };
export default defineNotification({ input, ${channels} });
`

const route = (options: string) => `import { defineHandler } from "hamur/server";
import { notify } from "@hamur/notifications/server";

const to = { type: "User", id: "7", email: "ada@x.dev", webhook: { url: "https://127.0.0.1/t0ken", secret: "whsec_c2VjcmV0" } };
export const send = defineHandler({
  route: "/send",
  method: "GET",
  raw: true,
  handler: () =>
    notify(to, "invoice-paid", { invoiceId: "1" }${options}).then(
      () => new Response("sent"),
      (error) => new Response(error.message, { status: 500 }),
    ),
});
`

const both = `
export const both = defineHandler({
  route: "/both",
  method: "GET",
  raw: true,
  handler: () =>
    notify([to, { ...to, id: "8", prefs: { choose: () => true } }], "invoice-paid", { invoiceId: "1" }).then(
      () => new Response("sent"),
      (error) => new Response(error.message, { status: 500 }),
    ),
});
`

async function buildApp(files: Record<string, string>, config: string): Promise<{ root: string; server: any }> {
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "home";`,
      "server/index.ts": `export { send } from "./send.ts";\n`,
      ...files,
    },
    config,
  )
  apps.push(app)
  await linkPackages(app.root)
  await build(await createContext({ rootDir: app.root }))
  return { root: app.root, server: (await import(join(app.root, ".output/server/index.mjs"))).default }
}

async function outputOf(root: string): Promise<string> {
  const dir = join(root, ".output/server")
  const files = (await readdir(dir, { recursive: true })).filter((file) => /\.m?js$/.test(file))
  return (await Promise.all(files.map((file) => readFile(join(dir, file), "utf8")))).join("\n")
}

const context = { waitUntil: () => {} }

test("an app without @hamur/mail builds, holds none of it and refuses a private webhook", async () => {
  const { root, server } = await buildApp(
    {
      "server/send.ts": route(", { queue: false }"),
      "server/notifications/invoice-paid.ts": notification("webhook: (input) => input"),
    },
    `import notifications from "@hamur/notifications";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", use: [notifications()] }));`,
  )
  const response: Response = await server.fetch(new Request("http://x/send"), {}, context)
  expect(await response.text()).toBe(
    `notify("invoice-paid"): 1 of 1 deliveries failed: webhook to User::"7": ${diagnostic({ code: "HAMUR_E6816", message: "the webhook URL is refused: host 127.0.0.1: the last label starts with a digit" }, {})}`,
  )
  const output = await outputOf(root)
  expect(output).toContain("webhook-signature")
  expect(output).not.toMatch(/sendMail|#hamur\/mail|recipient_id|hamur:notifications/)
  expect(await readFile(join(root, ".hamur/types/notifications.d.ts"), "utf8")).toContain('"invoice-paid":')
}, 90_000)

test("a queued mail links to the tenant notify was called for, keeps its Message-ID and is retried only when it was refused", async () => {
  type QueueMessage = { task: string; payload: string }
  const sent: QueueMessage[] = []
  const env = {
    MAILGUN_API_KEY: "mg_s3cret",
    TASKS_QUEUE: { send: async (message: QueueMessage) => void sent.push(message) },
  }
  process.env.MAILGUN_API_KEY = env.MAILGUN_API_KEY
  const { server } = await buildApp(
    {
      "app/env.ts": `import { defineEnv } from "hamur";\nexport default defineEnv({ MAILGUN_API_KEY: {} });\n`,
      "app/mail/Paid.ts": `export default () => '<p><a href="/dashboard">Paid</a></p>';\n`,
      "server/index.ts": `export { both, send } from "./send.ts";\n`,
      "server/send.ts": route("") + both,
      "server/notifications/invoice-paid.ts": notification(
        `mail: ({ invoiceId }) => ({ subject: "Invoice " + invoiceId, template: "Paid" })`,
      ),
    },
    `import mail from "@hamur/mail";
import notifications from "@hamur/notifications";
import { env } from "hamur";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({
  framework: "html",
  preset: "cloudflare",
  use: [
    notifications(),
    mail({ from: "hello@acme.dev", transport: { type: "mailgun", domain: "acme.dev", apiKey: env("MAILGUN_API_KEY") } }),
  ],
  site: { url: "https://acme.dev", tenants: [{ hosts: ["beta.dev"], url: "https://beta.dev" }] },
  tasks: { queue: { name: "jobs" } },
}));`,
  )
  const refused: Response = await server.fetch(new Request("http://beta.dev/both"), env, context)
  expect(await refused.text()).toStartWith('notify("invoice-paid"): mail to User::"8": ')
  expect(sent).toEqual([])
  const response: Response = await server.fetch(new Request("http://beta.dev/send"), env, context)
  expect(await response.text()).toBe("sent")
  expect(sent.map(({ task }) => task)).toEqual(["notifications:deliver"])
  expect(sent[0]!.payload).not.toMatch(/s3cret|whsec_|t0ken|<p>/)

  const mails: string[] = []
  const answers = [503, 502, 200]
  const provider = spyOn(globalThis, "fetch").mockImplementation((async (_: unknown, init?: RequestInit) => {
    const message = (init!.body as FormData).get("message") as Blob
    mails.push((await message.text()).replaceAll("=\r\n", ""))
    return Response.json({ id: "1" }, { status: answers.shift()! })
  }) as unknown as typeof fetch)
  const outcomes: string[] = []
  try {
    for (let attempts = 1; attempts <= 3; attempts++) {
      const delivered = {
        id: "1",
        timestamp: new Date(0),
        body: sent[0],
        attempts,
        ack: () => void outcomes.push("ack"),
        retry: () => void outcomes.push("retry"),
      }
      await server.queue({ queue: "jobs", messages: [delivered], ackAll() {}, retryAll() {} }, env, context)
    }
  } finally {
    provider.mockRestore()
  }
  expect(outcomes).toEqual(["retry", "ack", "ack"])
  expect(mails[0]).toContain("Subject: Invoice 1\r\n")
  expect(mails[0]).toContain("https://beta.dev/dashboard")
  const ids = mails.map((text) => /^Message-ID: <(.+)>\r$/m.exec(text)?.[1])
  expect(ids[0]).toEndWith("@beta.dev")
  expect(new Set(ids).size).toBe(1)
}, 90_000)

const MIGRATION = `create table inbox (
  id text primary key, recipient_type text not null, recipient_id text not null, notification text not null,
  data text not null, read_at text, created_at text not null
);
`

const INBOX = `import { listNotifications, markNotificationsRead, notify } from "@hamur/notifications/server";
import { defineHandler } from "hamur/server";
export const inbox = defineHandler({
  route: "/inbox",
  method: "GET",
  raw: true,
  async handler() {
    const to = { type: "User", id: "7" };
    await notify([to, { ...to, id: "8" }], "invoice-paid", { invoiceId: "1" }, { queue: false });
    const { items, nextCursor } = await listNotifications(to);
    return { data: items.map((row) => row.data), nextCursor, marked: await markNotificationsRead(to, "all") };
  },
});
`

async function databaseApp(files: Record<string, string>, modules: string): Promise<string> {
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "home";`,
      "server/index.ts": `export { inbox } from "./inbox.ts";\n`,
      "server/inbox.ts": INBOX,
      ...files,
    },
    `import db from "@hamur/db";
import notifications from "@hamur/notifications";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", use: [${modules
      .split(", ")
      .map((name) =>
        name === "notifications"
          ? `notifications({ table: "inbox" })`
          : name === "db"
            ? `db({ migrate: "start" })`
            : `${name}()`,
      )
      .join(", ")}] }));`,
  )
  apps.push(app)
  await linkPackages(app.root)
  await build(await createContext({ rootDir: app.root }))
  return app.root
}

const OPEN = `import { useDatabase } from "@hamur/db/server";
import { listNotifications, notify } from "@hamur/notifications/server";
import { defineHandler } from "hamur/server";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export const open = defineHandler({
  route: "/open",
  method: "GET",
  raw: true,
  async handler() {
    const to = { type: "User", id: "9" };
    const refused = await useDatabase().transaction(async () => {
      await notify(to, "invoice-paid", { invoiceId: "2" });
      await sleep(200);
      return notify(to, "invoice-paid", { invoiceId: "3" }, { queue: false }).then(() => "", (error) => error.message);
    });
    let items = [];
    for (let turn = 0; turn < 100 && !items.length; turn++) {
      await sleep(20);
      items = (await listNotifications(to)).items;
    }
    return { refused, data: items.map((row) => row.data) };
  },
});
`

const buildError = (files: Record<string, string>, modules = "notifications, db"): Promise<string> =>
  databaseApp(files, modules).then(
    () => "",
    (error: Error) => error.message,
  )

const DATABASE = { "server/notifications/invoice-paid.ts": notification("database: (input) => input") }
const FILE = "server/db/migrations/0001_inbox.sql"

test("the build names a table or a column that the migrations do not create", async () => {
  const noTable = diagnostic(
    {
      code: "HAMUR_E6805",
      message:
        'server/notifications/invoice-paid.ts: the database channel needs @hamur/db and the table "inbox" in db "default"; add a migration that creates it',
    },
    {},
  )
  expect(await buildError(DATABASE)).toBe(noTable)
  expect(await buildError(DATABASE, "notifications")).toBe(noTable)
  expect(await buildError({ ...DATABASE, [FILE]: MIGRATION.replace("read_at text, ", "") })).toBe(
    diagnostic({ code: "HAMUR_E5584", message: 'table "inbox" has no column "read_at"' }, {}),
  )
}, 90_000)

test("a built app keeps the notifications of the database channel and lists them, one queued in an open transaction included", async () => {
  const files = {
    ...DATABASE,
    [FILE]: MIGRATION,
    "server/open.ts": OPEN,
    "server/index.ts": `export { inbox } from "./inbox.ts";\nexport { open } from "./open.ts";\n`,
  }
  const root = await databaseApp(files, "notifications, db")
  const server = await serveOutput(root, "bun")
  try {
    const response = await fetch(`${server.origin}/inbox`)
    expect(await response.json()).toEqual({ data: [{ invoiceId: "1" }], nextCursor: null, marked: 1 })
    // the delivery starts while the transaction is still open
    expect(await (await fetch(`${server.origin}/open`)).json()).toEqual({
      refused: `notify("invoice-paid"): 1 of 1 deliveries failed: database to User::"9": ${diagnostic({ code: "HAMUR_E5536", message: "db.run was called inside db.transaction; use the tx argument" }, {})}`,
      data: [{ invoiceId: "2" }],
    })
  } finally {
    await server.stop()
  }
}, 90_000)

test("an app with @hamur/db and without the database channel bundles none of it", async () => {
  const root = await databaseApp(
    { "server/notifications/invoice-paid.ts": notification("webhook: (input) => input") },
    "notifications, db",
  )
  expect(await outputOf(root)).not.toContain("recipient_id")
}, 90_000)

test("the live handler of the docs yields the broadcasts of its own principal, whatever the client sends, and refuses a visitor", async () => {
  const app = await createApp(await broadcastApp(), broadcastConfig("bun"))
  apps.push(app)
  await linkPackages(app.root)
  await build(await createContext({ rootDir: app.root }))
  const server = await serveOutput(app.root, "bun")
  try {
    const [first, ...messages] = await adasStream(server.origin)
    expect(first).toBe(null)
    expect(messages).not.toBeEmpty()
    for (const message of messages)
      expect(message).toEqual({ notification: "invoice-paid", data: { invoiceId: "1", for: "ada" } })
    expect(await (await fetch(server.origin + LIVE_PATH)).text()).toContain("Unauthorized")
  } finally {
    await server.stop()
  }
}, 90_000)

test("the build refuses a broadcast channel where nothing can be published", async () => {
  const errorOf = async (config: string): Promise<string> => {
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "server/notifications/invoice-paid.ts": notification("broadcast: (input) => input"),
      },
      config,
    )
    apps.push(app)
    await linkPackages(app.root)
    const run = async () => build(await createContext({ rootDir: app.root }))
    return run().then(
      () => "",
      (error: Error) => error.message,
    )
  }
  const file = "server/notifications/invoice-paid.ts"
  expect(await errorOf(broadcastConfig("netlify"))).toBe(
    diagnostic(
      {
        code: "HAMUR_E6806",
        message: `${file}: the broadcast channel needs a preset that publishes (bun, node, cloudflare)`,
      },
      {},
    ),
  )
  const worker = broadcastConfig("cloudflare").replace("use:", `cloudflare: { websocket: "worker" }, use:`)
  expect(await errorOf(worker)).toBe(
    diagnostic(
      { code: "HAMUR_E6806", message: `${file}: the broadcast channel needs cloudflare.websocket: "durable"` },
      {},
    ),
  )
}, 90_000)

/** A config whose inline modules run `calls` in their setup, beside `use`. */
const moduleConfig = (calls: string[], use = "notifications()", from = join(import.meta.dir, "../index.ts")) =>
  `import notifications, { addNotification } from ${JSON.stringify(from)};
import { defineModule } from "hamur/kit";
import { join } from "node:path";
import { defineConfig } from ${DEFINE_CONFIG};
const at = (path) => join(import.meta.dir, path);
export default defineConfig(() => ({ framework: "fake", preset: "cloudflare", use: [${[
    ...calls.map((call, index) => `defineModule({ meta: { name: "m${index}" }, setup() { ${call} } })()`),
    use,
  ]
    .filter(Boolean)
    .join(", ")}] }));`

const ENTRY = 'addNotification("shop:entry", at("modules/shop/entry.ts"))'

const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => "",
    (error: Error) => error.message,
  )

async function contextOf(files: Record<string, string>, config: string) {
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";`, ...files }, config)
  apps.push(app)
  return createContext({ rootDir: app.root })
}

test("a notification a module adds is sent by notify and has its types, and two modules may add the same file", async () => {
  const { root, server } = await buildApp(
    {
      "server/send.ts": route(", { queue: false }").replace("invoice-paid", "shop:entry"),
      "modules/shop/entry.ts": notification("webhook: (input) => input"),
    },
    moduleConfig([ENTRY, ENTRY], "notifications()", "@hamur/notifications"),
  )
  const response: Response = await server.fetch(new Request("http://x/send"), {}, context)
  expect(await response.text()).toStartWith('notify("shop:entry"): 1 of 1 deliveries failed: webhook to User::"7": ')
  expect(await readFile(join(root, ".hamur/types/notifications.d.ts"), "utf8")).toContain(
    '"shop:entry": NotificationTypes<typeof import("../../modules/shop/entry.ts").default>;',
  )
}, 90_000)

test("the app's file of the name, or a layer's, is used in place of a module's", async () => {
  const files = { "modules/shop/entry.ts": notification("webhook: (input) => input") }
  const mailed = notification("webhook: (input) => input, mail: (input) => input")
  for (const dir of ["", "layers/base/"]) {
    const layer: Record<string, string> = dir
      ? {
          "layers/base/hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({}));`,
        }
      : {}
    const own = { ...files, ...layer, [`${dir}server/notifications/shop/entry.ts`]: mailed }
    const config = dir
      ? `import base from "./layers/base/hamur.config.ts";\n${moduleConfig([ENTRY], "notifications(), base()")}`
      : moduleConfig([ENTRY])
    const hamur = await contextOf(own, config)
    expect(await failure(hamur.hooks.callHook("build:before"))).toContain(
      `${dir}server/notifications/shop/entry.ts: the mail channel needs mail() in use`,
    )
  }
}, 90_000)

test("each misuse of addNotification is a build error, word for word", async () => {
  const errorOf = (calls: string[], use?: string) => failure(contextOf({}, moduleConfig(calls, use)))
  const refused = async (code: string, message: string, calls: string[], use?: string) =>
    expect(await errorOf(calls, use)).toBe(diagnostic({ code: code as `HAMUR_E${number}`, message: message as "" }, {}))
  await refused("HAMUR_E6825", 'addNotification takes an absolute .ts, .js or .mjs path (got "entry.ts")', [
    'addNotification("shop:entry", "entry.ts")',
  ])
  await refused(
    "HAMUR_E6826",
    'addNotification: a notification name is segments of A-Z, a-z, 0-9, _ and - joined by ":" (got "shop/entry")',
    ['addNotification("shop/entry", at("modules/shop/entry.ts"))'],
  )
  await refused(
    "HAMUR_E6827",
    'addNotification("shop:entry") needs @hamur/notifications in use; add notifications() to use',
    [ENTRY],
    "",
  )
  await refused(
    "HAMUR_E6828",
    'the notification "shop:entry" is added twice, by modules/shop/entry.ts and by modules/other/entry.ts; a module starts its names with its own, such as "shop:entry"',
    [ENTRY, 'addNotification("shop:entry", at("modules/other/entry.ts"))'],
  )
  const hamur = await contextOf(
    { "modules/shop/entry.ts": "export default defineNotification({ input })" },
    moduleConfig([ENTRY]),
  )
  expect(await failure(hamur.hooks.callHook("build:before"))).toContain(
    "modules/shop/entry.ts has no channel: give it mail, database, broadcast or webhook",
  )
}, 90_000)
