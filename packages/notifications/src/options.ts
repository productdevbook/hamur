import { DiagnosticError, isEnvRef } from "hamur/kit"
import { urlProblem } from "hamur/server/internal"
import type { NotificationsConfig } from "./types.ts"
import { HAMUR_E6801 } from "./diagnostics/HAMUR_E6801.ts"
import { HAMUR_E6818 } from "./diagnostics/HAMUR_E6818.ts"
import { HAMUR_E6819 } from "./diagnostics/HAMUR_E6819.ts"
import { HAMUR_E6820 } from "./diagnostics/HAMUR_E6820.ts"

const KEYS = ["queue", "webhook", "table", "connection"]
const WEBHOOK_KEYS = ["url", "secret"]
const TABLE = /^[A-Za-z_][A-Za-z0-9_]*$/

export interface ResolvedNotificationsOptions {
  queue: boolean
  table: string
  connection: string
  webhook?: NonNullable<NotificationsConfig["webhook"]>
}

const shown = (value: unknown): string => (typeof value === "function" ? "a function" : String(JSON.stringify(value)))

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function checkKeys(label: string, value: Record<string, unknown>, keys: string[]): void {
  for (const key of Object.keys(value))
    if (!keys.includes(key))
      throw new DiagnosticError(HAMUR_E6818, { subject: label, name: JSON.stringify(key), allowed: keys.join(", ") })
}

function resolveWebhook(input: unknown): NonNullable<NotificationsConfig["webhook"]> {
  if (!isObject(input))
    throw new DiagnosticError(HAMUR_E6801, {
      subject: "notifications.webhook",
      expected: "an object with url and secret",
      shown: shown(input),
    })
  checkKeys("notifications.webhook", input, WEBHOOK_KEYS)
  const { url, secret } = input
  if (typeof url !== "string")
    throw new DiagnosticError(HAMUR_E6801, {
      subject: "notifications.webhook.url",
      expected: "an https: URL",
      shown: shown(url),
    })
  const problem = urlProblem(url)
  if (problem !== undefined) throw new DiagnosticError(HAMUR_E6819, { problem })
  if (!isEnvRef(secret))
    throw new DiagnosticError(HAMUR_E6820, {
      subject: "notifications.webhook.secret",
      expected: 'env("NAME"); a secret in the config file ends up in the repository',
    })
  return { url, secret }
}

/** The checked options, or the load error of the first value that is wrong. */
export function resolveOptions(input: unknown = {}): ResolvedNotificationsOptions {
  if (!isObject(input))
    throw new DiagnosticError(HAMUR_E6801, { subject: "notifications", expected: "an object", shown: shown(input) })
  checkKeys("notifications", input, KEYS)
  const { queue = true, webhook, table = "notifications", connection = "default" } = input
  if (typeof queue !== "boolean")
    throw new DiagnosticError(HAMUR_E6801, {
      subject: "notifications.queue",
      expected: "a boolean",
      shown: shown(queue),
    })
  if (typeof table !== "string" || !TABLE.test(table))
    throw new DiagnosticError(HAMUR_E6801, {
      subject: "notifications.table",
      expected: "a table name of A-Z, a-z, 0-9 and _",
      shown: shown(table),
    })
  if (typeof connection !== "string")
    throw new DiagnosticError(HAMUR_E6801, {
      subject: "notifications.connection",
      expected: "a string",
      shown: shown(connection),
    })
  return { queue, table, connection, ...(webhook === undefined ? {} : { webhook: resolveWebhook(webhook) }) }
}
