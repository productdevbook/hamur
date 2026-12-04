import type { PasswordBackend } from "./index.ts"
import subtle from "./subtle.ts"

const backend: PasswordBackend = {
  ...subtle,
  argon2id: {
    hash: (password) => Bun.password.hash(password, { algorithm: "argon2id" }),
    verify: (password, hash) => Bun.password.verify(password, hash, "argon2id"),
  },
}

export default backend
