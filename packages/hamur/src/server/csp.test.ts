import { expect, spyOn, test } from "bun:test"
import { createNonce, requestNonce } from "./csp.ts"
import { createEvent } from "./event.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

test("createNonce returns 16 random bytes as 24 base64 characters, a new value each call", () => {
  const values = Array.from({ length: 1000 }, createNonce)
  for (const value of values) {
    expect(value).toMatch(/^[A-Za-z0-9+/]{22}==$/)
    expect(atob(value)).toHaveLength(16)
  }
  expect(new Set(values).size).toBe(1000)
})

const withNonce = (nonce: unknown) => {
  const event = createEvent(new Request("http://localhost/"))
  if (nonce !== undefined) event.context.nonce = nonce as string
  return event
}

test("requestNonce takes base64 and base64url of at least 22 characters, and nothing else, warning once per process", () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    expect(requestNonce(withNonce(undefined))).toBeUndefined()
    const nonce = createNonce()
    expect(requestNonce(withNonce(nonce))).toBe(nonce)
    expect(requestNonce(withNonce("abcdefghijklmnopqrstu-_"))).toBe("abcdefghijklmnopqrstu-_")
    expect(warn).not.toHaveBeenCalled()
    for (const bad of [
      'x"><script>',
      "short",
      "a".repeat(21),
      `${"a".repeat(22)}===`,
      `${"a".repeat(22)} `,
      42,
      null,
    ]) {
      expect(requestNonce(withNonce(bad))).toBeUndefined()
    }
    expect(warn).toHaveBeenCalledTimes(1)
    expect(JSON.parse(String(warn.mock.calls[0]![0]))).toMatchObject({
      level: "warn",
      name: "hamur",
      msg: diagnostic(
        "HAMUR_W2034",
        "event.context.nonce is not a base64 string of at least 22 characters; no nonce is written",
      ),
    })
  } finally {
    warn.mockRestore()
  }
})
