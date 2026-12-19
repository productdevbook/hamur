import { afterEach, beforeEach, describe, expect, mock, setSystemTime, test } from "bun:test"
import { mountStorage, unmountStorage } from "hamur/server"
import { DiagnosticError, diagnostic } from "hamur/server/internal"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { event, mockAuthTemplates } from "../../test/oauth.ts"
import { importsAuthName } from "../build/single-use.ts"

mockAuthTemplates()
mock.module("#hamur/auth/single-use", () => ({ singleUse: { preset: "bun" } }))
const { createRecoveryCodes, createTotp, matchRecoveryCode, verifyTotp } = await import("./totp.ts")

// RFC 6238 appendix B: the SHA-1 seed "12345678901234567890" in base32
const SEED = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
const RECOVERY = /^[0-9a-hjkmnp-tv-z]{10}$/

const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => undefined,
    (error: unknown) => error,
  )
const typeError = (error: unknown) =>
  [error instanceof DiagnosticError ? error.code : String(error), (error as DiagnosticError).text] as const
const at = (seconds: number) => setSystemTime(new Date(seconds * 1000))

describe("the session mount is checked at the first call", () => {
  test("no session mount throws the no-mount message", async () => {
    await unmountStorage("session")
    const error = await failure(verifyTotp(event("/2fa"), SEED, "000000"))
    expect((error as Error).message).toBe(
      diagnostic(
        {
          code: "HAMUR_E5122",
          message:
            "@hamur/auth: verifyTotp needs the session storage mount for single-use TOTP codes; set storage.session",
        },
        {},
      ),
    )
  })

  test("a driver without an atomic increment throws the refusal", async () => {
    mountStorage("session", { ...memoryDriver() })
    const error = await failure(verifyTotp(event("/2fa"), SEED, "000000"))
    expect((error as Error).message).toBe(
      diagnostic(
        {
          code: "HAMUR_E5103",
          message:
            '@hamur/auth: verifyTotp needs an atomic increment for single-use TOTP codes; the "session" mount uses custom on the bun preset; set storage.session to dbStorage({{}}) of @hamur/db/storage, or to redis, planetscale or sqlite of hamur/storage',
        },
        {},
      ),
    )
  })
})

describe("verifyTotp", () => {
  beforeEach(async () => {
    await unmountStorage("session")
    mountStorage("session", memoryDriver())
  })
  afterEach(() => {
    setSystemTime()
  })

  test("the RFC 6238 appendix B SHA-1 vectors, as six digits", async () => {
    const vectors: [number, string][] = [
      [59, "94287082"],
      [1111111109, "07081804"],
      [1111111111, "14050471"],
      [1234567890, "89005924"],
      [2000000000, "69279037"],
      [20000000000, "65353130"],
    ]
    for (const [time, code] of vectors) {
      at(time)
      expect(await verifyTotp(event("/2fa"), SEED, code.slice(-6), { window: 0 })).toBe(true)
    }
  })

  test("a code is accepted once, whatever the spelling of the secret", async () => {
    at(1111111109)
    expect(await verifyTotp(event("/2fa"), SEED, "081804")).toBe(true)
    expect(await verifyTotp(event("/2fa"), SEED, "081804")).toBe(false)
    expect(await verifyTotp(event("/2fa"), `${SEED.toLowerCase()}====`, "081804")).toBe(false)
  })

  test("two racing calls with one code give one true", async () => {
    at(1234567890)
    const results = await Promise.all([
      verifyTotp(event("/2fa"), SEED, "005924"),
      verifyTotp(event("/2fa"), SEED, "005924"),
    ])
    expect(results.sort()).toEqual([false, true])
  })

  test("window accepts the steps around the current one on a fake clock, and a used step stays used", async () => {
    const code = "081804"
    at(1111111109 + 60)
    expect(await verifyTotp(event("/2fa"), SEED, code)).toBe(false)
    at(1111111109 + 30)
    expect(await verifyTotp(event("/2fa"), SEED, code, { window: 0 })).toBe(false)
    expect(await verifyTotp(event("/2fa"), SEED, code)).toBe(true)
    at(1111111109 - 30)
    expect(await verifyTotp(event("/2fa"), SEED, code)).toBe(false)
  })

  test("a window of 2 reaches two steps back", async () => {
    at(1111111109 + 60)
    expect(await verifyTotp(event("/2fa"), SEED, "081804", { window: 2 })).toBe(true)
  })

  test("a code that is not six digits is false; a bad secret or window is HAMUR_E5110", async () => {
    at(1111111109)
    for (const code of ["", "81804", "0818040", "08180a", " 081804", 81804 as unknown as string])
      expect(await verifyTotp(event("/2fa"), SEED, code)).toBe(false)
    expect(typeError(await failure(verifyTotp(event("/2fa"), "not base32!", "081804")))).toEqual([
      "HAMUR_E5130",
      "verifyTotp secret must be base32, as createTotp returns it",
    ])
    expect(typeError(await failure(verifyTotp(event("/2fa"), "", "081804")))[0]).toBe("HAMUR_E5130")
    expect(typeError(await failure(verifyTotp(event("/2fa"), SEED, "081804", { window: 11 })))).toEqual([
      "HAMUR_E5110",
      "verifyTotp window must be an integer from 0 to 10 (got 11)",
    ])
    expect(typeError(await failure(verifyTotp(event("/2fa"), SEED, "081804", { window: 0.5 })))[0]).toBe("HAMUR_E5110")
    expect(await verifyTotp(event("/2fa"), SEED, "081804")).toBe(true)
  })
})

describe("createTotp", () => {
  test("a base32 secret of 20 bytes and the otpauth URI", () => {
    const { secret, uri } = createTotp({ label: "ada@example.com", issuer: "Acme Inc" })
    expect(secret).toMatch(/^[A-Z2-7]{32}$/)
    expect(uri).toBe(
      `otpauth://totp/Acme%20Inc:ada%40example.com?secret=${secret}&issuer=Acme%20Inc&algorithm=SHA1&digits=6&period=30`,
    )
    expect(createTotp({ label: "ada@example.com", issuer: "Acme Inc" }).secret).not.toBe(secret)
  })

  test("a bad label or issuer is HAMUR_E5110", () => {
    expect(typeError(failureSync(() => createTotp({ label: "" })))).toEqual([
      "HAMUR_E5110",
      'createTotp label must be a non-empty string (got "")',
    ])
    expect(typeError(failureSync(() => createTotp({ label: "ada", issuer: "" })))).toEqual([
      "HAMUR_E5110",
      'createTotp issuer must be a non-empty string (got "")',
    ])
  })
})

describe("recovery codes", () => {
  test("a recovery code is matched once by index; spelling does not matter", async () => {
    const { codes, hashes } = await createRecoveryCodes(3)
    expect(codes).toHaveLength(3)
    for (const code of codes) expect(code).toMatch(RECOVERY)
    expect(new Set(codes).size).toBe(3)
    for (const hash of hashes) expect(hash.startsWith("$pbkdf2-sha256$")).toBe(true)
    expect(await matchRecoveryCode(codes[1]!, hashes)).toBe(1)
    const left = hashes.toSpliced(1, 1)
    expect(await matchRecoveryCode(codes[1]!, left)).toBe(-1)
    const spelled = `${codes[2]!.slice(0, 5)}-${codes[2]!.slice(5)}`.toUpperCase()
    expect(await matchRecoveryCode(spelled, left)).toBe(1)
    expect(await matchRecoveryCode("0000000000", left)).toBe(-1)
    expect(await matchRecoveryCode("short", left)).toBe(-1)
  }, 60_000)

  test("ten codes of ten characters by default; a bad count is HAMUR_E5110", async () => {
    const { codes, hashes } = await createRecoveryCodes()
    expect(codes).toHaveLength(10)
    expect(hashes).toHaveLength(10)
    for (const code of codes) expect(code).toMatch(RECOVERY)
    expect(typeError(await failure(createRecoveryCodes(0)))).toEqual([
      "HAMUR_E5110",
      "createRecoveryCodes count must be an integer from 1 to 100 (got 0)",
    ])
  }, 60_000)
})

test("the build reads a value import of verifyTotp from @hamur/auth/server", () => {
  expect(importsAuthName("verifyTotp", `import { verifyTotp } from "@hamur/auth/server";`)).toBe(true)
  expect(importsAuthName("verifyTotp", `import * as auth from "@hamur/auth/server";\nauth.verifyTotp(e, s, c);`)).toBe(
    true,
  )
  expect(importsAuthName("verifyTotp", `import { createTotp } from "@hamur/auth/server";`)).toBe(false)
  expect(importsAuthName("verifyTotp", `import type { verifyTotp } from "@hamur/auth/server";`)).toBe(false)
  expect(importsAuthName("consumeAuthToken", `import { verifyTotp } from "@hamur/auth/server";`)).toBe(false)
})

function failureSync(run: () => unknown): unknown {
  try {
    run()
  } catch (error) {
    return error
  }
  return undefined
}
