import { DiagnosticError, isEnvRef } from "hamur/kit"
import { asciiDomain, parseAddress } from "./address.ts"
import type { MailDkim, MailTransport, ParsedAddress } from "./types.ts"

export const TRANSPORTS = ["smtp", "resend", "postmark", "sendgrid", "mailgun", "ses", "cloudflare", "outbox"] as const

const KEYS = ["from", "replyTo", "transport", "queue", "dkim"]
const DKIM_KEYS = ["domain", "selector", "privateKey"]
/** RFC 6376 §3.1: one label of a selector. */
const SELECTOR_LABEL = /^(?!-)[A-Za-z0-9-]{1,63}(?<!-)$/
const TRANSPORT_KEYS: Record<MailTransport["type"], string[]> = {
  smtp: ["host", "port", "secure", "user", "password"],
  resend: ["apiKey"],
  postmark: ["serverToken", "messageStream"],
  sendgrid: ["apiKey"],
  mailgun: ["apiKey", "domain", "region"],
  ses: ["region", "accessKeyId", "secretAccessKey"],
  cloudflare: ["binding"],
  outbox: ["dir"],
}
const SECRETS = ["password", "apiKey", "serverToken", "accessKeyId", "secretAccessKey"]
const REQUIRED: Partial<Record<MailTransport["type"], string[]>> = {
  resend: ["apiKey"],
  postmark: ["serverToken"],
  sendgrid: ["apiKey"],
  mailgun: ["apiKey", "domain"],
  ses: ["region", "accessKeyId", "secretAccessKey"],
  cloudflare: ["binding"],
}
const BINDING = /^[A-Za-z_][A-Za-z0-9_]*$/
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"])

export interface ResolvedMailOptions {
  from: ParsedAddress
  replyTo?: ParsedAddress
  /** The configured transport; undefined leaves it to `hamur dev` and tests. */
  transport?: MailTransport
  queue: boolean
  dkim?: MailDkim
}

function fail(message: string): never {
  throw new DiagnosticError("HAMUR_E6701", message)
}

function shown(value: unknown): string {
  if (Array.isArray(value)) return "an array"
  if (typeof value === "function") return "a function"
  if (value === undefined) return "undefined"
  return JSON.stringify(value)
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function address(key: string, value: unknown): ParsedAddress {
  const parsed = parseAddress(value)
  if (!parsed) fail(`mail.${key} must be an address such as "Acme <hello@acme.dev>" (got ${shown(value)})`)
  return parsed
}

function resolveTransport(input: unknown): MailTransport {
  if (!isObject(input)) fail(`mail.transport must be an object (got ${shown(input)})`)
  const type = input.type
  if (typeof type !== "string" || !(TRANSPORTS as readonly string[]).includes(type))
    fail(
      `mail.transport.type must be "smtp", "resend", "postmark", "sendgrid", "mailgun", "ses", "cloudflare" or "outbox" (got ${shown(type)})`,
    )
  const keys = TRANSPORT_KEYS[type as MailTransport["type"]]
  for (const key of Object.keys(input)) {
    if (key !== "type" && !keys.includes(key))
      fail(`mail.transport has no ${JSON.stringify(key)} on the "${type}" transport (it takes: ${keys.join(", ")})`)
  }
  for (const key of SECRETS) {
    if (input[key] !== undefined && !isEnvRef(input[key]))
      fail(`mail.transport.${key} must be env("NAME"); a secret in the config file ends up in the repository`)
  }
  for (const key of REQUIRED[type as MailTransport["type"]] ?? []) {
    if (input[key] === undefined) fail(`mail.transport.${key} is required on the "${type}" transport`)
  }
  const text = (key: string) => {
    const value = input[key]
    if (value !== undefined && (typeof value !== "string" || value === ""))
      fail(`mail.transport.${key} must be a non-empty string (got ${shown(value)})`)
  }
  if (type === "smtp") {
    const { host, port, secure, user } = input
    if (typeof host !== "string" || host === "" || /[\s/]/.test(host))
      fail(`mail.transport.host must be a host name (got ${shown(host)})`)
    if (port !== undefined && (!Number.isInteger(port) || (port as number) < 1 || (port as number) > 65535))
      fail(`mail.transport.port must be an integer from 1 to 65535 (got ${shown(port)})`)
    if (secure !== undefined && secure !== "tls" && secure !== "starttls" && secure !== false)
      fail(`mail.transport.secure must be "tls", "starttls" or false (got ${shown(secure)})`)
    if (secure === false && !LOCAL_HOSTS.has(host.toLowerCase()))
      fail(`mail.transport.secure false is allowed for localhost only (got ${shown(host)})`)
    if (user !== undefined && !isEnvRef(user) && (typeof user !== "string" || user === ""))
      fail(`mail.transport.user must be a string or env("NAME") (got ${shown(user)})`)
    for (const [key, other] of [
      ["password", "user"],
      ["user", "password"],
    ] as const) {
      if (input[key] === undefined && input[other] !== undefined)
        fail(`mail.transport.${key} is required with mail.transport.${other}`)
    }
  }
  if (type === "postmark") text("messageStream")
  if (type === "mailgun") {
    text("domain")
    if (input.region !== undefined && input.region !== "us" && input.region !== "eu")
      fail(`mail.transport.region must be "us" or "eu" (got ${shown(input.region)})`)
  }
  if (type === "ses") {
    text("region")
    if (!/^[a-z0-9-]+$/.test(input.region as string))
      fail(`mail.transport.region must be an AWS region such as "eu-west-1" (got ${shown(input.region)})`)
  }
  if (type === "cloudflare" && (typeof input.binding !== "string" || !BINDING.test(input.binding)))
    fail(`mail.transport.binding must be a binding name (got ${shown(input.binding)})`)
  if (type === "outbox") text("dir")
  return { ...input } as MailTransport
}

/** No value is repeated in an error: a key pasted into the config would be in it. */
function resolveDkim(input: unknown): MailDkim {
  if (!isObject(input)) fail("mail.dkim must be an object with domain, selector and privateKey")
  for (const key of Object.keys(input)) {
    if (!DKIM_KEYS.includes(key)) fail(`mail.dkim has no ${JSON.stringify(key)} (it takes: ${DKIM_KEYS.join(", ")})`)
  }
  for (const key of DKIM_KEYS) {
    if (input[key] === undefined) fail(`mail.dkim.${key} is required`)
  }
  const { domain, selector, privateKey } = input
  if (!isEnvRef(privateKey))
    fail('mail.dkim.privateKey must be env("NAME"); a secret in the config file ends up in the repository')
  const host = typeof domain === "string" ? asciiDomain(domain) : undefined
  if (host === undefined) fail('mail.dkim.domain must be a domain such as "acme.dev"')
  if (typeof selector !== "string" || !selector.split(".").every((label) => SELECTOR_LABEL.test(label)))
    fail('mail.dkim.selector must be a DNS name such as "mail"')
  return { domain: host, selector, privateKey }
}

/** The checked options, or the load error of the first value that is wrong. */
export function resolveOptions(input: unknown = {}): ResolvedMailOptions {
  if (!isObject(input)) fail(`mail must be an object (got ${shown(input)})`)
  for (const key of Object.keys(input)) {
    if (!KEYS.includes(key)) fail(`mail has no ${JSON.stringify(key)} (it takes: ${KEYS.join(", ")})`)
  }
  const resolved: ResolvedMailOptions = { from: address("from", input.from), queue: false }
  if (input.replyTo !== undefined) resolved.replyTo = address("replyTo", input.replyTo)
  if (input.transport !== undefined) resolved.transport = resolveTransport(input.transport)
  if (input.queue !== undefined) {
    if (typeof input.queue !== "boolean") fail(`mail.queue must be a boolean (got ${shown(input.queue)})`)
    resolved.queue = input.queue
  }
  if (input.dkim !== undefined) resolved.dkim = resolveDkim(input.dkim)
  return resolved
}
