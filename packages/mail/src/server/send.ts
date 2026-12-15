import { DiagnosticError } from "hamur/server/internal"
import type { Hooks } from "hamur/kit"
import type { HamurEvent, ServerHooks } from "hamur/server"
import { contentType as typeOfFile } from "hamur/server/http"
import { addressList, parseAddress } from "../address.ts"
import { htmlToText } from "../html.ts"
import { writeMime } from "../mime.ts"
import type { MailSender, OutgoingMail } from "../transport.ts"
import type { MailMessage, MailResult, ParsedAddress, RenderedMail } from "../types.ts"
import { HAMUR_E6711 } from "../diagnostics/HAMUR_E6711.ts"
import { HAMUR_E6712 } from "../diagnostics/HAMUR_E6712.ts"
import { HAMUR_E6723 } from "../diagnostics/HAMUR_E6723.ts"
import { HAMUR_E6724 } from "../diagnostics/HAMUR_E6724.ts"
import { HAMUR_E6725 } from "../diagnostics/HAMUR_E6725.ts"
import { HAMUR_E6726 } from "../diagnostics/HAMUR_E6726.ts"
import { HAMUR_E6727 } from "../diagnostics/HAMUR_E6727.ts"
import { HAMUR_E6728 } from "../diagnostics/HAMUR_E6728.ts"
import { HAMUR_E6729 } from "../diagnostics/HAMUR_E6729.ts"
import { HAMUR_E6730 } from "../diagnostics/HAMUR_E6730.ts"
import { HAMUR_E6731 } from "../diagnostics/HAMUR_E6731.ts"

/** Headers `sendMail` writes itself, each with the option that sets it where there is one. */
const OWN_HEADERS: Record<string, string | undefined> = {
  from: "from",
  to: "to",
  cc: "cc",
  bcc: "bcc",
  subject: "subject",
  "reply-to": "replyTo",
  date: undefined,
  "message-id": undefined,
  "mime-version": undefined,
  "content-type": undefined,
  "content-transfer-encoding": undefined,
}
/** RFC 5322 field-name characters, at most 76 so the name and its colon fit a 78-character line. */
const HEADER_NAME = /^[!-9;-~]{1,76}$/
/** Every C0 control but HTAB, and DEL: none may reach a header line. */
const CONTROL = /[\x00-\x08\x0a-\x1f\x7f]/
/** `Content-Type: ` or `Content-ID: <>` and the value stay within 998 octets. */
const MAX_PART_VALUE = 900
const TOKEN = "[!#$%&'*+.^_`|~0-9A-Za-z-]+"
const CONTENT_TYPE = new RegExp(`^${TOKEN}/${TOKEN}(?:\\s*;\\s*${TOKEN}=(?:${TOKEN}|"[^"\\\\\\x00-\\x1f\\x7f]*"))*$`)
const CONTENT_ID = /^[!#-;=?-~]+$/
const encoder = new TextEncoder()

const isContentType = (value: string): boolean => value.length <= MAX_PART_VALUE && CONTENT_TYPE.test(value)

type Span = <T>(
  name: string,
  fn: () => Promise<T>,
  options: { kind: "client"; attributes: Record<string, string> },
) => Promise<T>

/** What handing one message to the transport takes. */
export interface TransmitDeps {
  /** `mail.transport.type` of the run, for messages and the span. */
  transport: string
  open: () => Promise<MailSender>
  hooks: () => Hooks<ServerHooks> | undefined
  span: Span
  /** Called after each send; the server logs the dev line from it. */
  sent?: (info: { label: string; to: ParsedAddress[]; event: HamurEvent | undefined }) => void
}

export interface SendMailDeps extends TransmitDeps {
  from: ParsedAddress
  replyTo?: ParsedAddress
  /** The names of the `app/mail/` templates. */
  templates: readonly string[]
  /** The HTML document of a template. */
  render: (template: string, props: Record<string, unknown>, event: HamurEvent | undefined) => Promise<string>
  event: () => HamurEvent | undefined
  /** The host of `site.url`, the right side of each Message-ID. */
  host: (event: HamurEvent | undefined) => string
  /** The left side of the Message-ID; default a random UUID. */
  id?: string
  /** `mail.queue`. */
  queue: boolean
  /** Hands the message to the task `mail:send`; resolves when the queue took it. */
  enqueue: (mail: OutgoingMail, delay: number | undefined) => Promise<void>
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function shown(value: unknown): string {
  if (value === undefined) return "undefined"
  if (typeof value === "function") return "a function"
  return JSON.stringify(value)
}

function addresses(field: "to" | "cc" | "bcc", value: unknown): ParsedAddress[] {
  return addressList(value).map((item, at) => {
    const parsed = parseAddress(item)
    if (!parsed)
      throw new DiagnosticError(HAMUR_E6723, {
        subject: `sendMail ${field}[${at}]`,
        value: shown(item),
        expected: "an address",
      })
    return parsed
  })
}

function single(field: "from" | "replyTo", value: unknown): ParsedAddress | undefined {
  if (value === undefined) return undefined
  const parsed = parseAddress(value)
  if (!parsed)
    throw new DiagnosticError(HAMUR_E6723, {
      subject: `sendMail ${field}`,
      value: shown(value),
      expected: "an address",
    })
  return parsed
}

function checkHeaders(headers: unknown): Record<string, string> {
  if (headers === undefined) return {}
  if (!isObject(headers))
    throw new DiagnosticError(HAMUR_E6711, {
      subject: "sendMail headers",
      expected: "an object",
      shown: shown(headers),
    })
  const checked: Record<string, string> = {}
  for (const [name, value] of Object.entries(headers)) {
    if (!HEADER_NAME.test(name)) throw new DiagnosticError(HAMUR_E6725, { name: JSON.stringify(name) })
    const lower = name.toLowerCase()
    if (Object.hasOwn(OWN_HEADERS, lower)) {
      const option = OWN_HEADERS[lower]
      throw option
        ? new DiagnosticError(HAMUR_E6726, { lower: JSON.stringify(lower), option })
        : new DiagnosticError(HAMUR_E6731, { lower: JSON.stringify(lower) })
    }
    if (typeof value !== "string")
      throw new DiagnosticError(HAMUR_E6711, {
        subject: `sendMail headers[${JSON.stringify(name)}]`,
        expected: "a string",
        shown: shown(value),
      })
    if (CONTROL.test(value)) throw new DiagnosticError(HAMUR_E6727, { name: JSON.stringify(name) })
    checked[name] = value
  }
  return checked
}

function checkAttachments(value: unknown): Array<Record<string, unknown>> {
  if (value === undefined) return []
  if (!Array.isArray(value))
    throw new DiagnosticError(HAMUR_E6711, {
      subject: "sendMail attachments",
      expected: "an array",
      shown: shown(value),
    })
  return value.map((attachment: unknown, at) => {
    const label = `sendMail attachments[${at}]`
    if (!isObject(attachment))
      throw new DiagnosticError(HAMUR_E6711, { subject: label, expected: "an object", shown: shown(attachment) })
    const { filename, content, contentType, cid } = attachment
    if (typeof filename !== "string" || filename === "")
      throw new DiagnosticError(HAMUR_E6711, {
        subject: `${label}.filename`,
        expected: "a non-empty string",
        shown: shown(filename),
      })
    if (!(typeof content === "string" || content instanceof Uint8Array || content instanceof Blob))
      throw new DiagnosticError(HAMUR_E6728, { subject: `${label}.content`, expected: "a Uint8Array, Blob or string" })
    if (contentType !== undefined && (typeof contentType !== "string" || !isContentType(contentType)))
      throw new DiagnosticError(HAMUR_E6723, {
        subject: `${label}.contentType`,
        value: shown(contentType),
        expected: "a content type",
      })
    if (cid !== undefined && (typeof cid !== "string" || cid.length > MAX_PART_VALUE || !CONTENT_ID.test(cid)))
      throw new DiagnosticError(HAMUR_E6723, { subject: `${label}.cid`, value: shown(cid), expected: "a content id" })
    return attachment
  })
}

/** The checks every message passes, before rendering and again after `mail:beforeSend`. */
function checkMessage(message: Record<string, unknown>) {
  const to = addresses("to", message.to)
  const cc = addresses("cc", message.cc)
  const bcc = addresses("bcc", message.bcc)
  if (!to.length && !cc.length && !bcc.length)
    throw new DiagnosticError(HAMUR_E6724, { subject: "sendMail", requirement: "to (got no address)" })
  const from = single("from", message.from)
  const replyTo = single("replyTo", message.replyTo)
  const { subject } = message
  if (typeof subject !== "string")
    throw new DiagnosticError(HAMUR_E6711, { subject: "sendMail subject", expected: "a string", shown: shown(subject) })
  if (CONTROL.test(subject)) throw new DiagnosticError(HAMUR_E6729, {})
  for (const key of ["html", "text"] as const) {
    if (message[key] !== undefined && typeof message[key] !== "string")
      throw new DiagnosticError(HAMUR_E6711, {
        subject: `sendMail ${key}`,
        expected: "a string",
        shown: shown(message[key]),
      })
  }
  const tags = message.tags ?? []
  if (!Array.isArray(tags) || tags.some((tag) => typeof tag !== "string"))
    throw new DiagnosticError(HAMUR_E6711, {
      subject: "sendMail tags",
      expected: "an array of strings",
      shown: shown(tags),
    })
  return {
    to,
    cc,
    bcc,
    from,
    replyTo,
    subject,
    headers: checkHeaders(message.headers),
    attachments: checkAttachments(message.attachments),
    tags: tags as string[],
  }
}

async function bytesOf(content: unknown): Promise<Uint8Array> {
  if (typeof content === "string") return encoder.encode(content)
  if (content instanceof Blob) return new Uint8Array(await content.arrayBuffer())
  return content as Uint8Array
}

function providerText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** `message` with its MIME text and envelope. */
export function outgoingMail(id: string, date: Date, message: RenderedMail): OutgoingMail {
  const { from, to, cc, bcc } = message
  return {
    id,
    date,
    raw: writeMime({ ...message, date, messageId: id }),
    envelope: { from: from.address, to: [...new Set([...to, ...cc, ...bcc].map((address) => address.address))] },
    message,
  }
}

/**
 * Hands `mail` to the transport in the span `mail.send`. A rejection is safe for a span, which records the message and stack of
 * what it sees thrown: it names the template and the transport, and the transport's text, which may hold an address, is its `cause`.
 */
export async function transmit(deps: TransmitDeps, mail: OutgoingMail): Promise<void> {
  const { template } = mail.message
  await deps.span(
    "mail.send",
    async () => {
      try {
        const sender = await deps.open()
        await sender.send(mail)
      } catch (cause) {
        throw new Error(
          `Mail ${template === undefined ? "html" : JSON.stringify(template)} failed on ${deps.transport}`,
          { cause },
        )
      }
    },
    {
      kind: "client",
      attributes: {
        "mail.transport": deps.transport,
        ...(template === undefined ? {} : { "mail.template": template }),
      },
    },
  )
}

/** The failure an app sees for a rejection of `transmit`: with the transport's text. */
export function mailFailure(recorded: unknown): Error {
  const { message, cause } = recorded as Error
  return new Error(`${message}: ${providerText(cause)}`, { cause })
}

/** `sendMail` over a transport, the hooks and the span. */
export function createSendMail(deps: SendMailDeps) {
  return async function sendMail(
    message: MailMessage,
    options: { queue?: boolean; delay?: number } = {},
  ): Promise<MailResult> {
    const queued = options.queue ?? deps.queue
    if (!queued && options.delay !== undefined)
      throw new DiagnosticError(HAMUR_E6724, { subject: "sendMail delay", requirement: "queue: true" })
    const input: Record<string, unknown> = isObject(message) ? message : {}
    const hasTemplate = input.template !== undefined
    if (!hasTemplate && input.html === undefined)
      throw new DiagnosticError(HAMUR_E6724, { subject: "sendMail", requirement: "template or html (got neither)" })
    if (hasTemplate && input.html !== undefined) throw new DiagnosticError(HAMUR_E6730, {})
    checkMessage(input)
    if (hasTemplate && !deps.templates.includes(input.template as string))
      throw new DiagnosticError(HAMUR_E6712, {
        template: JSON.stringify(input.template),
        templates: [...deps.templates].sort().join(", "),
      })

    const event = deps.event()
    const ready: MailMessage = {
      ...message,
      ...(hasTemplate
        ? { html: await deps.render(input.template as string, isObject(input.props) ? input.props : {}, event) }
        : {}),
      to: addressList(message.to) as MailMessage["to"],
      cc: addressList(message.cc) as MailMessage["cc"],
      bcc: addressList(message.bcc) as MailMessage["bcc"],
      from: message.from ?? deps.from,
      ...(message.replyTo === undefined && deps.replyTo ? { replyTo: deps.replyTo } : {}),
      headers: { ...message.headers },
      attachments: [...(message.attachments ?? [])],
    }
    const hooks = deps.hooks()
    await hooks?.callHook("mail:beforeSend", ready, { event })

    const checked = checkMessage(ready as unknown as Record<string, unknown>)
    if (typeof ready.html !== "string")
      throw new DiagnosticError(HAMUR_E6711, {
        subject: "sendMail html",
        expected: "a string",
        shown: shown(ready.html),
      })
    const attachments = await Promise.all(
      checked.attachments.map(async (attachment) => ({
        filename: attachment.filename as string,
        content: await bytesOf(attachment.content),
        contentType:
          (attachment.contentType as string | undefined) ||
          (attachment.content instanceof Blob && isContentType(attachment.content.type)
            ? attachment.content.type
            : typeOfFile(attachment.filename as string)),
        ...(attachment.cid === undefined ? {} : { cid: attachment.cid as string }),
      })),
    )
    const template = hasTemplate ? (input.template as string) : undefined
    const text = ready.text ?? (htmlToText(ready.html) || undefined)
    const mail: RenderedMail = {
      from: checked.from ?? deps.from,
      to: checked.to,
      cc: checked.cc,
      bcc: checked.bcc,
      ...(checked.replyTo ? { replyTo: checked.replyTo } : {}),
      subject: checked.subject,
      ...(template === undefined ? {} : { template }),
      html: ready.html,
      ...(text === undefined ? {} : { text }),
      attachments,
      headers: checked.headers,
      tags: checked.tags,
    }
    const id = `${deps.id ?? crypto.randomUUID()}@${deps.host(event)}`
    const outgoing = outgoingMail(id, new Date(), mail)
    if (queued) {
      await deps.enqueue(outgoing, options.delay)
      return { id, queued: true }
    }

    try {
      await transmit(deps, outgoing)
    } catch (recorded) {
      const failure = mailFailure(recorded)
      await hooks?.callHook("mail:error", failure, ready)
      throw failure
    }
    const result: MailResult = { id, queued: false }
    await hooks?.callHook("mail:sent", result, ready)
    deps.sent?.({ label: template ?? "html", to: mail.to, event })
    return result
  }
}
