import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test"
import { join } from "node:path"
import type { ServerHooks } from "hamur/server"
import { createApp, linkPackages, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../../../hamur/src/build/build.ts"
import { createContext } from "../../../hamur/src/build/context.ts"
import { createHooks } from "../../../hamur/src/hooks/index.ts"
import { parse, stringify } from "../../../hamur/src/shared/serialize.ts"
import { UNCONFIRMED } from "../smtp/client.ts"
import { PartialDeliveryError, UnconfirmedError, type OutgoingMail } from "../transport.ts"
import type { MailMessage } from "../types.ts"
import { packMail, sendOnce, sendQueued, unpackMail, type QueuedMail } from "./queue.ts"
import { createSendMail, type TransmitDeps } from "./send.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../hamur/src/config/use.ts"))

async function rendered(fields: Record<string, unknown> = {}): Promise<OutgoingMail> {
  const queued: OutgoingMail[] = []
  const sendMail = createSendMail({
    from: { address: "hello@acme.dev" },
    templates: [],
    render: async () => "",
    transport: "smtp",
    open: () => Promise.reject(new Error("a queued message opens no transport")),
    hooks: () => undefined,
    event: () => undefined,
    host: () => "acme.dev",
    span: (_, fn) => fn(),
    queue: true,
    enqueue: async (mail) => void queued.push(mail),
  })
  await sendMail({ to: "ada@x.dev", subject: "Hi", html: "<p>Hi</p>", ...fields } as unknown as MailMessage)
  return queued[0]!
}

/** The MIME text with its random boundaries made equal. */
const steady = (mail: OutgoingMail) => ({ ...mail, raw: mail.raw.replace(/=_hamur_[0-9a-f]{24}/g, "=_hamur_") })

test("the payload survives the serializer and holds each attachment's bytes once", async () => {
  const bytes = new Uint8Array(30_000).map((_, at) => (at * 31) % 256)
  const mail = await rendered({
    bcc: "boss@x.dev",
    attachments: [
      { filename: "a.bin", content: bytes },
      { filename: "empty.txt", content: "" },
      { filename: "logo.png", content: "logo", cid: "logo" },
    ],
  })
  const text = stringify(packMail(mail), "payload")
  expect(text.length).toBeLessThan(60_000)
  expect(steady(unpackMail(parse(text) as QueuedMail))).toEqual(steady(mail))
})

test("a 34 KB Cyrillic mail fits a Cloudflare queue: the payload holds each body once", async () => {
  const mail = await rendered({ html: `<p>${"Добро пожаловать ".repeat(1060)}</p>` })
  expect(new TextEncoder().encode(mail.message.html).length).toBeGreaterThan(33 * 1024)
  const message = JSON.stringify({ task: "mail:send", payload: stringify(packMail(mail), "payload") })
  expect(new TextEncoder().encode(message).length).toBeLessThan(80 * 1024)
})

describe("the run of mail:send", () => {
  async function run(failure?: Error, throwing = false) {
    const mail = await rendered({ to: "zoë@x.dev" })
    const hooks = createHooks<ServerHooks>()
    const calls: unknown[][] = []
    const logged: unknown[][] = []
    const recorded: Error[] = []
    hooks.hook("mail:sent", (result) => {
      calls.push(["sent", result])
      if (throwing) throw new Error("the hook failed")
    })
    hooks.hook("mail:error", (error) => {
      calls.push(["error", error.message])
      if (throwing) throw new Error("the hook failed")
    })
    const deps: TransmitDeps = {
      transport: "smtp",
      open: async () => ({
        send: async () => {
          if (failure) throw failure
        },
      }),
      hooks: () => hooks,
      span: (_, fn) => fn(),
    }
    await sendQueued(deps, mail, { error: (...args: unknown[]) => void logged.push(args) }).catch((error: Error) => {
      recorded.push(error)
    })
    return { id: mail.id, calls, logged, recorded }
  }

  test("a sent message resolves and calls mail:sent; a hook that throws is logged and does not send it again", async () => {
    const { id, calls, recorded } = await run()
    expect(calls).toEqual([["sent", { id, queued: true }]])
    expect(recorded).toEqual([])
    const throwing = await run(undefined, true)
    expect(throwing.recorded).toEqual([])
    expect(throwing.logged.map(([error]) => (error as Error).message)).toEqual(["the hook failed"])
  })

  test("mail:sent reports whether the send was queued", async () => {
    const hooks = createHooks<ServerHooks>()
    const results: unknown[] = []
    hooks.hook("mail:sent", (result) => void results.push(result.queued))
    const deps: TransmitDeps = {
      transport: "smtp",
      open: async () => ({ send: async () => {} }),
      hooks: () => hooks,
      span: (_, fn) => fn(),
    }
    for (const queued of [false, true]) await sendOnce(deps, await rendered(), { error: () => {} }, queued)
    expect(results).toEqual([false, true])
  })

  test("a refusal rejects, so the queue retries, and the rejection, which spans, logs and the queue record, has the reason without an address", async () => {
    const refusal = new Error('the server does not offer SMTPUTF8, needed for "zoë@x.dev"')
    for (const throwing of [false, true]) {
      const { calls, recorded } = await run(refusal, throwing)
      expect(calls).toEqual([["error", `Mail html failed on smtp: ${refusal.message}`]])
      expect(recorded.map((error) => [error.message, error.cause])).toEqual([
        ['Mail html failed on smtp: the server does not offer SMTPUTF8, needed for "…"', undefined],
      ])
      expect(recorded[0]!.stack).not.toMatch(/zoë|x\.dev/)
    }
  })

  test("a failure after which a recipient may have the message is logged and not retried", async () => {
    for (const failure of [
      new UnconfirmedError(UNCONFIRMED),
      new UnconfirmedError("HTTP 502: bad gateway"),
      new PartialDeliveryError(1, 3, "", undefined),
      new PartialDeliveryError(1, 3, "550 bounced", undefined),
    ]) {
      const text = failure.message
      for (const throwing of [false, true]) {
        const { calls, logged, recorded } = await run(failure, throwing)
        expect(recorded).toEqual([])
        expect(calls).toEqual([["error", `Mail html failed on smtp: ${text}`]])
        expect(logged.at(-1)![1]).toBe(`Mail html failed on smtp: ${text}; the queue does not send it again`)
      }
    }
  })
})

describe("on cloudflare with tasks.queue", () => {
  type QueueMessage = { task: string; payload: string }
  const context = { waitUntil: () => {} }
  const sent: Array<[QueueMessage, unknown]> = []
  const env = {
    RESEND_API_KEY: "re_s3cret",
    TASKS_QUEUE: { send: async (message: QueueMessage, options: unknown) => void sent.push([message, options]) },
  }
  let app: FakeApp
  let worker: {
    fetch(request: Request, env: unknown, context: unknown): Promise<Response>
    queue(batch: unknown, env: unknown, context: unknown): Promise<void>
  }

  beforeAll(async () => {
    app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "app/env.ts": `import { defineEnv } from "hamur";\nexport default defineEnv({ RESEND_API_KEY: {} });\n`,
        "server/index.ts": `export { send } from "./send.ts";\n`,
        "server/send.ts": `import { defineHandler, getQuery } from "hamur/server";
import { sendMail } from "@hamur/mail/server";

export const send = defineHandler({
  route: "/send",
  method: "GET",
  raw: true,
  handler: (_, { event }) => {
    const attachments = [{ filename: "a.bin", content: new Uint8Array(Number(getQuery(event).size)) }];
    return sendMail({ to: "ada@x.dev", subject: "Hi", html: "<p>Hi</p>", attachments }, { queue: true, delay: 5 }).then(
      (result) => Response.json(result),
      (error) => new Response(error.message, { status: 500 }),
    );
  },
});
`,
      },
      `import mail from "@hamur/mail";
import { env } from "hamur";

import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({
  framework: "fake",
  preset: "cloudflare",
  use: [mail({ from: "hello@acme.dev", transport: { type: "resend", apiKey: env("RESEND_API_KEY") } })],
  site: { url: "https://acme.dev" },
  tasks: { queue: { name: "jobs" } },
}));`,
    )
    await linkPackages(app.root)
    await build(await createContext({ rootDir: app.root }))
    process.env.RESEND_API_KEY = env.RESEND_API_KEY
    worker = (await import(join(app.root, ".output/server/index.mjs"))).default
  }, 90_000)

  afterAll(() => {
    delete process.env.RESEND_API_KEY
    return app.cleanup()
  })

  const call = (size: number) => worker.fetch(new Request(`http://x/send?size=${size}`), env, context)

  test("the message carries the rendered MIME and no secret; the queue retries a refusal only", async () => {
    sent.length = 0
    const result = (await (await call(3)).json()) as { id: string; queued: boolean }
    expect(result.queued).toBe(true)
    expect(sent).toHaveLength(1)
    const [message, options] = sent[0]!
    expect(message.task).toBe("mail:send")
    expect(options).toEqual({ contentType: "json", delaySeconds: 5 })
    expect(message.payload).not.toContain("s3cret")
    const { raw } = unpackMail(parse(message.payload) as QueuedMail)
    expect(raw).toContain(`Message-ID: <${result.id}>\r\n`)
    expect(raw).toContain("Subject: Hi\r\n")
    expect(raw).toContain("<p>Hi</p>")

    const bodies: string[] = []
    const answers = [
      () => new Response("down", { status: 503 }),
      () => new Response("bad gateway", { status: 502 }),
      () => {
        throw new Error("the socket closed")
      },
      () => Response.json({ id: "1" }),
    ]
    const provider = spyOn(globalThis, "fetch").mockImplementation((async (_: unknown, init?: RequestInit) => {
      bodies.push(String(init?.body))
      return answers.shift()!()
    }) as unknown as typeof fetch)
    const outcomes: string[] = []
    try {
      for (let attempts = 1; attempts <= 4; attempts++) {
        const delivered = {
          id: "1",
          timestamp: new Date(0),
          body: message,
          attempts,
          ack: () => void outcomes.push("ack"),
          retry: () => void outcomes.push("retry"),
        }
        await worker.queue({ queue: "jobs", messages: [delivered], ackAll() {}, retryAll() {} }, env, context)
      }
    } finally {
      provider.mockRestore()
    }
    expect(outcomes).toEqual(["retry", "ack", "ack", "ack"])
    expect(JSON.parse(bodies[0]!)).toMatchObject({
      to: ["ada@x.dev"],
      html: "<p>Hi</p>",
      attachments: [{ filename: "a.bin", content: "AAAA" }],
    })
  })

  test("a 140 KB attachment fails at the call with enqueue's size message", async () => {
    sent.length = 0
    const response = await call(140 * 1024)
    expect(response.status).toBe(500)
    expect(await response.text()).toMatch(/^HAMUR_E\d+ enqueue payload is \d+ KB; Cloudflare Queues take 128 KB; see /)
    expect(sent).toEqual([])
  })
})
