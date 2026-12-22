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

// @hamur/mail/devtools
declare module "@hamur/mail/devtools" {
  const _default: import("hamur/app").DevtoolsApp
  export { _default as default }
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

// @hamur/mail/diagnostics
declare module "@hamur/mail/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E6701: {
      readonly title: "A mail option has an invalid value"
      readonly message: "{subject} must be {expected} (got {shown})"
      readonly cause: "A `mail` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6702: {
      readonly title: "A build has no mail transport"
      readonly message: "@hamur/mail needs mail.transport on the {preset} preset; outbox is for hamur dev and tests"
      readonly cause: "`mail.transport` is not set, and only `hamur dev` and tests fall back to the `outbox` transport."
      readonly fix: "Set `mail.transport` to the transport the deployment sends with, such as `smtp` or `resend`."
    }
    readonly HAMUR_E6703: {
      readonly title: "@hamur/mail is used without site.url"
      readonly message: "@hamur/mail needs site.url: a mail holds absolute links"
      readonly cause: "A mail is read outside the site, so its links and its Message-ID need the site's origin, and `site.url` is not set."
      readonly fix: "Set `site.url` in `hamur.config.ts`, or `HAMUR_SITE_URL` in the build's environment."
    }
    readonly HAMUR_W6704: {
      readonly title: "A build writes mail to the outbox"
      readonly message: "mail.transport is outbox in a build: messages are written to {dir} and never sent"
      readonly cause: "`mail.transport` is `outbox` in a build, so every message lands in files and none is delivered."
      readonly fix: "Set `mail.transport` to a sending transport, and use `outbox` only where the config function's `dev` is true."
    }
    readonly HAMUR_E6705: {
      readonly title: "An SMTP port Workers do not use"
      readonly message: "mail.transport smtp on the {preset} preset uses ports 465 or 587; Workers refuse port 25 (got {port})"
      readonly cause: "`mail.transport.port` is not 465 or 587, the ports SMTP uses on Cloudflare Workers."
      readonly fix: "Set `mail.transport.port` to 587 (STARTTLS) or 465 (TLS), whichever the relay offers."
    }
    readonly HAMUR_E6706: {
      readonly title: "The mail outbox on a preset without files"
      readonly message: "mail.transport outbox writes files, which the {preset} preset has none of"
      readonly cause: "The `outbox` transport writes each message to files, and Cloudflare Workers have no file system."
      readonly fix: "Set `mail.transport` to a sending transport, and use `outbox` only where the config function's `dev` is true."
    }
    readonly HAMUR_W6707: {
      readonly title: "A mail template has a style block"
      readonly message: "{file} has a <style> block; mail clients drop it, so write styles inline"
      readonly cause: "The template's styles are in a `<style>` block, which mail clients remove from a message."
      readonly fix: "Write each style in the element's `style` attribute and remove the block."
    }
    readonly HAMUR_E6708: {
      readonly title: "The Cloudflare mail transport on another preset"
      readonly message: "mail.transport cloudflare runs on the cloudflare preset only (got {preset})"
      readonly cause: "The `cloudflare` transport sends through a Worker's `send_email` binding, which only the `cloudflare` preset has."
      readonly fix: "Build for the `cloudflare` preset, or set `mail.transport` to `smtp` or an HTTP provider."
    }
    readonly HAMUR_E6709: {
      readonly title: "A mail binding the wrangler config does not declare"
      readonly message: "mail.transport.binding {binding} is not a send_email binding of the app's wrangler config; add send_email: [{{ name: {binding} }}]"
      readonly cause: "`mail.transport.binding` names a binding that the app's wrangler config has no `send_email` entry for."
      readonly fix: 'Add `send_email: [{ "name": "<name>" }]` to the wrangler config, or set `mail.transport.binding` to a declared one.'
    }
    readonly HAMUR_W6710: {
      readonly title: "DKIM keys on a mail transport that does not read them"
      readonly message: "mail.dkim is read by the smtp transport only"
      readonly cause: "`mail.dkim` is set, and `mail.transport` is not `smtp`. The HTTP providers and Cloudflare sign themselves."
      readonly fix: "Remove `mail.dkim` and set up DKIM at the provider, or send through `smtp`."
    }
    readonly HAMUR_E6711: {
      readonly title: "sendMail got an invalid message"
      readonly message: "{subject} must be {expected} (got {shown})"
      readonly cause: "`sendMail` got an address, header, attachment, subject or option it does not accept. The message names the field and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E6712: {
      readonly title: "sendMail names a template that does not exist"
      readonly message: "No mail template {template} (templates: {templates})"
      readonly cause: "`template` is not the name of a file in `app/mail/`."
      readonly fix: "Use a name from the list in the message, or write the template."
    }
    readonly HAMUR_E6713: {
      readonly title: "@hamur/mail has no transport in this run"
      readonly message: "@hamur/mail has no mail.transport in this run"
      readonly cause: "The run has no `mail.transport` and is not one that falls back to `outbox`."
      readonly fix: "Set `mail.transport`."
    }
    readonly HAMUR_E6714: {
      readonly title: "The send_email binding of the Cloudflare mail transport is not in env"
      readonly message: 'The cloudflare mail transport found no send_email binding "{binding}" in env (mail.transport.binding; declare it in send_email of the wrangler config)'
      readonly cause: "The `cloudflare` transport found no value for its binding in the Worker's `env`."
      readonly fix: "Declare the binding in `send_email` of the wrangler config, and set `mail.transport.binding` to its name."
    }
    readonly HAMUR_E6715: {
      readonly title: "mail.dkim.privateKey is not a PKCS #8 RSA key"
      readonly message: "mail.dkim.privateKey must be a PKCS #8 RSA private key in PEM"
      readonly cause: "The key of `mail.dkim` is not a PEM that holds a PKCS #8 RSA private key."
      readonly fix: "Give a PKCS #8 RSA private key in PEM."
    }
    readonly HAMUR_E6716: {
      readonly title: "@hamur/mail/test has no outbox to read"
      readonly message: "@hamur/mail/test: no outbox to read; call setup() from hamur/test in this file or run the tests with the hamur/test/preload"
      readonly cause: "The test did not run `setup()` of `hamur/test`, so the outbox's folder is unknown."
      readonly fix: "Call `setup()` in the file, or run the tests with `hamur/test/preload`."
    }
    readonly HAMUR_E6717: {
      readonly title: "A mail option has an invalid value (wrong value without the value)"
      readonly message: "{subject} must be {expected}"
      readonly cause: "A `mail` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6718: {
      readonly title: "A mail option has an invalid value (unknown key)"
      readonly message: "{subject} has no {name} (it takes: {allowed})"
      readonly cause: "A `mail` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6719: {
      readonly title: 'A mail option has an invalid value (mail.transport.… is required on the "…" transport)'
      readonly message: 'mail.transport.{key} is required on the "{type}" transport'
      readonly cause: "A `mail` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6720: {
      readonly title: "A mail option has an invalid value (mail.transport.secure false is allowed for localhost only (got …))"
      readonly message: "mail.transport.secure false is allowed for localhost only (got {host})"
      readonly cause: "A `mail` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6721: {
      readonly title: "A mail option has an invalid value (mail.transport.… is required with mail.transport.…)"
      readonly message: "mail.transport.{key} is required with mail.transport.{other}"
      readonly cause: "A `mail` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6722: {
      readonly title: "A mail option has an invalid value (mail.dkim.… is required)"
      readonly message: "mail.dkim.{key} is required"
      readonly cause: "A `mail` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E6723: {
      readonly title: "sendMail got an invalid message (value not accepted)"
      readonly message: "{subject} {value} is not {expected}"
      readonly cause: "`sendMail` got an address, header, attachment, subject or option it does not accept. The message names the field and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E6724: {
      readonly title: "sendMail got an invalid message (missing requirement)"
      readonly message: "{subject} needs {requirement}"
      readonly cause: "`sendMail` got an address, header, attachment, subject or option it does not accept. The message names the field and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E6725: {
      readonly title: "sendMail got an invalid message (sendMail headers[…] is not a header name)"
      readonly message: "sendMail headers[{name}] is not a header name"
      readonly cause: "`sendMail` got an address, header, attachment, subject or option it does not accept. The message names the field and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E6726: {
      readonly title: "sendMail got an invalid message (header with its own option)"
      readonly message: "sendMail headers cannot set {lower}; use the {option} option"
      readonly cause: "`sendMail` got an address, header, attachment, subject or option it does not accept. The message names the field and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E6727: {
      readonly title: "sendMail got an invalid message (sendMail headers[…] holds a line break)"
      readonly message: "sendMail headers[{name}] holds a line break"
      readonly cause: "`sendMail` got an address, header, attachment, subject or option it does not accept. The message names the field and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E6728: {
      readonly title: "sendMail got an invalid message (wrong value without the value)"
      readonly message: "{subject} must be {expected}"
      readonly cause: "`sendMail` got an address, header, attachment, subject or option it does not accept. The message names the field and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E6729: {
      readonly title: "sendMail got an invalid message (sendMail subject holds a line break)"
      readonly message: "sendMail subject holds a line break"
      readonly cause: "`sendMail` got an address, header, attachment, subject or option it does not accept. The message names the field and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E6730: {
      readonly title: "sendMail got an invalid message (sendMail takes template or html, not both)"
      readonly message: "sendMail takes template or html, not both"
      readonly cause: "`sendMail` got an address, header, attachment, subject or option it does not accept. The message names the field and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E6731: {
      readonly title: "sendMail got an invalid message (header Hamur writes)"
      readonly message: "sendMail headers cannot set {lower}; Hamur writes it"
      readonly cause: "`sendMail` got an address, header, attachment, subject or option it does not accept. The message names the field and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
  }
}
