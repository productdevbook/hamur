import { DiagnosticError, isEnvRef } from "hamur/kit"
import { urlProblem } from "hamur/server/internal"
import type { NotificationsConfig } from "./types.ts"
import { HAMUR_E6801 } from "./diagnostics/HAMUR_E6801.ts"

const KEYS = ["queue", "webhook", "table", "connection"]
const WEBHOOK_KEYS = ["url", "secret"]
const TABLE = /^[A-Za-z_][A-Za-z0-9_]*$/

export interface ResolvedNotificationsOptions {
  queue: boolean
  table: string
  connection: string
  webhook?: NonNullable<NotificationsConfig["webhook"]>
}

function fail(message: string): never {
  throw new DiagnosticError(HAMUR_E6801, { text: message })
}

const shown = (value: unknown): string => (typeof value === "function" ? "a function" : String(JSON.stringify(value)))

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function checkKeys(label: string, value: Record<string, unknown>, keys: string[]): void {
  for (const key of Object.keys(value))
    if (!keys.includes(key)) fail(`${label} has no ${JSON.stringify(key)} (it takes: ${keys.join(", ")})`)
}

function resolveWebhook(input: unknown): NonNullable<NotificationsConfig["webhook"]> {
  if (!isObject(input)) fail(`notifications.webhook must be an object with url and secret (got ${shown(input)})`)
  checkKeys("notifications.webhook", input, WEBHOOK_KEYS)
  const { url, secret } = input
  if (typeof url !== "string") fail(`notifications.webhook.url must be an https: URL (got ${shown(url)})`)
  const problem = urlProblem(url)
  if (problem !== undefined) fail(`notifications.webhook.url cannot be used: ${problem}`)
  if (!isEnvRef(secret))
    fail('notifications.webhook.secret must be env("NAME"); a secret in the config file ends up in the repository')
  return { url, secret }
}

/** The checked options, or the load error of the first value that is wrong. */
export function resolveOptions(input: unknown = {}): ResolvedNotificationsOptions {
  if (!isObject(input)) fail(`notifications must be an object (got ${shown(input)})`)
  checkKeys("notifications", input, KEYS)
  const { queue = true, webhook, table = "notifications", connection = "default" } = input
  if (typeof queue !== "boolean") fail(`notifications.queue must be a boolean (got ${shown(queue)})`)
  if (typeof table !== "string" || !TABLE.test(table))
    fail(`notifications.table must be a table name of A-Z, a-z, 0-9 and _ (got ${shown(table)})`)
  if (typeof connection !== "string") fail(`notifications.connection must be a string (got ${shown(connection)})`)
  return { queue, table, connection, ...(webhook === undefined ? {} : { webhook: resolveWebhook(webhook) }) }
}
