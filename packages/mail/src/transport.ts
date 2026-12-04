import type { RenderedMail, ResolvedMailTransport } from "./types.ts"

/** One message as a transport receives it: the MIME text, the SMTP envelope and the message it was written from. */
export interface OutgoingMail {
  /** The Message-ID without `<>`. */
  id: string
  date: Date
  raw: string
  envelope: { from: string; to: string[] }
  message: RenderedMail
}

export interface MailSender {
  send(mail: OutgoingMail): Promise<void>
}

/** What the run tells a transport: `reuse` is false where a connection must not outlive a send (the serverless presets). */
export interface TransportRuntime {
  reuse: boolean
}

export type OpenTransport = (config: ResolvedMailTransport, runtime: TransportRuntime) => MailSender

/** A failure that does not rule out that a recipient has the message: sending it again may deliver it twice. */
export class UnconfirmedError extends Error {}

/** A transport that sends one message per recipient failed after some were served: sending it again reaches those twice. */
export class PartialDeliveryError extends UnconfirmedError {
  constructor(served: number, total: number, text: string, cause: unknown) {
    super(
      `the message reached ${served} of ${total} recipients before one failed; sending it again delivers it twice to those ${served}${text ? `: ${text}` : ""}`,
      { cause },
    )
  }
}
