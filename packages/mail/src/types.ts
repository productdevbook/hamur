import type { EnvRef } from "hamur"
import type { MailTemplates } from "./index.ts"
import type { MailTransportType } from "./table.ts"

export type { EnvRef }

/** `"Ada <ada@x.dev>"`, `"ada@x.dev"` or the object. */
export type MailAddress = string | { name?: string; address: string }

/** The options of each transport; a name here that the transport table lacks, or the reverse, does not type check. */
interface MailTransportFields {
  smtp: {
    host: string
    port?: number
    secure?: "tls" | "starttls" | false
    user?: string | EnvRef
    password?: EnvRef
  }
  resend: { apiKey: EnvRef }
  postmark: { serverToken: EnvRef; messageStream?: string }
  sendgrid: { apiKey: EnvRef }
  mailgun: { apiKey: EnvRef; domain: string; region?: "us" | "eu" }
  ses: { region: string; accessKeyId: EnvRef; secretAccessKey: EnvRef }
  cloudflare: { binding: string }
  outbox: { dir?: string }
}

export type MailTransport = { [K in MailTransportType]: { type: K } & MailTransportFields[K] }[MailTransportType]

/** `selector` names the DNS record `<selector>._domainkey.<domain>` that holds the public key. */
export interface MailDkim {
  domain: string
  selector: string
  /** A PKCS #8 RSA private key in PEM. */
  privateKey: EnvRef
}

export interface MailConfig {
  from: MailAddress
  replyTo?: MailAddress
  transport?: MailTransport
  /** Default false: `sendMail` sends in the call. */
  queue?: boolean
  /** Signs each message the smtp transport sends. */
  dkim?: MailDkim
}

export type MailTemplateName = keyof MailTemplates & string

export interface MailAttachment {
  filename: string
  content: Uint8Array | Blob | string
  contentType?: string
  cid?: string
}

export interface MailMessage<T extends MailTemplateName = MailTemplateName> {
  to: MailAddress | MailAddress[]
  cc?: MailAddress | MailAddress[]
  bcc?: MailAddress | MailAddress[]
  /** Default `mail.from`. */
  from?: MailAddress
  replyTo?: MailAddress
  subject: string
  template?: T
  props?: MailTemplates[T]
  /** A body without a template. */
  html?: string
  text?: string
  attachments?: MailAttachment[]
  headers?: Record<string, string>
  /** Passed to HTTP providers that take tags; ignored by smtp, cloudflare and outbox. */
  tags?: string[]
}

export interface MailResult {
  /** The Message-ID without `<>`. */
  id: string
  queued: boolean
}

/** One address as the module checked it: the domain in its IDNA form. */
export interface ParsedAddress {
  name?: string
  address: string
}

/** The message `mail:beforeSend` receives and may change, `from` filled from `mail.from`, every address parsed. */
export interface RenderedMail {
  from: ParsedAddress
  to: ParsedAddress[]
  cc: ParsedAddress[]
  bcc: ParsedAddress[]
  replyTo?: ParsedAddress
  subject: string
  template?: string
  html: string
  text?: string
  attachments: Array<{ filename: string; content: Uint8Array; contentType: string; cid?: string }>
  headers: Record<string, string>
  tags: string[]
}

/** `mail.transport` as the build resolved it: the outbox `dir` absolute, `mail.dkim` on smtp. */
export type ResolvedMailTransport =
  | Exclude<MailTransport, { type: "outbox" | "smtp" }>
  | (Extract<MailTransport, { type: "smtp" }> & { dkim?: MailDkim })
  | { type: "outbox"; dir: string }
