import { describe, expect, test } from "bun:test"
import type { ServerHooks } from "hamur/server"
import { DiagnosticError, diagnostic } from "hamur/server/internal"
import { createHooks } from "../../../hamur/src/hooks/index.ts"
import type { OutgoingMail } from "../transport.ts"
import type { MailMessage } from "../types.ts"
import { createSendMail, type SendMailDeps } from "./send.ts"

interface Setup {
  sent: OutgoingMail[]
  queued: Array<{ mail: OutgoingMail; delay: number | undefined }>
  spans: Array<{ name: string; attributes: Record<string, string> }>
  hooks: ReturnType<typeof createHooks<ServerHooks>>
  sendMail: ReturnType<typeof createSendMail>
}

function setup(overrides: Partial<SendMailDeps> = {}, fail?: Error): Setup {
  const sent: OutgoingMail[] = []
  const queued: Setup["queued"] = []
  const spans: Setup["spans"] = []
  const hooks = createHooks<ServerHooks>()
  const sendMail = createSendMail({
    from: { name: "Acme", address: "hello@acme.dev" },
    templates: [],
    render: async (name, props) => `<h1>${name} ${String(props.name)}</h1>`,
    transport: "outbox",
    open: async () => ({
      async send(mail) {
        if (fail) throw fail
        sent.push(mail)
      },
    }),
    hooks: () => hooks,
    event: () => undefined,
    host: () => "acme.dev",
    span: (name, fn, options) => {
      spans.push({ name, attributes: options.attributes })
      return fn()
    },
    queue: false,
    enqueue: async (mail, delay) => void queued.push({ mail, delay }),
    ...overrides,
  })
  return { sent, queued, spans, hooks, sendMail }
}

const base = { to: "ada@x.dev", subject: "Welcome to Acme", html: "<p>Hi</p>" }

async function rejection(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise
  } catch (error) {
    return error as Error
  }
  throw new Error("the promise resolved")
}

const message = (fields: Record<string, unknown>) => fields as unknown as MailMessage

describe("checks", () => {
  test("every check throws a coded error word for word, before the transport", async () => {
    const { sendMail, sent } = setup({ templates: ["Welcome", "Reset"] })
    const cases: Array<[Record<string, unknown>, string, `HAMUR_E${number}`]> = [
      [{ to: "ada@x.dev", subject: "s" }, "sendMail needs template or html (got neither)", "HAMUR_E6724"],
      [{ ...base, template: "Welcome" }, "sendMail takes template or html, not both", "HAMUR_E6730"],
      [{ ...base, to: "ada@" }, 'sendMail to[0] "ada@" is not an address', "HAMUR_E6723"],
      [
        { ...base, to: ["ada@x.dev", "ada@x.dev\r\nBcc: x@evil.dev"] },
        'sendMail to[1] "ada@x.dev\\r\\nBcc: x@evil.dev" is not an address',
        "HAMUR_E6723",
      ],
      [{ ...base, cc: "Ada <ada@x.dev" }, 'sendMail cc[0] "Ada <ada@x.dev" is not an address', "HAMUR_E6723"],
      [{ ...base, subject: "Hi\r\nBcc: x@evil.dev" }, "sendMail subject holds a line break", "HAMUR_E6729"],
      [{ ...base, headers: { "x-tag": "a\nb" } }, 'sendMail headers["x-tag"] holds a line break', "HAMUR_E6727"],
      [
        { ...base, headers: { From: "x@evil.dev" } },
        'sendMail headers cannot set "from"; use the from option',
        "HAMUR_E6726",
      ],
      [
        { ...base, headers: { "Reply-To": "x@evil.dev" } },
        'sendMail headers cannot set "reply-to"; use the replyTo option',
        "HAMUR_E6726",
      ],
      [
        { ...base, headers: { BCC: "x@evil.dev" } },
        'sendMail headers cannot set "bcc"; use the bcc option',
        "HAMUR_E6726",
      ],
      [
        { ...base, headers: { "Content-Type": "text/plain" } },
        'sendMail headers cannot set "content-type"; Hamur writes it',
        "HAMUR_E6731",
      ],
      [
        { ...base, headers: { "X-A\r\nBcc": "x" } },
        'sendMail headers["X-A\\r\\nBcc"] is not a header name',
        "HAMUR_E6725",
      ],
      [
        { ...base, attachments: [{ filename: "a.txt", content: "a", contentType: "text/plain\r\nX: y" }] },
        'sendMail attachments[0].contentType "text/plain\\r\\nX: y" is not a content type',
        "HAMUR_E6723",
      ],
      [
        { to: "ada@x.dev", subject: "s", template: "Welcom" },
        'No mail template "Welcom" (templates: Reset, Welcome)',
        "HAMUR_E6712",
      ],
    ]
    for (const [fields, text, code] of cases) {
      const error = await rejection(sendMail(message(fields)))
      expect([(error as DiagnosticError).code, (error as DiagnosticError).text]).toEqual([code, text])
    }
    for (const [header, code] of [
      ["to", "HAMUR_E6726"],
      ["cc", "HAMUR_E6726"],
      ["subject", "HAMUR_E6726"],
      ["date", "HAMUR_E6731"],
      ["message-id", "HAMUR_E6731"],
      ["mime-version", "HAMUR_E6731"],
      ["content-transfer-encoding", "HAMUR_E6731"],
    ] as const) {
      const error = await rejection(sendMail(message({ ...base, headers: { [header]: "x" } })))
      expect((error as DiagnosticError).code).toBe(code)
      expect((error as DiagnosticError).text).toStartWith(`sendMail headers cannot set "${header}"; `)
    }
    expect(sent).toEqual([])
  })
})

describe("control characters and line lengths", () => {
  const thrownBy = async (fields: Record<string, unknown>) => {
    const { sendMail, sent } = setup()
    const error = await rejection(sendMail(message(fields)))
    expect(sent).toEqual([])
    return [(error as DiagnosticError).code, (error as DiagnosticError).text]
  }

  test("every C0 control but HTAB, and DEL, is refused in the subject and in a header value", async () => {
    for (const control of ["\x00", "\x0b", "\x0c", "\x1b", "\x7f"]) {
      expect(await thrownBy({ ...base, subject: `a${control}b` })).toEqual([
        "HAMUR_E6729",
        "sendMail subject holds a line break",
      ])
      expect(await thrownBy({ ...base, headers: { "X-Tag": `a${control}b` } })).toEqual([
        "HAMUR_E6727",
        'sendMail headers["X-Tag"] holds a line break',
      ])
    }
    const { sendMail, sent } = setup()
    await sendMail(message({ ...base, subject: "a\tb", headers: { "X-Tag": "a\tb" } }))
    expect(sent[0]!.raw).toContain("Subject: a\tb\r\n")
    expect(sent[0]!.raw).toContain("X-Tag: a\tb\r\n")
  })

  test("a control in a file name is percent-encoded, never written raw", async () => {
    const { sendMail, sent } = setup()
    await sendMail(message({ ...base, attachments: [{ filename: "a\x00\r\nb.txt", content: "x" }] }))
    expect(sent[0]!.raw).toContain("filename*=UTF-8''a%00%0D%0Ab.txt")
  })

  test("a local part over 64 octets or an address over 254 is not an address", async () => {
    const local = `${"a".repeat(65)}@x.dev`
    expect(await thrownBy({ ...base, to: local })).toEqual([
      "HAMUR_E6723",
      `sendMail to[0] "${local}" is not an address`,
    ])
    const long = `${"a".repeat(60)}@${`${"b".repeat(60)}.`.repeat(3)}${"c".repeat(20)}.dev`
    expect(new TextEncoder().encode(long).length).toBeGreaterThan(254)
    expect(await thrownBy({ ...base, to: long })).toEqual(["HAMUR_E6723", `sendMail to[0] "${long}" is not an address`])
    const { sendMail } = setup()
    await sendMail(message({ ...base, to: `${"a".repeat(64)}@x.dev` }))
  })

  test("a header name over 76 characters, a cid or a content type over 900 is refused", async () => {
    const name = `X-${"n".repeat(75)}`
    expect(await thrownBy({ ...base, headers: { [name]: "v" } })).toEqual([
      "HAMUR_E6725",
      `sendMail headers["${name}"] is not a header name`,
    ])
    const cid = "c".repeat(901)
    expect(await thrownBy({ ...base, attachments: [{ filename: "a.png", content: "x", cid }] })).toEqual([
      "HAMUR_E6723",
      `sendMail attachments[0].cid "${cid}" is not a content id`,
    ])
    const contentType = `text/plain; a=${"v".repeat(900)}`
    expect(await thrownBy({ ...base, attachments: [{ filename: "a.txt", content: "x", contentType }] })).toEqual([
      "HAMUR_E6723",
      `sendMail attachments[0].contentType "${contentType}" is not a content type`,
    ])
    const { sendMail, sent } = setup()
    await sendMail(
      message({
        ...base,
        headers: { [`X-${"n".repeat(74)}`]: "v" },
        attachments: [
          { filename: "a.txt", content: "x", contentType: `text/plain; a=${"v".repeat(880)}`, cid: "c".repeat(900) },
        ],
      }),
    )
    const encoder = new TextEncoder()
    expect(sent[0]!.raw.split("\r\n").every((line) => encoder.encode(line).length <= 998)).toBe(true)
  })
})

describe("sending", () => {
  test("the transport gets the MIME text, the envelope with cc and bcc, and the message; the result is the Message-ID", async () => {
    const { sendMail, sent, spans } = setup()
    const result = await sendMail(
      message({
        ...base,
        to: ["Ada <ada@x.dev>"],
        cc: { name: "Grace", address: "grace@x.dev" },
        bcc: "boss@x.dev",
        text: "Hi",
        headers: { "X-Campaign": "welcome" },
        attachments: [
          {
            filename: "notes.txt",
            content: new Blob([new Uint8Array([104, 101, 108, 108, 111])], { type: "image/png" }),
          },
        ],
      }),
    )
    expect(result.queued).toBe(false)
    expect(result.id).toMatch(/^[0-9a-f-]{36}@acme\.dev$/)
    expect(sent.length).toBe(1)
    const [mail] = sent
    expect(mail!.id).toBe(result.id)
    expect(mail!.envelope).toEqual({ from: "hello@acme.dev", to: ["ada@x.dev", "grace@x.dev", "boss@x.dev"] })
    expect(mail!.message.attachments).toEqual([
      { filename: "notes.txt", content: new TextEncoder().encode("hello"), contentType: "image/png" },
    ])
    expect(mail!.raw).toContain(`Message-ID: <${result.id}>\r\n`)
    expect(mail!.raw).toContain("From: Acme <hello@acme.dev>\r\n")
    expect(mail!.raw).toContain("X-Campaign: welcome\r\n")
    expect(mail!.raw).not.toContain("boss@x.dev")
    expect(spans).toEqual([{ name: "mail.send", attributes: { "mail.transport": "outbox" } }])
    expect(JSON.stringify(spans)).not.toContain("@")
  })

  test("mail:beforeSend may change the message, which is checked again; mail:sent follows", async () => {
    const { sendMail, sent, hooks } = setup()
    const calls: string[] = []
    hooks.hook("mail:beforeSend", (ready, ctx) => {
      calls.push(`before ${ready.subject} ${String(ctx.event)}`)
      ready.bcc = ["audit@acme.dev"]
      ready.headers = { ...ready.headers, "X-Audit": "1" }
    })
    hooks.hook("mail:sent", (result, ready) => {
      calls.push(`sent ${result.queued} ${(ready.bcc as string[]).join()}`)
    })
    await sendMail(message(base))
    expect(calls).toEqual(["before Welcome to Acme undefined", "sent false audit@acme.dev"])
    expect(sent[0]!.envelope.to).toEqual(["ada@x.dev", "audit@acme.dev"])
    expect(sent[0]!.raw).toContain("X-Audit: 1\r\n")

    const injected = setup()
    injected.hooks.hook("mail:beforeSend", (ready) => {
      ready.headers = { "X-Bad": "a\r\nBcc: x@evil.dev" }
    })
    expect((await rejection(injected.sendMail(message(base)))).message).toBe(
      diagnostic({ code: "HAMUR_E6727", message: 'sendMail headers["X-Bad"] holds a line break' }, {}),
    )
    expect(injected.sent).toEqual([])
  })

  test("the span of a failed send records no address, nor a part of one, while the error keeps the transport's text", async () => {
    const recorded: Error[] = []
    const text = 'the server does not offer SMTPUTF8, needed for "zoë@x.dev"'
    const { sendMail } = setup(
      {
        transport: "smtp",
        span: (_, fn) =>
          fn().catch((error: Error) => {
            recorded.push(error)
            throw error
          }),
      },
      new Error(text),
    )
    expect((await rejection(sendMail(message(base)))).message).toBe(`Mail html failed on smtp: ${text}`)
    expect(recorded.map((error) => error.message)).toEqual(["Mail html failed on smtp"])
    expect(recorded[0]!.stack).not.toMatch(/zoë|x\.dev/)
  })

  test("a transport failure names the template or html and the transport, with the provider's answer as cause", async () => {
    const answer = new Error("550 5.1.1 Recipient address rejected")
    const { sendMail, hooks } = setup({ transport: "smtp" }, answer)
    const seen: Error[] = []
    hooks.hook("mail:error", (error) => {
      seen.push(error)
    })
    const error = await rejection(sendMail(message(base)))
    expect(error.message).toBe("Mail html failed on smtp: 550 5.1.1 Recipient address rejected")
    expect(error.message).not.toContain("ada@x.dev")
    expect(error.cause).toBe(answer)
    expect(seen).toEqual([error])
  })

  test("mail.from and mail.replyTo fill a message that sets neither", async () => {
    const { sendMail, sent } = setup({ replyTo: { address: "help@acme.dev" } })
    await sendMail(message(base))
    expect(sent[0]!.raw).toContain("Reply-To: help@acme.dev\r\n")
    const own = setup({ replyTo: { address: "help@acme.dev" } })
    await own.sendMail(message({ ...base, from: "Ada <ada@acme.dev>", replyTo: "ada@acme.dev" }))
    expect(own.sent[0]!.envelope.from).toBe("ada@acme.dev")
    expect(own.sent[0]!.raw).toContain("Reply-To: ada@acme.dev\r\n")
  })

  test("a template is rendered before mail:beforeSend; the text part comes from the HTML the hooks leave", async () => {
    const { sendMail, sent, hooks } = setup({ templates: ["Welcome"] })
    hooks.hook("mail:beforeSend", (ready) => {
      expect(ready.html).toBe("<h1>Welcome Ada</h1>")
      ready.html = `${ready.html}<p>Bye</p>`
    })
    const template = { to: "ada@x.dev", subject: "Hi", template: "Welcome", props: { name: "Ada" } }
    await sendMail(message(template))
    await sendMail(message({ ...template, text: "Own" }))
    expect(sent.map((mail) => mail.message.text)).toEqual(["Welcome Ada\nBye", "Own"])
    expect(sent[0]!.message.template).toBe("Welcome")
    expect(sent[0]!.raw).toContain("Content-Type: text/plain; charset=utf-8")
  })

  test("the sent callback gets the label and the To addresses", async () => {
    const lines: string[] = []
    const { sendMail } = setup({
      sent: ({ label, to }) => lines.push(`${label} → ${to.map((address) => address.address).join(", ")}`),
    })
    await sendMail(message({ ...base, to: ["Ada <ada@x.dev>", "bob@x.dev"] }))
    expect(lines).toEqual(["html → ada@x.dev, bob@x.dev"])
  })
})

describe("queue", () => {
  test("queue: true, or mail.queue, hands the rendered message to the queue and sends nothing", async () => {
    const { sendMail, sent, queued, hooks } = setup({ templates: ["Welcome"] })
    const calls: string[] = []
    hooks.hook("mail:beforeSend", () => void calls.push("before"))
    hooks.hook("mail:sent", () => void calls.push("sent"))
    const result = await sendMail(
      message({ to: "ada@x.dev", subject: "Hi", template: "Welcome", props: { name: "Ada" } }),
      { queue: true, delay: 60 },
    )
    expect(result).toEqual({ id: queued[0]!.mail.id, queued: true })
    expect(queued[0]!.delay).toBe(60)
    expect(queued[0]!.mail.raw).toContain("<h1>Welcome Ada</h1>")
    expect(calls).toEqual(["before"])
    expect(sent).toEqual([])

    const always = setup({ queue: true })
    expect((await always.sendMail(message(base))).queued).toBe(true)
    expect((await always.sendMail(message(base), { queue: false })).queued).toBe(false)
    expect([always.queued.length, always.sent.length]).toEqual([1, 1])
  })

  test("a template error, a failed check and a refusal of the queue reject the call", async () => {
    const { sendMail, queued } = setup({
      templates: ["Welcome"],
      render: async () => {
        throw new Error("props.user is undefined")
      },
    })
    const template = message({ to: "ada@x.dev", subject: "Hi", template: "Welcome" })
    expect((await rejection(sendMail(template, { queue: true }))).message).toBe("props.user is undefined")
    expect((await rejection(sendMail(message({ ...base, to: "ada@" }), { queue: true }))).message).toBe(
      diagnostic({ code: "HAMUR_E6723", message: 'sendMail to[0] "ada@" is not an address' }, {}),
    )
    expect(queued).toEqual([])

    const refused = setup({
      enqueue: async () => {
        throw new Error("enqueue payload is 140 KB; Cloudflare Queues take 128 KB")
      },
    })
    expect((await rejection(refused.sendMail(message(base), { queue: true }))).message).toBe(
      "enqueue payload is 140 KB; Cloudflare Queues take 128 KB",
    )
  })

  test("delay without the queue throws, not a mail sent now", async () => {
    const { sendMail, sent } = setup()
    const error = await rejection(sendMail(message(base), { delay: 60 }))
    expect([(error as DiagnosticError).code, (error as DiagnosticError).text]).toEqual([
      "HAMUR_E6724",
      "sendMail delay needs queue: true",
    ])
    expect(sent).toEqual([])
  })
})
