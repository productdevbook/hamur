import { beforeAll, describe, expect, mock, test } from "bun:test"
import { createError, mountStorage, unmountStorage, type HamurError, type HamurEvent } from "hamur/server"
import { diagnostic, fromBase64Url, sealFor, toBase64Url } from "hamur/server/internal"
import { createEvent } from "../../../../hamur/src/server/event.ts"
import { memoryDriver } from "../../../../hamur/src/server/storage/drivers/memory.ts"
import { mockAuthTemplates, run, type Body } from "../../../test/oauth.ts"
import {
  authenticate,
  createAuthenticator,
  encodeCBOR,
  FLAGS,
  register,
  type AuthenticationResponse,
  type RegistrationResponse,
  type TestAuthenticator,
} from "../../../test/webauthn.ts"
import { decodeCBOR } from "./cbor.ts"

const config: Record<string, unknown> = { rpID: "app.test", used: true, listedHosts: false }
mockAuthTemplates()
mock.module("#hamur/auth/webauthn", () => ({ webauthn: config }))
mock.module("#hamur/auth/single-use", () => ({ singleUse: { preset: "bun" } }))
const { expectedOrigins, webAuthnAuthenticate, webAuthnRegister } = await import("./handler.ts")

const ROUTE = "/auth/passkey"
const COOKIE = "__Host-hamur-webauthn-5b4e7758ae274a7b"
const RP = { rpID: "app.test", origin: "https://app.test" }
const NAMES = ["es256", "eddsa", "ed25519", "rs256"]

interface RegisterFixture {
  rpID: string
  origin: string
  challenge: string
  user: { userName: string; userHandle: string }
  response: RegistrationResponse
  credential: Record<string, unknown>
}

interface AuthenticateFixture {
  rpID: string
  origin: string
  challenge: string
  credential: { id: string; counter: number; userHandle: string } & Record<string, unknown>
  counter: number
  response: AuthenticationResponse
}

const fixture = <T>(name: string): Promise<T> =>
  Bun.file(new URL(`../../../test/fixtures/webauthn/${name}.json`, import.meta.url)).json() as Promise<T>

function post(body: unknown, init: { cookie?: string; host?: string; allowedHosts?: string[] } = {}): HamurEvent {
  const request = new Request(`https://${init.host ?? "app.test"}${ROUTE}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(init.cookie ? { cookie: init.cookie } : {}) },
    body: JSON.stringify(body),
  })
  return createEvent(request, {
    runtimeConfig: { public: {} },
    ...(init.allowedHosts ? { allowedHosts: init.allowedHosts } : {}),
  })
}

const cookieLine = (at: HamurEvent) => at.response.headers.getSetCookie().find((line) => line.startsWith(`${COOKIE}=`))
const reason = (value: unknown) => [(value as HamurError).status, (value as Error).message]
const failed = (check: string) => [400, `WebAuthn verification failed: ${check}`]

async function optionsStep(handler: Body, body: Record<string, unknown> = {}, init: Parameters<typeof post>[1] = {}) {
  const at = post({ step: "options", ...body }, init)
  const value = await run(handler, at)
  if (value instanceof Error) throw value
  return { value: value as Record<string, unknown> & { challenge: string }, cookie: cookieLine(at)!.split(";")[0]! }
}

const verifyStep = (
  handler: Body,
  response: unknown,
  cookie: string | undefined,
  init: Parameters<typeof post>[1] = {},
) => run(handler, post({ step: "verify", response }, { ...init, ...(cookie ? { cookie } : {}) }))

const sealed = async (value: Record<string, unknown>) =>
  `${COOKIE}=${await sealFor({ route: ROUTE, id: crypto.randomUUID(), ...value }, { purpose: "hamur-webauthn", ttl: 300 })}`

const registerHandler = (extra: Partial<Parameters<typeof webAuthnRegister>[0]> = {}) =>
  webAuthnRegister({ onSuccess: (_event, result) => result, ...extra }) as Body

function authenticateHandler(
  credentials: Array<Record<string, unknown>>,
  extra: Partial<Parameters<typeof webAuthnAuthenticate>[0]> = {},
): Body {
  return webAuthnAuthenticate({
    getCredential: async (_event, id) => credentials.find((credential) => credential.id === id) as never,
    onSuccess: (_event, { credential, counter }) => ({ id: credential.id, counter }),
    ...extra,
  }) as Body
}

function editAttestation(
  response: RegistrationResponse,
  edit: (attestation: Map<unknown, unknown>) => void,
): RegistrationResponse {
  const attestation = decodeCBOR(fromBase64Url(response.response.attestationObject)!) as Map<unknown, unknown>
  edit(attestation)
  return {
    ...response,
    response: { ...response.response, attestationObject: toBase64Url(encodeCBOR(attestation as never)) },
  }
}

describe("the session mount is checked at the first call", () => {
  test("no session mount throws the no-mount message", async () => {
    await unmountStorage("session")
    const error = await run(registerHandler(), post({ step: "options", user: { userName: "ada" } }))
    expect((error as Error).message).toBe(
      diagnostic(
        {
          code: "HAMUR_E5122",
          message:
            "@hamur/auth: webAuthnRegister needs the session storage mount for single-use challenges; set storage.session",
        },
        {},
      ),
    )
  })

  test("a driver without an atomic increment throws the refusal", async () => {
    mountStorage("session", { ...memoryDriver() })
    const error = await run(authenticateHandler([]), post({ step: "options" }))
    expect((error as Error).message).toBe(
      diagnostic(
        {
          code: "HAMUR_E5103",
          message:
            '@hamur/auth: webAuthnAuthenticate needs an atomic increment for single-use challenges; the "session" mount uses custom on the bun preset; set storage.session to dbStorage({{}}) of @hamur/db/storage, or to redis, planetscale or sqlite of hamur/storage',
        },
        {},
      ),
    )
  })
})

describe("webAuthnRegister and webAuthnAuthenticate", () => {
  beforeAll(() => {
    mountStorage("session", memoryDriver())
  })

  test("a handler defined without what it needs, or with a wrong option, throws a coded error", () => {
    const onSuccess = () => undefined
    expect(() => webAuthnRegister({} as never)).toThrow(
      diagnostic({ code: "HAMUR_E5111", message: "webAuthnRegister needs onSuccess" }, {}),
    )
    expect(() => webAuthnAuthenticate({ onSuccess } as never)).toThrow(
      diagnostic({ code: "HAMUR_E5111", message: "webAuthnAuthenticate needs getCredential" }, {}),
    )
    expect(() => webAuthnRegister({ onSuccess, excludeCredentials: async () => [] })).toThrow(
      diagnostic(
        {
          code: "HAMUR_E5111",
          message:
            "webAuthnRegister excludeCredentials needs validateUser: an account's credentials are listed only for a userName validateUser accepted",
        },
        {},
      ),
    )
    expect(() => webAuthnRegister({ onSuccess, userVerification: "x" as never })).toThrow(
      diagnostic(
        {
          code: "HAMUR_E5110",
          message: 'webAuthnRegister userVerification must be "required", "preferred" or "discouraged" (got "x")',
        },
        {},
      ),
    )
  })

  test("a callback that returns the wrong shape throws a coded error", async () => {
    const handler = registerHandler({ validateUser: () => undefined, excludeCredentials: () => "x" as never })
    await expect(optionsStep(handler, { user: { userName: "ada" } })).rejects.toThrow(
      diagnostic(
        {
          code: "HAMUR_E5112",
          message: "webAuthnRegister excludeCredentials must return an array of {{ id, transports? }}",
        },
        {},
      ),
    )
    const handle = registerHandler({ validateUser: () => undefined, getUserHandle: async () => "!" })
    await expect(optionsStep(handle, { user: { userName: "ada" } })).rejects.toThrow(
      diagnostic(
        {
          code: "HAMUR_E5135",
          message: "webAuthnRegister getUserHandle must return a base64url user handle of 1 to 64 bytes, or undefined",
        },
        {},
      ),
    )
  })

  test("the options step on /auth/passkey sets the __Host- flow cookie: Max-Age=300, Path=/, HttpOnly, Secure, Strict, no Domain", async () => {
    const at = post({ step: "options", user: { userName: "ada" } })
    const options = (await run(registerHandler(), at)) as Record<string, unknown>
    const lines = at.response.headers.getSetCookie().filter((line) => line.includes("hamur-webauthn"))
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatch(
      /^__Host-hamur-webauthn-5b4e7758ae274a7b=[^;]+; Max-Age=300; Path=\/; HttpOnly; Secure; SameSite=Strict$/,
    )
    expect(lines[0]).not.toContain(options.challenge as string)
    expect(at.response.headers.get("cache-control")).toBe("no-store")
    expect(options).toMatchObject({
      rp: { id: "app.test", name: "app.test" },
      user: { name: "ada", displayName: "ada" },
      pubKeyCredParams: [-8, -19, -7, -257].map((alg) => ({ type: "public-key", alg })),
      timeout: 60000,
      excludeCredentials: [],
      authenticatorSelection: { residentKey: "preferred", userVerification: "preferred" },
      attestation: "none",
    })
    expect(fromBase64Url(options.challenge as string)).toHaveLength(32)
    expect(fromBase64Url((options.user as { id: string }).id)).toHaveLength(32)
  })

  for (const name of NAMES) {
    test(`the ${name} fixtures verify: registration gives the credential, authentication the new counter`, async () => {
      const registration = await fixture<RegisterFixture>(`register-${name}`)
      const cookie = await sealed({ kind: "register", challenge: registration.challenge, ...registration.user })
      expect(await verifyStep(registerHandler(), registration.response, cookie)).toEqual({
        credential: registration.credential,
        user: registration.user,
      })

      const login = await fixture<AuthenticateFixture>(`authenticate-${name}`)
      const answer = await verifyStep(
        authenticateHandler([login.credential]),
        login.response,
        await sealed({ kind: "authenticate", challenge: login.challenge }),
      )
      expect(answer).toEqual({ id: login.credential.id, counter: login.counter })
    })
  }

  test("a changed challenge fails challenge, a changed origin origin, a changed rpIdHash rpIdHash", async () => {
    const registration = await fixture<RegisterFixture>("register-es256")
    const login = await fixture<AuthenticateFixture>("authenticate-es256")
    const other = toBase64Url(crypto.getRandomValues(new Uint8Array(32)))
    const registerCookie = () => sealed({ kind: "register", challenge: registration.challenge, ...registration.user })
    const loginCookie = () => sealed({ kind: "authenticate", challenge: login.challenge })

    expect(
      reason(
        await verifyStep(
          registerHandler(),
          registration.response,
          await sealed({ kind: "register", challenge: other, ...registration.user }),
        ),
      ),
    ).toEqual(failed("challenge"))
    expect(
      reason(
        await verifyStep(
          authenticateHandler([login.credential]),
          login.response,
          await sealed({ kind: "authenticate", challenge: other }),
        ),
      ),
    ).toEqual(failed("challenge"))

    config.origins = ["https://www.app.test"]
    try {
      expect(reason(await verifyStep(registerHandler(), registration.response, await registerCookie()))).toEqual(
        failed("origin"),
      )
      expect(
        reason(await verifyStep(authenticateHandler([login.credential]), login.response, await loginCookie())),
      ).toEqual(failed("origin"))
    } finally {
      delete config.origins
    }

    const flipped = editAttestation(registration.response, (attestation) => {
      const authData = (attestation.get("authData") as Uint8Array).slice()
      authData[0]! ^= 1
      attestation.set("authData", authData)
    })
    expect(reason(await verifyStep(registerHandler(), flipped, await registerCookie()))).toEqual(failed("rpIdHash"))
    const authData = fromBase64Url(login.response.response.authenticatorData)!
    authData[0]! ^= 1
    const tampered = {
      ...login.response,
      response: { ...login.response.response, authenticatorData: toBase64Url(authData) },
    }
    expect(reason(await verifyStep(authenticateHandler([login.credential]), tampered, await loginCookie()))).toEqual(
      failed("rpIdHash"),
    )
  })

  test("a sign counter that goes back, or stays, fails signCount; 0 after 0 passes", async () => {
    const login = await fixture<AuthenticateFixture>("authenticate-es256")
    for (const counter of [login.counter, login.counter + 10]) {
      const stored = { ...login.credential, counter }
      expect(
        reason(
          await verifyStep(
            authenticateHandler([stored]),
            login.response,
            await sealed({ kind: "authenticate", challenge: login.challenge }),
          ),
        ),
      ).toEqual(failed("signCount"))
    }
    const zero = await fixture<AuthenticateFixture>("authenticate-eddsa")
    expect([zero.credential.counter, zero.counter]).toEqual([0, 0])
    expect(
      await verifyStep(
        authenticateHandler([zero.credential]),
        zero.response,
        await sealed({ kind: "authenticate", challenge: zero.challenge }),
      ),
    ).toEqual({ id: zero.credential.id, counter: 0 })
  })

  test("a replayed verify fails challenge: the captured cookie and response are single use", async () => {
    const handler = registerHandler()
    const authenticator = await createAuthenticator(-7)
    const { value, cookie } = await optionsStep(handler, { user: { userName: "ada" } })
    const response = await register(authenticator, { ...RP, challenge: value.challenge })
    expect(await verifyStep(handler, response, cookie)).toMatchObject({ user: { userName: "ada" } })
    expect(reason(await verifyStep(handler, response, cookie))).toEqual(failed("challenge"))

    const login = authenticateHandler([
      {
        id: response.id,
        userHandle: (value.user as { id: string }).id,
        publicKey: authenticator.jwk,
        algorithm: -7,
        counter: 0,
        backupEligible: false,
      },
    ])
    const started = await optionsStep(login)
    const assertion = await authenticate(authenticator, {
      ...RP,
      challenge: started.value.challenge,
      userHandle: (value.user as { id: string }).id,
    })
    expect(await verifyStep(login, assertion, started.cookie)).toEqual({ id: response.id, counter: 0 })
    expect(reason(await verifyStep(login, assertion, started.cookie))).toEqual(failed("challenge"))
  })

  test("a verify carrying the seal only as hamur-webauthn-<h> or hamur-webauthn fails challenge", async () => {
    const handler = registerHandler()
    const authenticator = await createAuthenticator(-8)
    for (const name of ["hamur-webauthn-5b4e7758ae274a7b", "hamur-webauthn"]) {
      const { value, cookie } = await optionsStep(handler, { user: { userName: "ada" } })
      const seal = cookie.slice(cookie.indexOf("=") + 1)
      const response = await register(authenticator, { ...RP, challenge: value.challenge })
      expect(reason(await verifyStep(handler, response, `${name}=${seal}`))).toEqual(failed("challenge"))
    }
  })

  test("an anonymous options request for an existing userName fails in validateUser, and getUserHandle is not called", async () => {
    const getUserHandle = mock(async () => "aGFuZGxl")
    const handler = registerHandler({
      validateUser: (user) => {
        if (user.userName === "ada") throw createError({ status: 401, message: "Sign in as ada to add a passkey" })
      },
      getUserHandle,
    })
    const error = await run(handler, post({ step: "options", user: { userName: "ada" } }))
    expect(reason(error)).toEqual([401, "Sign in as ada to add a passkey"])
    expect(getUserHandle).not.toHaveBeenCalled()
  })

  test("two registrations of one account with getUserHandle share the handle that onSuccess gets from the seal", async () => {
    const handles = new Map<string, string>()
    const handler = webAuthnRegister({
      validateUser: () => undefined,
      getUserHandle: async (_event, userName) => handles.get(userName),
      onSuccess: (_event, { user }) => {
        handles.set(user.userName, user.userHandle)
        return user
      },
    }) as Body
    const seen: string[] = []
    for (const algorithm of [-7, -257] as const) {
      const { value, cookie } = await optionsStep(handler, { user: { userName: "grace", displayName: "Grace" } })
      const answer = (await verifyStep(
        handler,
        await register(await createAuthenticator(algorithm), { ...RP, challenge: value.challenge }),
        cookie,
      )) as { userHandle: string; displayName: string }
      expect([(value.user as { id: string }).id, answer.displayName]).toEqual([answer.userHandle, "Grace"])
      seen.push(answer.userHandle)
    }
    expect(seen[0]).toBe(seen[1]!)
  })

  test("getUserHandle without validateUser is refused when the handler is made", () => {
    expect(() => webAuthnRegister({ getUserHandle: async () => undefined, onSuccess: () => undefined })).toThrow(
      diagnostic(
        {
          code: "HAMUR_E5111",
          message:
            "webAuthnRegister getUserHandle needs validateUser: a user handle is looked up only for a userName validateUser accepted",
        },
        {},
      ),
    )
  })

  test("excludeCredentials without validateUser is refused when the handler is made", () => {
    expect(() => webAuthnRegister({ excludeCredentials: async () => [], onSuccess: () => undefined })).toThrow(
      diagnostic(
        {
          code: "HAMUR_E5111",
          message:
            "webAuthnRegister excludeCredentials needs validateUser: an account's credentials are listed only for a userName validateUser accepted",
        },
        {},
      ),
    )
  })

  test("with rpID, hamur dev also takes the request's own origin on rpID or below it; a built server takes https://<rpID> only", () => {
    const at = (url: string) => new URL(url)
    expect(expectedOrigins("localhost", undefined, at("http://localhost:3000/auth/passkey"), true)).toEqual([
      "https://localhost",
      "http://localhost:3000",
    ])
    expect(expectedOrigins("app.test", undefined, at("http://dev.app.test:3000/"), true)).toEqual([
      "https://app.test",
      "http://dev.app.test:3000",
    ])
    expect(expectedOrigins("app.test", undefined, at("http://other.test:3000/"), true)).toEqual(["https://app.test"])
    expect(expectedOrigins("app.test", undefined, at("http://notapp.test/"), true)).toEqual(["https://app.test"])
    expect(expectedOrigins("localhost", undefined, at("http://localhost:3000/"), false)).toEqual(["https://localhost"])
    expect(expectedOrigins("app.test", ["https://www.app.test"], at("https://app.test/"), false)).toEqual([
      "https://www.app.test",
    ])
  })

  test("only known transports are kept, each once, where the credential is stored and in the descriptors sent", async () => {
    const handler = registerHandler()
    const { value, cookie } = await optionsStep(handler, { user: { userName: "ada" } })
    const response = await register(await createAuthenticator(-7), { ...RP, challenge: value.challenge })
    response.response.transports = ["usb", "usb", "bogus", "internal", "x".repeat(1000), "hybrid"]
    const answer = (await verifyStep(handler, response, cookie)) as { credential: { transports: string[] } }
    expect(answer.credential.transports).toEqual(["usb", "hybrid", "internal"])

    const id = toBase64Url(crypto.getRandomValues(new Uint8Array(16)))
    const login = authenticateHandler([], {
      allowCredentials: async () => [{ id, transports: ["nfc", "nfc", "carrier-pigeon"] }],
    })
    expect((await optionsStep(login, { user: { userName: "ada" } })).value.allowCredentials).toEqual([
      { type: "public-key", id, transports: ["nfc"] },
    ])
  })

  test("Host: evil.example with allowedHosts [app.example] and no rpID answers 400 naming origin, not options for evil.example", async () => {
    delete config.rpID
    try {
      const evil = post(
        { step: "options", user: { userName: "ada" } },
        { host: "evil.example", allowedHosts: ["app.example"] },
      )
      expect(reason(await run(registerHandler(), evil))).toEqual(failed("origin"))
      expect(cookieLine(evil)).toBeUndefined()
      const listed = await optionsStep(
        registerHandler(),
        { user: { userName: "ada" } },
        { host: "app.example", allowedHosts: ["app.example"] },
      )
      expect(listed.value.rp).toEqual({ id: "app.example", name: "app.example" })
      expect(
        reason(
          await run(registerHandler(), post({ step: "options", user: { userName: "ada" } }, { host: "app.example" })),
        ),
      ).toEqual(failed("origin"))
    } finally {
      config.rpID = "app.test"
    }
  })

  test("with rpID set, a response from the request's own other origin fails origin", async () => {
    const handler = registerHandler()
    const { value, cookie } = await optionsStep(handler, { user: { userName: "ada" } }, { host: "other.test" })
    expect(value.rp).toEqual({ id: "app.test", name: "app.test" })
    const response = await register(await createAuthenticator(-7), {
      rpID: "app.test",
      origin: "https://other.test",
      challenge: value.challenge,
    })
    expect(reason(await verifyStep(handler, response, cookie, { host: "other.test" }))).toEqual(failed("origin"))
  })

  test("crossOrigin: true or a topOrigin fails origin", async () => {
    const handler = registerHandler()
    for (const clientData of [{ crossOrigin: true }, { topOrigin: "https://frame.example" }]) {
      const { value, cookie } = await optionsStep(handler, { user: { userName: "ada" } })
      const response = await register(await createAuthenticator(-7), { ...RP, challenge: value.challenge, clientData })
      expect(reason(await verifyStep(handler, response, cookie))).toEqual(failed("origin"))
    }
  })

  test("the flags: no UP fails userPresence, no UV under required userVerification, BS without BE backupState", async () => {
    const cases: Array<[number, string, "required" | undefined]> = [
      [FLAGS.UV, "userPresence", undefined],
      [FLAGS.UP, "userVerification", "required"],
      [FLAGS.UP | FLAGS.BS, "backupState", undefined],
    ]
    for (const [flags, check, userVerification] of cases) {
      const handler = registerHandler(userVerification ? { userVerification } : {})
      const { value, cookie } = await optionsStep(handler, { user: { userName: "ada" } })
      const response = await register(await createAuthenticator(-8), { ...RP, challenge: value.challenge, flags })
      expect(reason(await verifyStep(handler, response, cookie)), check).toEqual(failed(check))
    }
  })

  test("registration: no AT, or a rawId other than the credential id, fails credentialId", async () => {
    const handler = registerHandler()
    const authenticator = await createAuthenticator(-7)
    let started = await optionsStep(handler, { user: { userName: "ada" } })
    const response = await register(authenticator, { ...RP, challenge: started.value.challenge })
    const other = toBase64Url(crypto.getRandomValues(new Uint8Array(16)))
    expect(reason(await verifyStep(handler, { ...response, id: other, rawId: other }, started.cookie))).toEqual(
      failed("credentialId"),
    )

    started = await optionsStep(handler, { user: { userName: "ada" } })
    const fresh = await register(authenticator, { ...RP, challenge: started.value.challenge })
    const header = editAttestation(fresh, (attestation) => {
      const authData = (attestation.get("authData") as Uint8Array).slice(0, 37)
      authData[32] = FLAGS.UP | FLAGS.UV
      attestation.set("authData", authData)
    })
    expect(reason(await verifyStep(handler, header, started.cookie))).toEqual(failed("credentialId"))
  })

  test("attestation: packed with another alg fails, none with a statement fails, an unknown fmt is taken as none", async () => {
    const handler = registerHandler()
    const authenticator = await createAuthenticator(-7)
    const attempt = async (edit: (attestation: Map<unknown, unknown>) => void) => {
      const { value, cookie } = await optionsStep(handler, { user: { userName: "ada" } })
      const response = editAttestation(
        await register(authenticator, { ...RP, challenge: value.challenge, fmt: "packed" }),
        edit,
      )
      return verifyStep(handler, response, cookie)
    }
    expect(
      reason(await attempt((attestation) => (attestation.get("attStmt") as Map<unknown, unknown>).set("alg", -257))),
    ).toEqual(failed("attestation"))
    expect(
      reason(
        await attempt((attestation) =>
          (attestation.get("attStmt") as Map<unknown, unknown>).set("sig", new Uint8Array(70)),
        ),
      ),
    ).toEqual(failed("attestation"))
    expect(reason(await attempt((attestation) => attestation.set("fmt", "none")))).toEqual(failed("attestation"))
    expect(await attempt((attestation) => attestation.set("fmt", "android-safetynet"))).toMatchObject({
      credential: { algorithm: -7 },
    })
    expect(reason(await attempt((attestation) => attestation.set("authData", new Uint8Array(10))))).toEqual(
      failed("attestation"),
    )
  })

  describe("authentication", () => {
    let authenticator: TestAuthenticator
    let credential: Record<string, unknown>
    const handle = toBase64Url(crypto.getRandomValues(new Uint8Array(32)))
    beforeAll(async () => {
      authenticator = await createAuthenticator(-7, { counter: 1 })
      credential = {
        id: toBase64Url(authenticator.credentialId),
        userHandle: handle,
        publicKey: authenticator.jwk,
        algorithm: -7,
        counter: 1,
        backupEligible: false,
        backedUp: false,
        userVerified: true,
      }
    })

    test("a discoverable response without userHandle, or with null, fails userHandle; another handle fails it too", async () => {
      const handler = authenticateHandler([credential])
      for (const userHandle of [undefined, null, toBase64Url(new Uint8Array(32))]) {
        const { value, cookie } = await optionsStep(handler)
        expect(value).toEqual({
          challenge: value.challenge,
          timeout: 60000,
          rpId: "app.test",
          allowCredentials: [],
          userVerification: "preferred",
        })
        authenticator.counter++
        const response = await authenticate(authenticator, { ...RP, challenge: value.challenge, userHandle })
        expect(reason(await verifyStep(handler, response, cookie))).toEqual(failed("userHandle"))
      }
    })

    test("a response for a credential outside the allowCredentials sent fails credential; inside it passes without userHandle", async () => {
      const other = toBase64Url(crypto.getRandomValues(new Uint8Array(16)))
      let allow = [{ id: other, transports: ["usb"] }]
      const handler = authenticateHandler([credential], { allowCredentials: async () => allow })
      const outside = await optionsStep(handler, { user: { userName: "ada" } })
      expect(outside.value.allowCredentials).toEqual([{ type: "public-key", id: other, transports: ["usb"] }])
      authenticator.counter++
      expect(
        reason(
          await verifyStep(
            handler,
            await authenticate(authenticator, { ...RP, challenge: outside.value.challenge }),
            outside.cookie,
          ),
        ),
      ).toEqual(failed("credential"))

      allow = [{ id: credential.id as string, transports: ["internal"] }]
      const inside = await optionsStep(handler, { user: { userName: "ada" } })
      authenticator.counter++
      expect(
        await verifyStep(
          handler,
          await authenticate(authenticator, { ...RP, challenge: inside.value.challenge }),
          inside.cookie,
        ),
      ).toEqual({ id: credential.id, counter: authenticator.counter })
    })

    test("a BE flag other than the stored backupEligible fails backupState; onSuccess gets the new BS as backedUp", async () => {
      const seen: unknown[] = []
      const synced = { ...credential, backupEligible: true }
      const handler = authenticateHandler([synced], {
        onSuccess: (_event, { counter, backedUp }) => (seen.push({ counter, backedUp }), { counter }),
      })
      let started = await optionsStep(handler)
      authenticator.counter++
      expect(
        reason(
          await verifyStep(
            handler,
            await authenticate(authenticator, { ...RP, challenge: started.value.challenge, userHandle: handle }),
            started.cookie,
          ),
        ),
      ).toEqual(failed("backupState"))

      started = await optionsStep(handler)
      authenticator.counter++
      const flags = FLAGS.UP | FLAGS.UV | FLAGS.BE | FLAGS.BS
      expect(
        await verifyStep(
          handler,
          await authenticate(authenticator, { ...RP, challenge: started.value.challenge, userHandle: handle, flags }),
          started.cookie,
        ),
      ).toEqual({ counter: authenticator.counter })
      expect(seen).toEqual([{ counter: authenticator.counter, backedUp: true }])

      started = await optionsStep(authenticateHandler([credential]))
      authenticator.counter++
      expect(
        reason(
          await verifyStep(
            authenticateHandler([credential]),
            await authenticate(authenticator, { ...RP, challenge: started.value.challenge, userHandle: handle, flags }),
            started.cookie,
          ),
        ),
      ).toEqual(failed("backupState"))
    })

    test("an unknown credential fails credential, a bad signature signature", async () => {
      const handler = authenticateHandler([credential])
      let started = await optionsStep(handler)
      const stranger = await createAuthenticator(-7)
      expect(
        reason(
          await verifyStep(
            handler,
            await authenticate(stranger, { ...RP, challenge: started.value.challenge, userHandle: handle }),
            started.cookie,
          ),
        ),
      ).toEqual(failed("credential"))

      started = await optionsStep(handler)
      authenticator.counter++
      const response = await authenticate(authenticator, {
        ...RP,
        challenge: started.value.challenge,
        userHandle: handle,
      })
      const signature = fromBase64Url(response.response.signature)!
      signature[signature.length - 1]! ^= 1
      expect(
        reason(
          await verifyStep(
            handler,
            { ...response, response: { ...response.response, signature: toBase64Url(signature) } },
            started.cookie,
          ),
        ),
      ).toEqual(failed("signature"))
    })

    test("a register challenge does not open at the authenticate step", async () => {
      const { value, cookie } = await optionsStep(registerHandler(), { user: { userName: "ada" } })
      authenticator.counter++
      const response = await authenticate(authenticator, { ...RP, challenge: value.challenge, userHandle: handle })
      expect(reason(await verifyStep(authenticateHandler([credential]), response, cookie))).toEqual(failed("challenge"))
    })
  })

  test("another body answers 400 Invalid WebAuthn request", async () => {
    for (const body of [
      {},
      { step: "start" },
      { step: "options" },
      { step: "options", user: { userName: "" } },
      { step: "verify", response: { id: "x" } },
      [],
    ]) {
      expect(reason(await run(registerHandler(), post(body)))).toEqual([400, "Invalid WebAuthn request"])
    }
    const response = await register(await createAuthenticator(-8), { ...RP, challenge: "c" })
    const edited = [
      { ...response, id: "", rawId: "" },
      { ...response, rawId: "AB" },
      { ...response, response: { ...response.response, clientDataJSON: "" } },
      { ...response, response: { ...response.response, attestationObject: "" } },
      { ...response, response: { ...response.response, attestationObject: `${response.response.attestationObject}=` } },
    ]
    for (const given of edited)
      expect(reason(await run(registerHandler(), post({ step: "verify", response: given })))).toEqual([
        400,
        "Invalid WebAuthn request",
      ])
  })
})
