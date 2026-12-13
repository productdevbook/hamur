/** The payload of each dev event; a module adds its own with `declare module "hamur" { interface HamurDevEvents { "notes:update": { file: string } } }`. */
export interface HamurDevEvents {}

/** App pages, or the devtools sockets. */
export type DevChannelTarget = "pages" | "devtools"

export type DevEventData<K extends string> = K extends keyof HamurDevEvents ? HamurDevEvents[K] : unknown

/** What a handler on the dev server can answer a page with. */
export interface DevClient {
  send<K extends string>(event: K, data: DevEventData<K>): void
}

export const DEV_EVENT_MAX_BYTES = 1024 * 1024

export const DEV_EVENT_NAME = /^[a-z][a-z0-9-]*(?::[a-z0-9-]+)+$/
export const RESERVED_DEV_PREFIXES = ["hamur:", "bun:", "vite:"]

/** Why `event` is no dev event name, or `undefined` for a valid one. */
export function devEventNameFault(event: string): "reserved" | "unnamed" | undefined {
  if (typeof event === "string" && RESERVED_DEV_PREFIXES.some((prefix) => event.startsWith(prefix))) return "reserved"
  if (typeof event !== "string" || !DEV_EVENT_NAME.test(event)) return "unnamed"
  return undefined
}

/** The message without its `hamur/kit: ` prefix, or `undefined` for a valid event name. */
export function devEventNameProblem(event: string): string | undefined {
  const fault = devEventNameFault(event)
  if (fault === "reserved") return `dev event ${JSON.stringify(event)} is reserved`
  if (fault === "unnamed") return `dev event ${JSON.stringify(event)} must be named "<module>:<event>"`
  return undefined
}

/** `JSON.stringify(data)`, or the reason it cannot be sent. */
export function devEventJson(data: unknown): { json: string } | { problem: string } {
  try {
    const json = JSON.stringify(data) as string | undefined
    return json === undefined ? { problem: `${typeof data} is not JSON` } : { json }
  } catch (error) {
    if (error instanceof TypeError && /cycl|circular/i.test(error.message)) return { problem: "circular structure" }
    return { problem: error instanceof Error ? error.message : String(error) }
  }
}

export function devEventMessage(event: string, data: unknown): { text: string } | { problem: string } {
  const encoded = devEventJson(data)
  return "problem" in encoded
    ? encoded
    : { text: `{"type":"custom","event":${JSON.stringify(event)},"data":${encoded.json}}` }
}
