import { expect, test } from "bun:test"
import { createHmac } from "node:crypto"
import { atLeast } from "../packages/hamur/src/shared/runtimes.ts"

// oven-sh/bun#50064
const fixed = atLeast(Bun.version, "1.5.0")
test(`a keyed CryptoHasher after a refused EC key ${fixed ? "gives its digest" : "throws the key's error before Bun 1.5.0"}`, async () => {
  const point = new Uint8Array(65).fill(1)
  point[0] = 4
  const refused = crypto.subtle.importKey("raw", point, { name: "ECDH", namedCurve: "P-256" }, false, [])
  expect(await refused.then(() => "imported").catch((error: Error) => error.name)).toBe("DataError")
  const digest = () => new Bun.CryptoHasher("sha256", "key").update("text").digest("hex")
  if (fixed) expect(digest()).toBe(createHmac("sha256", "key").update("text").digest("hex"))
  else expect(digest).toThrow("POINT_IS_NOT_ON_CURVE")
})
