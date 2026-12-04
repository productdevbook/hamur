import type { Logger } from "hamur/server"
import { shown } from "../transports/http.ts"
import { UnconfirmedError, type OutgoingMail } from "../transport.ts"
import type { MailMessage, RenderedMail } from "../types.ts"
import { mailFailure, outgoingMail, transmit, type TransmitDeps } from "./send.ts"

/** The payload of `mail:send`: the message as rendered. The run writes its MIME text, which would hold each body a second time. */
export interface QueuedMail {
  id: string
  date: Date
  message: RenderedMail
}

export function packMail({ id, date, message }: OutgoingMail): QueuedMail {
  return { id, date, message }
}

export function unpackMail({ id, date, message }: QueuedMail): OutgoingMail {
  return outgoingMail(id, date, message)
}

/** `failure` for a log, a span or a queue's own record: its reason without an address, and no `cause`, which the logger prints. */
function withoutAddresses(failure: Error, { from, to, cc, bcc, replyTo }: RenderedMail): Error {
  const addresses = [from, ...to, ...cc, ...bcc, ...(replyTo ? [replyTo] : [])].map(({ address }) => address)
  return new Error(shown(failure.message, addresses))
}

/**
 * One attempt. It rejects only when no recipient can have the message; after an `UnconfirmedError` it resolves to the
 * failure, and a hook that throws is logged. `queued` is what `mail:sent` reports.
 */
export async function sendOnce(
  deps: TransmitDeps,
  mail: OutgoingMail,
  log: Pick<Logger, "error">,
  queued: boolean,
): Promise<Error | undefined> {
  const message = mail.message as unknown as MailMessage
  const hooks = deps.hooks()
  try {
    await transmit(deps, mail)
  } catch (recorded) {
    const failure = mailFailure(recorded)
    await hooks?.callHook("mail:error", failure, message).catch((error: unknown) => log.error(error))
    const reported = withoutAddresses(failure, mail.message)
    if (!(failure.cause instanceof UnconfirmedError)) throw reported
    return reported
  }
  await hooks?.callHook("mail:sent", { id: mail.id, queued }, message).catch((error: unknown) => log.error(error))
  deps.sent?.({ label: mail.message.template ?? "html", to: mail.message.to, event: undefined })
  return undefined
}

/** The run of `mail:send`: it rejects, so that the queue runs it again, when `sendOnce` does. */
export async function sendQueued(deps: TransmitDeps, mail: OutgoingMail, log: Pick<Logger, "error">): Promise<void> {
  const unconfirmed = await sendOnce(deps, mail, log, true)
  if (unconfirmed) log.error(unconfirmed, `${unconfirmed.message}; the queue does not send it again`)
}
