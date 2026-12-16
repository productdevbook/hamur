import { defineConfig, env } from "hamur"
import { defineStorageDriver, fs, memory } from "hamur/storage"

const mongodb = defineStorageDriver<{ url: string; database: string }>({
  driver: "./server/drivers/mongodb.ts",
  presets: ["bun", "node"],
})
const uploadthing = defineStorageDriver({
  driver: "./server/drivers/uploadthing.ts",
  presets: ["bun", "node", "vercel"],
})

export default defineConfig(() => ({
  framework: "react",
  storage: {
    notes: mongodb({ url: env("MONGO_URL"), database: "app" }),
    files: uploadthing({}),
  },
  devStorage: {
    notes: fs({ base: ".data/notes" }),
    files: memory(),
  },
}))
