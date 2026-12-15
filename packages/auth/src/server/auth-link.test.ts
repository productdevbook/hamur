import { beforeEach, expect, mock, test } from "bun:test"
import { DiagnosticError, diagnostic } from "hamur/server/internal"
import { event, mockAuthTemplates } from "../../test/oauth.ts"
import { resolveOptions } from "../options.ts"

interface Sent {
  to: { address: string }
  subject: string
  html?: string
  template?: string
  props?: { url: string; email: string; expiresAt: Date }
}

const sent: Sent[] = []
let refuse: ((message: Sent) => Error) | undefined

mockAuthTemplates()
mock.module("#hamur/auth/single-use", () => ({ singleUse: { preset: "bun" } }))
mock.module("#hamur/auth/email", () => ({
  email: resolveOptions({ email: { "password-reset": { subject: "New password" } } }).email,
  siteUrl: "https://acme.dev",
  templates: ["AuthVerifyEmail"],
  loadMail: async () => ({
    async sendMail(message: Sent) {
      if (refuse) throw refuse(message)
      sent.push(message)
    },
  }),
}))
const { sendAuthLink } = await import("./auth-link.ts")

beforeEach(() => {
  sent.length = 0
  refuse = undefined
})

const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => undefined,
    (error: unknown) => error as Error,
  )

test("without the app's template, an English body links to site.url, whatever host the request names", async () => {
  const at = event("/", { headers: { host: "evil.example", "x-forwarded-host": "evil.example" } })
  await sendAuthLink(at, { purpose: "magic-link", email: "ada@example.com" })
  expect(sent).toHaveLength(1)
  const { to, subject, html } = sent[0]!
  expect([to, subject]).toEqual([{ address: "ada@example.com" }, "Sign in to acme.dev"])
  expect(html).toMatch(/<a href="https:\/\/acme\.dev\/auth\/magic-link\?token=[\w.-]+">Sign in<\/a>/)
  await sendAuthLink(at, { purpose: "password-reset", email: "ada@example.com" })
  expect(sent[1]!.subject).toBe("New password")
})

test("the app's template gets { url, email, expiresAt }", async () => {
  const before = Date.now()
  await sendAuthLink(event("/"), { purpose: "verify-email", email: "ada@example.com" })
  const { template, html, subject, props } = sent[0]!
  expect([template, html, subject]).toEqual(["AuthVerifyEmail", undefined, "Confirm your email"])
  expect(Object.keys(props!)).toEqual(["url", "email", "expiresAt"])
  expect(props!.url).toStartWith("https://acme.dev/auth/verify-email?token=")
  expect(props!.email).toBe("ada@example.com")
  expect(props!.expiresAt.getTime()).toBeGreaterThanOrEqual(before + 86_400_000)
})

test("a next outside the app and an unknown purpose throw before anything is sent", async () => {
  for (const next of ["https://evil.example", "//evil.example", "/\\evil.example", "account"]) {
    const error = await failure(sendAuthLink(event("/"), { purpose: "magic-link", email: "ada@example.com", next }))
    expect(error).toBeInstanceOf(DiagnosticError)
    expect(error!.message).toBe(
      diagnostic(
        {
          code: "HAMUR_E5110",
          message: `sendAuthLink next must be an app path such as "/account" (got ${JSON.stringify(next)})`,
        },
        {},
      ),
    )
  }
  const error = await failure(
    sendAuthLink(event("/"), { purpose: "toString" as "magic-link", email: "ada@example.com" }),
  )
  expect(error!.message).toBe(
    diagnostic(
      {
        code: "HAMUR_E5110",
        message: 'sendAuthLink purpose must be "magic-link", "verify-email" or "password-reset" (got "toString")',
      },
      {},
    ),
  )
  expect(sent).toEqual([])
})

test("an email that is not one bare address throws, and no error quotes the address", async () => {
  const list = ["ada@example.com", "eve@evil.example"]
  for (const email of [
    list,
    undefined,
    "",
    "ada",
    "Ada <ada@example.com>",
    "a@x.dev, b@x.dev",
    '"ada"@x.dev',
    "a\n@x.dev",
  ]) {
    const error = await failure(sendAuthLink(event("/"), { purpose: "magic-link", email: email as string }))
    expect(error).toBeInstanceOf(DiagnosticError)
    expect(error!.message).toBe(
      diagnostic({ code: "HAMUR_E5130", message: "sendAuthLink email must be one bare address" }, {}),
    )
  }
  expect(sent).toEqual([])
  refuse = ({ to }) => new TypeError(`sendMail to[0] ${JSON.stringify(to)} is not an address`)
  const error = await failure(sendAuthLink(event("/"), { purpose: "magic-link", email: "ada..b@example.com" }))
  expect(error!.message).toBe('sendMail to[0] {"address":"<email>"} is not an address')
  expect(error!.stack).not.toContain("ada..b@example.com")
})

test("an error that quotes the link loses the token, in the message and in its cause", async () => {
  let token = ""
  refuse = ({ props }) => {
    token = new URL(props!.url).searchParams.get("token")!
    return new Error("Mail failed", { cause: new Error(`554 refused ${props!.url}`) })
  }
  const send = () => failure(sendAuthLink(event("/"), { purpose: "verify-email", email: "ada@example.com" }))
  const hidden = (await send())!
  expect([hidden.message, hidden.cause]).toEqual(["Mail failed", undefined])
  refuse = ({ props }) => {
    token = new URL(props!.url).searchParams.get("token")!
    return new Error(`554 refused ${props!.url}`)
  }
  const quoted = (await send())!
  expect(quoted.message).toBe("554 refused https://acme.dev/auth/verify-email?token=<token>")
  expect(`${quoted.stack}`).not.toContain(token)
  const plain = new Error("no connection")
  refuse = () => plain
  expect(await send()).toBe(plain)
})
