import { DiagnosticError, isEnvRef } from "hamur/kit"
import { asciiDomain, parseAddress } from "./address.ts"
import { TRANSPORT_TABLE, TRANSPORTS, type MailTransportType, type TransportRow } from "./table.ts"
import type { MailDkim, MailTransport, ParsedAddress } from "./types.ts"
import { HAMUR_E6701 } from "./diagnostics/HAMUR_E6701.ts"
import { HAMUR_E6717 } from "./diagnostics/HAMUR_E6717.ts"
import { HAMUR_E6718 } from "./diagnostics/HAMUR_E6718.ts"
import { HAMUR_E6719 } from "./diagnostics/HAMUR_E6719.ts"
import { HAMUR_E6720 } from "./diagnostics/HAMUR_E6720.ts"
import { HAMUR_E6721 } from "./diagnostics/HAMUR_E6721.ts"
import { HAMUR_E6722 } from "./diagnostics/HAMUR_E6722.ts"

export { TRANSPORTS }

const KEYS = ["from", "replyTo", "transport", "queue", "dkim"]
const DKIM_KEYS = ["domain", "selector", "privateKey"]
/** RFC 6376 §3.1: one label of a selector. */
const SELECTOR_LABEL = /^(?!-)[A-Za-z0-9-]{1,63}(?<!-)$/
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
  if (!parsed)
    throw new DiagnosticError(HAMUR_E6701, {
      subject: `mail.${key}`,
      expected: 'an address such as "Acme <hello@acme.dev>"',
      shown: shown(value),
    })
  return parsed
}

/** `"a", "b" or "c"`. */
const oneOf = (names: readonly string[]): string =>
  `${names
    .slice(0, -1)
    .map((name) => JSON.stringify(name))
    .join(", ")} or ${JSON.stringify(names.at(-1))}`

function resolveTransport(input: unknown): MailTransport {
  if (!isObject(input))
    throw new DiagnosticError(HAMUR_E6701, { subject: "mail.transport", expected: "an object", shown: shown(input) })
  const type = input.type
  if (typeof type !== "string" || !(TRANSPORTS as readonly string[]).includes(type))
    throw new DiagnosticError(HAMUR_E6701, {
      subject: "mail.transport.type",
      expected: oneOf(TRANSPORTS),
      shown: shown(type),
    })
  const { keys, required, secret }: TransportRow = TRANSPORT_TABLE[type as MailTransportType]
  for (const key of Object.keys(input)) {
    if (key !== "type" && !keys.includes(key))
      throw new DiagnosticError(HAMUR_E6718, {
        subject: "mail.transport",
        name: `${JSON.stringify(key)} on the "${type}" transport`,
        allowed: keys.join(", "),
      })
  }
  for (const key of secret) {
    if (input[key] !== undefined && !isEnvRef(input[key]))
      throw new DiagnosticError(HAMUR_E6717, {
        subject: `mail.transport.${key}`,
        expected: 'env("NAME"); a secret in the config file ends up in the repository',
      })
  }
  for (const key of required) {
    if (input[key] === undefined) throw new DiagnosticError(HAMUR_E6719, { key, type })
  }
  const text = (key: string) => {
    const value = input[key]
    if (value !== undefined && (typeof value !== "string" || value === ""))
      throw new DiagnosticError(HAMUR_E6701, {
        subject: `mail.transport.${key}`,
        expected: "a non-empty string",
        shown: shown(value),
      })
  }
  if (type === "smtp") {
    const { host, port, secure, user } = input
    if (typeof host !== "string" || host === "" || /[\s/]/.test(host))
      throw new DiagnosticError(HAMUR_E6701, {
        subject: "mail.transport.host",
        expected: "a host name",
        shown: shown(host),
      })
    if (port !== undefined && (!Number.isInteger(port) || (port as number) < 1 || (port as number) > 65535))
      throw new DiagnosticError(HAMUR_E6701, {
        subject: "mail.transport.port",
        expected: "an integer from 1 to 65535",
        shown: shown(port),
      })
    if (secure !== undefined && secure !== "tls" && secure !== "starttls" && secure !== false)
      throw new DiagnosticError(HAMUR_E6701, {
        subject: "mail.transport.secure",
        expected: '"tls", "starttls" or false',
        shown: shown(secure),
      })
    if (secure === false && !LOCAL_HOSTS.has(host.toLowerCase()))
      throw new DiagnosticError(HAMUR_E6720, { host: shown(host) })
    if (user !== undefined && !isEnvRef(user) && (typeof user !== "string" || user === ""))
      throw new DiagnosticError(HAMUR_E6701, {
        subject: "mail.transport.user",
        expected: 'a string or env("NAME")',
        shown: shown(user),
      })
    for (const [key, other] of [
      ["password", "user"],
      ["user", "password"],
    ] as const) {
      if (input[key] === undefined && input[other] !== undefined) throw new DiagnosticError(HAMUR_E6721, { key, other })
    }
  }
  if (type === "postmark") text("messageStream")
  if (type === "mailgun") {
    text("domain")
    if (input.region !== undefined && input.region !== "us" && input.region !== "eu")
      throw new DiagnosticError(HAMUR_E6701, {
        subject: "mail.transport.region",
        expected: '"us" or "eu"',
        shown: shown(input.region),
      })
  }
  if (type === "ses") {
    text("region")
    if (!/^[a-z0-9-]+$/.test(input.region as string))
      throw new DiagnosticError(HAMUR_E6701, {
        subject: "mail.transport.region",
        expected: 'an AWS region such as "eu-west-1"',
        shown: shown(input.region),
      })
  }
  if (type === "cloudflare" && (typeof input.binding !== "string" || !BINDING.test(input.binding)))
    throw new DiagnosticError(HAMUR_E6701, {
      subject: "mail.transport.binding",
      expected: "a binding name",
      shown: shown(input.binding),
    })
  if (type === "outbox") text("dir")
  return { ...input } as MailTransport
}

/** No value is repeated in an error: a key pasted into the config would be in it. */
function resolveDkim(input: unknown): MailDkim {
  if (!isObject(input))
    throw new DiagnosticError(HAMUR_E6717, {
      subject: "mail.dkim",
      expected: "an object with domain, selector and privateKey",
    })
  for (const key of Object.keys(input)) {
    if (!DKIM_KEYS.includes(key))
      throw new DiagnosticError(HAMUR_E6718, {
        subject: "mail.dkim",
        name: JSON.stringify(key),
        allowed: DKIM_KEYS.join(", "),
      })
  }
  for (const key of DKIM_KEYS) {
    if (input[key] === undefined) throw new DiagnosticError(HAMUR_E6722, { key })
  }
  const { domain, selector, privateKey } = input
  if (!isEnvRef(privateKey))
    throw new DiagnosticError(HAMUR_E6717, {
      subject: "mail.dkim.privateKey",
      expected: 'env("NAME"); a secret in the config file ends up in the repository',
    })
  const host = typeof domain === "string" ? asciiDomain(domain) : undefined
  if (host === undefined)
    throw new DiagnosticError(HAMUR_E6717, { subject: "mail.dkim.domain", expected: 'a domain such as "acme.dev"' })
  if (typeof selector !== "string" || !selector.split(".").every((label) => SELECTOR_LABEL.test(label)))
    throw new DiagnosticError(HAMUR_E6717, { subject: "mail.dkim.selector", expected: 'a DNS name such as "mail"' })
  return { domain: host, selector, privateKey }
}

/** The checked options, or the load error of the first value that is wrong. */
export function resolveOptions(input: unknown = {}): ResolvedMailOptions {
  if (!isObject(input))
    throw new DiagnosticError(HAMUR_E6701, { subject: "mail", expected: "an object", shown: shown(input) })
  for (const key of Object.keys(input)) {
    if (!KEYS.includes(key))
      throw new DiagnosticError(HAMUR_E6718, { subject: "mail", name: JSON.stringify(key), allowed: KEYS.join(", ") })
  }
  const resolved: ResolvedMailOptions = { from: address("from", input.from), queue: false }
  if (input.replyTo !== undefined) resolved.replyTo = address("replyTo", input.replyTo)
  if (input.transport !== undefined) resolved.transport = resolveTransport(input.transport)
  if (input.queue !== undefined) {
    if (typeof input.queue !== "boolean")
      throw new DiagnosticError(HAMUR_E6701, {
        subject: "mail.queue",
        expected: "a boolean",
        shown: shown(input.queue),
      })
    resolved.queue = input.queue
  }
  if (input.dkim !== undefined) resolved.dkim = resolveDkim(input.dkim)
  return resolved
}
