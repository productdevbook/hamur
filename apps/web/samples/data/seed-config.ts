import { defineConfig } from "hamur"

export default defineConfig(({ dev }) => ({
  framework: "react",
  ...(dev ? { tasks: { runOnStart: ["db:seed"] } } : {}),
}))
