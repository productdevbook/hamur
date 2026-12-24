# auth

A sign-in on React (`@hamur/adapter-react`) with `@hamur/auth`: registration, a password login, GitHub OAuth and passkeys, a page and a handler that need a session, and the session shown in the layout. The guide is [Auth](https://github.com/productdevbook/hamur/blob/main/apps/web/content/10.6-auth.md).

[Open it in the playground](https://play.hamur.dev/github/productdevbook/hamur/tree/main/examples/auth).

| URL                                                       | What                                                                                                                                                                                                  |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                                                       | the home page; `AuthState` shows who is signed in once the session is read                                                                                                                            |
| `/login`                                                  | `guest` route middleware; a password form that posts to `POST /auth/login`, and a GitHub link                                                                                                         |
| `/register`                                               | `guest` route middleware; a form that posts to `POST /auth/register`                                                                                                                                  |
| `/account`                                                | needs a session: the `/account/**` request step of `server/index.ts` sends a logged-out visitor to `/login?redirect=%2Faccount`, and the `auth` route middleware does the same on a client navigation |
| `/passkey`                                                | `useWebAuthn`: sign in with a passkey, or add one when signed in                                                                                                                                      |
| `POST /auth/login`                                        | `login`: `{ email, password }`, at most 5 attempts a minute per address and email; verifies with `verifyPassword`, hashes again when `needsRehash` says so                                            |
| `POST /auth/register`                                     | `register`: `{ name, email, password }`, under the same attempt limit; hashes the password with `hashPassword`, answers 409 when the email or name is taken, and signs the new account in             |
| `DELETE /_hamur/auth/session`                             | served by the module: logs out; the layout's button calls it through `clear()`                                                                                                                        |
| `GET /auth/github`                                        | `githubLogin`: `oauthGitHub`; `?redirect=` is kept in a signed cookie and used only when it is an app path                                                                                            |
| `POST /auth/passkey/register`, `POST /auth/passkey/login` | `webAuthnRegister` and `webAuthnAuthenticate`                                                                                                                                                         |
| `GET /api/profile`                                        | `profile`: the data, behind `requireUser` on the handler itself                                                                                                                                       |

Sessions live on the `session` storage mount (`auth.session.storage` in `hamur.config.ts`), so the cookie holds only an id and logging out ends the session on the server too: the old cookie no longer opens anything. A form post from another site to any of these routes gets a 403 from the origin check.

The demo account is `ada@example.com` with the password `analytical-engine`; it and the other accounts live in memory (`server/users.ts`), which stands in for your database.

## Run it

Install once at the repository root with `bun install`, then in this folder:

```sh
hamur create-key --env   # writes HAMUR_KEY to .env (git-ignored), which seals the session, OAuth and passkey cookies
bun run dev              # dev server with hot reload on http://localhost:3000
bun run build            # production build into .output/
bun run preview          # serves .output/ on http://localhost:3000; needs HAMUR_KEY in the environment
```

- GitHub: create an OAuth app with the callback URL `http://localhost:3000/auth/github`, then set `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` in `.env`. `app/env.ts` declares both and `hamur.config.ts` reads them with `env("NAME")` at server start.
- Passkeys: `auth.webauthn.rpID` in `hamur.config.ts` is `localhost` and its origin is `http://localhost:3000`; change both for a real host.
- The secrets, `HAMUR_KEY` and the GitHub ones, are read from the environment; no file of this folder holds one. The built server does not start without `HAMUR_KEY`.
- The sessions and the passkey challenges are on the `session` storage mount, which is `fs` under `.data/sessions` here. Several processes or machines need `redis`, `db` or `sqlite`.
