import { join } from "node:path"
import { toBase64Url } from "../../../../hamur/src/server/crypto/base64url.ts"
import { authenticate, createAuthenticator, FLAGS, register, type Algorithm } from "../../webauthn.ts"

/**
 * Writes the synthetic WebAuthn fixtures of this folder with the test-side authenticator of `../../webauthn.ts`; run
 * `bun packages/auth/test/fixtures/webauthn/generate.ts`. Each run makes new keys, so the files change as a whole.
 */
const RP_ID = "app.test"
const ORIGIN = "https://app.test"
const challenge = () => toBase64Url(crypto.getRandomValues(new Uint8Array(32)))

const cases: Array<{ name: string; algorithm: Algorithm; fmt: "none" | "packed"; counter: number; flags: number }> = [
  { name: "es256", algorithm: -7, fmt: "packed", counter: 5, flags: FLAGS.UP | FLAGS.UV },
  { name: "eddsa", algorithm: -8, fmt: "none", counter: 0, flags: FLAGS.UP | FLAGS.UV | FLAGS.BE | FLAGS.BS },
  { name: "ed25519", algorithm: -19, fmt: "packed", counter: 0, flags: FLAGS.UP | FLAGS.UV | FLAGS.BE },
  { name: "rs256", algorithm: -257, fmt: "none", counter: 1, flags: FLAGS.UP },
]

for (const { name, algorithm, fmt, counter, flags } of cases) {
  const authenticator = await createAuthenticator(algorithm, { counter })
  const userHandle = toBase64Url(crypto.getRandomValues(new Uint8Array(32)))
  const registration = { rpID: RP_ID, origin: ORIGIN, challenge: challenge() }
  const response = await register(authenticator, { ...registration, fmt, flags })
  const credential = {
    id: response.id,
    userHandle,
    publicKey: authenticator.jwk,
    algorithm,
    counter,
    transports: ["internal"],
    backupEligible: Boolean(flags & FLAGS.BE),
    backedUp: Boolean(flags & FLAGS.BS),
    userVerified: Boolean(flags & FLAGS.UV),
  }
  await Bun.write(
    join(import.meta.dir, `register-${name}.json`),
    `${JSON.stringify({ ...registration, user: { userName: "ada", userHandle }, response, credential }, null, 2)}\n`,
  )

  if (counter) authenticator.counter++
  const login = { rpID: RP_ID, origin: ORIGIN, challenge: challenge() }
  const assertion = await authenticate(authenticator, { ...login, flags, userHandle })
  await Bun.write(
    join(import.meta.dir, `authenticate-${name}.json`),
    `${JSON.stringify({ ...login, credential, counter: authenticator.counter, response: assertion }, null, 2)}\n`,
  )
}
