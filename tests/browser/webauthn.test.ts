import { afterAll, beforeAll, describe, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

const LIBRARIES = ["react", "html"] as const

process.env.HAMUR_KEY ??= Buffer.from(new Uint8Array(32).fill(9)).toString("base64url")

const INSECURE_ORIGIN = "http://insecure.test"
const sessionUser = `fetch("/_hamur/auth/session").then((response) => response.json()).then((session) => session?.user?.name ?? null)`

interface VirtualCredential {
  credentialId: string
  isResidentCredential: boolean
  signCount: number
}

async function addAuthenticator(page: Page): Promise<string> {
  await page.session.send("WebAuthn.enable")
  const { authenticatorId } = await page.session.send<{ authenticatorId: string }>("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  })
  return authenticatorId
}

const credentialsOf = async (page: Page, authenticatorId: string) =>
  (await page.session.send<{ credentials: VirtualCredential[] }>("WebAuthn.getCredentials", { authenticatorId }))
    .credentials

/** Serves `origin`'s pages from `real` under a name no secure-context rule covers: an `http` host that is not a loopback address. */
async function serveAsInsecure(page: Page, real: string): Promise<void> {
  page.session.on("Fetch.requestPaused", (params) => {
    void (async () => {
      const at = new URL(params.request.url)
      const answer = await fetch(new URL(at.pathname + at.search, real), {
        method: params.request.method,
        redirect: "manual",
      })
      const headers = [...answer.headers]
        .filter(([name]) => !["content-encoding", "content-length", "transfer-encoding"].includes(name))
        .map(([name, value]) => ({ name, value }))
      await page.session.send("Fetch.fulfillRequest", {
        requestId: params.requestId,
        responseCode: answer.status,
        responseHeaders: headers,
        body: Buffer.from(await answer.arrayBuffer()).toString("base64"),
      })
    })().catch(() => {})
  })
  await page.session.send("Fetch.enable", { patterns: [{ urlPattern: `${INSECURE_ORIGIN}/*` }] })
}

browserDescribe("useWebAuthn with a virtual authenticator", () => {
  for (const library of LIBRARIES) {
    describe(`auth-${library}`, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      // 127.0.0.1 is not a valid relying party id; the fixture lists `localhost`.
      const target = {
        label: `${library}-c438`,
        origin: () => server!.origin.replace("127.0.0.1", "localhost"),
        output: () => server?.output() ?? "",
      }

      beforeAll(async () => {
        server = await previewFixture(`auth-${library}`, "c438")
      }, SERVER_TIMEOUT)
      afterAll(() => void server?.stop())

      browserTest("registers a passkey, logs out and signs in with it", target, async (page) => {
        const authenticatorId = await addAuthenticator(page)
        await page.goto("/passkey")
        await page.waitForLines(["Supported", "Logged out"])

        await page.click("Register passkey")
        await page.waitForText("Welcome ada")
        const registered = await credentialsOf(page, authenticatorId)
        expect(registered, `auth-${library}: credentials on the authenticator`).toHaveLength(1)
        expect(registered[0]!.isResidentCredential).toBe(true)

        await page.settle()
        await page.click("Log out")
        await page.waitForLines(["Supported", "Logged out"])
        expect(await page.evaluate<string | null>(sessionUser), "session after log out").toBeNull()

        await page.settle()
        await page.click("Sign in with passkey")
        await page.waitForText("Welcome ada")
        expect(await page.evaluate<string | null>(sessionUser), "session after sign in").toBe("ada")
        expect((await credentialsOf(page, authenticatorId))[0]!.signCount, "sign counter").toBeGreaterThan(0)
        expect(page.problems(), `auth-${library}: console problems`).toEqual([])
      })

      browserTest(
        "a page served from a host without a secure context reads isSupported false",
        { ...target, origin: () => INSECURE_ORIGIN },
        async (page) => {
          await serveAsInsecure(page, server!.origin)
          await page.goto("/passkey")
          expect(await page.evaluate<boolean>("window.isSecureContext"), "window.isSecureContext").toBe(false)
          await Bun.sleep(300)
          await page.waitForLines(["Unsupported"], ["Supported"])
        },
      )
    })
  }
})
