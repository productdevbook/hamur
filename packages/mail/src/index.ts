import type { HamurEvent } from "hamur/server"
import type { MailConfig, MailMessage, MailResult } from "./types.ts"

export { default } from "./module.ts"
export type { MailAddress, MailConfig, MailMessage, MailResult } from "./types.ts"

/** Filled in by typegen from `app/mail/`: each template's name and its props. */
export interface MailTemplates {}

declare module "hamur" {
  interface HamurModuleOptions {
    mail?: MailConfig
  }
}

declare module "hamur/server" {
  interface ServerHooks {
    /** Before the MIME message is written, with the rendered message; a hook may change it (headers, `bcc`), and the checks run again. */
    "mail:beforeSend": (message: MailMessage, ctx: { event?: HamurEvent }) => void | Promise<void>
    /** After the transport took the message. */
    "mail:sent": (result: MailResult, message: MailMessage) => void | Promise<void>
    /** The transport failed; `error` is what `sendMail` rejects with. To report it, not to send again: a queue may do so too. */
    "mail:error": (error: Error, message: MailMessage) => void | Promise<void>
  }
}
