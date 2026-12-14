import { DiagnosticError } from "hamur/server/internal"
import { outsideWorker } from "hamur/server"
import { recipients, shown } from "./http.ts"
import { PartialDeliveryError, type MailSender, type OpenTransport } from "../transport.ts"
import { HAMUR_E6714 } from "../diagnostics/HAMUR_E6714.ts"

/** `EmailMessage` of `cloudflare:email`. */
type EmailMessageConstructor = new (from: string, to: string, raw: string) => unknown

/** The part of a `send_email` binding the transport calls. */
interface SendEmailBinding {
  send(message: unknown): Promise<unknown>
}

/** What a test changes: where the Worker's `env` and `EmailMessage` come from. */
export interface CloudflareDeps {
  env?: () => Promise<Record<string, unknown>>
  emailMessage?: () => Promise<EmailMessageConstructor>
}

const SPECIFIER_ENV = "cloudflare:workers"
const SPECIFIER_EMAIL = "cloudflare:email"

async function workersEnv(binding: string): Promise<Record<string, unknown>> {
  try {
    return ((await import(SPECIFIER_ENV)) as { env: Record<string, unknown> }).env
  } catch {
    return outsideWorker(`mail uses the cloudflare send_email binding ${JSON.stringify(binding)}`)
  }
}

async function workersEmailMessage(): Promise<EmailMessageConstructor> {
  return ((await import(SPECIFIER_EMAIL)) as { EmailMessage: EmailMessageConstructor }).EmailMessage
}

/**
 * `env[binding].send(new EmailMessage(from, to, raw))`, one per envelope recipient, in order, stopping at the first
 * refusal. A refusal after some recipients were served fails with their count, since sending the message again reaches them twice.
 */
export function createCloudflare(config: { binding: string }, deps: CloudflareDeps = {}): MailSender {
  const { binding } = config
  return {
    async send(mail) {
      const values = await (deps.env ?? (() => workersEnv(binding)))()
      const found = values[binding] as SendEmailBinding | undefined
      if (!found || typeof found.send !== "function")
        throw new DiagnosticError(HAMUR_E6714, {
          text: `The cloudflare mail transport found no send_email binding "${binding}" in env (mail.transport.binding; declare it in send_email of the wrangler config)`,
        })
      const EmailMessage = await (deps.emailMessage ?? workersEmailMessage)()
      const { to, from } = mail.envelope
      for (const [served, address] of to.entries()) {
        try {
          await found.send(new EmailMessage(from, address, mail.raw))
        } catch (cause) {
          const text = shown(cause instanceof Error ? cause.message : "", recipients(mail))
          if (served > 0) throw new PartialDeliveryError(served, to.length, text, cause)
          throw new Error(text || "the send_email binding refused the message", { cause })
        }
      }
    },
  }
}

const open: OpenTransport = (config) => {
  if (config.type !== "cloudflare") throw new Error(`the cloudflare transport cannot open a ${config.type} transport`)
  return createCloudflare(config)
}

export default open
