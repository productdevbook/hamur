import { afterAll, beforeAll, beforeEach, expect, mock, setSystemTime, test } from "bun:test"
import { sealFor } from "hamur/server/internal"
import { configureAppKey } from "../../../hamur/src/server/crypto/app-key.ts"
import { createNotify } from "../../../notifications/src/server/notify.ts"
import { postWebhook } from "../../../notifications/src/server/webhook.ts"
import type { EntryWebhook, Notify, Webhook, WebhookRecipient } from "./webhooks.ts"

mock.module("#hamur/notifications/config", () => ({
  notifications: {},
  queue: true,
  webhook: undefined,
  loadMail: undefined,
  loadDatabase: undefined,
  loadBroadcast: undefined,
  loadRecord: undefined,
  recordFile: "",
}))
const { default: notification } = await import("./notifications/entry.ts")
const { checkWebhooks, createWebhooks, WEBHOOKS_MAX } = await import("./webhooks.ts")

const silent = { dev: false, warn: () => {} }
beforeEach(() => configureAppKey(btoa("k".repeat(32)), silent))
afterAll(() => configureAppKey(undefined, silent))

const SECRET = `whsec_${btoa("s".repeat(32))}`
const url = "https://hooks.example.com/t0ken"
const hook = (more: Record<string, unknown> = {}) => ({ url, secret: SECRET, events: ["published"], ...more })
const problem = (value: unknown, stored: Webhook[] = []) =>
  checkWebhooks(value, stored).then(
    () => undefined,
    ({ status, message }: { status: number; message: string }) => `${status} ${message}`,
  )

test("a URL the channel would refuse is a 422 that shows no more of it than its host", async () => {
  const refused = (url: unknown) => problem([hook({ url })])
  const cannot = "422 settings.webhooks[0].url cannot be used: "
  expect(await refused("http://hooks.example.com/t0ken")).toBe(`${cannot}http: is not https:`)
  expect(await refused("https://ada:t0ken@hooks.example.com/")).toBe(`${cannot}credentials are given`)
  expect(await refused("https://hooks.example.com:8443/t0ken")).toBe(`${cannot}a port is given`)
  expect(await refused("https://hooks.internal/t0ken")).toBe(`${cannot}host hooks.internal: .internal is reserved`)
  for (const host of ["127.0.0.1", "2130706433", "169.254.169.254", "[::1]", "localhost"])
    expect(await refused(`https://${host}/t0ken`)).toStartWith(cannot)
  const long = "422 settings.webhooks[0].url must be a string of at most 2048 characters"
  expect(await refused(`${url}/${"t0ken".repeat(500)}`)).toBe(long)
  expect(await refused(7)).toBe(long)
})

test("the list, the ids, the secrets and the events are checked", async () => {
  expect(await problem({})).toBe("422 settings.webhooks must be an array")
  const many = Array.from({ length: WEBHOOKS_MAX + 1 }, () => hook())
  expect(await problem(many.slice(1))).toBeUndefined()
  expect(await problem(many)).toBe("422 settings.webhooks must hold at most 10 webhooks (got 11)")
  expect(await problem([url])).toBe("422 settings.webhooks[0] must be an object")
  expect(await problem([hook({ x: 1 })])).toBe('422 settings.webhooks[0] has no key "x"')
  const stored = await checkWebhooks([hook()], [])
  const { id } = stored[0]!
  expect(await problem([hook({ id })])).toBe("422 settings.webhooks[0].id is not a webhook of this site")
  expect(await problem([hook({ id }), hook({ id })], stored)).toBe("422 settings.webhooks[1].id is used twice")
  const secret = "422 settings.webhooks[0].secret must be whsec_ followed by the base64 of 24 to 64 bytes"
  for (const wrong of [undefined, null, "", "t0ken", "whsec_", `whsec_${btoa("short")}`, { env: "SECRET" }])
    expect(await problem([hook({ secret: wrong })])).toBe(secret)
  expect(await problem([hook({ id, secret: "" })], stored)).toBe(secret)
  const events =
    '422 settings.webhooks[0].events must list "published", "unpublished" or "deleted", at least one and each once'
  for (const wrong of [undefined, [], "published", ["archived"], ["published", "published"]])
    expect(await problem([hook({ events: wrong })])).toBe(events)
})

test("the stored text is not the secret; a save without one keeps it and a save with one replaces it", async () => {
  const stored = await checkWebhooks([hook(), hook()], [])
  expect(JSON.stringify(stored)).not.toContain(SECRET)
  expect(new Set(stored.map(({ id }) => id)).size).toBe(2)
  const { id, secret } = stored[0]!
  const moved = "https://other.example.com/"
  expect(await checkWebhooks([{ id, url: moved, events: ["deleted"] }], stored)).toEqual([
    { id, url: moved, secret, events: ["deleted"] },
  ])
  const [replaced] = await checkWebhooks([hook({ id })], stored)
  expect(replaced!.id).toBe(id)
  expect(replaced!.secret).not.toBe(secret)
})

const body: EntryWebhook = {
  type: "cms.published",
  site: "a",
  collection: "posts",
  id: "a",
  version: 8,
  path: "/posts/a",
  previousPaths: [],
  at: "2026-12-18T10:00:00.000Z",
}

let receiver: ReturnType<typeof Bun.serve>
const received: Array<{ path: string; body: unknown }> = []
beforeAll(() => {
  receiver = Bun.serve({
    port: 0,
    async fetch(request) {
      received.push({ path: new URL(request.url).pathname, body: await request.json() })
      return new Response(null, { status: 204 })
    },
  })
})
afterAll(() => receiver.stop(true))
beforeEach(() => void (received.length = 0))

const logged: string[] = []
const senderOf = (settings: unknown, notify: Notify) =>
  createWebhooks({
    database: () => ({ first: async () => settings && { settings: JSON.stringify(settings) } }) as never,
    notify,
    log: () => ({ error: (message: unknown) => void logged.push(String(message)) }),
  }).send
/** Posts each delivery through the channel's own request, to the local receiver. */
async function deliver(recipient: WebhookRecipient, input: EntryWebhook) {
  const { webhook } = notification as unknown as { webhook(input: EntryWebhook): unknown }
  await postWebhook(recipient.webhook, crypto.randomUUID(), JSON.stringify(webhook(input)), {
    send: (to, init) => fetch(new URL(new URL(to).pathname, receiver.url), init),
  })
}

test("each webhook that lists the event is a queued recipient of its own and gets the body, the same in a repeat", async () => {
  const webhooks = await checkWebhooks(
    [
      hook({ url: "https://one.example.com/one" }),
      hook({ url: "https://two.example.com/two", events: ["deleted", "published"] }),
      hook({ url: "https://three.example.com/three", events: ["unpublished"] }),
    ],
    [],
  )
  const calls: Array<[string, string[], object | undefined]> = []
  const send = senderOf({ webhooks }, async (to, name, input, options) => {
    calls.push([name, to.map(({ type, id }) => `${type} ${id}`), options])
    for (const recipient of to) await deliver(recipient, input)
  })
  await send(body)
  await send(body)
  const round = [
    { path: "/one", body },
    { path: "/two", body },
  ]
  const byPath = received.toSorted((a, b) => a.path.localeCompare(b.path))
  expect(byPath).toEqual([round[0]!, round[0]!, round[1]!, round[1]!])
  const ids = webhooks.slice(0, 2).map(({ id }) => `CmsWebhook a/${id}`)
  const firstRound = calls.slice(0, 2).toSorted(([, [a]], [, [b]]) => a!.localeCompare(b!))
  expect(firstRound).toEqual(
    ids
      .toSorted((a, b) => a.localeCompare(b))
      .map((id) => ["cms:entry", [id], { queue: true, id: JSON.stringify(body) }]),
  )
  await send({ ...body, type: "cms.unpublished" })
  expect(received.at(-1)).toEqual({ path: "/three", body: { ...body, type: "cms.unpublished" } })
})

test("a webhook whose secret no key opens is logged by its id, and the others are sent", async () => {
  const [other, open] = await checkWebhooks([hook(), hook()], [])
  other!.secret = await sealFor(SECRET, { purpose: "hamur-cms-webhook", password: "p".repeat(32) })
  const to: WebhookRecipient[] = []
  await senderOf({ webhooks: [other, open] }, async (recipients) => void to.push(...recipients))(body)
  expect(to).toEqual([{ type: "CmsWebhook", id: `a/${open!.id}`, webhook: { url, secret: SECRET } }])
  expect(logged).toEqual([
    `cms: webhook ${other!.id} of site a is not sent: no key in HAMUR_KEY opens its secret; save the webhook with a new one`,
  ])
})

test("an event told again, by an announce or by the sweep, has the webhook-id it had; another event or webhook has another", async () => {
  const webhooks = await checkWebhooks([hook(), hook()], [])
  const ids: string[] = []
  const notify = createNotify({
    load: async () => notification,
    queue: true,
    pack: async (delivery: unknown) => delivery,
    prepare:
      ({ id }: { id: string }) =>
      async () =>
        void ids.push(id),
    site: () => undefined,
    log: () => ({ warn: () => {}, error: () => {} }),
  } as never) as Notify
  const idsOf = async (run: () => Promise<void>) => {
    ids.length = 0
    await run()
    return ids.toSorted()
  }
  const send = senderOf({ webhooks }, notify)
  const first = await idsOf(() => send(body))
  expect(new Set(first).size).toBe(2)
  expect(await idsOf(() => send({ ...body }))).toEqual(first)
  const end = await idsOf(() => send({ ...body, at: "2026-12-18T11:00:00.000Z" }))
  expect(new Set([...first, ...end]).size).toBe(4)

  const row = { tenant_id: "a", id: "r", what: webhooks[0]!.id, body: JSON.stringify(body), attempts: 1 }
  const sweep = createWebhooks({
    database: () =>
      ({
        first: async () => ({ settings: { webhooks } }),
        sql: async () => [{ ...row, created_at: new Date() }],
        run: async () => ({ changes: 1 }),
      }) as never,
    notify,
    log: () => ({ error: () => {} }),
  })
  const again = await idsOf(() => sweep.again({ until: Date.now() + 60_000 }))
  expect(again).toHaveLength(1)
  expect(first).toContain(again[0]!)
})

test("one kept before bodies had previousPaths is queued with none, under one id on every try", async () => {
  const webhooks = await checkWebhooks([hook()], [])
  const { previousPaths: _, ...old } = body
  const row = { tenant_id: "a", id: "r", what: webhooks[0]!.id, body: JSON.stringify(old), attempts: 1 }
  const calls: Array<[body: string, id: string]> = []
  const sweep = createWebhooks({
    database: () =>
      ({
        first: async () => ({ settings: { webhooks } }),
        sql: async () => [{ ...row, created_at: new Date() }],
        run: async () => ({ changes: 1 }),
      }) as never,
    notify: async (_to, _name, input, { id }) => {
      calls.push([JSON.stringify(input), id])
      if (calls.length === 1) throw new Error("the queue is down")
    },
    log: () => ({ error: () => {} }),
  })
  for (let run = 0; run < 2; run++) await sweep.again({ until: Date.now() + 60_000 })
  const text = JSON.stringify(body)
  expect(calls).toEqual([
    [text, text],
    [text, text],
  ])
})

test("a site without webhooks or without a row sends nothing", async () => {
  let sent = 0
  for (const settings of [undefined, {}, { webhooks: "x" }, { webhooks: [{ url: 1 }] }])
    await senderOf(settings, async () => void sent++)(body)
  expect(sent).toBe(0)
})

test("a kept one is not queued when the time of the sweep or its 24 hours end as its secret is opened", async () => {
  const MINUTE = 60_000
  const [webhook] = await checkWebhooks([hook()], [])
  for (const [left, age] of [
    [MINUTE, 0],
    [10 * MINUTE, 24 * 60 * MINUTE - MINUTE],
  ] as const) {
    const now = Date.now()
    let reads = 0
    const slow = {
      ...webhook!,
      get secret() {
        // the first read is the check of the stored settings, the second the one that opens it
        if (++reads === 2) setSystemTime(now + 2 * MINUTE)
        return webhook!.secret
      },
    }
    const row = { tenant_id: "a", id: "r", what: webhook!.id, body: JSON.stringify(body), attempts: 1 }
    const calls: string[] = []
    const sender = createWebhooks({
      database: () =>
        ({
          first: async () => ({ settings: { webhooks: [slow] } }),
          sql: async () => [{ ...row, created_at: new Date(now - age) }],
          run: async () => (calls.push("run"), { changes: 1 }),
        }) as never,
      notify: async () => void calls.push("notify"),
      log: () => ({ error: () => {} }),
    })
    try {
      setSystemTime(now)
      await sender.again({ until: now + left })
      expect([reads, calls]).toEqual([2, []])
    } finally {
      setSystemTime()
    }
  }
})
