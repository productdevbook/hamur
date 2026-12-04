import type { Logger } from "hamur/server"
import { addressList, parseAddress } from "../address.ts"
import type { MailMessage } from "../types.ts"
import { shown } from "../transports/http.ts"
import { messageDeps } from "./message.ts"
import { sendOnce } from "./queue.ts"
import { transmitDeps } from "./runtime.ts"
import { createSendMail } from "./send.ts"

export interface MailDelivery {
  /** The same on every attempt: the left side of the Message-ID. */
  id: string
  /** The site URL links are absolute on; default the app's. */
  site?: string
  /** Whether the caller is a queued run: what `mail:sent` reports. */
  queued: boolean
}

/** Each address of the message as the app wrote it and as a transport repeats it. */
function addressesOf({ from, to, cc, bcc, replyTo }: MailMessage): string[] {
  return [from, to, cc, bcc, replyTo].flatMap(addressList).flatMap((value) => {
    const written = typeof value === "string" ? value : (value as { address?: unknown } | undefined)?.address
    return [written, parseAddress(value)?.address].filter((text): text is string => typeof text === "string")
  })
}

/**
 * A message sent in the call by the rule of the queue, for a delivery of another package. It rejects only when no
 * recipient can have the message; a failure after which one may have it is what it resolves to. No error holds an address.
 */
export async function deliverMail(
  message: MailMessage,
  { id, site, queued }: MailDelivery,
  log: Pick<Logger, "error">,
): Promise<Error | undefined> {
  const unconfirmed: Error[] = []
  const send = createSendMail({
    ...messageDeps(site),
    id,
    queue: true,
    async enqueue(mail) {
      const failure = await sendOnce(transmitDeps, mail, log, queued)
      if (failure) unconfirmed.push(failure)
    },
  })
  try {
    await send(message)
  } catch (error) {
    const text = error instanceof Error ? error.message : String(error)
    const clean = shown(text, addressesOf(message))
    throw clean === shown(text, []) ? error : new Error(clean)
  }
  return unconfirmed[0]
}
