import { expect, test } from "bun:test"
import { diagnostic } from "hamur/kit"
import { resolveOptions } from "./options.ts"

const error = (input: unknown): string => {
  try {
    resolveOptions(input)
    return ""
  } catch (caught) {
    return (caught as Error).message
  }
}

const load = (text: string, code: `HAMUR_E${string}` = "HAMUR_E6701") => diagnostic({ code, message: text }, {})
const secret = { "~env": "SMTP_PASSWORD" }

test("the options resolve, addresses parsed and the IDNA domain in its ASCII form", () => {
  expect(
    resolveOptions({
      from: "Acme <hello@acme.dev>",
      replyTo: { name: "Help", address: "help@bücher.example" },
      transport: { type: "smtp", host: "smtp.postmarkapp.com", port: 587, user: secret, password: secret },
      queue: true,
    }),
  ).toEqual({
    from: { name: "Acme", address: "hello@acme.dev" },
    replyTo: { name: "Help", address: "help@xn--bcher-kva.example" },
    transport: { type: "smtp", host: "smtp.postmarkapp.com", port: 587, user: secret, password: secret },
    queue: true,
  })
  expect(resolveOptions({ from: "hello@acme.dev" })).toEqual({ from: { address: "hello@acme.dev" }, queue: false })
  expect(
    resolveOptions({ from: "a@localhost", transport: { type: "smtp", host: "localhost", secure: false } }).transport,
  ).toEqual({
    type: "smtp",
    host: "localhost",
    secure: false,
  })
})

test("every load error, word for word", () => {
  expect(error({ from: "acme" })).toBe(
    load('mail.from must be an address such as "Acme <hello@acme.dev>" (got "acme")'),
  )
  expect(error({ from: "a@x.dev", transport: { type: "smtp2" } })).toBe(
    load(
      'mail.transport.type must be "smtp", "resend", "postmark", "sendgrid", "mailgun", "ses", "cloudflare" or "outbox" (got "smtp2")',
    ),
  )
  expect(error({ from: "a@x.dev", transport: { type: "smtp", host: "h", password: "hunter2" } })).toBe(
    load(
      'mail.transport.password must be env("NAME"); a secret in the config file ends up in the repository',
      "HAMUR_E6717",
    ),
  )
  for (const [type, key] of [
    ["resend", "apiKey"],
    ["postmark", "serverToken"],
    ["ses", "accessKeyId"],
    ["ses", "secretAccessKey"],
  ]) {
    expect(error({ from: "a@x.dev", transport: { type, [key!]: "plain" } })).toBe(
      load(
        `mail.transport.${key} must be env("NAME"); a secret in the config file ends up in the repository`,
        "HAMUR_E6717",
      ),
    )
  }
  expect(error({ from: "a@x.dev", transport: { type: "smtp", host: "h", port: 0 } })).toBe(
    load("mail.transport.port must be an integer from 1 to 65535 (got 0)"),
  )
  expect(error({ from: "a@x.dev", transport: { type: "smtp", host: "smtp.example.com", secure: false } })).toBe(
    load('mail.transport.secure false is allowed for localhost only (got "smtp.example.com")', "HAMUR_E6720"),
  )
  expect(error({ from: "a@x.dev", driver: "smtp" })).toBe(
    load('mail has no "driver" (it takes: from, replyTo, transport, queue, dkim)', "HAMUR_E6718"),
  )
  expect(error({ from: "a@x.dev", transport: { type: "smtp", host: "h", user: "ada" } })).toBe(
    load("mail.transport.password is required with mail.transport.user", "HAMUR_E6721"),
  )
  expect(error({ from: "a@x.dev", transport: { type: "smtp", host: "h", password: secret } })).toBe(
    load("mail.transport.user is required with mail.transport.password", "HAMUR_E6721"),
  )
})

test("a missing or broken from, and a line break in an address, are load errors", () => {
  expect(error(undefined)).toBe(load('mail.from must be an address such as "Acme <hello@acme.dev>" (got undefined)'))
  expect(error({ from: "Acme <hello@acme.dev>\r\nBcc: x@evil.dev" })).toBe(
    load(
      'mail.from must be an address such as "Acme <hello@acme.dev>" (got "Acme <hello@acme.dev>\\r\\nBcc: x@evil.dev")',
    ),
  )
  expect(error({ from: "a@x.dev", replyTo: { name: "A\nB", address: "a@x.dev" } })).toBe(
    load('mail.replyTo must be an address such as "Acme <hello@acme.dev>" (got {"name":"A\\nB","address":"a@x.dev"})'),
  )
})

test("an ses region is a region name, as it becomes part of the host", () => {
  const key = { "~env": "K" }
  const ses = (region: string) => ({
    from: "hello@acme.dev",
    transport: { type: "ses", region, accessKeyId: key, secretAccessKey: key },
  })
  expect(error(ses("eu-west-1"))).toBe("")
  expect(error(ses("x.evil.com/"))).toBe(
    load('mail.transport.region must be an AWS region such as "eu-west-1" (got "x.evil.com/")'),
  )
})

test("mail.dkim resolves, and an error never repeats a key pasted into the config", () => {
  const dkim = { domain: "bücher.example", selector: "2026.mail", privateKey: { "~env": "DKIM" } }
  expect(resolveOptions({ from: "a@x.dev", dkim }).dkim).toEqual({ ...dkim, domain: "xn--bcher-kva.example" })
  const wrong = (changed: Record<string, unknown>) => error({ from: "a@x.dev", dkim: { ...dkim, ...changed } })
  const pem = "-----BEGIN PRIVATE KEY-----\nMII\n-----END PRIVATE KEY-----"
  expect(wrong({ privateKey: pem })).toBe(
    load(
      'mail.dkim.privateKey must be env("NAME"); a secret in the config file ends up in the repository',
      "HAMUR_E6717",
    ),
  )
  expect(wrong({ selector: undefined })).toBe(load("mail.dkim.selector is required", "HAMUR_E6722"))
  expect(wrong({ domain: pem })).toBe(load('mail.dkim.domain must be a domain such as "acme.dev"', "HAMUR_E6717"))
  expect(wrong({ selector: "mail;\r\n x" })).toBe(
    load('mail.dkim.selector must be a DNS name such as "mail"', "HAMUR_E6717"),
  )
  expect(wrong({ key: 1 })).toBe(load('mail.dkim has no "key" (it takes: domain, selector, privateKey)', "HAMUR_E6718"))
  expect(error({ from: "a@x.dev", dkim: pem })).toBe(
    load("mail.dkim must be an object with domain, selector and privateKey", "HAMUR_E6717"),
  )
})
