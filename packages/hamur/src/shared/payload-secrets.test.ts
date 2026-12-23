import { expect, test } from "bun:test"
import { diagnostic } from "./diagnostic-link.ts"
import { stringify } from "./serialize.ts"
import { createPayloadSecretCheck } from "./payload-secrets.ts"

const config = {
  public: { site: "https://example.com", shared: "same-value-1" },
  apiKey: "sk_live_abcdef",
  short: "abc",
  db: { password: 'p"ss\\word-1234' },
  mirrored: "same-value-1",
  port: 123456789,
}

function run(payloads: Array<[path: string, payload: unknown]>): string[] {
  const lines: string[] = []
  const check = createPayloadSecretCheck((line) => void lines.push(line))
  for (const [path, payload] of payloads) check(path, stringify(payload), config)
  return lines
}

test("a payload holding a private string of 8 or more characters warns once per page and key", () => {
  expect(
    run([
      ["/secret", { data: {}, reads: { secret: { account: { token: "sk_live_abcdef" } } } }],
      ["/secret", { data: {}, reads: { secret: { again: "sk_live_abcdef" } } }],
      ["/other", { x: "sk_live_abcdef" }],
    ]),
  ).toEqual([
    diagnostic(
      "HAMUR_W2011",
      "the payload of /secret holds the value of runtimeConfig.apiKey: a read returns what the browser may see",
    ),
    diagnostic(
      "HAMUR_W2011",
      "the payload of /other holds the value of runtimeConfig.apiKey: a read returns what the browser may see",
    ),
  ])
})

test("a nested key names its path, and a value that JSON escapes is still found", () => {
  expect(run([["/a", { password: 'p"ss\\word-1234' }]])).toEqual([
    diagnostic(
      "HAMUR_W2011",
      "the payload of /a holds the value of runtimeConfig.db.password: a read returns what the browser may see",
    ),
  ])
})

test("short strings, non-strings, the public part and values the public part holds are not compared", () => {
  expect(run([["/a", { a: "abc", b: 123456789, c: "https://example.com", d: "same-value-1" }]])).toEqual([])
})
