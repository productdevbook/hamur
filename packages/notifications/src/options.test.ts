import { expect, test } from "bun:test"
import { diagnostic } from "hamur/kit"
import { resolveOptions } from "./options.ts"

const secret = { "~env": "WEBHOOK_SECRET" }

const thrown = (input: unknown): string => {
  try {
    resolveOptions(input)
    return ""
  } catch (error) {
    return (error as Error).message
  }
}

test("queue is true by default, and the webhook is kept", () => {
  expect(resolveOptions()).toEqual({ queue: true, table: "notifications", connection: "default" })
  const webhook = { url: "https://hooks.example.com/x", secret }
  const given = { queue: false, webhook, table: "inbox", connection: "app" }
  expect(resolveOptions(given)).toEqual(given)
})

test("a wrong option is a load error naming the key", () => {
  const message = (text: string, code: `HAMUR_E${string}` = "HAMUR_E6801") => diagnostic({ code, message: text }, {})
  expect(thrown([])).toBe(message("notifications must be an object (got [])"))
  expect(thrown({ queu: true })).toBe(
    diagnostic(
      { code: "HAMUR_E6818", message: 'notifications has no "queu" (it takes: queue, webhook, table, connection)' },
      {},
    ),
  )
  expect(thrown({ queue: "no" })).toBe(message('notifications.queue must be a boolean (got "no")'))
  expect(thrown({ table: 'a"; drop' })).toBe(
    message('notifications.table must be a table name of A-Z, a-z, 0-9 and _ (got "a\\"; drop")'),
  )
  expect(thrown({ connection: 1 })).toBe(message("notifications.connection must be a string (got 1)"))
  expect(thrown({ webhook: { url: "http://hooks.example.com", secret } })).toBe(
    diagnostic({ code: "HAMUR_E6819", message: "notifications.webhook.url cannot be used: http: is not https:" }, {}),
  )
  expect(thrown({ webhook: { url: "https://hooks.example.com", secret: "whsec_AA==" } })).toBe(
    message(
      'notifications.webhook.secret must be env("NAME"); a secret in the config file ends up in the repository',
      "HAMUR_E6820",
    ),
  )
})
