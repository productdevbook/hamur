/** A webhook that came, and what the app did with it; nothing of what it holds. */
export interface HeardWebhook {
  id: string
  type: string
  at: string
  status: number
  did: string
}

const MOST = 50

const KEY = Symbol.for("hamur.polar.heard")
const registry = globalThis as typeof globalThis & { [KEY]?: HeardWebhook[] }

/** The last webhooks of this process, the newest first. `hamur dev` loads this module anew at each change, and all its instances use the one list. */
export const heardWebhooks = (): readonly HeardWebhook[] => (registry[KEY] ??= [])

export function keepWebhook(webhook: HeardWebhook): void {
  registry[KEY] = [webhook, ...heardWebhooks()].slice(0, MOST)
}
