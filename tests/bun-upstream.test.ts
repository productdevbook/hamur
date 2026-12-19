import { expect, test } from "bun:test"
import { createHmac } from "node:crypto"

// oven-sh/bun#50064
test("a keyed CryptoHasher after a refused EC key gives its digest", async () => {
  const point = new Uint8Array(65).fill(1)
  point[0] = 4
  const refused = crypto.subtle.importKey("raw", point, { name: "ECDH", namedCurve: "P-256" }, false, [])
  expect(await refused.then(() => "imported").catch((error: Error) => error.name)).toBe("DataError")
  expect(new Bun.CryptoHasher("sha256", "key").update("text").digest("hex")).toBe(
    createHmac("sha256", "key").update("text").digest("hex"),
  )
})
