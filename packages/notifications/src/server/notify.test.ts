import { afterEach, beforeEach, expect, setSystemTime, test } from "bun:test"
import { diagnostic } from "hamur/server/internal"
import type { StandardSchemaV1 } from "hamur/server"
import type { DeliveryRecord, MailMessage, NotificationOptions, Recipient, WebhookTarget } from "../types.ts"
import { createNotify, runDelivery, type NotifyDeps } from "./notify.ts"
import type { QueuedDelivery } from "./queue.ts"
import { notificationTopic } from "./topic.ts"

interface Input {
  invoiceId: string
}

const input: StandardSchemaV1<Input, Input> = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value) =>
      typeof (value as Input)?.invoiceId === "string"
        ? { value: { invoiceId: (value as Input).invoiceId } }
        : { issues: [{ message: "Expected string", path: ["invoiceId"] }] },
  },
}

const invoicePaid: NotificationOptions<Input, Input> = {
  input,
  mail: ({ invoiceId }) => ({ subject: `Invoice ${invoiceId} is paid`, html: "<p>Paid</p>" }),
  webhook: ({ invoiceId }) => ({ type: "invoice.paid", invoiceId }),
}

const hook: WebhookTarget = { url: "https://hooks.example.com/t0ken", secret: "whsec_c2VjcmV0" }
const ada: Recipient = { type: "User", id: "7", email: "ada@x.dev", webhook: hook }
const acme: Recipient = { type: "Tenant", id: "9", email: "acme@x.dev", webhook: hook }

let mails: MailMessage[]
let posts: Array<{ target: WebhookTarget; id: string; body: string }>
let sends: Array<{ id: string; site?: string; queued: boolean }>
let rows: Array<Parameters<NotifyDeps["storeRow"]>[0]>
let published: Array<[topic: string, message: unknown]>
let queued: QueuedDelivery[]
let warnings: string[]
let errors: unknown[][]
afterEach(() => setSystemTime())

beforeEach(() => {
  mails = []
  posts = []
  sends = []
  rows = []
  published = []
  queued = []
  warnings = []
  errors = []
})

const log = {
  warn: (...args: unknown[]) => void warnings.push(String(args[0])),
  error: (...args: unknown[]) => void errors.push(args),
}

function depsOf(
  definition: NotificationOptions<Input, Input> = invoicePaid,
  changes: Partial<NotifyDeps> = {},
): NotifyDeps {
  return {
    load: async () => definition as unknown as NotificationOptions<unknown, unknown>,
    deliverMail: async (message, sent) => (mails.push(message), sends.push(sent), undefined),
    postWebhook: async (target, id, body) => void posts.push({ target, id, body }),
    storeRow: async (delivery) => void rows.push(delivery),
    openTopic: async (to) => {
      const topic = notificationTopic(to)
      return async (message) => void published.push([topic, message])
    },
    queue: true,
    pack: async ({ webhook, ...delivery }) => ({ ...delivery, ...(webhook ? { webhook: "sealed" } : {}) }),
    prepare: (delivery) => async () => void queued.push(delivery),
    site: () => "https://beta.dev",
    log: () => log,
    ...changes,
  }
}

const messageOf = (promise: Promise<unknown>): Promise<string> =>
  promise.then(
    () => "",
    (error: Error) => error.message,
  )

test("each recipient and channel is one queued delivery, a recipient listed twice included", async () => {
  const row = { ...ada, passwordHash: "hash" }
  await createNotify(depsOf())([row, acme, ada], "invoice-paid", { invoiceId: "1", extra: true })
  expect(queued.map(({ channel, to }) => `${channel} ${to.type}::${to.id}`)).toEqual([
    "mail User::7",
    "webhook User::7",
    "mail Tenant::9",
    "webhook Tenant::9",
  ])
  expect(queued[0]).toEqual({
    id: expect.any(String),
    name: "invoice-paid",
    channel: "mail",
    to: { type: "User", id: "7", email: "ada@x.dev" },
    input: { invoiceId: "1" },
    site: "https://beta.dev",
  })
  expect(queued[1]!.webhook).toBe("sealed")
  expect(new Set(queued.map(({ id }) => id)).size).toBe(4)
  expect([mails, posts]).toEqual([[], []])
})

test("calls with one id give each recipient and channel the id it had, with the queue and without", async () => {
  const notify = createNotify(depsOf())
  const idsOf = async (id?: string, name = "invoice-paid", to: Recipient[] = [ada, acme]) => {
    queued.length = 0
    await notify(to, name, { invoiceId: "1" }, id === undefined ? {} : { id })
    return queued.map((delivery) => delivery.id)
  }
  const first = await idsOf("invoice-paid:1")
  expect(new Set(first).size).toBe(4)
  for (const id of first) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  expect(await idsOf("invoice-paid:1")).toEqual(first)
  expect(await idsOf("invoice-paid:1", "invoice-paid", [acme, ada])).toEqual([...first.slice(2), ...first.slice(0, 2)])
  await notify([ada, acme], "invoice-paid", { invoiceId: "1" }, { id: "invoice-paid:1", queue: false })
  expect(sends.map(({ id }) => id)).toEqual([first[0]!, first[2]!])
  expect(posts.map(({ id }) => id)).toEqual([first[1]!, first[3]!])
  const others = [
    ...(await idsOf("invoice-paid:2")),
    ...(await idsOf("invoice-paid:1", "invoice-sent")),
    ...(await idsOf("invoice-paid:1", "invoice-paid", [{ ...ada, type: "Admin" }])),
    ...(await idsOf()),
    ...(await idsOf()),
  ]
  expect(new Set([...first, ...others]).size).toBe(first.length + others.length)
})

test("an id that is empty or no string rejects word for word before anything is queued", async () => {
  const notify = createNotify(depsOf())
  const circular: Record<string, unknown> = {}
  circular.self = circular
  const revoked = Proxy.revocable({}, {})
  revoked.revoke()
  const wrong: Array<[id: unknown, shown: string]> = [
    ["", '""'],
    [5, "5"],
    [null, "null"],
    [5n, "5n"],
    [circular, "[object Object]"],
    [() => "x", "[object Function]"],
    [revoked.proxy, "[unprintable value]"],
  ]
  for (const [id, shown] of wrong) {
    const call = notify(ada, "invoice-paid", { invoiceId: "1" }, { id: id as string })
    const error = await call.then(
      () => undefined,
      (reason: unknown) => reason,
    )
    expect(error).toMatchObject({
      code: "HAMUR_E6829",
      text: `notify("invoice-paid"): options.id must be a non-empty string (got ${shown})`,
    })
  }
  expect(queued).toEqual([])
})

test("without the queue every delivery runs, then the call rejects word for word", async () => {
  const deps = depsOf(invoicePaid, {
    async postWebhook(target, id, body) {
      posts.push({ target, id, body })
      if (posts.length === 2) throw new Error("502 Bad Gateway")
    },
  })
  const call = createNotify(deps)(
    [ada, acme, { ...ada, id: "8" }],
    "invoice-paid",
    { invoiceId: "1" },
    { queue: false },
  )
  expect(await messageOf(call)).toBe(
    'notify("invoice-paid"): 1 of 6 deliveries failed: webhook to Tenant::"9": 502 Bad Gateway',
  )
  expect(mails.map(({ to }) => to)).toEqual(["ada@x.dev", "acme@x.dev", "ada@x.dev"])
  expect(sends.map(({ site, queued }) => [site, queued])).toEqual(Array(3).fill(["https://beta.dev", false]))
  expect(posts).toHaveLength(3)
  expect(posts[0]).toMatchObject({ target: hook, body: '{"type":"invoice.paid","invoiceId":"1"}' })
})

test("input that its schema refuses rejects the call before any delivery", async () => {
  const call = createNotify(depsOf())(ada, "invoice-paid", {})
  expect(await messageOf(call)).toBe(
    diagnostic(
      {
        code: "HAMUR_E6811",
        message: 'notify("invoice-paid"): the input is refused by its schema: Expected string at invoiceId',
      },
      {},
    ),
  )
  expect(queued).toEqual([])
})

test("a payload the queue cannot take rejects the call before any delivery is queued", async () => {
  const deps = depsOf(invoicePaid, {
    prepare: (delivery) => {
      if (delivery.to.id === "9") throw new Error("enqueue payload is 188 KB; Cloudflare Queues take 128 KB")
      return async () => void queued.push(delivery)
    },
  })
  expect(await messageOf(createNotify(deps)([ada, acme], "invoice-paid", { invoiceId: "1" }))).toBe(
    'notify("invoice-paid"): mail to Tenant::"9": enqueue payload is 188 KB; Cloudflare Queues take 128 KB',
  )
  expect(queued).toEqual([])
})

test("a recipient without an email or a webhook is skipped with a warning", async () => {
  await createNotify(depsOf())({ type: "User", id: "7" }, "invoice-paid", { invoiceId: "1" })
  expect(warnings).toEqual([
    'notify("invoice-paid"): User::"7" has no email; the mail channel skipped it',
    'notify("invoice-paid"): User::"7" has no webhook; the webhook channel skipped it',
  ])
  expect(queued).toEqual([])
  await createNotify(depsOf(invoicePaid, { webhook: hook }))({ type: "User", id: "7" }, "invoice-paid", {
    invoiceId: "1",
  })
  expect(queued.map(({ channel, webhook }) => [channel, webhook])).toEqual([["webhook", undefined]])
})

test("via narrows the channels of each recipient; a channel the notification lacks is skipped with a warning", async () => {
  const definition: NotificationOptions<Input, Input> = {
    ...invoicePaid,
    via: (to) => (to.prefs?.mail === false ? ["webhook"] : ["mail", "mail", "database"]),
  }
  await createNotify(depsOf(definition))([{ ...ada, prefs: { mail: false } }, acme], "invoice-paid", { invoiceId: "1" })
  expect(queued.map(({ channel, to }) => `${channel} ${to.id}`)).toEqual(["webhook 7", "mail 9"])
  expect(warnings).toEqual([
    'notify("invoice-paid"): via() names the channel "database", which the notification does not have',
  ])
})

test("a recipient that can have no topic rejects the call before any delivery", async () => {
  const definition: NotificationOptions<Input, Input> = { ...invoicePaid, broadcast: () => 1 }
  const call = createNotify(depsOf(definition))([ada, { ...acme, id: "9".repeat(300) }], "invoice-paid", {
    invoiceId: "1",
  })
  expect(await messageOf(call)).toStartWith(
    "HAMUR_E6824 The topic of a notification recipient is well-formed text of at most 256",
  )
  expect(queued).toEqual([])
})

test("a broadcast that failed is run again alone and publishes to the recipient's topic", async () => {
  const definition: NotificationOptions<Input, Input> = { ...invoicePaid, broadcast: (data) => data }
  let runs = 0
  const deps = depsOf(definition, {
    openTopic: async (to) => async (message) => {
      if (++runs === 1) throw new Error("the object is overloaded")
      published.push([notificationTopic(to), message])
    },
  })
  await createNotify(deps)(ada, "invoice-paid", { invoiceId: "1" })
  expect(queued.map(({ channel }) => channel)).toEqual(["mail", "broadcast", "webhook"])
  const { webhook: _, ...run } = queued[1]!
  expect(await messageOf(runDelivery(deps, run, log))).toBe(
    'notify("invoice-paid"): broadcast to User::"7": the object is overloaded',
  )
  await runDelivery(deps, run, log)
  expect(published).toEqual([
    ["hamur:notifications:User:7", { notification: "invoice-paid", data: { invoiceId: "1" } }],
  ])
  expect([mails, posts]).toEqual([[], []])
})

test("a test build records a broadcast and publishes nothing", async () => {
  const records: DeliveryRecord[] = []
  const definition = { input, broadcast: (data: Input) => data }
  const deps = depsOf(definition, { record: async (delivery) => void records.push(delivery) })
  await createNotify(deps)(ada, "invoice-paid", { invoiceId: "1" })
  expect(records.map(({ channel, payload }) => [channel, payload])).toEqual([["broadcast", { invoiceId: "1" }]])
  expect(published).toEqual([])
})

test("a test build records each delivery in the call, sends the mail and posts nothing", async () => {
  const records: DeliveryRecord[] = []
  const deps = depsOf(invoicePaid, { record: async (delivery) => void records.push(delivery) })
  await createNotify(deps)(ada, "invoice-paid", { invoiceId: "1" })
  expect(records).toEqual([
    {
      name: "invoice-paid",
      channel: "mail",
      recipient: { type: "User", id: "7" },
      payload: { subject: "Invoice 1 is paid", html: "<p>Paid</p>" },
    },
    {
      name: "invoice-paid",
      channel: "webhook",
      recipient: { type: "User", id: "7" },
      payload: { type: "invoice.paid", invoiceId: "1" },
    },
  ])
  expect([mails.length, posts, queued]).toEqual([1, [], []])
})

const delivery = { id: "d1", name: "invoice-paid", to: ada, input: { invoiceId: "1" }, webhook: hook }

test("the task fails for a delivery that did not arrive, so only that one is retried, with the same id", async () => {
  const deps = depsOf(invoicePaid, {
    async postWebhook(target, id, body) {
      posts.push({ target, id, body })
      if (posts.length === 1) throw new Error("502 Bad Gateway")
    },
  })
  expect(await messageOf(runDelivery(deps, { ...delivery, channel: "webhook" }, log))).toBe(
    'notify("invoice-paid"): webhook to User::"7": 502 Bad Gateway',
  )
  await runDelivery(deps, { ...delivery, channel: "webhook" }, log)
  expect(posts.map(({ id }) => id)).toEqual(["d1", "d1"])
  expect(mails).toEqual([])
})

test("every run of a mail delivery has one id and the site notify was called for", async () => {
  const mail = { ...delivery, channel: "mail" as const, site: "https://beta.dev" }
  await runDelivery(depsOf(), mail, log)
  await runDelivery(depsOf(), mail, log)
  expect(sends).toEqual(Array(2).fill({ id: "d1", site: "https://beta.dev", queued: true }))
})

test("every run of a database delivery gives the row the same id, a UUID v7; a test build stores it too", async () => {
  const definition = { input, database: ({ invoiceId }: Input) => ({ title: `Invoice ${invoiceId}` }) }
  const now = new Date("2026-11-04T12:00:00Z")
  setSystemTime(now)
  await createNotify(depsOf(definition))(ada, "invoice-paid", { invoiceId: "1" })
  const [run] = queued
  expect(run!.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  expect(parseInt(run!.id.replace("-", "").slice(0, 12), 16)).toBe(now.getTime())
  const { webhook: _, ...again } = run!
  await runDelivery(depsOf(definition), again, log)
  await runDelivery(depsOf(definition), again, log)
  const row = { id: run!.id, name: "invoice-paid", to: again.to, payload: { title: "Invoice 1" } }
  expect(rows).toEqual([row, row])
  await createNotify(depsOf(definition, { record: async () => {} }))(ada, "invoice-paid", { invoiceId: "2" })
  expect(rows).toHaveLength(3)
})

test("a mail that may have arrived does not fail the task; without the queue it fails the call", async () => {
  const unconfirmed = new Error("Mail html failed on smtp: the server did not confirm the message")
  const deps = depsOf(invoicePaid, { deliverMail: async () => unconfirmed })
  await runDelivery(deps, { ...delivery, channel: "mail" }, log)
  expect(errors).toEqual([
    [
      unconfirmed,
      `notify("invoice-paid"): mail to User::"7": ${unconfirmed.message}; the queue does not send it again`,
    ],
  ])
  const call = createNotify(deps)(ada, "invoice-paid", { invoiceId: "1" }, { queue: false })
  expect(await messageOf(call)).toBe(
    `notify("invoice-paid"): 1 of 2 deliveries failed: mail to User::"7": ${unconfirmed.message}`,
  )
})
