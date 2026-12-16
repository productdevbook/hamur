import { defineConfig } from "hamur"
import { fs } from "hamur/storage"

export default defineConfig(() => ({
  framework: "react",
  storage: { todos: fs({ base: ".data/todos" }) },
}))
