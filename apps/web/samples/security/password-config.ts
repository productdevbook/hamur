import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  preset: "bun",
  server: { passwordHash: { algorithm: "argon2id" } },
}))
