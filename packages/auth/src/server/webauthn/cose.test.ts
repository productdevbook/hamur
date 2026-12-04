import { expect, test } from "bun:test"
import { createAuthenticator, rawToDer, sign } from "../../../test/webauthn.ts"
import { coseToJWK, derToRaw, importJWK, verifySignature } from "./cose.ts"

const hex = (text: string) => Uint8Array.from(text.match(/../g) ?? [], (pair) => parseInt(pair, 16))

test("an ES256 DER signature becomes r || s, left-padded to 32 bytes each, a sign byte dropped", () => {
  const r = new Uint8Array(32).fill(0x81)
  const s = new Uint8Array(32)
  s[31] = 7
  const raw = new Uint8Array([...r, ...s])
  expect(derToRaw(rawToDer(raw))).toEqual(raw)
  expect(rawToDer(raw)).toEqual(hex(`3026022100${"81".repeat(32)}020107`))
})

test("a DER signature that is not minimal, negative, too long or cut short is refused", () => {
  for (const der of [
    "3006020100020100ff",
    "300702020001020107",
    "3006020180020107",
    `3027022200${"81".repeat(33)}020107`,
    "30060201010201",
    "3106020101020101",
    `3026022101${"81".repeat(32)}020107`,
  ]) {
    expect(derToRaw(hex(der)), der).toBeUndefined()
  }
})

test("each offered algorithm's COSE key imports and verifies its own signature; a key of the wrong shape is refused", async () => {
  for (const algorithm of [-7, -8, -19, -257] as const) {
    const authenticator = await createAuthenticator(algorithm)
    const key = coseToJWK(authenticator.cose)
    expect(key).toEqual({ algorithm, jwk: authenticator.jwk })
    const data = new TextEncoder().encode("signed")
    expect(
      await verifySignature(await importJWK(key!.jwk, algorithm), algorithm, await sign(authenticator, data), data),
    ).toBe(true)
  }
  const ec = (await createAuthenticator(-7)).cose
  expect(coseToJWK(new Map([...ec, [3, -8]]))).toBeUndefined()
  expect(coseToJWK(new Map([...ec, [-1, 2]]))).toBeUndefined()
  expect(coseToJWK(new Map([...ec, [3, -35]]))).toBeUndefined()
  expect(
    coseToJWK(
      new Map<number, number | Uint8Array>([
        [1, 3],
        [3, -257],
        [-1, new Uint8Array(128).fill(1)],
        [-2, new Uint8Array([1, 0, 1])],
      ]),
    ),
  ).toBeUndefined()
})
