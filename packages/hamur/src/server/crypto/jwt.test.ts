import { afterAll, afterEach, describe, expect, setSystemTime, spyOn, test } from "bun:test"
import { rawRoutes } from "../../../../../tests/utils/route.ts"
import { createAppHandler } from "../../runtime/handler.ts"
import { createEvent } from "../event.ts"
import { useStorage } from "../storage/index.ts"
import { fromBase64Url, toBase64Url } from "./base64url.ts"
import { keyFor, signBytes, verifyBytes, type JWK, type JWTAlgorithm, type JWTKey } from "./jws.ts"
import { JWTError, requireJWT, signJWT, verifyJWT, type JWTPayload } from "./jwt.ts"

const encoder = new TextEncoder()
const join = (...lines: string[]) => lines.join("")

/** RFC 7515 Appendix A: the payload of A.1 – A.3 and A.5, its `exp` 1300819380. */
const RFC_PAYLOAD = join(
  "eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFt",
  "cGxlLmNvbS9pc19yb290Ijp0cnVlfQ",
)
const BEFORE_RFC_EXP = new Date(1300819000 * 1000)

const A1_KEY: JsonWebKey = {
  kty: "oct",
  k: "AyM1SysPpbyDfgZld3umj1qzKObwVMkoqQ-EstJQLr_T-1qS0gZH75aKtMN3Yj0iPS4hcgUuTwjAzZr1Z9CAow",
}
const A1_TOKEN = `eyJ0eXAiOiJKV1QiLA0KICJhbGciOiJIUzI1NiJ9.${RFC_PAYLOAD}.dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk`

const A2_PUBLIC: JsonWebKey = {
  kty: "RSA",
  n: join(
    "ofgWCuLjybRlzo0tZWJjNiuSfb4p4fAkd_wWJcyQoTbji9k0l8W26mPddx",
    "HmfHQp-Vaw-4qPCJrcS2mJPMEzP1Pt0Bm4d4QlL-yRT-SFd2lZS-pCgNMs",
    "D1W_YpRPEwOWvG6b32690r2jZ47soMZo9wGzjb_7OMg0LOL-bSf63kpaSH",
    "SXndS5z5rexMdbBYUsLA9e-KXBdQOS-UTo7WTBEMa2R2CapHg665xsmtdV",
    "MTBQY4uDZlxvb3qCo5ZwKh9kG4LT6_I5IhlJH7aGhyxXFvUK-DWNmoudF8",
    "NAco9_h9iaGNj8q2ethFkMLs91kzk2PAcDTW9gb54h4FRWyuXpoQ",
  ),
  e: "AQAB",
}
const A2_PRIVATE: JsonWebKey = {
  ...A2_PUBLIC,
  d: join(
    "Eq5xpGnNCivDflJsRQBXHx1hdR1k6Ulwe2JZD50LpXyWPEAeP88vLNO97I",
    "jlA7_GQ5sLKMgvfTeXZx9SE-7YwVol2NXOoAJe46sui395IW_GO-pWJ1O0",
    "BkTGoVEn2bKVRUCgu-GjBVaYLU6f3l9kJfFNS3E0QbVdxzubSu3Mkqzjkn",
    "439X0M_V51gfpRLI9JYanrC4D4qAdGcopV_0ZHHzQlBjudU2QvXt4ehNYT",
    "CBr6XCLQUShb1juUO1ZdiYoFaFQT5Tw8bGUl_x_jTj3ccPDVZFD9pIuhLh",
    "BOneufuBiB4cS98l2SR_RQyGWSeWjnczT0QU91p1DhOVRuOopznQ",
  ),
  p: join(
    "4BzEEOtIpmVdVEZNCqS7baC4crd0pqnRH_5IB3jw3bcxGn6QLvnEtfdUdi",
    "YrqBdss1l58BQ3KhooKeQTa9AB0Hw_Py5PJdTJNPY8cQn7ouZ2KKDcmnPG",
    "BY5t7yLc1QlQ5xHdwW1VhvKn-nXqhJTBgIPgtldC-KDV5z-y2XDwGUc",
  ),
  q: join(
    "uQPEfgmVtjL0Uyyx88GZFF1fOunH3-7cepKmtH4pxhtCoHqpWmT8YAmZxa",
    "ewHgHAjLYsp1ZSe7zFYHj7C6ul7TjeLQeZD_YwD66t62wDmpe_HlB-TnBA",
    "-njbglfIsRLtXlnDzQkv5dTltRJ11BKBBypeeF6689rjcJIDEz9RWdc",
  ),
  dp: join(
    "BwKfV3Akq5_MFZDFZCnW-wzl-CCo83WoZvnLQwCTeDv8uzluRSnm71I3Q",
    "CLdhrqE2e9YkxvuxdBfpT_PI7Yz-FOKnu1R6HsJeDCjn12Sk3vmAktV2zb",
    "34MCdy7cpdTh_YVr7tss2u6vneTwrA86rZtu5Mbr1C1XsmvkxHQAdYo0",
  ),
  dq: join(
    "h_96-mK1R_7glhsum81dZxjTnYynPbZpHziZjeeHcXYsXaaMwkOlODsWa",
    "7I9xXDoRwbKgB719rrmI2oKr6N3Do9U0ajaHF-NKJnwgjMd2w9cjz3_-ky",
    "NlxAr2v4IKhGNpmM5iIgOS1VZnOZ68m6_pbLBSp3nssTdlqvd0tIiTHU",
  ),
  qi: join(
    "IYd7DHOhrWvxkwPQsRM2tOgrjbcrfvtQJipd-DlcxyVuuM9sQLdgjVk2o",
    "y26F0EmpScGLq2MowX7fhd_QJQ3ydy5cY7YIBi87w93IKLEdfnbJtoOPLU",
    "W0ITrJReOgo1cq9SbsxYawBgfp_gh6A5603k2-ZQwVK0JKSHuLFkuQ3U",
  ),
}
const A2_SIGNATURE = join(
  "cC4hiUPoj9Eetdgtv3hF80EGrhuB__dzERat0XF9g2VtQgr9PJbu3XOiZj5RZmh7",
  "AAuHIm4Bh-0Qc_lF5YKt_O8W2Fp5jujGbds9uJdbF9CUAr7t1dnZcAcQjbKBYNX4",
  "BAynRFdiuB--f_nZLgrnbyTyWzO75vRK5h6xBArLIARNPvkSjtQBMHlb1L07Qe7K",
  "0GarZRmB_eSN9383LcOLn6_dO--xi12jzDwusC-eOkHWEsqtFZESc6BfI7noOPqv",
  "hJ1phCnvWh6IeYI2w9QOYEUipUTI8np6LbgGY9Fs98rqVt5AXLIhWkWywlVmtVrB",
  "p0igcN_IoypGlUPQGe77Rw",
)
const A2_TOKEN = `eyJhbGciOiJSUzI1NiJ9.${RFC_PAYLOAD}.${A2_SIGNATURE}`

const A3_KEY: JsonWebKey = {
  kty: "EC",
  crv: "P-256",
  x: "f83OJ3D2xF1Bg8vub9tLe1gHMzV76e8Tus9uPHvRVEU",
  y: "x_FEzRu9m36HLN_tue659LNpXW6pCyStikYjKIWI5a0",
}
const A3_SIGNATURE = "DtEhU3ljbEg8L38VWAfUAqOyKAM6-Xx-F4GawxaepmXFCgfTjDxw5djxLa8ISlSApmWQxfKTUJqPP3-Kg6NU1Q"
const A3_TOKEN = `eyJhbGciOiJFUzI1NiJ9.${RFC_PAYLOAD}.${A3_SIGNATURE}`

const A5_TOKEN = `eyJhbGciOiJub25lIn0.${RFC_PAYLOAD}.`
/** RFC 7515 Appendix E: a `crit` naming an extension no implementation understands. */
const APPENDIX_E = join(
  "eyJhbGciOiJub25lIiwNCiAiY3JpdCI6WyJodHRwOi8vZXhhbXBsZS5jb20vVU5ERU",
  "ZJTkVEIl0sDQogImh0dHA6Ly9leGFtcGxlLmNvbS9VTkRFRklORUQiOnRydWUNCn0.",
  "RkFJTA.",
)

/** RFC 7520 §3.3, §3.4, §3.5 keys and the §4.1, §4.2, §4.4 signatures over the §4 payload. */
const BILBO_PUBLIC: JsonWebKey & { kid: string } = {
  kty: "RSA",
  kid: "bilbo.baggins@hobbiton.example",
  use: "sig",
  n: join(
    "n4EPtAOCc9AlkeQHPzHStgAbgs7bTZLwUBZdR8_KuKPEHLd4rHVTeT",
    "-O-XV2jRojdNhxJWTDvNd7nqQ0VEiZQHz_AJmSCpMaJMRBSFKrKb2wqV",
    "wGU_NsYOYL-QtiWN2lbzcEe6XC0dApr5ydQLrHqkHHig3RBordaZ6Aj-",
    "oBHqFEHYpPe7Tpe-OfVfHd1E6cS6M1FZcD1NNLYD5lFHpPI9bTwJlsde",
    "3uhGqC0ZCuEHg8lhzwOHrtIQbS0FVbb9k3-tVTU4fg_3L_vniUFAKwuC",
    "LqKnS2BYwdq_mzSnbLY7h_qixoR7jig3__kRhuaxwUkRz5iaiQkqgc5g",
    "HdrNP5zw",
  ),
  e: "AQAB",
}
const COOKBOOK_PAYLOAD = join(
  "SXTigJlzIGEgZGFuZ2Vyb3VzIGJ1c2luZXNzLCBGcm9kbywgZ29pbmcgb3V0IH",
  "lvdXIgZG9vci4gWW91IHN0ZXAgb250byB0aGUgcm9hZCwgYW5kIGlmIHlvdSBk",
  "b24ndCBrZWVwIHlvdXIgZmVldCwgdGhlcmXigJlzIG5vIGtub3dpbmcgd2hlcm",
  "UgeW91IG1pZ2h0IGJlIHN3ZXB0IG9mZiB0by4",
)
const COOKBOOK_HS_KEY: JsonWebKey = {
  kty: "oct",
  kid: "018c0ae5-4d9b-471b-bfd6-eef314bc7037",
  use: "sig",
  alg: "HS256",
  k: "hJtXIZ2uSN5kbQfbtTNWbpdmhkV8FJG-Onbc6mxCcYg",
} as JsonWebKey
const COOKBOOK: Array<[JWTAlgorithm, JsonWebKey, string, string]> = [
  [
    "RS256",
    BILBO_PUBLIC,
    join("eyJhbGciOiJSUzI1NiIsImtpZCI6ImJpbGJvLmJhZ2dpbnNAaG9iYml0b24uZX", "hhbXBsZSJ9"),
    join(
      "MRjdkly7_-oTPTS3AXP41iQIGKa80A0ZmTuV5MEaHoxnW2e5CZ5NlKtainoFmK",
      "ZopdHM1O2U4mwzJdQx996ivp83xuglII7PNDi84wnB-BDkoBwA78185hX-Es4J",
      "IwmDLJK3lfWRa-XtL0RnltuYv746iYTh_qHRD68BNt1uSNCrUCTJDt5aAE6x8w",
      "W1Kt9eRo4QPocSadnHXFxnt8Is9UzpERV0ePPQdLuW3IS_de3xyIrDaLGdjluP",
      "xUAhb6L2aXic1U12podGU0KLUQSE_oI-ZnmKJ3F4uOZDnd6QZWJushZ41Axf_f",
      "cIe8u9ipH84ogoree7vjbU5y18kDquDg",
    ),
  ],
  [
    "PS384",
    BILBO_PUBLIC,
    join("eyJhbGciOiJQUzM4NCIsImtpZCI6ImJpbGJvLmJhZ2dpbnNAaG9iYml0b24uZX", "hhbXBsZSJ9"),
    join(
      "cu22eBqkYDKgIlTpzDXGvaFfz6WGoz7fUDcfT0kkOy42miAh2qyBzk1xEsnk2I",
      "pN6-tPid6VrklHkqsGqDqHCdP6O8TTB5dDDItllVo6_1OLPpcbUrhiUSMxbbXU",
      "vdvWXzg-UD8biiReQFlfz28zGWVsdiNAUf8ZnyPEgVFn442ZdNqiVJRmBqrYRX",
      "e8P_ijQ7p8Vdz0TTrxUeT3lm8d9shnr2lfJT8ImUjvAA2Xez2Mlp8cBE5awDzT",
      "0qI0n6uiP1aCN_2_jLAeQTlqRHtfa64QQSUmFAAjVKPbByi7xho0uTOcbH510a",
      "6GYmJUAfmWjwZ6oD4ifKo8DYM-X72Eaw",
    ),
  ],
  [
    "HS256",
    COOKBOOK_HS_KEY,
    join("eyJhbGciOiJIUzI1NiIsImtpZCI6IjAxOGMwYWU1LTRkOWItNDcxYi1iZmQ2LW", "VlZjMxNGJjNzAzNyJ9"),
    "s0h6KThzkfBBBkLspW1h84VsJZFTsPPqMDA7g1Md7p0",
  ],
]

/** RFC 8037 §A.1 and §A.4. */
const ED_PRIVATE: JsonWebKey = {
  kty: "OKP",
  crv: "Ed25519",
  d: "nWGxne_9WmC6hEr0kuwsxERJxWl7MmkZcDusAxyuf2A",
  x: "11qYAYKxCrfVS_7TyWQHOg7hcvPapiMlrwIaaPcHURo",
}
const ED_PUBLIC: JsonWebKey = { kty: "OKP", crv: "Ed25519", x: "11qYAYKxCrfVS_7TyWQHOg7hcvPapiMlrwIaaPcHURo" }
const ED_INPUT = "eyJhbGciOiJFZERTQSJ9.RXhhbXBsZSBvZiBFZDI1NTE5IHNpZ25pbmc"
const ED_SIGNATURE = "hgyY0il_MGCjP0JzlnLWG1PPOt7-09PGcvMg3AIbQR6dWbhijcNR4ki4iylGjg5BhVsPt9g7sVvpAr_MuM0KAg"

const SECRET = "a-jwt-secret-of-at-least-32-bytes!"

async function failure(work: Promise<unknown>): Promise<JWTError> {
  try {
    await work
  } catch (error) {
    if (error instanceof JWTError) return error
    throw error
  }
  throw new Error("expected a JWTError")
}

const codeOf = async (work: Promise<unknown>) => (await failure(work)).code

/** A compact JWS signed with `sign` over the given header and payload, as an attacker would write one. */
async function forge(
  header: object,
  payload: object,
  sign: (input: Uint8Array<ArrayBuffer>) => Promise<Uint8Array>,
): Promise<string> {
  const input = `${toBase64Url(encoder.encode(JSON.stringify(header)))}.${toBase64Url(encoder.encode(JSON.stringify(payload)))}`
  return `${input}.${toBase64Url(await sign(encoder.encode(input)))}`
}

const hmacWith = (secret: Uint8Array<ArrayBuffer>) => async (input: Uint8Array<ArrayBuffer>) =>
  new Uint8Array(
    await crypto.subtle.sign(
      "HMAC",
      await crypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]),
      input,
    ),
  )

/** The DER `SEQUENCE { INTEGER r, INTEGER s }` of a raw ECDSA signature. */
function der(raw: Uint8Array): Uint8Array {
  const integer = (bytes: Uint8Array) => {
    let i = 0
    while (i < bytes.length - 1 && bytes[i] === 0) i++
    const value = bytes[i]! & 0x80 ? [0, ...bytes.slice(i)] : [...bytes.slice(i)]
    return [0x02, value.length, ...value]
  }
  const body = [...integer(raw.slice(0, raw.length / 2)), ...integer(raw.slice(raw.length / 2))]
  return Uint8Array.from([0x30, body.length, ...body])
}

afterEach(() => setSystemTime())

describe("RFC vectors", () => {
  test("RFC 7515 A.1 (RFC 7519 §3.1) HS256, A.2 RS256 and A.3 ES256 verify", async () => {
    setSystemTime(BEFORE_RFC_EXP)
    const expected = { iss: "joe", exp: 1300819380, "http://example.com/is_root": true }
    expect(await verifyJWT(A1_TOKEN, A1_KEY, { algorithms: ["HS256"], issuer: "joe", typ: "JWT" })).toEqual(expected)
    expect(await verifyJWT(A2_TOKEN, A2_PUBLIC, { algorithms: ["RS256"] })).toEqual(expected)
    expect(await verifyJWT(A3_TOKEN, A3_KEY, { algorithms: ["ES256"] })).toEqual(expected)
    expect(await verifyJWT(A1_TOKEN, fromBase64Url(A1_KEY.k!)!, { algorithms: ["HS256"] })).toEqual(expected)
  })

  test("the A.1 to A.3 tokens are expired after their exp", async () => {
    setSystemTime(new Date(1300819380 * 1000))
    for (const [token, key, alg] of [
      [A1_TOKEN, A1_KEY, "HS256"],
      [A2_TOKEN, A2_PUBLIC, "RS256"],
      [A3_TOKEN, A3_KEY, "ES256"],
    ] as const) {
      const error = await failure(verifyJWT(token, key, { algorithms: [alg] }))
      expect([error.code, error.message]).toEqual(["expired", "JWT expired: exp has passed"])
    }
  })

  test("signing the A.1 and A.2 inputs gives the RFC's signatures", async () => {
    const input = (header: string) => encoder.encode(`${header}.${RFC_PAYLOAD}`)
    const hs = await signBytes(
      "HS256",
      (await keyFor(A1_KEY, "HS256", "sign"))!,
      input("eyJ0eXAiOiJKV1QiLA0KICJhbGciOiJIUzI1NiJ9"),
    )
    expect(toBase64Url(hs)).toBe("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")
    const rs = await signBytes("RS256", (await keyFor(A2_PRIVATE, "RS256", "sign"))!, input("eyJhbGciOiJSUzI1NiJ9"))
    expect(toBase64Url(rs)).toBe(A2_SIGNATURE)
  })

  test("RFC 7520 §4.1 RS256, §4.2 PS384 and §4.4 HS256 verify, and a changed byte does not", async () => {
    for (const [alg, jwk, header, signature] of COOKBOOK) {
      const key = (await keyFor(jwk, alg, "verify"))!
      const input = encoder.encode(`${header}.${COOKBOOK_PAYLOAD}`)
      expect(await verifyBytes(alg, [key], input, fromBase64Url(signature)!)).toBe(true)
      const changed = fromBase64Url(signature)!
      changed[5]! ^= 1
      expect(await verifyBytes(alg, [key], input, changed)).toBe(false)
    }
  })

  test("RFC 8037 §A.4 verifies as EdDSA and as Ed25519, and signing its input gives its signature", async () => {
    const input = encoder.encode(ED_INPUT)
    for (const alg of ["EdDSA", "Ed25519"] as const) {
      expect(
        await verifyBytes(alg, [(await keyFor(ED_PUBLIC, alg, "verify"))!], input, fromBase64Url(ED_SIGNATURE)!),
      ).toBe(true)
      expect(toBase64Url(await signBytes(alg, (await keyFor(ED_PRIVATE, alg, "sign"))!, input))).toBe(ED_SIGNATURE)
      const token = await signJWT({ sub: "frodo" }, ED_PRIVATE, { alg })
      expect((await verifyJWT(token, ED_PUBLIC, { algorithms: [alg] })).sub).toBe("frodo")
    }
  })

  test("the A.3 ES256 signature in DER form is refused, as are A.5 alg none and Appendix E crit", async () => {
    setSystemTime(BEFORE_RFC_EXP)
    const raw = fromBase64Url(A3_SIGNATURE)!
    const verify = spyOn(crypto.subtle, "verify")
    try {
      for (const signature of [der(raw), Uint8Array.from([...raw, 0]), raw.slice(0, 63)]) {
        const token = `eyJhbGciOiJFUzI1NiJ9.${RFC_PAYLOAD}.${toBase64Url(signature)}`
        expect(await codeOf(verifyJWT(token, A3_KEY, { algorithms: ["ES256"] }))).toBe("signature")
      }
      expect(verify).not.toHaveBeenCalled()
      expect(await verifyJWT(A3_TOKEN, A3_KEY, { algorithms: ["ES256"] })).toBeObject()
      expect(verify).toHaveBeenCalledTimes(1)
    } finally {
      verify.mockRestore()
    }
    expect(await codeOf(verifyJWT(A5_TOKEN, A1_KEY, { algorithms: ["HS256", "RS256", "ES256"] }))).toBe("algorithm")
    expect(await codeOf(verifyJWT(APPENDIX_E, A1_KEY, { algorithms: ["HS256"] }))).toBe("malformed")
  })
})

describe("signJWT and verifyJWT", () => {
  type Generated = [JWTAlgorithm, () => Promise<{ sign: JWTKey; verify: JWTKey }>]
  const generated: Generated[] = [
    ["HS256", async () => ({ sign: SECRET, verify: SECRET })],
    ["HS384", async () => ({ sign: SECRET.repeat(2), verify: SECRET.repeat(2) })],
    ["HS512", async () => ({ sign: SECRET.repeat(2), verify: SECRET.repeat(2) })],
    ...(["RS256", "RS384", "RS512"] as const).map((alg): Generated => [
      alg,
      () =>
        pair({
          name: "RSASSA-PKCS1-v1_5",
          modulusLength: 2048,
          publicExponent: new Uint8Array([1, 0, 1]),
          hash: `SHA-${alg.slice(2)}`,
        }),
    ]),
    ...(["PS256", "PS384", "PS512"] as const).map((alg): Generated => [
      alg,
      () =>
        pair({
          name: "RSA-PSS",
          modulusLength: 2048,
          publicExponent: new Uint8Array([1, 0, 1]),
          hash: `SHA-${alg.slice(2)}`,
        }),
    ]),
    ["ES256", () => pair({ name: "ECDSA", namedCurve: "P-256" })],
    ["ES384", () => pair({ name: "ECDSA", namedCurve: "P-384" })],
    ["Ed25519", () => pair({ name: "Ed25519" })],
  ]

  async function pair(algorithm: AlgorithmIdentifier | RsaHashedKeyGenParams | EcKeyGenParams) {
    const keys = (await crypto.subtle.generateKey(algorithm, true, ["sign", "verify"])) as CryptoKeyPair
    return { sign: keys.privateKey, verify: await crypto.subtle.exportKey("jwk", keys.publicKey) }
  }

  test("every algorithm round-trips; ES256 and ES384 signatures are raw r || s", async () => {
    for (const [alg, make] of generated) {
      const { sign, verify } = await make()
      const token = await signJWT({ role: "admin" }, sign, {
        alg,
        expiresIn: 60,
        issuer: "hamur",
        audience: "app",
        kid: "k1",
        jti: true,
      })
      const [header, , signature] = token.split(".")
      expect(JSON.parse(new TextDecoder().decode(fromBase64Url(header!)))).toEqual({ alg, typ: "JWT", kid: "k1" })
      if (alg === "ES256") expect(fromBase64Url(signature!)!.length).toBe(64)
      if (alg === "ES384") expect(fromBase64Url(signature!)!.length).toBe(96)
      const payload = await verifyJWT(token, verify, { algorithms: [alg], issuer: "hamur", audience: "app" })
      expect(payload.role).toBe("admin")
      expect(payload.exp).toBe(payload.iat! + 60)
      expect(payload.jti).toMatch(/^[A-Za-z0-9_-]{22}$/)
    }
  })

  test("a token signed for one algorithm is refused under another of the same key family", async () => {
    const { sign, verify } = await pair({
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    })
    const token = await signJWT({}, sign, { alg: "RS256" })
    expect(await codeOf(verifyJWT(token, verify, { algorithms: ["PS256"] }))).toBe("algorithm")
    expect(await codeOf(verifyJWT(token, { ...verify, alg: "PS256" }, { algorithms: ["RS256", "PS256"] }))).toBe(
      "algorithm",
    )
  })

  test("a payload claim and its option is a TypeError", async () => {
    await expect(signJWT({ exp: 1 }, SECRET, { alg: "HS256", expiresIn: 60 })).rejects.toThrow(
      "HAMUR_E2420 signJWT got exp in the payload and expiresIn",
    )
    await expect(signJWT({ aud: "a" }, SECRET, { alg: "HS256", audience: "b" })).rejects.toThrow(
      "HAMUR_E2420 signJWT got aud in the payload and audience",
    )
  })

  test("an HS secret shorter than the hash is a TypeError for signJWT and a key failure for verifyJWT", async () => {
    await expect(signJWT({}, "short", { alg: "HS256" })).rejects.toThrow(
      new TypeError("JWT HS256 needs a secret of at least 32 bytes"),
    )
    await expect(signJWT({}, SECRET, { alg: "HS512" })).rejects.toThrow(
      new TypeError("JWT HS512 needs a secret of at least 64 bytes"),
    )
    const token = await signJWT({}, SECRET, { alg: "HS256" })
    for (const key of [SECRET.slice(0, 31), { kty: "oct", k: toBase64Url(new Uint8Array(16)) }]) {
      const error = await failure(verifyJWT(token, key, { algorithms: ["HS256"] }))
      expect([error.code, error.message]).toEqual(["key", "JWT key: HS256 needs a secret of at least 32 bytes"])
    }
  })

  test("a token whose allowed alg needs a longer secret than the key fails with key, and requireJWT answers 401", async () => {
    const token = await forge(
      { alg: "HS512" },
      { sub: "x" },
      async (input) =>
        new Uint8Array(
          await crypto.subtle.sign(
            "HMAC",
            await crypto.subtle.importKey("raw", encoder.encode(SECRET), { name: "HMAC", hash: "SHA-512" }, false, [
              "sign",
            ]),
            input,
          ),
        ),
    )
    const error = await failure(verifyJWT(token, SECRET, { algorithms: ["HS256", "HS512"] }))
    expect([error.code, error.message]).toEqual(["key", "JWT key: HS512 needs a secret of at least 64 bytes"])
    const event = createEvent(new Request("http://localhost/", { headers: { authorization: `Bearer ${token}` } }))
    const refused = await requireJWT(event, { key: SECRET, algorithms: ["HS256", "HS512"] }).catch((e: unknown) => e)
    expect((refused as { status: number }).status).toBe(401)
    expect(event.response.headers.get("www-authenticate")).toBe('Bearer error="invalid_token"')
  })

  test("an RSA key under 2048 bits is a TypeError for signJWT and a key failure for verifyJWT", async () => {
    const small = (await crypto.subtle.generateKey(
      { name: "RSASSA-PKCS1-v1_5", modulusLength: 1024, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
      true,
      ["sign", "verify"],
    )) as CryptoKeyPair
    await expect(signJWT({}, small.privateKey, { alg: "RS256" })).rejects.toThrow(
      new TypeError("JWT RS256 needs an RSA key of at least 2048 bits"),
    )
    const token = await forge(
      { alg: "RS256" },
      {},
      async (input) => new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", small.privateKey, input)),
    )
    for (const key of [await crypto.subtle.exportKey("jwk", small.publicKey), small.publicKey]) {
      const error = await failure(verifyJWT(token, key, { algorithms: ["RS256"] }))
      expect([error.code, error.message]).toEqual(["key", "JWT key: RS256 needs an RSA key of at least 2048 bits"])
    }
  })

  test("an RSA public exponent other than 65537 is refused", async () => {
    for (const e of ["AQ", "Aw", "AQAA"]) {
      const jwk = { ...A2_PUBLIC, e }
      await expect(signJWT({}, { ...A2_PRIVATE, e }, { alg: "RS256" })).rejects.toThrow(
        new TypeError("JWT RS256 needs an RSA key with the public exponent 65537"),
      )
      const error = await failure(verifyJWT(A2_TOKEN, jwk, { algorithms: ["RS256"] }))
      expect([error.code, error.message]).toEqual([
        "key",
        "JWT key: RS256 needs an RSA key with the public exponent 65537",
      ])
    }
    const three = (await crypto.subtle.generateKey(
      { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([3]), hash: "SHA-256" },
      true,
      ["sign", "verify"],
    )) as CryptoKeyPair
    await expect(signJWT({}, three.privateKey, { alg: "RS256" })).rejects.toThrow(
      new TypeError("JWT RS256 needs an RSA key with the public exponent 65537"),
    )
    expect(await codeOf(verifyJWT(A2_TOKEN, three.publicKey, { algorithms: ["RS256"] }))).toBe("key")
  })

  test("a key changed in place is imported again, so the old key's tokens stop verifying", async () => {
    const old = toBase64Url(new Uint8Array(32).fill(1))
    const jwk = { kty: "oct", k: old } as JsonWebKey
    const bytes = new Uint8Array(32).fill(1)
    const token = await signJWT({}, { kty: "oct", k: old }, { alg: "HS256" })
    expect(await verifyJWT(token, jwk, { algorithms: ["HS256"] })).toBeObject()
    expect(await verifyJWT(token, bytes, { algorithms: ["HS256"] })).toBeObject()
    jwk.k = toBase64Url(new Uint8Array(32).fill(9))
    bytes.fill(9)
    expect(await codeOf(verifyJWT(token, jwk, { algorithms: ["HS256"] }))).toBe("signature")
    expect(await codeOf(verifyJWT(token, bytes, { algorithms: ["HS256"] }))).toBe("signature")
  })

  test("algorithms is required and never holds none", async () => {
    const token = await signJWT({}, SECRET, { alg: "HS256" })
    await expect(verifyJWT(token, SECRET, {} as never)).rejects.toThrow(
      "HAMUR_E2422 verifyJWT needs options.algorithms, a list of the algorithms to accept",
    )
    await expect(verifyJWT(token, SECRET, { algorithms: ["none" as never] })).rejects.toThrow(
      'HAMUR_E2411 verifyJWT does not support the algorithm "none"',
    )
    await expect(signJWT({}, SECRET, { alg: "none" as never })).rejects.toThrow(
      'HAMUR_E2411 signJWT does not support the algorithm "none"',
    )
  })

  test("alg none is refused with any key, also when its signature part is filled", async () => {
    for (const signature of ["", toBase64Url(encoder.encode("x"))]) {
      const token = `${toBase64Url(encoder.encode('{"alg":"none","typ":"JWT"}'))}.${toBase64Url(encoder.encode('{"sub":"admin"}'))}.${signature}`
      const error = await failure(verifyJWT(token, SECRET, { algorithms: ["HS256"] }))
      expect([error.code, error.message]).toEqual(["algorithm", "JWT algorithm: alg is not an accepted algorithm"])
      expect(await codeOf(verifyJWT(token, [SECRET, A2_PUBLIC], { algorithms: ["HS256", "RS256"] }))).toBe("algorithm")
      expect(
        await codeOf(
          verifyJWT(token.replace(/^[^.]+/, toBase64Url(encoder.encode('{"alg":"None"}'))), SECRET, {
            algorithms: ["HS256"],
          }),
        ),
      ).toBe("algorithm")
    }
  })

  test("an HS256 token MACed with any form of an RSA public key is refused under that key (alg confusion)", async () => {
    const publicKey = await crypto.subtle.importKey(
      "jwk",
      A2_PUBLIC,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      true,
      ["verify"],
    )
    const spki = new Uint8Array(await crypto.subtle.exportKey("spki", publicKey))
    const pem = `-----BEGIN PUBLIC KEY-----\n${btoa(String.fromCharCode(...spki)).replace(/.{64}/g, "$&\n")}\n-----END PUBLIC KEY-----\n`
    const secrets = [encoder.encode(JSON.stringify(A2_PUBLIC)), fromBase64Url(A2_PUBLIC.n!)!, spki, encoder.encode(pem)]
    for (const secret of secrets) {
      const token = await forge({ alg: "HS256", typ: "JWT" }, { sub: "admin" }, hmacWith(secret))
      for (const key of [A2_PUBLIC, { ...A2_PUBLIC, alg: "RS256" }, publicKey]) {
        expect(await codeOf(verifyJWT(token, key, { algorithms: ["RS256", "HS256"] }))).toBe("algorithm")
        expect(await codeOf(verifyJWT(token, key, { algorithms: ["RS256"] }))).toBe("algorithm")
      }
      expect(await codeOf(verifyJWT(token, [A2_PUBLIC, publicKey], { algorithms: ["RS256", "HS256"] }))).toBe("key")
    }
    const token = await forge({ alg: "HS256" }, { sub: "admin" }, hmacWith(encoder.encode(pem)))
    await expect(verifyJWT(token, pem, { algorithms: ["RS256", "HS256"] })).rejects.toThrow(
      "HAMUR_E2414 JWT key: a string key is an HMAC secret; give a public or private key as a JsonWebKey or CryptoKey",
    )
  })

  test("a JWK whose alg, use or key_ops do not allow the header's algorithm is refused", async () => {
    const token = await signJWT({}, A1_KEY, { alg: "HS256" })
    for (const key of [
      { ...A1_KEY, alg: "HS512" },
      { ...A1_KEY, use: "enc" },
      { ...A1_KEY, key_ops: ["sign"] },
    ]) {
      expect(await codeOf(verifyJWT(token, key, { algorithms: ["HS256"] }))).toBe("algorithm")
    }
    expect(
      (await verifyJWT(token, { ...A1_KEY, alg: "HS256", use: "sig", key_ops: ["verify"] }, { algorithms: ["HS256"] }))
        .iat,
    ).toBeNumber()
  })

  test("crit and b64 headers are malformed; jku, x5u, jwk and x5c are ignored", async () => {
    for (const extra of [{ crit: ["exp"], exp: 1 }, { b64: false }]) {
      const token = await forge({ alg: "HS256", ...extra }, {}, hmacWith(encoder.encode(SECRET)))
      const error = await failure(verifyJWT(token, SECRET, { algorithms: ["HS256"] }))
      expect([error.code, error.message]).toEqual([
        "malformed",
        "JWT malformed: the header has crit or b64, which no extension here understands",
      ])
    }
    const attacker = await pair({ name: "ECDSA", namedCurve: "P-256" })
    const fetches: string[] = []
    using server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch: (request) => (fetches.push(request.url), Response.json({ keys: [attacker.verify] })),
    })
    const token = await forge(
      {
        alg: "ES256",
        jku: `http://127.0.0.1:${server.port}/jwks`,
        x5u: `http://127.0.0.1:${server.port}/x5u`,
        jwk: attacker.verify,
      },
      { sub: "admin" },
      async (input) =>
        new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, attacker.sign as CryptoKey, input)),
    )
    expect(await codeOf(verifyJWT(token, A3_KEY, { algorithms: ["ES256"] }))).toBe("signature")
    expect(fetches).toEqual([])
  })

  test("malformed tokens", async () => {
    const good = await signJWT({}, SECRET, { alg: "HS256" })
    const [h, p, s] = good.split(".") as [string, string, string]
    const cases = [
      "a.b",
      `${h}.${p}.${s}.x`,
      `${h}.${p}.${s}=`,
      `${h}.${toBase64Url(encoder.encode("[1]"))}.${s}`,
      `${h}.${toBase64Url(encoder.encode("not json"))}.${s}`,
      `${h}.${toBase64Url(Uint8Array.of(0x7b, 0xff, 0x7d))}.${s}`,
      `${h}.${"A".repeat(16 * 1024)}.${s}`,
    ]
    for (const token of cases)
      expect(await codeOf(verifyJWT(token, SECRET, { algorithms: ["HS256"] }))).toBe("malformed")
    const nonCanonical = `${h}.${p}.${s.slice(0, -1)}${String.fromCharCode(s.charCodeAt(s.length - 1) + 1)}`
    expect(fromBase64Url(nonCanonical.split(".")[2]!)).toEqual(fromBase64Url(s))
    expect(await codeOf(verifyJWT(nonCanonical, SECRET, { algorithms: ["HS256"] }))).toBe("malformed")
    expect(
      await codeOf(
        verifyJWT(await forge({ alg: "HS256" }, { exp: "soon" }, hmacWith(encoder.encode(SECRET))), SECRET, {
          algorithms: ["HS256"],
        }),
      ),
    ).toBe("malformed")
    expect(
      await codeOf(
        verifyJWT(await forge({ alg: "HS256", kid: 1 }, {}, hmacWith(encoder.encode(SECRET))), [SECRET], {
          algorithms: ["HS256"],
        }),
      ),
    ).toBe("malformed")
  })

  test("a changed signature or payload is refused", async () => {
    const token = await signJWT({ sub: "user" }, SECRET, { alg: "HS256" })
    const [h, , s] = token.split(".")
    const other = toBase64Url(encoder.encode(JSON.stringify({ sub: "admin", iat: 1 })))
    expect(await codeOf(verifyJWT(`${h}.${other}.${s}`, SECRET, { algorithms: ["HS256"] }))).toBe("signature")
    expect(await codeOf(verifyJWT(token, `${SECRET}x`, { algorithms: ["HS256"] }))).toBe("signature")
  })
})

describe("claims", () => {
  const start = new Date("2026-11-04T12:00:00Z")
  const now = start.getTime() / 1000
  const sign = (payload: JWTPayload, header: object = { alg: "HS256" }) =>
    forge(header, payload, hmacWith(encoder.encode(SECRET)))
  const verify = (token: string, options: object = {}) =>
    verifyJWT(token, SECRET, { algorithms: ["HS256"], ...options })

  test("exp and nbf, with and without clockTolerance", async () => {
    setSystemTime(start)
    expect(await codeOf(verify(await sign({ exp: now })))).toBe("expired")
    expect((await verify(await sign({ exp: now + 1 }))).exp).toBe(now + 1)
    expect((await verify(await sign({ exp: now - 30 }), { clockTolerance: 31 })).exp).toBe(now - 30)
    expect(await codeOf(verify(await sign({ exp: now - 30 }), { clockTolerance: 30 }))).toBe("expired")
    const error = await failure(verify(await sign({ nbf: now + 1 })))
    expect([error.code, error.message]).toEqual(["not_before", "JWT not_before: nbf is in the future"])
    expect((await verify(await sign({ nbf: now }))).nbf).toBe(now)
    expect((await verify(await sign({ nbf: now + 30 }), { clockTolerance: 30 })).nbf).toBe(now + 30)
    await expect(verify(await sign({}), { clockTolerance: -1 })).rejects.toThrow(
      "HAMUR_E2423 verifyJWT clockTolerance must be a non-negative number of seconds",
    )
  })

  test("maxAge against iat", async () => {
    setSystemTime(start)
    expect((await verify(await sign({ iat: now - 60 }), { maxAge: 60 })).iat).toBe(now - 60)
    expect(await codeOf(verify(await sign({ iat: now - 61 }), { maxAge: 60 }))).toBe("expired")
    expect(await codeOf(verify(await sign({}), { maxAge: 60 }))).toBe("claim")
    expect(await codeOf(verify(await sign({ iat: now + 10 }), { maxAge: 60 }))).toBe("claim")
  })

  test("iss, aud, sub, requiredClaims and typ", async () => {
    setSystemTime(start)
    expect(await codeOf(verify(await sign({ iss: "evil" }), { issuer: ["a", "b"] }))).toBe("issuer")
    expect(await codeOf(verify(await sign({}), { issuer: "a" }))).toBe("issuer")
    expect((await verify(await sign({ iss: "b" }), { issuer: ["a", "b"] })).iss).toBe("b")
    const wrongAud = await failure(verify(await sign({ aud: "other-app" }), { audience: "app" }))
    expect([wrongAud.code, wrongAud.message]).toEqual(["audience", "JWT audience: aud names no accepted audience"])
    expect(await codeOf(verify(await sign({}), { audience: "app" }))).toBe("audience")
    expect(await codeOf(verify(await sign({ aud: ["x", "y"] }), { audience: ["app", "z"] }))).toBe("audience")
    for (const aud of ["other-service", ["a"], []]) {
      const unasked = await failure(verify(await sign({ aud })))
      expect([unasked.code, unasked.message]).toEqual([
        "audience",
        "JWT audience: the token has aud and no audience option was given",
      ])
    }
    expect((await verify(await sign({ aud: ["x", "app"] }), { audience: "app" })).aud).toEqual(["x", "app"])
    expect(await codeOf(verify(await sign({ sub: "u2" }), { subject: "u1" }))).toBe("subject")
    expect(await codeOf(verify(await sign({ sub: "u1" }), { requiredClaims: ["sub", "email"] }))).toBe("claim")
    expect(await codeOf(verify(await sign({}), { typ: "at+jwt" }))).toBe("type")
    expect(await codeOf(verify(await sign({}, { alg: "HS256", typ: "JWT" }), { typ: "at+jwt" }))).toBe("type")
    expect(await verify(await sign({}, { alg: "HS256", typ: "application/AT+JWT" }), { typ: "at+jwt" })).toEqual({})
  })
})

describe("key lists", () => {
  const a = { kty: "oct", kid: "a", k: toBase64Url(new Uint8Array(32).fill(1)) } as JsonWebKey
  const b = { kty: "oct", kid: "b", k: toBase64Url(new Uint8Array(32).fill(2)) } as JsonWebKey

  test("the key of the header's kid is picked, and a key of another kid is never tried", async () => {
    expect(
      await verifyJWT(await signJWT({ n: 1 }, b, { alg: "HS256", kid: "b" }), [a, b], { algorithms: ["HS256"] }),
    ).toMatchObject({ n: 1 })
    expect(
      await codeOf(verifyJWT(await signJWT({}, a, { alg: "HS256", kid: "b" }), [a, b], { algorithms: ["HS256"] })),
    ).toBe("signature")
    expect(
      await codeOf(verifyJWT(await signJWT({}, a, { alg: "HS256", kid: "c" }), [a, b], { algorithms: ["HS256"] })),
    ).toBe("key")
  })

  test("without a kid every fitting key is tried; keys without a kid serve a token with one", async () => {
    expect(
      await verifyJWT(await signJWT({ n: 2 }, b, { alg: "HS256" }), [a, b], { algorithms: ["HS256"] }),
    ).toMatchObject({ n: 2 })
    expect(
      await verifyJWT(await signJWT({ n: 3 }, SECRET, { alg: "HS256", kid: "z" }), [a, SECRET], {
        algorithms: ["HS256"],
      }),
    ).toMatchObject({ n: 3 })
    expect(
      await codeOf(
        verifyJWT(await signJWT({}, SECRET, { alg: "HS256" }), [A2_PUBLIC, A3_KEY], { algorithms: ["HS256"] }),
      ),
    ).toBe("key")
  })
})

describe("JWKS", () => {
  const first = crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
    "sign",
    "verify",
  ]) as Promise<CryptoKeyPair>
  const second = crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
    "sign",
    "verify",
  ]) as Promise<CryptoKeyPair>
  const publicJwk = async (pair: Promise<CryptoKeyPair>, kid: string) => ({
    ...(await crypto.subtle.exportKey("jwk", (await pair).publicKey)),
    kid,
    alg: "ES256",
    use: "sig",
  })
  const token = async (pair: Promise<CryptoKeyPair>, kid: string, payload: JWTPayload = {}) =>
    signJWT(payload, (await pair).privateKey, { alg: "ES256", kid })

  type Answer = (request: Request) => Response | Promise<Response>
  const routes = new Map<string, Answer>()
  const hits = new Map<string, number>()
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch(request) {
      const path = new URL(request.url).pathname
      hits.set(path, (hits.get(path) ?? 0) + 1)
      return routes.get(path)?.(request) ?? new Response("not found", { status: 404 })
    },
  })
  afterAll(() => server.stop(true))
  let next = 0
  const route = (answer: Answer) => {
    const path = `/jwks/${next++}`
    routes.set(path, answer)
    return { jwksUri: `http://127.0.0.1:${server.port}${path}`, count: () => hits.get(path) ?? 0, path }
  }

  test("two verifications fetch once; a rotated kid fetches once more; another unknown kid within 60 s does not", async () => {
    const start = new Date("2026-11-04T12:00:00Z")
    setSystemTime(start)
    let keys = [await publicJwk(first, "k1")]
    const jwks = route(() => Response.json({ keys }))
    expect(
      await verifyJWT(await token(first, "k1", { n: 1 }), { jwksUri: jwks.jwksUri }, { algorithms: ["ES256"] }),
    ).toMatchObject({ n: 1 })
    expect(
      await verifyJWT(await token(first, "k1", { n: 2 }), { jwksUri: jwks.jwksUri }, { algorithms: ["ES256"] }),
    ).toMatchObject({ n: 2 })
    expect(jwks.count()).toBe(1)

    keys = [await publicJwk(second, "k2")]
    setSystemTime(new Date(start.getTime() + 61_000))
    expect(
      await verifyJWT(await token(second, "k2", { n: 3 }), { jwksUri: jwks.jwksUri }, { algorithms: ["ES256"] }),
    ).toMatchObject({ n: 3 })
    expect(jwks.count()).toBe(2)

    setSystemTime(new Date(start.getTime() + 61_000 + 59_000))
    const error = await failure(
      verifyJWT(await token(second, crypto.randomUUID()), { jwksUri: jwks.jwksUri }, { algorithms: ["ES256"] }),
    )
    expect([error.code, error.message]).toEqual([
      "key",
      "JWT key: no key of the JWKS has the token's kid and fits ES256",
    ])
    expect(jwks.count()).toBe(2)
  })

  test("random kids within 60 s of a fetch never fetch, also when sent at once", async () => {
    setSystemTime(new Date("2026-11-04T13:00:00Z"))
    const jwks = route(async () => Response.json({ keys: [await publicJwk(first, "k1")] }))
    await verifyJWT(await token(first, "k1"), jwks, { algorithms: ["ES256"] })
    const attempts = await Promise.all(
      Array.from({ length: 20 }, async () =>
        codeOf(verifyJWT(await token(first, crypto.randomUUID()), jwks, { algorithms: ["ES256"] })),
      ),
    )
    expect(new Set(attempts)).toEqual(new Set(["key"]))
    expect(jwks.count()).toBe(1)
    setSystemTime(new Date("2026-11-04T13:01:00Z"))
    const later = await Promise.all(
      Array.from({ length: 5 }, async () =>
        codeOf(verifyJWT(await token(first, crypto.randomUUID()), jwks, { algorithms: ["ES256"] })),
      ),
    )
    expect(new Set(later)).toEqual(new Set(["key"]))
    expect(jwks.count()).toBe(2)
  })

  test("a cold cache fetches once for verifications sent at once, and keeps the set in the cache mount for cacheTtl", async () => {
    const start = new Date("2026-11-04T14:00:00Z")
    setSystemTime(start)
    const jwks = route(async () => Response.json({ keys: [await publicJwk(first, "k1")] }))
    const tokens = await Promise.all(Array.from({ length: 10 }, (_, n) => token(first, "k1", { n })))
    await Promise.all(
      tokens.map((t) => verifyJWT(t, { jwksUri: jwks.jwksUri, cacheTtl: 120 }, { algorithms: ["ES256"] })),
    )
    expect(jwks.count()).toBe(1)
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(jwks.jwksUri)))
    const stored = await useStorage("cache").getItem<{ keys: JWK[] }>(
      `jwks:${Array.from(digest, (x) => x.toString(16).padStart(2, "0")).join("")}`,
    )
    expect(stored?.keys.map((key) => key.kid)).toEqual(["k1"])
    setSystemTime(new Date(start.getTime() + 119_000))
    await verifyJWT(tokens[0]!, { jwksUri: jwks.jwksUri, cacheTtl: 120 }, { algorithms: ["ES256"] })
    expect(jwks.count()).toBe(1)
    setSystemTime(new Date(start.getTime() + 120_000))
    await verifyJWT(tokens[0]!, { jwksUri: jwks.jwksUri, cacheTtl: 120 }, { algorithms: ["ES256"] })
    expect(jwks.count()).toBe(2)
  })

  test("past the TTL a failing JWKS is fetched once per 60 s and its last set keeps verifying for an hour more", async () => {
    const start = new Date("2026-11-04T16:00:00Z")
    setSystemTime(start)
    let up = true
    const jwk = await publicJwk(first, "k1")
    const jwks = route(() => (up ? Response.json({ keys: [jwk] }) : new Response("down", { status: 503 })))
    const source = { jwksUri: jwks.jwksUri, cacheTtl: 60 }
    const valid = await token(first, "k1")
    await verifyJWT(valid, source, { algorithms: ["ES256"] })
    up = false
    setSystemTime(new Date(start.getTime() + 61_000))
    for (let i = 0; i < 20; i++) expect(await verifyJWT(valid, source, { algorithms: ["ES256"] })).toBeObject()
    expect(await codeOf(verifyJWT(await token(first, crypto.randomUUID()), source, { algorithms: ["ES256"] }))).toBe(
      "key",
    )
    expect(jwks.count()).toBe(2)
    setSystemTime(new Date(start.getTime() + 122_000))
    await Promise.all(Array.from({ length: 10 }, () => verifyJWT(valid, source, { algorithms: ["ES256"] })))
    expect(jwks.count()).toBe(3)
    setSystemTime(new Date(start.getTime() + 60_000 + 3_600_000))
    expect(await codeOf(verifyJWT(valid, source, { algorithms: ["ES256"] }))).toBe("key")
    expect(jwks.count()).toBe(4)
    for (let i = 0; i < 10; i++) expect(await codeOf(verifyJWT(valid, source, { algorithms: ["ES256"] }))).toBe("key")
    expect(jwks.count()).toBe(4)
    up = true
    setSystemTime(new Date(start.getTime() + 60_000 + 3_660_000))
    expect(await verifyJWT(valid, source, { algorithms: ["ES256"] })).toBeObject()
    expect(jwks.count()).toBe(5)
  })

  test("a JWKS that fails before any set is known is fetched once per 60 s, not once per token", async () => {
    setSystemTime(new Date("2026-11-04T18:00:00Z"))
    const jwks = route(() => new Response("down", { status: 503 }))
    const messages = new Set<string>()
    for (let i = 0; i < 20; i++)
      messages.add((await failure(verifyJWT(await token(first, "k1"), jwks, { algorithms: ["ES256"] }))).message)
    expect([...messages]).toEqual(["JWT key: the JWKS answered 503"])
    expect(jwks.count()).toBe(1)
  })

  test("the state of at most 32 JWKS URIs is kept, the least recently used dropped", async () => {
    setSystemTime(new Date("2026-11-04T19:00:00Z"))
    const down = route(() => new Response("down", { status: 503 }))
    const t = await token(first, "k1")
    await failure(verifyJWT(t, down, { algorithms: ["ES256"] }))
    const jwk = await publicJwk(first, "k1")
    const others = Array.from({ length: 31 }, () => route(() => Response.json({ keys: [jwk] })))
    for (const other of others) await verifyJWT(t, other, { algorithms: ["ES256"] })
    await failure(verifyJWT(t, down, { algorithms: ["ES256"] }))
    expect(down.count()).toBe(1)
    await verifyJWT(
      t,
      route(() => Response.json({ keys: [jwk] })),
      { algorithms: ["ES256"] },
    )
    await verifyJWT(t, others[0]!, { algorithms: ["ES256"] })
    for (const other of others.slice(1)) await verifyJWT(t, other, { algorithms: ["ES256"] })
    await failure(verifyJWT(t, down, { algorithms: ["ES256"] }))
    expect(down.count()).toBe(2)
  })

  test("symmetric and encryption keys in a JWKS are never used", async () => {
    const k = toBase64Url(new Uint8Array(32).fill(7))
    const jwks = route(() =>
      Response.json({
        keys: [
          { kty: "oct", kid: "s", k },
          { ...A2_PUBLIC, kid: "r", use: "enc" },
        ],
      }),
    )
    const hs = await forge({ alg: "HS256", kid: "s" }, {}, hmacWith(fromBase64Url(k)!))
    expect(await codeOf(verifyJWT(hs, jwks, { algorithms: ["HS256", "ES256"] }))).toBe("key")
    expect(
      await codeOf(
        verifyJWT(await signJWT({}, A2_PRIVATE, { alg: "RS256", kid: "r" }), jwks, { algorithms: ["RS256"] }),
      ),
    ).toBe("key")
  })

  test("a set over 64 KB, a redirect, a 500 or not JSON is a key failure; the redirect is not followed", async () => {
    setSystemTime(new Date("2026-11-04T15:00:00Z"))
    const big = route(async () => Response.json({ keys: [await publicJwk(first, "k1")], pad: "x".repeat(64 * 1024) }))
    const streamed = route(
      () =>
        new Response(
          new ReadableStream({
            start(controller) {
              for (let i = 0; i < 80; i++) controller.enqueue(encoder.encode("x".repeat(1024)))
              controller.close()
            },
          }),
        ),
    )
    const target = route(async () => Response.json({ keys: [await publicJwk(first, "k1")] }))
    const redirect = route(() => Response.redirect(target.jwksUri, 302))
    const broken = route(() => new Response("{}", { status: 500 }))
    const text = route(() => new Response("<html>"))
    const expectations: Array<[{ jwksUri: string }, string]> = [
      [big, "JWT key: the JWKS is over 64 KB"],
      [streamed, "JWT key: the JWKS is over 64 KB"],
      [redirect, "JWT key: the JWKS answered 302"],
      [broken, "JWT key: the JWKS answered 500"],
      [text, "JWT key: the JWKS is not JSON"],
    ]
    for (const [jwks, message] of expectations) {
      const error = await failure(
        verifyJWT(await token(first, "k1"), { jwksUri: jwks.jwksUri }, { algorithms: ["ES256"] }),
      )
      expect(error.message).toBe(message)
    }
    expect(target.count()).toBe(0)
  })

  test("a JWKS that does not answer in 5 s fails with key", async () => {
    const slow = route(() => new Promise<Response>(() => {}))
    const error = await failure(
      verifyJWT(await token(first, "k1"), { jwksUri: slow.jwksUri }, { algorithms: ["ES256"] }),
    )
    expect(error.code).toBe("key")
    expect(error.message).toStartWith("JWT key: the JWKS could not be fetched:")
  }, 10_000)

  test("jwksUri must be https, or http on a loopback host", async () => {
    const t = await token(first, "k1")
    for (const jwksUri of [
      "http://example.com/jwks",
      "ftp://example.com/jwks",
      "file:///etc/passwd",
      "not a url",
      "http://127.0.0.2/jwks",
    ]) {
      await expect(verifyJWT(t, { jwksUri }, { algorithms: ["ES256"] })).rejects.toThrow(
        "HAMUR_E2409 jwksUri must be an https URL",
      )
    }
    await expect(
      verifyJWT(t, { jwksUri: "https://example.com/jwks", cacheTtl: 0 }, { algorithms: ["ES256"] }),
    ).rejects.toThrow("HAMUR_E2410 cacheTtl must be a positive number of seconds")
  })
})

describe("requireJWT", () => {
  const options = { key: SECRET, algorithms: ["HS256"] as JWTAlgorithm[], audience: "app" }

  test("a bearer token or the named cookie gives the payload", async () => {
    const t = await signJWT({ sub: "u1" }, SECRET, { alg: "HS256", audience: "app" })
    expect(
      (
        await requireJWT(
          createEvent(new Request("http://localhost/", { headers: { authorization: `bearer ${t}` } })),
          options,
        )
      ).sub,
    ).toBe("u1")
    expect(
      (
        await requireJWT(createEvent(new Request("http://localhost/", { headers: { cookie: `token=${t}` } })), {
          ...options,
          cookie: "token",
        })
      ).sub,
    ).toBe("u1")
  })

  test("no token answers 401 Bearer, a failing one 401 Bearer error=invalid_token, and the code is not sent", async () => {
    const wrong = await signJWT({ sub: "u1" }, SECRET, { alg: "HS256", audience: "other" })
    const debug: string[] = []
    const handler = createAppHandler({
      routes: [],
      adapter: { render: async () => ({ body: "" }) } as never,
      rootId: "r",
      writeLine: (_level, line) => debug.push(line),
      serverRoutes: rawRoutes([
        {
          name: "me",
          path: "/me",
          handler: async () => ({ default: (event: never) => requireJWT(event, { ...options, cookie: "token" }) }),
        },
      ]),
    })
    const ask = (headers: Record<string, string>) =>
      handler.fetch(new Request("http://localhost/me", { headers: { accept: "application/json", ...headers } }))
    const none = await ask({})
    expect([none.status, none.headers.get("www-authenticate")]).toEqual([401, "Bearer"])
    const failing: Array<Record<string, string>> = [
      { authorization: `Bearer ${wrong}` },
      { authorization: "Bearer" },
      { cookie: `token=${wrong}` },
    ]
    for (const headers of failing) {
      const refused = await ask(headers)
      expect([refused.status, refused.headers.get("www-authenticate")]).toEqual([401, 'Bearer error="invalid_token"'])
      const body = await refused.text()
      expect(body).toContain("Unauthorized")
      expect(body).not.toContain("audience")
    }
    const t = await signJWT({ sub: "u1" }, SECRET, { alg: "HS256", audience: "app" })
    const ok = await ask({ authorization: `Bearer ${t}` })
    expect(ok.status).toBe(200)
    expect((await ok.json()).sub).toBe("u1")
  })
})

describe("coded errors of a key and of the options", () => {
  const coded = (code: string) => expect.objectContaining({ code })
  const hmacKey = (usage: KeyUsage) =>
    crypto.subtle.importKey("raw", encoder.encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, [usage])

  test("a JWK without the member its type needs is refused", async () => {
    await expect(signJWT({}, { kty: "oct" }, { alg: "HS256" })).rejects.toThrow(
      "HAMUR_E2412 JWT key: an oct JWK needs k in base64url",
    )
    await expect(signJWT({}, { kty: "RSA", e: "AQAB", d: "AQAB" }, { alg: "RS256" })).rejects.toThrow(
      "HAMUR_E2412 JWT key: an RSA JWK needs n in base64url",
    )
  })

  test("a CryptoKey without the usage of the call is refused", async () => {
    await expect(signJWT({}, await hmacKey("verify"), { alg: "HS256" })).rejects.toThrow(
      'HAMUR_E2413 JWT key: a signJWT key needs the "sign" usage',
    )
    const token = await signJWT({}, SECRET, { alg: "HS256" })
    const error = await failure(verifyJWT(token, await hmacKey("sign"), { algorithms: ["HS256"] }))
    expect([error.code, error.message]).toEqual(["key", 'JWT key: a verifyJWT key needs the "verify" usage'])
  })

  test("a key that is no CryptoKey, JWK, string or bytes is refused", async () => {
    await expect(signJWT({}, 5 as never, { alg: "HS256" })).rejects.toThrow(coded("HAMUR_E2415"))
  })

  test("signJWT needs the private part of an RSA JWK", async () => {
    await expect(signJWT({}, A2_PUBLIC, { alg: "RS256" })).rejects.toThrow(
      "HAMUR_E2416 signJWT needs a private key: the JWK has no d",
    )
  })

  test("a JWK the runtime cannot import is coded for signJWT and a key failure for verifyJWT", async () => {
    const broken: JsonWebKey = { kty: "EC", crv: "P-256", x: "AA", y: "AA", d: "AA" }
    await expect(signJWT({}, broken, { alg: "ES256" })).rejects.toThrow(coded("HAMUR_E2417"))
    await expect(signJWT({}, broken, { alg: "ES256" })).rejects.toThrow("the EC JWK could not be imported for ES256")
    const token = await forge({ alg: "ES256" }, { sub: "x" }, async () => new Uint8Array(64))
    const error = await failure(verifyJWT(token, broken, { algorithms: ["ES256"] }))
    expect(error.code).toBe("key")
    expect(error.message).toContain("the EC JWK could not be imported for ES256")
  })

  test("expiresIn and notBefore are finite numbers", async () => {
    await expect(signJWT({}, SECRET, { alg: "HS256", expiresIn: Infinity })).rejects.toThrow(
      "HAMUR_E2418 signJWT expiresIn must be a finite number of seconds",
    )
    await expect(signJWT({}, SECRET, { alg: "HS256", notBefore: "1" as never })).rejects.toThrow(
      "HAMUR_E2418 signJWT notBefore must be a finite number of seconds",
    )
  })

  test("signJWT takes a payload object", async () => {
    await expect(signJWT("x" as never, SECRET, { alg: "HS256" })).rejects.toThrow(
      "HAMUR_E2419 signJWT needs a payload object",
    )
  })

  test("a key of another type than the algorithm is refused", async () => {
    await expect(signJWT({}, A1_KEY, { alg: "RS256" })).rejects.toThrow(
      "HAMUR_E2421 signJWT: the key does not fit RS256",
    )
  })
})
