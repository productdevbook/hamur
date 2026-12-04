import { afterEach, describe, expect, test } from "bun:test"
import { fromBase64Url, toBase64Url, webAuthn, webAuthnSupported, type WebAuthnEnv } from "./webauthn.ts"

const endpoints = { registerEndpoint: "/auth/passkey/register", authenticateEndpoint: "/auth/passkey/login" } as const
const bytes = (...values: number[]) => new Uint8Array(values)

type Call = { url: string; body: any }

function setup(answers: unknown[], statics?: WebAuthnEnv["PublicKeyCredential"]) {
  const calls: Call[] = []
  const created: unknown[] = []
  const got: unknown[] = []
  let credential: unknown = null
  const env: WebAuthnEnv = {
    async post(url, body) {
      calls.push({ url, body })
      const answer = answers.shift()
      if (answer instanceof Error) throw answer
      return answer
    },
    credentials: {
      async create(options) {
        created.push(options.publicKey)
        return credential
      },
      async get(options) {
        got.push(options.publicKey)
        return credential
      },
    },
    ...(statics ? { PublicKeyCredential: statics } : {}),
  }
  return { env, calls, created, got, give: (value: unknown) => (credential = value) }
}

describe("base64url", () => {
  test("bytes go to the unpadded URL alphabet and come back", () => {
    const sample = bytes(0xfb, 0xff, 0xfe, 0x00, 0x3e, 0x3f)
    expect(toBase64Url(sample)).toBe("-__-AD4_")
    expect([...fromBase64Url("-__-AD4_")]).toEqual([...sample])
    expect(toBase64Url(bytes(1))).toBe("AQ")
    expect([...fromBase64Url("AQ")]).toEqual([1])
    expect(toBase64Url(sample.buffer)).toBe("-__-AD4_")
    expect(toBase64Url(new DataView(sample.buffer, 1, 2))).toBe("__4")
  })
})

describe("webAuthnSupported", () => {
  const host = globalThis as unknown as Record<string, unknown>
  afterEach(() => {
    delete host.window
    delete host.PublicKeyCredential
  })

  test("is true only in a secure context that has PublicKeyCredential", () => {
    expect(webAuthnSupported()).toBe(false)
    host.window = { isSecureContext: true }
    expect(webAuthnSupported()).toBe(false)
    host.PublicKeyCredential = function PublicKeyCredential() {}
    expect(webAuthnSupported()).toBe(true)
    host.window = { isSecureContext: false }
    expect(webAuthnSupported()).toBe(false)
  })
})

const creationJSON = {
  rp: { id: "app.test", name: "app.test" },
  user: { id: "AQID", name: "ada", displayName: "Ada" },
  challenge: "BAUG",
  pubKeyCredParams: [{ type: "public-key", alg: -7 }],
  excludeCredentials: [{ type: "public-key", id: "BwgJ", transports: ["internal"] }],
  attestation: "none",
}

describe("register", () => {
  test("posts the options step, then the verify step with the credential, and returns the verify answer", async () => {
    const { env, calls, created, give } = setup([creationJSON, { verified: true }])
    give({
      id: "Cg",
      rawId: bytes(10).buffer,
      type: "public-key",
      authenticatorAttachment: "platform",
      response: {
        clientDataJSON: bytes(1, 2).buffer,
        attestationObject: bytes(3, 4).buffer,
        getTransports: () => ["internal"],
      },
      getClientExtensionResults: () => ({}),
    })
    const result = await webAuthn(endpoints, env).register({ userName: "ada", displayName: "Ada" })
    expect(result).toEqual({ verified: true })
    expect(calls).toEqual([
      { url: "/auth/passkey/register", body: { step: "options", user: { userName: "ada", displayName: "Ada" } } },
      {
        url: "/auth/passkey/register",
        body: {
          step: "verify",
          response: {
            id: "Cg",
            rawId: "Cg",
            type: "public-key",
            authenticatorAttachment: "platform",
            response: { clientDataJSON: "AQI", attestationObject: "AwQ", transports: ["internal"] },
            clientExtensionResults: {},
          },
        },
      },
    ])
    const options = created[0] as any
    expect([...options.challenge]).toEqual([4, 5, 6])
    expect([...options.user.id]).toEqual([1, 2, 3])
    expect(options.user.name).toBe("ada")
    expect([...options.excludeCredentials[0].id]).toEqual([7, 8, 9])
    expect(options.excludeCredentials[0].transports).toEqual(["internal"])
    expect(options.rp).toEqual({ id: "app.test", name: "app.test" })
  })

  test("uses parseCreationOptionsFromJSON and toJSON when the browser has them", async () => {
    const parsed: unknown[] = []
    const statics = { parseCreationOptionsFromJSON: (json: unknown) => (parsed.push(json), { parsed: true }) }
    const { env, calls, created, give } = setup([creationJSON, { verified: true }], statics)
    give({ toJSON: () => ({ from: "toJSON" }) })
    await webAuthn(endpoints, env).register({ userName: "ada" })
    expect(parsed).toEqual([creationJSON])
    expect(created).toEqual([{ parsed: true }])
    expect(calls[1]!.body).toEqual({ step: "verify", response: { from: "toJSON" } })
  })

  test("a missing credential rejects before the verify step", async () => {
    const { env, calls } = setup([creationJSON])
    await expect(webAuthn(endpoints, env).register({ userName: "ada" })).rejects.toThrow(
      "WebAuthn registration returned no credential",
    )
    expect(calls).toHaveLength(1)
  })

  test("an error answer of the options step rejects and the authenticator is not asked", async () => {
    const refusal = Object.assign(new Error("POST /auth/passkey/register: 400 Bad Request"), { status: 400 })
    const { env, created } = setup([refusal])
    await expect(webAuthn(endpoints, env).register({ userName: "ada" })).rejects.toBe(refusal)
    expect(created).toEqual([])
  })

  test("an error answer of the verify step rejects with it", async () => {
    const refusal = Object.assign(new Error("POST /auth/passkey/register: 400 Bad Request"), {
      status: 400,
      data: { message: "WebAuthn verification failed: origin" },
    })
    const { env, give } = setup([creationJSON, refusal])
    give({ toJSON: () => ({}) })
    await expect(webAuthn(endpoints, env).register({ userName: "ada" })).rejects.toBe(refusal)
  })
})

const requestJSON = {
  challenge: "BAUG",
  timeout: 60000,
  rpId: "app.test",
  allowCredentials: [{ type: "public-key", id: "BwgJ" }],
  userVerification: "preferred",
}

describe("authenticate", () => {
  const assertion = {
    id: "Cg",
    rawId: bytes(10).buffer,
    type: "public-key",
    response: {
      clientDataJSON: bytes(1).buffer,
      authenticatorData: bytes(2).buffer,
      signature: bytes(3).buffer,
      userHandle: bytes(4).buffer,
    },
  }

  test("with a name posts it in the options step; the fallback converts the challenge and the allowed ids and sends the assertion fields", async () => {
    const { env, calls, got, give } = setup([requestJSON, { verified: true }])
    give(assertion)
    expect(await webAuthn(endpoints, env).authenticate("ada")).toEqual({ verified: true })
    expect(calls[0]).toEqual({ url: "/auth/passkey/login", body: { step: "options", user: { userName: "ada" } } })
    expect(calls[1]).toEqual({
      url: "/auth/passkey/login",
      body: {
        step: "verify",
        response: {
          id: "Cg",
          rawId: "Cg",
          type: "public-key",
          response: { clientDataJSON: "AQ", authenticatorData: "Ag", signature: "Aw", userHandle: "BA" },
          clientExtensionResults: {},
        },
      },
    })
    const options = got[0] as any
    expect([...options.challenge]).toEqual([4, 5, 6])
    expect([...options.allowCredentials[0].id]).toEqual([7, 8, 9])
    expect(options.rpId).toBe("app.test")
  })

  test("without a name the options step has no user, and a null userHandle is left out", async () => {
    const { env, calls, give } = setup([{ ...requestJSON, allowCredentials: [] }, { verified: true }])
    give({ ...assertion, response: { ...assertion.response, userHandle: null } })
    await webAuthn(endpoints, env).authenticate()
    expect(calls[0]!.body).toEqual({ step: "options" })
    expect(calls[1]!.body.response.response).toEqual({ clientDataJSON: "AQ", authenticatorData: "Ag", signature: "Aw" })
  })

  test("uses parseRequestOptionsFromJSON when the browser has it", async () => {
    const statics = { parseRequestOptionsFromJSON: (json: unknown) => ({ parsed: json }) }
    const { env, got, give } = setup([requestJSON, { verified: true }], statics)
    give({ toJSON: () => ({ from: "toJSON" }) })
    await webAuthn(endpoints, env).authenticate()
    expect(got).toEqual([{ parsed: requestJSON }])
  })

  test("an error answer rejects with it", async () => {
    const refusal = Object.assign(new Error("POST /auth/passkey/login: 400 Bad Request"), { status: 400 })
    const { env, give } = setup([requestJSON, refusal])
    give({ toJSON: () => ({}) })
    await expect(webAuthn(endpoints, env).authenticate()).rejects.toBe(refusal)
  })
})
