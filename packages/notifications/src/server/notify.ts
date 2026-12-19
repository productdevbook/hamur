import { DiagnosticError } from "hamur/server/internal"
import type { Logger } from "hamur/server"
import { CHANNELS, type Delivery, type Recipient } from "../types.ts"
import type { QueuedDelivery } from "./queue.ts"
import { deliver, shownDelivery, type DeliverDeps } from "./deliver.ts"
import { HAMUR_E6811 } from "../diagnostics/HAMUR_E6811.ts"
import { HAMUR_E6829 } from "../diagnostics/HAMUR_E6829.ts"

export interface NotifyDeps extends DeliverDeps {
  /** `notifications.queue`. */
  queue: boolean
  pack: (delivery: Delivery) => Promise<QueuedDelivery>
  /** Throws for a payload the queue cannot take; the function it returns queues it. */
  prepare: (delivery: QueuedDelivery) => () => Promise<void>
  /** The `site.url` of the current request. */
  site: () => string | undefined
  log: () => Pick<Logger, "warn" | "error">
}

/** Only the fields of `Recipient`: a row of the app's own may be passed, with a password hash in it. */
const recipientOf = ({ type, id, email, prefs }: Recipient): Recipient => ({
  type,
  id,
  ...(email === undefined ? {} : { email }),
  ...(prefs === undefined ? {} : { prefs }),
})

const textOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

/** The JSON of a value, or what it is when it has none, as a bigint, a function or an object that holds itself. */
function shownValue(value: unknown): string {
  if (typeof value === "bigint") return `${value}n`
  try {
    return JSON.stringify(value) ?? Object.prototype.toString.call(value)
  } catch {
    try {
      return Object.prototype.toString.call(value)
    } catch {
      return "[unprintable value]"
    }
  }
}

function uuidV7(): string {
  const time = Date.now().toString(16).padStart(12, "0")
  return `${time.slice(0, 8)}-${time.slice(8)}-7${crypto.randomUUID().slice(15)}`
}

/** The UUID v8 of a delivery of the fact `fact`: the same for the same notification, channel and recipient, and no other. */
async function factId(fact: string, name: string, channel: string, { type, id }: Recipient): Promise<string> {
  const text = new TextEncoder().encode(JSON.stringify([fact, name, channel, type, id]))
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", text)).subarray(0, 16)
  bytes[6] = (bytes[6]! & 0x0f) | 0x80
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-")
}

/** Every queued run, before the first is handed off: one the queue cannot take rejects the call with nothing queued. */
async function prepareAll(
  deps: NotifyDeps,
  deliveries: readonly Delivery[],
  label: string,
): Promise<Array<() => Promise<void>>> {
  const packed = await Promise.all(deliveries.map(deps.pack))
  return packed.map((delivery) => {
    try {
      return deps.prepare(delivery)
    } catch (error) {
      throw new Error(`${label}: ${shownDelivery(delivery)}: ${textOf(error)}`, { cause: error })
    }
  })
}

/** `notify` over the definitions, the queue and the channels. */
export function createNotify(deps: NotifyDeps) {
  return async function notify(
    to: Recipient | readonly Recipient[],
    name: string,
    input: unknown,
    options: { queue?: boolean; id?: string } = {},
  ): Promise<void> {
    const label = `notify(${JSON.stringify(name)})`
    const { id: fact } = options
    if (fact !== undefined && (typeof fact !== "string" || fact === ""))
      throw new DiagnosticError(HAMUR_E6829, { label, got: shownValue(fact) })
    const site = deps.site()
    const definition = await deps.load(name)
    const result = await definition.input["~standard"].validate(input)
    if (result.issues) {
      const { message, path = [] } = result.issues[0]!
      const at = path.map((segment) => String(typeof segment === "object" ? segment.key : segment)).join(".")
      throw new DiagnosticError(HAMUR_E6811, { label, message, at: at ? ` at ${at}` : "" })
    }
    const log = deps.log()
    const defined = CHANNELS.filter((channel) => definition[channel])
    const deliveries = new Map<string, Delivery>()
    for (const given of (Array.isArray(to) ? to : [to]) as readonly Recipient[]) {
      const recipient = recipientOf(given)
      for (const channel of definition.via?.(recipient, result.value) ?? defined) {
        const delivery: Delivery = {
          id: fact === undefined ? uuidV7() : await factId(fact, name, channel, recipient),
          name,
          channel,
          to: recipient,
          input: result.value,
          ...(channel === "webhook" && given.webhook ? { webhook: given.webhook } : {}),
          ...(channel === "mail" && site !== undefined ? { site } : {}),
        }
        const shown = `${recipient.type}::${JSON.stringify(recipient.id)}`
        if (!defined.includes(channel)) {
          log.warn(`${label}: via() names the channel ${JSON.stringify(channel)}, which the notification does not have`)
        } else if (channel === "mail" && recipient.email === undefined) {
          log.warn(`${label}: ${shown} has no email; the mail channel skipped it`)
        } else if (channel === "webhook" && !given.webhook && !deps.webhook) {
          log.warn(`${label}: ${shown} has no webhook; the webhook channel skipped it`)
        } else if (!deliveries.has(shownDelivery(delivery))) {
          if (channel === "broadcast") await deps.openTopic(recipient)
          deliveries.set(shownDelivery(delivery), delivery)
        }
      }
    }

    const list = [...deliveries.values()]
    // callHandler of hamur/test has no tasks, and a test reads the record right after the call
    const queued = options.queue ?? deps.queue
    const runs = queued && !deps.record ? await prepareAll(deps, list, label) : undefined
    const settled = await Promise.allSettled(
      runs
        ? runs.map((run) => run())
        : list.map(async (delivery) => {
            const unconfirmed = await deliver(deps, delivery, queued, log)
            if (unconfirmed) throw unconfirmed
          }),
    )
    const failures = settled.flatMap((entry, at) =>
      entry.status === "rejected" ? [{ delivery: list[at]!, error: entry.reason as unknown }] : [],
    )
    if (!failures.length) return
    const texts = failures.map(({ delivery, error }) => `${shownDelivery(delivery)}: ${textOf(error)}`)
    throw new Error(`${label}: ${failures.length} of ${list.length} deliveries failed: ${texts.join("; ")}`, {
      cause: failures[0]!.error,
    })
  }
}

/** The run of `notifications:deliver`. A rejection makes the queue run this delivery again, and only this one. */
export async function runDelivery(deps: DeliverDeps, delivery: Delivery, log: Pick<Logger, "error">): Promise<void> {
  const label = `notify(${JSON.stringify(delivery.name)}): ${shownDelivery(delivery)}`
  let unconfirmed: Error | undefined
  try {
    unconfirmed = await deliver(deps, delivery, true, log)
  } catch (error) {
    throw new Error(`${label}: ${textOf(error)}`, { cause: error })
  }
  if (unconfirmed) log.error(unconfirmed, `${label}: ${unconfirmed.message}; the queue does not send it again`)
}
