import { expect, test } from "bun:test"
import { resolveOptions } from "./options.ts"
import { diagnostic } from "hamur/kit"

const EMAIL = {
  "magic-link": { page: "/auth/magic-link", template: "AuthMagicLink", ttl: 900 },
  "verify-email": { page: "/auth/verify-email", template: "AuthVerifyEmail", ttl: 86_400 },
  "password-reset": { page: "/auth/reset-password", template: "AuthPasswordReset", ttl: 3600 },
}

test("the defaults: name __Host-hamur-auth, maxAge 604800, the sealed cookie, the app key, server-first, /login and /", () => {
  expect(resolveOptions(undefined)).toEqual({
    redirect: { login: "/login", home: "/" },
    oauth: {},
    webauthn: {},
    email: EMAIL,
    loadStrategy: "server-first",
    session: { name: "__Host-hamur-auth", maxAge: 604800, cookie: {} },
  })
  expect(resolveOptions({ redirect: { login: "/sign-in", home: undefined } }).redirect).toEqual({
    login: "/sign-in",
    home: "/",
  })
  expect(resolveOptions({ loadStrategy: "client-only" }).loadStrategy).toBe("client-only")
  expect(resolveOptions({ loadStrategy: "none" }).loadStrategy).toBe("none")
  expect(
    resolveOptions({ session: { storage: false, idleTimeout: 3600, cookie: { domain: ".example.com" } } }),
  ).toEqual({
    redirect: { login: "/login", home: "/" },
    oauth: {},
    webauthn: {},
    email: EMAIL,
    loadStrategy: "server-first",
    session: { name: "hamur-auth", maxAge: 604800, idleTimeout: 3600, cookie: { domain: ".example.com" } },
  })
  expect(
    resolveOptions({ session: { storage: "session", password: { "~env": "AUTH_PASSWORD" } } }).session,
  ).toMatchObject({ storage: "session", password: { "~env": "AUTH_PASSWORD" } })
})

test("auth.session.name is __Host-hamur-auth only for a secure, path / cookie without domain, and a given name is kept", () => {
  const name = (cookie: unknown, given?: string) =>
    resolveOptions({ session: { ...(given === undefined ? {} : { name: given }), cookie } }).session.name
  expect(name(undefined)).toBe("__Host-hamur-auth")
  expect(name({ secure: true, path: "/", sameSite: "strict" })).toBe("__Host-hamur-auth")
  expect(name({ domain: ".example.com" })).toBe("hamur-auth")
  expect(name({ path: "/app" })).toBe("hamur-auth")
  expect(name({ secure: false })).toBe("hamur-auth")
  expect(name({ domain: ".example.com" }, "sid")).toBe("sid")
  expect(name(undefined, "__Host-sid")).toBe("__Host-sid")
})

test("the build refuses a __Host- auth.session.name, any case, whose cookie a browser would drop", () => {
  const error = (name: string, cookie: unknown) => {
    try {
      resolveOptions({ session: { name, cookie } })
    } catch (thrown) {
      return (thrown as Error).message
    }
    return ""
  }
  const message = 'auth.session.name "__Host-sid" needs auth.session.cookie with secure, path "/" and no domain'
  const hostCookie = diagnostic({ code: "HAMUR_E5124", message }, {})
  expect(error("__Host-sid", { domain: ".example.com" })).toBe(hostCookie)
  expect(error("__Host-sid", { path: "/app" })).toBe(hostCookie)
  expect(error("__Host-sid", { secure: false })).toBe(hostCookie)
  expect(error("__host-sid", { secure: false })).toBe(
    diagnostic(
      {
        code: "HAMUR_E5124",
        message: 'auth.session.name "__host-sid" needs auth.session.cookie with secure, path "/" and no domain',
      },
      {},
    ),
  )
  expect(error("__Host-sid", { path: "/" })).toBe("")
})

test("a wrong value is a build error naming the key", () => {
  const error = (input: unknown) => {
    try {
      resolveOptions(input)
    } catch (thrown) {
      return (thrown as Error).message
    }
    return ""
  }
  expect(error({ session: { maxAge: "7d" } })).toBe(
    diagnostic(
      { code: "HAMUR_E5101", message: 'auth.session.maxAge must be a positive integer of seconds (got "7d")' },
      {},
    ),
  )
  expect(error({ session: { idleTimeout: 0.5 } })).toBe(
    diagnostic(
      { code: "HAMUR_E5101", message: "auth.session.idleTimeout must be a positive integer of seconds (got 0.5)" },
      {},
    ),
  )
  expect(error({ session: { name: "a b" } })).toBe(
    diagnostic({ code: "HAMUR_E5101", message: 'auth.session.name must be a cookie name (got "a b")' }, {}),
  )
  expect(error({ session: { storage: "" } })).toBe(
    diagnostic(
      { code: "HAMUR_E5101", message: 'auth.session.storage must be a storage mount name or false (got "")' },
      {},
    ),
  )
  expect(error({ session: { password: "short-secret" } })).toBe(
    diagnostic(
      {
        code: "HAMUR_E5123",
        message: 'auth.session.password must be a string of at least 32 characters or env("NAME")',
      },
      {},
    ),
  )
  expect(error({ session: { cookie: { maxAge: 1 } } })).toBe(
    diagnostic({ code: "HAMUR_E5129", message: "auth.session.cookie cannot set maxAge; use auth.session.maxAge" }, {}),
  )
  expect(error({ session: { ttl: 1 } })).toBe(
    diagnostic(
      {
        code: "HAMUR_E5126",
        message: 'auth.session has no "ttl" (it takes: name, password, maxAge, idleTimeout, storage, cookie)',
      },
      {},
    ),
  )
  expect(error({ sessions: {} })).toBe(
    diagnostic(
      {
        code: "HAMUR_E5126",
        message:
          'auth has no "sessions" (it takes: session, loadStrategy, redirect, oauth, webauthn, email, accessTokens)',
      },
      {},
    ),
  )
  expect(error({ redirect: { login: "https://x" } })).toBe(
    diagnostic(
      { code: "HAMUR_E5101", message: 'auth.redirect.login must be an app path such as "/login" (got "https://x")' },
      {},
    ),
  )
  for (const home of ["//evil.example", "/\\evil.example", "login", "/\tx"])
    expect(error({ redirect: { home } })).toBe(
      diagnostic(
        {
          code: "HAMUR_E5101",
          message: `auth.redirect.home must be an app path such as "/" (got ${JSON.stringify(home)})`,
        },
        {},
      ),
    )
  expect(error({ redirect: { logout: "/" } })).toBe(
    diagnostic({ code: "HAMUR_E5126", message: 'auth.redirect has no "logout" (it takes: login, home)' }, {}),
  )
  expect(error({ redirect: { login: "/sign-in?from=app" } })).toBe(
    diagnostic(
      {
        code: "HAMUR_E5101",
        message: 'auth.redirect.login must be a path without a query or a hash (got "/sign-in?from=app")',
      },
      {},
    ),
  )
  expect(error({ redirect: { home: "/#top" } })).toBe(
    diagnostic(
      { code: "HAMUR_E5101", message: 'auth.redirect.home must be a path without a query or a hash (got "/#top")' },
      {},
    ),
  )
  expect(error({ redirect: { login: null } })).toBe(
    diagnostic(
      { code: "HAMUR_E5101", message: 'auth.redirect.login must be an app path such as "/login" (got null)' },
      {},
    ),
  )
  expect(error({ redirect: null })).toBe(
    diagnostic({ code: "HAMUR_E5101", message: "auth.redirect must be an object (got null)" }, {}),
  )
  expect(error({ loadStrategy: "lazy" })).toBe(
    diagnostic(
      {
        code: "HAMUR_E5101",
        message: 'auth.loadStrategy must be "server-first", "client-only" or "none" (got "lazy")',
      },
      {},
    ),
  )
  expect(error("x")).toBe(diagnostic({ code: "HAMUR_E5101", message: 'auth must be an object (got "x")' }, {}))
})

test("auth.session.cookie values are checked", () => {
  const error = (cookie: unknown) => {
    try {
      resolveOptions({ session: { cookie } })
    } catch (thrown) {
      return (thrown as Error).message
    }
    return ""
  }
  expect(error({ sameSite: "Loose" })).toBe(
    diagnostic(
      { code: "HAMUR_E5101", message: 'auth.session.cookie.sameSite must be "lax", "strict" or "none" (got "Loose")' },
      {},
    ),
  )
  expect(error({ httpOnly: "yes" })).toBe(
    diagnostic({ code: "HAMUR_E5101", message: 'auth.session.cookie.httpOnly must be true or false (got "yes")' }, {}),
  )
  expect(error({ secure: 1 })).toBe(
    diagnostic({ code: "HAMUR_E5101", message: "auth.session.cookie.secure must be true or false (got 1)" }, {}),
  )
  expect(error({ partitioned: null })).toBe(
    diagnostic(
      { code: "HAMUR_E5101", message: "auth.session.cookie.partitioned must be true or false (got null)" },
      {},
    ),
  )
  expect(error({ path: 1 })).toBe(
    diagnostic({ code: "HAMUR_E5101", message: "auth.session.cookie.path must be a string (got 1)" }, {}),
  )
  expect(error({ domain: ["a"] })).toBe(
    diagnostic({ code: "HAMUR_E5101", message: "auth.session.cookie.domain must be a string (got an array)" }, {}),
  )
  expect(error({ sameSite: "none", secure: false })).toBe(
    diagnostic(
      {
        code: "HAMUR_E5124",
        message:
          'auth.session.cookie.sameSite "none" needs secure: true; a browser drops a SameSite=None cookie without Secure',
      },
      {},
    ),
  )
  expect(error({ sameSite: "none" })).toBe("")
  expect(
    error({ sameSite: "none", secure: true, partitioned: true, httpOnly: true, path: "/", domain: ".example.com" }),
  ).toBe("")
})

test('auth.oauth takes the known providers, each with its keys; a secret key takes the text or env("NAME")', () => {
  const error = (oauth: unknown) => {
    try {
      resolveOptions({ oauth })
    } catch (thrown) {
      return (thrown as Error).message
    }
    return ""
  }
  const oauth = {
    github: { clientId: "id", clientSecret: { "~env": "GITHUB_SECRET" } },
    microsoft: { tenant: "contoso.onmicrosoft.com" },
    apple: { teamId: "T", keyId: "K", privateKey: { "~env": "APPLE_KEY" } },
  }
  expect(resolveOptions({ oauth }).oauth).toEqual(oauth)
  expect(error({ githb: {} })).toStartWith(
    'HAMUR_E5126 auth.oauth has no "githb" (it takes: github, google, microsoft, apple, discord, gitlab, ',
  )
  expect(error({ github: { tenant: "x" } })).toBe(
    diagnostic(
      {
        code: "HAMUR_E5126",
        message: 'auth.oauth.github has no "tenant" (it takes: clientId, clientSecret, redirectURL)',
      },
      {},
    ),
  )
  expect(error({ apple: { clientSecret: "s" } })).toBe(
    diagnostic(
      {
        code: "HAMUR_E5126",
        message: 'auth.oauth.apple has no "clientSecret" (it takes: clientId, privateKey, redirectURL, teamId, keyId)',
      },
      {},
    ),
  )
  expect(error({ github: { clientSecret: { env: "X" } } })).toBe(
    diagnostic({ code: "HAMUR_E5123", message: 'auth.oauth.github.clientSecret must be a string or env("NAME")' }, {}),
  )
  expect(error({ microsoft: { tenant: 1 } })).toBe(
    diagnostic({ code: "HAMUR_E5101", message: "auth.oauth.microsoft.tenant must be a string (got 1)" }, {}),
  )
  expect(error({ github: null })).toBe(
    diagnostic({ code: "HAMUR_E5101", message: "auth.oauth.github must be an object (got null)" }, {}),
  )
  expect(error([])).toBe(
    diagnostic({ code: "HAMUR_E5101", message: "auth.oauth must be an object (got an array)" }, {}),
  )
})

test("an empty string in auth.oauth is unset, so the runtime-config default and the build-time defaults apply", () => {
  expect(
    resolveOptions({ oauth: { github: { clientId: "", clientSecret: "s" }, gitlab: { baseURL: "" } } }).oauth,
  ).toEqual({ github: { clientSecret: "s" }, gitlab: {} })
})

test("auth.webauthn takes rpID, rpName and origins, and rpID must be each origin's host or a parent domain of it", () => {
  const error = (webauthn: unknown) => {
    try {
      resolveOptions({ webauthn })
    } catch (thrown) {
      return (thrown as Error).message
    }
    return ""
  }
  expect(
    resolveOptions({
      webauthn: {
        rpID: "example.com",
        rpName: "Example",
        origins: ["https://example.com", "https://app.example.com:8443"],
      },
    }).webauthn,
  ).toEqual({
    rpID: "example.com",
    rpName: "Example",
    origins: ["https://example.com", "https://app.example.com:8443"],
  })
  expect(error({ rpID: "example.com", origins: ["https://other.example"] })).toBe(
    diagnostic(
      {
        code: "HAMUR_E5128",
        message:
          'auth.webauthn.rpID "example.com" is not the host or a parent domain of origin "https://other.example"',
      },
      {},
    ),
  )
  expect(error({ rpID: "example.com", origins: ["https://notexample.com"] })).toBe(
    diagnostic(
      {
        code: "HAMUR_E5128",
        message:
          'auth.webauthn.rpID "example.com" is not the host or a parent domain of origin "https://notexample.com"',
      },
      {},
    ),
  )
  expect(error({ rpID: "https://example.com" })).toBe(
    diagnostic(
      {
        code: "HAMUR_E5101",
        message: 'auth.webauthn.rpID must be a lowercase host name such as "example.com" (got "https://example.com")',
      },
      {},
    ),
  )
  expect(error({ origins: ["https://example.com/"] })).toBe(
    diagnostic(
      {
        code: "HAMUR_E5127",
        message: 'auth.webauthn.origins entry "https://example.com/" must be an origin such as "https://example.com"',
      },
      {},
    ),
  )
  expect(error({ origins: [] })).toBe(
    diagnostic(
      {
        code: "HAMUR_E5101",
        message:
          'auth.webauthn.origins must be a non-empty array of origins such as "https://example.com" (got an array)',
      },
      {},
    ),
  )
  expect(error({ rpName: "" })).toBe(
    diagnostic({ code: "HAMUR_E5101", message: 'auth.webauthn.rpName must be a non-empty string (got "")' }, {}),
  )
  expect(error({ rpId: "example.com" })).toBe(
    diagnostic({ code: "HAMUR_E5126", message: 'auth.webauthn has no "rpId" (it takes: rpID, rpName, origins)' }, {}),
  )
})

test("auth.email is merged per purpose and checked", () => {
  expect(
    resolveOptions({ email: { "magic-link": { page: "/sign-in/link", subject: "Your link", ttl: 60 } } }).email,
  ).toEqual({
    ...EMAIL,
    "magic-link": { page: "/sign-in/link", template: "AuthMagicLink", subject: "Your link", ttl: 60 },
  })
  expect(resolveOptions({}).email).toEqual(EMAIL)
  const error = (email: unknown) => {
    try {
      resolveOptions({ email })
    } catch (thrown) {
      return (thrown as Error).message
    }
    return ""
  }
  const refused = (message: string) => diagnostic({ code: "HAMUR_E5101", message: message }, {})
  expect(error({ "magic-link": { page: "https://x" } })).toBe(
    refused('auth.email.magic-link.page must be an app path such as "/auth/magic-link" (got "https://x")'),
  )
  expect(error({ "verify-email": { page: "//x" } })).toBe(
    refused('auth.email.verify-email.page must be an app path such as "/auth/magic-link" (got "//x")'),
  )
  expect(error({ "magic-link": { page: "/x?a=1" } })).toBe(
    refused('auth.email.magic-link.page must be a path without a query or a hash (got "/x?a=1")'),
  )
  expect(error({ "password-reset": { ttl: 0 } })).toBe(
    refused("auth.email.password-reset.ttl must be a positive integer of seconds (got 0)"),
  )
  expect(error({ "password-reset": { template: "" } })).toBe(
    refused('auth.email.password-reset.template must be a non-empty string (got "")'),
  )
  expect(error({ invite: {} })).toBe(
    diagnostic(
      {
        code: "HAMUR_E5126",
        message: 'auth.email has no "invite" (it takes: magic-link, verify-email, password-reset)',
      },
      {},
    ),
  )
  expect(error({ "magic-link": { url: "/x" } })).toBe(
    diagnostic(
      { code: "HAMUR_E5126", message: 'auth.email.magic-link has no "url" (it takes: page, template, subject, ttl)' },
      {},
    ),
  )
})

test("auth.accessTokens takes the path of the user file", () => {
  expect(resolveOptions({ accessTokens: { user: "server/token-user.ts" } }).accessTokens).toEqual({
    user: "server/token-user.ts",
  })
  expect(() => resolveOptions({ accessTokens: {} })).toThrow(
    "auth.accessTokens.user must be the path of a file (got undefined)",
  )
  expect(() => resolveOptions({ accessTokens: { user: "a.ts", table: "t" } })).toThrow(
    'auth.accessTokens has no "table" (it takes: user)',
  )
})
