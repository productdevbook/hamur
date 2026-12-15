import { expect, test } from "bun:test"
import { diagnostic } from "hamur/kit"
import { flowCookie } from "./cookie.ts"

test("the flow cookie is __Host-hamur-oauth-<h> on Path=/, Secure and Lax; hamur-oauth-<h> without Secure only under hamur dev on http; None for form_post", async () => {
  const github = { route: "/auth/github", formPost: false }
  const host = { path: "/", httpOnly: true, secure: true, sameSite: "lax" } as const
  expect(await flowCookie({ dev: false, protocol: "https:", ...github })).toEqual({
    name: "__Host-hamur-oauth-08cd8795e41c13e4",
    options: host,
  })
  expect(await flowCookie({ dev: false, protocol: "http:", ...github })).toEqual({
    name: "__Host-hamur-oauth-08cd8795e41c13e4",
    options: host,
  })
  expect(await flowCookie({ dev: true, protocol: "http:", ...github })).toEqual({
    name: "hamur-oauth-08cd8795e41c13e4",
    options: { ...host, secure: false },
  })
  expect(await flowCookie({ dev: true, protocol: "https:", route: "/auth/google", formPost: true })).toEqual({
    name: "__Host-hamur-oauth-7319dbfc0c2ce57b",
    options: { ...host, sameSite: "none" },
  })
})

test("a form_post flow under hamur dev on http throws instead of sending a SameSite=None cookie without Secure", async () => {
  await expect(flowCookie({ dev: true, protocol: "http:", route: "/auth/x", formPost: true })).rejects.toThrow(
    diagnostic(
      {
        code: "HAMUR_E5113",
        message:
          '@hamur/auth: oauthHandler with responseMode "form_post" needs https under hamur dev: its flow cookie is SameSite=None, which a browser drops without Secure; set devServer.https',
      },
      {},
    ),
  )
})

test("the WebAuthn flow cookie of /auth/passkey is __Host-hamur-webauthn-5b4e7758ae274a7b, Strict; hamur-webauthn-<h> without Secure only under hamur dev on http", async () => {
  const passkey = { route: "/auth/passkey", formPost: false, flow: "webauthn" } as const
  const host = { path: "/", httpOnly: true, secure: true, sameSite: "strict" } as const
  expect(await flowCookie({ dev: false, protocol: "http:", ...passkey })).toEqual({
    name: "__Host-hamur-webauthn-5b4e7758ae274a7b",
    options: host,
  })
  expect(await flowCookie({ dev: true, protocol: "http:", ...passkey })).toEqual({
    name: "hamur-webauthn-5b4e7758ae274a7b",
    options: { ...host, secure: false },
  })
})
