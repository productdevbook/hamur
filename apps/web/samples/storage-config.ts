import { defineConfig } from "hamur"
import { fs, sqlite } from "hamur/storage"

export default defineConfig(() => ({
  framework: "react",
  storage: {
    cache: fs({ base: ".data/cache" }),
    sessions: sqlite({ path: ".data/sessions.db" }),
  },
}))
