import type { DiagnosticRow } from "./row.ts"
import { HAMUR_E5103 } from "./auth/HAMUR_E5103.ts"
import { HAMUR_E5122 } from "./auth/HAMUR_E5122.ts"
import { HAMUR_W5106 } from "./auth/HAMUR_W5106.ts"
import { HAMUR_E5107 } from "./auth/HAMUR_E5107.ts"
import { HAMUR_E5113 } from "./auth/HAMUR_E5113.ts"
import { HAMUR_E5115 } from "./auth/HAMUR_E5115.ts"
import { HAMUR_E5116 } from "./auth/HAMUR_E5116.ts"
import { HAMUR_E5117 } from "./auth/HAMUR_E5117.ts"
import { HAMUR_E5118 } from "./auth/HAMUR_E5118.ts"
import { HAMUR_E5119 } from "./auth/HAMUR_E5119.ts"
import { HAMUR_E5120 } from "./auth/HAMUR_E5120.ts"
import { HAMUR_E5121 } from "./auth/HAMUR_E5121.ts"

export {
  HAMUR_E5103,
  HAMUR_E5122,
  HAMUR_W5106,
  HAMUR_E5107,
  HAMUR_E5113,
  HAMUR_E5115,
  HAMUR_E5116,
  HAMUR_E5117,
  HAMUR_E5118,
  HAMUR_E5119,
  HAMUR_E5120,
  HAMUR_E5121,
}

export const DIAGNOSTICS = {
  HAMUR_E5101: {
    title: "An auth option has an invalid value",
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
    message: HAMUR_E5103,
    cause:
      "A feature of `@hamur/auth` counts single use (passkey challenges, tokens), and the `session` storage mount cannot count atomically on this preset. The mount is encrypted, or its driver is not atomic.",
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
    message: HAMUR_W5106,
    cause:
      "Single-use tokens and challenges count on the `session` mount in one process only (the driver is `memory` or `fs`). With several processes, a token could be used twice.",
    fix: "Run one process, or mount `storage.session` with a driver that counts atomically.",
  },
  HAMUR_E5107: {
    title: "sendAuthLink is used without @hamur/mail",
    message: HAMUR_E5107,
    cause:
      "A server file imports `sendAuthLink` from `@hamur/auth/server`, which sends through `@hamur/mail`, and `@hamur/mail` is not in `modules`.",
    fix: "Install `@hamur/mail`, add it to `modules` and set `mail`, or mail a `createAuthToken` link with your own mailer.",
  },
  HAMUR_E5108: {
    title: "auth.accessTokens is set without @hamur/db",
    message: "@hamur/auth: auth.accessTokens needs @hamur/db in modules",
    cause: "Access tokens are rows of the app's table `access_tokens`, and `@hamur/db` is not in `modules`.",
    fix: "Install `@hamur/db` and add it to `modules`, or remove `auth.accessTokens`.",
  },
  HAMUR_E5109: {
    title: "The access_tokens table is missing or lacks a column",
    message: "@hamur/auth: {problem}",
    cause:
      "`auth.accessTokens` is set, and the migrations of the `default` connection do not give the app the table that access tokens are stored in.",
    fix: "Add a migration that creates `access_tokens` with the columns the `@hamur/auth` reference lists.",
  },
  HAMUR_E5110: {
    title: "A function of @hamur/auth got an invalid argument",
    cause:
      "A function or handler of `@hamur/auth` (`createAccessToken`, `createTotp`, `verifyTotp`, `createAuthToken`, `sendAuthLink`, `oauthHandler`, `webAuthnRegister` and the others) got a value it does not accept. The message names the function, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5111: {
    title: "A function of @hamur/auth needs an option that is not set",
    cause:
      "A handler of `@hamur/auth` needs another option or callback, such as `onSuccess`, `getCredential`, `validateUser`, `pkce` or `clientSecret`, and the app did not give it. The message names the option.",
    fix: "Give the option the message names.",
  },
  HAMUR_E5112: {
    title: "A callback of a @hamur/auth handler returned the wrong shape",
    cause:
      "A callback the app gave to a WebAuthn handler (`excludeCredentials`, `allowCredentials`, `getUserHandle`) returned a value of another shape than the handler reads.",
    fix: "Return what the message asks for from the callback.",
  },
  HAMUR_E5113: {
    title: "oauthHandler with form_post runs under hamur dev without https",
    message: HAMUR_E5113,
    cause:
      "The `form_post` response mode sets its flow cookie with `SameSite=None`, which a browser drops without `Secure`, and `hamur dev` serves plain http.",
    fix: "Set `devServer.https`, or use the `query` response mode.",
  },
  HAMUR_E5114: {
    title: "oauthHandler with form_post has no origin check that allows the provider",
    cause:
      "With the `form_post` response mode the provider posts to the callback route from its own origin, and the route's `originCheck.allow` does not list it, so the post is refused.",
    fix: "Add the provider's origin to `originCheck.allow` of the callback route in `routeRules`.",
  },
  HAMUR_E5115: {
    title: "requireAccessToken is used without auth.accessTokens.user",
    message: HAMUR_E5115,
    cause: "Access tokens belong to a user, and `auth.accessTokens.user` is not set in the config.",
    fix: "Set `auth.accessTokens.user` to the file that reads the user, or remove the access tokens.",
  },
  HAMUR_E5116: {
    title: "The session user has no id an access token can use",
    message: HAMUR_E5116,
    cause:
      "`createAccessToken` stores the token for the session user's `id`, and the user the app put in the session has none that is a non-empty string or a number.",
    fix: "Put a non-empty string or a number in `id` of the session user.",
  },
  HAMUR_E5117: {
    title: "requireAccessToken is used on a cached or prerendered route",
    message: HAMUR_E5117,
    cause:
      "A cached or prerendered answer is stored once and sent without checking the token of the request that asks for it.",
    fix: "Remove the cache or prerender rule of the route, or do not require an access token there.",
  },
  HAMUR_E5118: {
    title: "The user session is written in a request with an access token",
    message: HAMUR_E5118,
    cause: "A request with an access token has no user session, so there is nothing to write.",
    fix: "Write the session in a request that has one, or leave the access-token request without a write.",
  },
  HAMUR_E5119: {
    title: "The user session is written in a WebSocket hook",
    message: HAMUR_E5119,
    cause: "A browser cannot set a cookie from a WebSocket hook, so the session is read-only there.",
    fix: "Write the session in an HTTP request.",
  },
  HAMUR_E5120: {
    title: "WebAuthn has no rpID in production",
    message: HAMUR_E5120,
    cause:
      "A passkey is bound to a relying party id, and in production neither `auth.webauthn.rpID` nor `server.allowedHosts` gives one.",
    fix: "Set `auth.webauthn.rpID`, or list the host in `server.allowedHosts`.",
  },
  HAMUR_E5121: {
    title: "HAMUR_KEY is not set",
    message: HAMUR_E5121,
    cause: "`@hamur/auth` seals its cookies and tokens with `HAMUR_KEY`, and the run has none.",
    fix: "Run `hamur create-key --env` for development, or set `HAMUR_KEY` in the deployment.",
  },
  HAMUR_E5122: {
    title: "A single-use feature has no session storage mount",
    message: HAMUR_E5122,
    cause:
      "A feature of `@hamur/auth` counts single use (passkey challenges, tokens, TOTP codes), and the app has no `session` storage mount to count on.",
    fix: "Set `storage.session`, with a driver that counts atomically.",
  },
} as const satisfies Record<string, DiagnosticRow>
