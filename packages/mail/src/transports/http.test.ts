import { afterEach, expect, test } from "bun:test"
import { sha256Hex, signV4 } from "hamur/server/internal"
import { outgoing } from "../../test/outgoing.ts"
import type { OutgoingMail } from "../transport.ts"
import { UNCONFIRMED } from "../smtp/client.ts"
import { UnconfirmedError } from "../transport.ts"
import { createMailgun } from "./mailgun.ts"
import { createPostmark } from "./postmark.ts"
import { createResend } from "./resend.ts"
import { createSendgrid } from "./sendgrid.ts"
import { createSes } from "./ses.ts"

interface Seen {
  method: string
  url: URL
  headers: Headers
  body: string
  form?: FormData
}

const servers: Array<ReturnType<typeof Bun.serve>> = []

afterEach(() => {
  for (const server of servers.splice(0)) server.stop(true)
})

function fake(answer: (seen: Seen) => Response | Promise<Response> = () => new Response("{}", { status: 200 })) {
  const requests: Seen[] = []
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const type = request.headers.get("content-type") ?? ""
      const seen: Seen = {
        method: request.method,
        url: new URL(request.url),
        headers: request.headers,
        body: "",
      }
      if (type.startsWith("multipart/form-data")) seen.form = await request.formData()
      else seen.body = await request.text()
      requests.push(seen)
      return answer(seen)
    },
  })
  servers.push(server)
  return { requests, endpoint: `http://127.0.0.1:${server.port}` }
}

function full(): OutgoingMail {
  const mail = outgoing("<p>Hi</p>")
  mail.date = new Date(Date.UTC(2026, 11, 3, 10, 0, 0))
  mail.envelope = { from: "hello@acme.dev", to: ["ada@x.dev", "cc@x.dev", "boss@x.dev"] }
  mail.message = {
    from: { name: "Acme, Inc.", address: "hello@acme.dev" },
    to: [{ name: "Ada", address: "ada@x.dev" }],
    cc: [{ address: "cc@x.dev" }],
    bcc: [{ address: "boss@x.dev" }],
    replyTo: { address: "help@acme.dev" },
    subject: "Welcome",
    html: "<p>Hi</p>",
    text: "Hi",
    attachments: [
      { filename: "a.txt", content: new TextEncoder().encode("hello"), contentType: "text/plain" },
      { filename: "logo.png", content: new Uint8Array([1, 2, 3]), contentType: "image/png", cid: "logo" },
    ],
    headers: { "X-Tag": "t" },
    tags: ["welcome", "beta"],
  }
  return mail
}

const failure = (promise: Promise<unknown>): Promise<string> =>
  promise.then(
    () => "sent",
    (error: Error) => error.message,
  )

test("resend: POST /emails with a bearer key and the JSON of the message", async () => {
  const { requests, endpoint } = fake()
  await createResend({ apiKey: "re_key" }, { endpoint }).send(full())
  const [seen] = requests
  expect(seen!.method).toBe("POST")
  expect(seen!.url.pathname).toBe("/emails")
  expect(seen!.headers.get("authorization")).toBe("Bearer re_key")
  expect(seen!.headers.get("content-type")).toBe("application/json")
  expect(JSON.parse(seen!.body)).toEqual({
    from: '"Acme, Inc." <hello@acme.dev>',
    to: ["Ada <ada@x.dev>"],
    cc: ["cc@x.dev"],
    bcc: ["boss@x.dev"],
    reply_to: "help@acme.dev",
    subject: "Welcome",
    html: "<p>Hi</p>",
    text: "Hi",
    headers: { "X-Tag": "t" },
    attachments: [
      { filename: "a.txt", content: "aGVsbG8=", content_type: "text/plain" },
      { filename: "logo.png", content: "AQID", content_type: "image/png", content_id: "logo" },
    ],
    tags: [
      { name: "welcome", value: "welcome" },
      { name: "beta", value: "beta" },
    ],
  })
})

test("postmark: POST /email with the server token header and PascalCase JSON", async () => {
  const { requests, endpoint } = fake()
  await createPostmark({ serverToken: "pm_token", messageStream: "broadcast" }, { endpoint }).send(full())
  const [seen] = requests
  expect(seen!.method).toBe("POST")
  expect(seen!.url.pathname).toBe("/email")
  expect(seen!.headers.get("x-postmark-server-token")).toBe("pm_token")
  expect(seen!.headers.get("accept")).toBe("application/json")
  expect(JSON.parse(seen!.body)).toEqual({
    From: '"Acme, Inc." <hello@acme.dev>',
    To: "Ada <ada@x.dev>",
    Cc: "cc@x.dev",
    Bcc: "boss@x.dev",
    ReplyTo: "help@acme.dev",
    Subject: "Welcome",
    HtmlBody: "<p>Hi</p>",
    TextBody: "Hi",
    Headers: [{ Name: "X-Tag", Value: "t" }],
    Attachments: [
      { Name: "a.txt", Content: "aGVsbG8=", ContentType: "text/plain" },
      { Name: "logo.png", Content: "AQID", ContentType: "image/png", ContentID: "cid:logo" },
    ],
    Tag: "welcome",
    MessageStream: "broadcast",
  })
})

test("sendgrid: POST /v3/mail/send, one personalization, text before html, categories", async () => {
  const { requests, endpoint } = fake()
  const mail = full()
  mail.message.bcc.push({ address: "ADA@x.dev" })
  await createSendgrid({ apiKey: "SG.key" }, { endpoint }).send(mail)
  const [seen] = requests
  expect(seen!.method).toBe("POST")
  expect(seen!.url.pathname).toBe("/v3/mail/send")
  expect(seen!.headers.get("authorization")).toBe("Bearer SG.key")
  expect(JSON.parse(seen!.body)).toEqual({
    personalizations: [
      {
        to: [{ email: "ada@x.dev", name: "Ada" }],
        cc: [{ email: "cc@x.dev" }],
        bcc: [{ email: "boss@x.dev" }],
      },
    ],
    from: { email: "hello@acme.dev", name: "Acme, Inc." },
    reply_to: { email: "help@acme.dev" },
    subject: "Welcome",
    content: [
      { type: "text/plain", value: "Hi" },
      { type: "text/html", value: "<p>Hi</p>" },
    ],
    headers: { "X-Tag": "t" },
    attachments: [
      { content: "aGVsbG8=", filename: "a.txt", type: "text/plain", disposition: "attachment" },
      { content: "AQID", filename: "logo.png", type: "image/png", disposition: "inline", content_id: "logo" },
    ],
    categories: ["welcome", "beta"],
  })
})

test("mailgun: POST /v3/<domain>/messages.mime, basic auth, every envelope recipient and the MIME message", async () => {
  const { requests, endpoint } = fake()
  const mail = full()
  mail.raw = "Subject: Welcome\r\n\r\nHi\r\n"
  await createMailgun({ apiKey: "mg_key", domain: "mg.acme.dev" }, { endpoint }).send(mail)
  const [seen] = requests
  expect(seen!.method).toBe("POST")
  expect(seen!.url.pathname).toBe("/v3/mg.acme.dev/messages.mime")
  expect(seen!.headers.get("authorization")).toBe(`Basic ${btoa("api:mg_key")}`)
  expect(seen!.form!.getAll("to")).toEqual(["ada@x.dev", "cc@x.dev", "boss@x.dev"])
  expect(await (seen!.form!.get("message") as File).text()).toBe("Subject: Welcome\r\n\r\nHi\r\n")
  expect(seen!.form!.getAll("o:tag")).toEqual(["welcome", "beta"])
})

test("ses: POST /v2/email/outbound-emails with the raw message, signed by the SigV4 signer", async () => {
  const { requests, endpoint } = fake()
  const mail = full()
  mail.raw = "Subject: Welcome\r\n\r\nHi\r\n"
  await createSes({ region: "eu-west-1", accessKeyId: "AKIDEXAMPLE", secretAccessKey: "wJalr" }, { endpoint }).send(
    mail,
  )
  const [seen] = requests
  expect(seen!.method).toBe("POST")
  expect(seen!.url.pathname).toBe("/v2/email/outbound-emails")
  expect(JSON.parse(seen!.body)).toEqual({
    FromEmailAddress: "hello@acme.dev",
    Destination: { ToAddresses: ["ada@x.dev"], CcAddresses: ["cc@x.dev"], BccAddresses: ["boss@x.dev"] },
    Content: { Raw: { Data: btoa("Subject: Welcome\r\n\r\nHi\r\n") } },
    EmailTags: [
      { Name: "welcome", Value: "welcome" },
      { Name: "beta", Value: "beta" },
    ],
  })
  const authorization = seen!.headers.get("authorization")!
  expect(authorization).toMatch(
    /^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\/\d{8}\/eu-west-1\/ses\/aws4_request, SignedHeaders=content-type;host;x-amz-date, Signature=[0-9a-f]{64}$/,
  )
  const amzDate = seen!.headers.get("x-amz-date")!
  const date = new Date(amzDate.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/, "$1-$2-$3T$4:$5:$6Z"))
  const expected = await signV4({
    method: "POST",
    url: seen!.url,
    headers: new Headers({ "content-type": "application/json" }),
    payloadHash: await sha256Hex(seen!.body),
    region: "eu-west-1",
    service: "ses",
    accessKeyId: "AKIDEXAMPLE",
    secretAccessKey: "wJalr",
    date,
  })
  expect(authorization).toBe(expected)
})

const providers: Array<
  [string, (endpoint: string, extra?: { timeout: number }) => { send(mail: OutgoingMail): Promise<void> }]
> = [
  ["resend", (endpoint, extra) => createResend({ apiKey: "re_key" }, { endpoint, ...extra })],
  ["postmark", (endpoint, extra) => createPostmark({ serverToken: "re_key" }, { endpoint, ...extra })],
  ["sendgrid", (endpoint, extra) => createSendgrid({ apiKey: "re_key" }, { endpoint, ...extra })],
  [
    "mailgun",
    (endpoint, extra) =>
      createMailgun({ apiKey: "re_key", domain: "mg.acme.dev", region: "eu" }, { endpoint, ...extra }),
  ],
  [
    "ses",
    (endpoint, extra) =>
      createSes({ region: "us-east-1", accessKeyId: "AKID", secretAccessKey: "re_key" }, { endpoint, ...extra }),
  ],
]

for (const [name, make] of providers) {
  test(`${name}: a 422 fails with its status and body, without the key or an address`, async () => {
    const { endpoint } = fake(() => new Response(`{"message":"re_key rejected ADA@x.dev"}`, { status: 422 }))
    expect(await failure(make(endpoint).send(full()))).toBe('HTTP 422: {"message":"… rejected …"}')
  })

  test(`${name}: a 5xx other than 503 leaves open whether the message was taken`, async () => {
    for (const [status, open] of [
      [422, false],
      [429, false],
      [500, true],
      [502, true],
      [503, false],
      [504, true],
    ] as const) {
      const { endpoint } = fake(() => new Response("no", { status }))
      const error = await make(endpoint)
        .send(full())
        .catch((caught: unknown) => caught)
      expect([(error as Error).message, error instanceof UnconfirmedError]).toEqual([`HTTP ${status}: no`, open])
    }
  })

  test(`${name}: at most 500 characters of the body`, async () => {
    const { endpoint } = fake(() => new Response("x".repeat(2000), { status: 400 }))
    expect(await failure(make(endpoint).send(full()))).toBe(`HTTP 400: ${"x".repeat(500)}`)
  })

  test(`${name}: an answer that never comes is the unconfirmed failure`, async () => {
    const { endpoint } = fake(() => new Promise<Response>(() => undefined))
    expect(await failure(make(endpoint, { timeout: 50 }).send(full()))).toBe(UNCONFIRMED)
  })

  test(`${name}: a connection reset is the unconfirmed failure`, async () => {
    const server = Bun.listen({
      hostname: "127.0.0.1",
      port: 0,
      socket: {
        data(socket) {
          socket.terminate()
        },
        open() {},
      },
    })
    try {
      expect(await failure(make(`http://127.0.0.1:${server.port}`).send(full()))).toBe(UNCONFIRMED)
    } finally {
      server.stop(true)
    }
  })

  test(`${name}: a refused connection is a plain failure, safe to retry`, async () => {
    const server = Bun.listen({ hostname: "127.0.0.1", port: 0, socket: { data() {} } })
    const { port } = server
    server.stop(true)
    expect(await failure(make(`http://127.0.0.1:${port}`).send(full()))).toBe(
      "cannot connect to the provider (ECONNREFUSED)",
    )
  })

  test(`${name}: a redirect is a refusal and is not followed`, async () => {
    const other = fake()
    const { endpoint } = fake(() => new Response(null, { status: 307, headers: { location: other.endpoint } }))
    expect(await failure(make(endpoint).send(full()))).toBe("HTTP 307")
    expect(other.requests).toEqual([])
  })
}
