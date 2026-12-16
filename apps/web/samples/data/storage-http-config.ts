import { defineConfig } from "hamur"
import { http } from "hamur/storage"

export default defineConfig(() => ({
  framework: "react",
  storage: {
    shared: http({
      base: "https://data.example.com/_storage",
      headers: { authorization: `Bearer ${process.env.STORAGE_TOKEN}` },
    }),
  },
}))
