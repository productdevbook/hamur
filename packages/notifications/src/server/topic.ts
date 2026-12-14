import { DiagnosticError } from "hamur/server/internal"
import type { Recipient } from "../types.ts"
import { checkRecipient } from "./recipient.ts"
import { HAMUR_E6810 } from "../diagnostics/HAMUR_E6810.ts"

/** The longest topic. */
const MAX_LENGTH = 256

/** The topic the broadcast channel publishes to for `to`; no two recipients share one. */
export function notificationTopic(to: Pick<Recipient, "type" | "id">): string {
  checkRecipient(to)
  const type = to.type.replaceAll("%", "%25").replaceAll(":", "%3A")
  const topic = `hamur:notifications:${type}:${to.id}`
  // Redis carries a topic as UTF-8, where every unpaired surrogate becomes the same character
  if (topic.length > MAX_LENGTH || !topic.isWellFormed())
    throw new DiagnosticError(HAMUR_E6810, {
      text: `The topic of a notification recipient is well-formed text of at most ${MAX_LENGTH} characters (got ${JSON.stringify(topic)})`,
    })
  return topic
}
