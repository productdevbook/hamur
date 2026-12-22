// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/mail
declare module "@hamur/mail" {
  export type MailAddress =
    | string
    | {
        name?: string
        address: string
      }
  interface MailAttachment {
    filename: string
    content: Uint8Array | Blob | string
    contentType?: string
    cid?: string
  }
  export interface MailConfig {
    from: MailAddress
    replyTo?: MailAddress
    transport?: MailTransport
    queue?: boolean
    dkim?: MailDkim
  }
  interface MailDkim {
    domain: string
    selector: string
    privateKey: EnvRef
  }
  export interface MailMessage<T extends MailTemplateName = MailTemplateName> {
    to: MailAddress | MailAddress[]
    cc?: MailAddress | MailAddress[]
    bcc?: MailAddress | MailAddress[]
    from?: MailAddress
    replyTo?: MailAddress
    subject: string
    template?: T
    props?: MailTemplates[T]
    html?: string
    text?: string
    attachments?: MailAttachment[]
    headers?: Record<string, string>
    tags?: string[]
  }
  export interface MailResult {
    id: string
    queued: boolean
  }
  type MailTemplateName = keyof MailTemplates & string
  export interface MailTemplates {}
  type MailTransport = {
    [K in MailTransportType]: {
      type: K
    } & MailTransportFields[K]
  }[MailTransportType]
  interface MailTransportFields {
    smtp: {
      host: string
      port?: number
      secure?: "tls" | "starttls" | false
      user?: string | EnvRef
      password?: EnvRef
    }
    resend: {
      apiKey: EnvRef
    }
    postmark: {
      serverToken: EnvRef
      messageStream?: string
    }
    sendgrid: {
      apiKey: EnvRef
    }
    mailgun: {
      apiKey: EnvRef
      domain: string
      region?: "us" | "eu"
    }
    ses: {
      region: string
      accessKeyId: EnvRef
      secretAccessKey: EnvRef
    }
    cloudflare: {
      binding: string
    }
    outbox: {
      dir?: string
    }
  }
  type MailTransportType = keyof typeof TRANSPORT_TABLE
  const TRANSPORT_TABLE: {
    readonly smtp: {
      readonly keys: readonly ["host", "port", "secure", "user", "password"]
      readonly required: readonly []
      readonly secret: readonly ["password"]
    }
    readonly resend: {
      readonly keys: readonly ["apiKey"]
      readonly required: readonly ["apiKey"]
      readonly secret: readonly ["apiKey"]
    }
    readonly postmark: {
      readonly keys: readonly ["serverToken", "messageStream"]
      readonly required: readonly ["serverToken"]
      readonly secret: readonly ["serverToken"]
    }
    readonly sendgrid: {
      readonly keys: readonly ["apiKey"]
      readonly required: readonly ["apiKey"]
      readonly secret: readonly ["apiKey"]
    }
    readonly mailgun: {
      readonly keys: readonly ["apiKey", "domain", "region"]
      readonly required: readonly ["apiKey", "domain"]
      readonly secret: readonly ["apiKey"]
    }
    readonly ses: {
      readonly keys: readonly ["region", "accessKeyId", "secretAccessKey"]
      readonly required: readonly ["region", "accessKeyId", "secretAccessKey"]
      readonly secret: readonly ["accessKeyId", "secretAccessKey"]
    }
    readonly cloudflare: {
      readonly keys: readonly ["binding"]
      readonly required: readonly ["binding"]
      readonly secret: readonly []
    }
    readonly outbox: {
      readonly keys: readonly ["dir"]
      readonly required: readonly []
      readonly secret: readonly []
    }
  }
  const _default: import("hamur/kit").HamurModule<MailConfig, MailConfig>
  export { _default as default }
}
declare module "hamur/server" {
  interface ServerHooks {
    "mail:beforeSend": (
      message: MailMessage,
      ctx: {
        event?: HamurEvent
      },
    ) => void | Promise<void>
    "mail:sent": (result: MailResult, message: MailMessage) => void | Promise<void>
    "mail:error": (error: Error, message: MailMessage) => void | Promise<void>
  }
}

// @hamur/mail/server
declare module "@hamur/mail/server" {
  type MailAddress =
    | string
    | {
        name?: string
        address: string
      }
  interface MailAttachment {
    filename: string
    content: Uint8Array | Blob | string
    contentType?: string
    cid?: string
  }
  interface MailMessage<T extends MailTemplateName = MailTemplateName> {
    to: MailAddress | MailAddress[]
    cc?: MailAddress | MailAddress[]
    bcc?: MailAddress | MailAddress[]
    from?: MailAddress
    replyTo?: MailAddress
    subject: string
    template?: T
    props?: MailTemplates[T]
    html?: string
    text?: string
    attachments?: MailAttachment[]
    headers?: Record<string, string>
    tags?: string[]
  }
  interface MailResult {
    id: string
    queued: boolean
  }
  type MailTemplateName = keyof MailTemplates & string
  interface MailTemplates {}
  export function sendMail<T extends MailTemplateName>(
    message: MailMessage<T>,
    options?: {
      queue?: boolean
      delay?: number
    },
  ): Promise<MailResult>
}

// @hamur/mail/test
declare module "@hamur/mail/test" {
  export interface MailRecord {
    id: string
    date: string
    from: string
    to: string[]
    cc: string[]
    bcc: string[]
    subject: string
    template?: string
    html: string
    text: string
    headers: Record<string, string>
    attachments: Array<{
      filename: string
      contentType: string
      size: number
    }>
  }
  export interface SentMailOptions {
    dir?: string
  }
  export function clearSentMail(options?: SentMailOptions): Promise<void>
  export function sentMail(options?: SentMailOptions): Promise<MailRecord[]>
}
