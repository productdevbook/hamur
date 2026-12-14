import { expect, test } from "bun:test"
import { createHmac } from "node:crypto"
import { ogSecret, signature, verifySignature } from "./sign.ts"

const SECRET = "a-fixed-test-secret-of-32-chars!"
const TEXT = "blog/a.0a1b2c3d.png?p=WyJQb3N0Iix7fSwxMjAwLDYzMF0"

test("s is the lower-case hex HMAC-SHA256 of the text keyed by the secret", async () => {
  const expected = createHmac("sha256", SECRET).update(TEXT).digest("hex")
  expect(await signature(TEXT, SECRET)).toBe(expected)
  expect(await signature(TEXT, `${SECRET}x`)).not.toBe(expected)
})

test("only the signature of the same text and secret verifies", async () => {
  const s = await signature(TEXT, SECRET)
  expect(await verifySignature(TEXT, s, SECRET)).toBe(true)
  expect(await verifySignature(`${TEXT}x`, s, SECRET)).toBe(false)
  expect(await verifySignature(TEXT, `${s.slice(0, -1)}${s.endsWith("0") ? "1" : "0"}`, SECRET)).toBe(false)
  expect(await verifySignature(TEXT, "", SECRET)).toBe(false)
  expect(await verifySignature(TEXT, s, "another-secret-of-at-least-32-chars")).toBe(false)
})

test("the secret is read from HAMUR_OG_SECRET and must be set and 32 characters long", () => {
  expect(ogSecret({ HAMUR_OG_SECRET: SECRET })).toBe(SECRET)
  expect(() => ogSecret({})).toThrow("og-image: set HAMUR_OG_SECRET to render images at run time")
  expect(() => ogSecret({ HAMUR_OG_SECRET: "" })).toThrow("og-image: set HAMUR_OG_SECRET to render images at run time")
  expect(() => ogSecret({ HAMUR_OG_SECRET: "short" })).toThrow(
    "og-image: HAMUR_OG_SECRET must be at least 32 characters",
  )
  expect(() => ogSecret({})).toThrow(expect.objectContaining({ code: "HAMUR_E6120" }))
  expect(() => ogSecret({ HAMUR_OG_SECRET: "short" })).toThrow(expect.objectContaining({ code: "HAMUR_E6121" }))
})
