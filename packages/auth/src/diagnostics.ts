import type { DiagnosticRow } from "hamur/kit"

export const DIAGNOSTICS = {
  HAMUR_E5101: {
    title: "An auth option has an invalid value",
    message: "{subject} must be {expected} (got {shown})",
    cause: "An `auth` option has a value the module does not accept. The message names the option and what it expects.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5102: {
    title: "auth.session.storage names a storage that is not mounted",
    message: "auth.session.storage {name} has no mount on the {preset} preset; {hint}",
    cause: "`auth.session.storage` names a storage mount that does not exist on the preset.",
    fix: "Mount the storage the message names under `storage`. On Cloudflare, add a `kv_namespaces` entry with binding `SESSION`, or set `storage.session`.",
  },
  HAMUR_E5103: {
    title: "A single-use token store cannot run in this build",
    message:
      '@hamur/auth: {name} needs an atomic increment for single-use {what}; the "session" mount {reason}; set storage.session to dbStorage({{}}) of @hamur/db/storage, or to redis, planetscale or sqlite of hamur/storage',
    cause:
      "A feature of `@hamur/auth`, or of a module the message names by its option, counts single use (passkey challenges, tokens, TOTP codes), and the `session` storage mount cannot count atomically on this preset. The mount is encrypted, or its driver is not atomic.",
    fix: "Mount `storage.session` with a driver that counts atomically, without `encrypt`, as the message says.",
  },
  HAMUR_W5104: {
    title: "auth.session.password is a literal in the config",
    message: 'auth.session.password is a literal in the config file, which ends up in the repository; use env("NAME")',
    cause: "`auth.session.password` is a string in the config file, which ends up in the repository.",
    fix: 'Declare the variable in `app/env.ts`, write `env("NAME")` and set the secret in the environment.',
  },
  HAMUR_W5105: {
    title: ".env holds HAMUR_KEY and is not ignored by git",
    message: ".env holds HAMUR_KEY and is not ignored by git; add .env to .gitignore",
    cause: "`.env` holds `HAMUR_KEY` and git does not ignore the file.",
    fix: "Add `.env` to `.gitignore`.",
  },
  HAMUR_W5106: {
    title: "The single-use token store keeps tokens in one process",
    message:
      '@hamur/auth: single-use tokens and challenges count on the "session" mount ({driver}) in this process only; run one process, or mount storage.session on redis, db or sqlite',
    cause:
      "Single-use tokens and challenges count on the `session` mount in one process only (the driver is `memory` or `fs`). With several processes, a token could be used twice.",
    fix: "Run one process, or mount `storage.session` with a driver that counts atomically.",
  },
  HAMUR_E5107: {
    title: "sendAuthLink is used without @hamur/mail",
    message: "@hamur/auth: sendAuthLink needs mail() in use",
    cause:
      "A server file imports `sendAuthLink` from `@hamur/auth/server`, which sends through `@hamur/mail`, and `mail()` is not in `use`.",
    fix: "Install `@hamur/mail`, add `mail()` to `use` and pass its options to the call, or mail a `createAuthToken` link with your own mailer.",
  },
  HAMUR_E5108: {
    title: "auth.accessTokens is set without @hamur/db",
    message: "@hamur/auth: auth.accessTokens needs db() in use",
    cause: "Access tokens are rows of the app's table `access_tokens`, and `db()` is not in `use`.",
    fix: "Install `@hamur/db` and add `db()` to `use`, or remove `auth.accessTokens`.",
  },
  HAMUR_E5109: {
    title: "The access_tokens table is missing or lacks a column",
    message: "@hamur/auth: the access_tokens table problem",
    cause:
      "`auth.accessTokens` is set, and the migrations of the `default` connection do not give the app the table that access tokens are stored in.",
    fix: "Add a migration that creates `access_tokens` with the columns the `@hamur/auth` reference lists.",
    retired: true,
  },
  HAMUR_E5110: {
    title: "A function of @hamur/auth got an invalid argument",
    message: "{subject} must be {expected} (got {shown})",
    cause:
      "A function or handler of `@hamur/auth` (`createAccessToken`, `createTotp`, `verifyTotp`, `createAuthToken`, `sendAuthLink`, `oauthHandler`, `webAuthnRegister` and the others) got a value it does not accept. The message names the function, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5111: {
    title: "A function of @hamur/auth needs an option that is not set",
    message: "{subject} needs {requirement}",
    cause:
      "A handler of `@hamur/auth` needs another option or callback, such as `onSuccess`, `getCredential`, `validateUser`, `pkce` or `clientSecret`, and the app did not give it. The message names the option.",
    fix: "Give the option the message names.",
  },
  HAMUR_E5112: {
    title: "A callback of a @hamur/auth handler returned the wrong shape",
    message: "{from} must return an array of {{ id, transports? }}",
    cause:
      "A callback the app gave to a WebAuthn handler (`excludeCredentials`, `allowCredentials`, `getUserHandle`) returned a value of another shape than the handler reads.",
    fix: "Return what the message asks for from the callback.",
  },
  HAMUR_E5113: {
    title: "oauthHandler with form_post runs under hamur dev without https",
    message:
      '@hamur/auth: oauthHandler with responseMode "form_post" needs https under hamur dev: its flow cookie is SameSite=None, which a browser drops without Secure; set devServer.https',
    cause:
      "The `form_post` response mode sets its flow cookie with `SameSite=None`, which a browser drops without `Secure`, and `hamur dev` serves plain http.",
    fix: "Set `devServer.https`, or use the `query` response mode.",
  },
  HAMUR_E5114: {
    title: "oauthHandler with form_post has no origin check that allows the provider",
    message: "{subject} needs {requirement}",
    cause:
      "With the `form_post` response mode the provider posts to the callback route from its own origin, and the route's `originCheck.allow` does not list it, so the post is refused.",
    fix: "Add the provider's origin to `originCheck.allow` of the callback route in `routeRules`.",
  },
  HAMUR_E5115: {
    title: "requireAccessToken is used without auth.accessTokens.user",
    message: "@hamur/auth: access tokens need auth.accessTokens.user in hamur.config.ts",
    cause: "Access tokens belong to a user, and `auth.accessTokens.user` is not set in the config.",
    fix: "Set `auth.accessTokens.user` to the file that reads the user, or remove the access tokens.",
  },
  HAMUR_E5116: {
    title: "The session user has no id an access token can use",
    message: "@hamur/auth: access tokens need the session user's id, a non-empty string or a number",
    cause:
      "`createAccessToken` stores the token for the session user's `id`, and the user the app put in the session has none that is a non-empty string or a number.",
    fix: "Put a non-empty string or a number in `id` of the session user.",
  },
  HAMUR_E5117: {
    title: "requireAccessToken is used on a cached or prerendered route",
    message: "@hamur/auth: requireAccessToken cannot be used with cache or prerender: a stored answer is not checked",
    cause:
      "A cached or prerendered answer is stored once and sent without checking the token of the request that asks for it.",
    fix: "Remove the cache or prerender rule of the route, or do not require an access token there.",
  },
  HAMUR_E5118: {
    title: "The user session is written in a request with an access token",
    message: "@hamur/auth: a request with an access token has no user session to write",
    cause: "A request with an access token has no user session, so there is nothing to write.",
    fix: "Write the session in a request that has one, or leave the access-token request without a write.",
  },
  HAMUR_E5119: {
    title: "The user session is written in a WebSocket hook",
    message: "@hamur/auth: the user session is read-only in WebSocket hooks; write it in an HTTP request",
    cause: "A browser cannot set a cookie from a WebSocket hook, so the session is read-only there.",
    fix: "Write the session in an HTTP request.",
  },
  HAMUR_E5120: {
    title: "WebAuthn has no rpID in production",
    message: "@hamur/auth: webauthn needs auth.webauthn.rpID or server.allowedHosts in production",
    cause:
      "A passkey is bound to a relying party id, and in production neither `auth.webauthn.rpID` nor `server.allowedHosts` gives one.",
    fix: "Set `auth.webauthn.rpID`, or list the host in `server.allowedHosts`.",
  },
  HAMUR_E5121: {
    title: "HAMUR_KEY is not set",
    message: "@hamur/auth needs HAMUR_KEY (run hamur create-key --env, or set it in the deployment)",
    cause: "`@hamur/auth` seals its cookies and tokens with `HAMUR_KEY`, and the run has none.",
    fix: "Run `hamur create-key --env` for development, or set `HAMUR_KEY` in the deployment.",
  },
  HAMUR_E5122: {
    title: "A single-use feature has no session storage mount",
    message: "@hamur/auth: {name} needs the session storage mount for single-use {what}; set storage.session",
    cause:
      "A feature of `@hamur/auth`, or of a module the message names by its option, counts single use (passkey challenges, tokens, TOTP codes), and the app has no `session` storage mount to count on.",
    fix: "Set `storage.session`, with a driver that counts atomically.",
  },
  HAMUR_E5123: {
    title: "An auth option has an invalid value (wrong value without the value)",
    message: "{subject} must be {expected}",
    cause: "An `auth` option has a value the module does not accept. The message names the option and what it expects.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5124: {
    title: "An auth option has an invalid value (missing requirement)",
    message: "{subject} needs {requirement}",
    cause: "An `auth` option has a value the module does not accept. The message names the option and what it expects.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5125: {
    title: "An auth option has an invalid value (Cannot find auth.accessTokens.user …)",
    message: "Cannot find auth.accessTokens.user {user}",
    cause: "An `auth` option has a value the module does not accept. The message names the option and what it expects.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5126: {
    title: "An auth option has an invalid value (unknown key)",
    message: "{subject} has no {name} (it takes: {allowed})",
    cause: "An `auth` option has a value the module does not accept. The message names the option and what it expects.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5127: {
    title: "An auth option has an invalid value (value breaks a rule)",
    message: "{subject} {value} must be {expected}",
    cause: "An `auth` option has a value the module does not accept. The message names the option and what it expects.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5128: {
    title: "An auth option has an invalid value (value not accepted)",
    message: "{subject} {value} is not {expected}",
    cause: "An `auth` option has a value the module does not accept. The message names the option and what it expects.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5129: {
    title: "An auth option has an invalid value (auth.session.cookie cannot set …; use auth.session.maxAge)",
    message: "auth.session.cookie cannot set {key}; use auth.session.maxAge",
    cause: "An `auth` option has a value the module does not accept. The message names the option and what it expects.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5130: {
    title: "A function of @hamur/auth got an invalid argument (wrong value without the value)",
    message: "{subject} must be {expected}",
    cause:
      "A function or handler of `@hamur/auth` (`createAccessToken`, `createTotp`, `verifyTotp`, `createAuthToken`, `sendAuthLink`, `oauthHandler`, `webAuthnRegister` and the others) got a value it does not accept. The message names the function, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5131: {
    title: "A function of @hamur/auth got an invalid argument (missing requirement)",
    message: "{subject} needs {requirement}",
    cause:
      "A function or handler of `@hamur/auth` (`createAccessToken`, `createTotp`, `verifyTotp`, `createAuthToken`, `sendAuthLink`, `oauthHandler`, `webAuthnRegister` and the others) got a value it does not accept. The message names the function, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5132: {
    title: "A function of @hamur/auth got an invalid argument (unknown key)",
    message: "{subject} has no {name} (it takes: {allowed})",
    cause:
      "A function or handler of `@hamur/auth` (`createAccessToken`, `createTotp`, `verifyTotp`, `createAuthToken`, `sendAuthLink`, `oauthHandler`, `webAuthnRegister` and the others) got a value it does not accept. The message names the function, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5133: {
    title: "A function of @hamur/auth got an invalid argument (… takes an object)",
    message: "{name} takes an object",
    cause:
      "A function or handler of `@hamur/auth` (`createAccessToken`, `createTotp`, `verifyTotp`, `createAuthToken`, `sendAuthLink`, `oauthHandler`, `webAuthnRegister` and the others) got a value it does not accept. The message names the function, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5134: {
    title:
      "A callback of a @hamur/auth handler returned the wrong shape (… must return an array of { id, transports? } with a base64url id)",
    message: "{from} must return an array of {{ id, transports? }} with a base64url id",
    cause:
      "A callback the app gave to a WebAuthn handler (`excludeCredentials`, `allowCredentials`, `getUserHandle`) returned a value of another shape than the handler reads.",
    fix: "Return what the message asks for from the callback.",
  },
  HAMUR_E5135: {
    title:
      "A callback of a @hamur/auth handler returned the wrong shape (webAuthnRegister getUserHandle must return a base64url user handle of 1 to … bytes, or undefined)",
    message:
      "webAuthnRegister getUserHandle must return a base64url user handle of 1 to {MAX_HANDLE} bytes, or undefined",
    cause:
      "A callback the app gave to a WebAuthn handler (`excludeCredentials`, `allowCredentials`, `getUserHandle`) returned a value of another shape than the handler reads.",
    fix: "Return what the message asks for from the callback.",
  },
  HAMUR_E5136: {
    title: "The access_tokens table has no tenant_id column in an app with tenants",
    message: '@hamur/auth: table "access_tokens" has no column "tenant_id"; an app with tenants needs it',
    cause:
      "The app lists `site.tenants`, so every access token keeps the tenant it was made on, and no migration of the `default` connection gives `access_tokens` the column `tenant_id`.",
    fix: "Add a migration with `alter table access_tokens add column tenant_id text` and, for the tokens that are there, `update access_tokens set tenant_id = 'base'`, or the id of their tenant: a token without one is refused on every site.",
  },
} as const satisfies Record<string, DiagnosticRow>
