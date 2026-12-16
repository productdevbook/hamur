import { defineConfig } from "hamur"
import { cloudflareKV, fs, memory } from "hamur/storage"

export default defineConfig(() => ({
  framework: "react",
  storage: {
    kv: cloudflareKV({ binding: "KV" }),
    cache: cloudflareKV({ binding: "CACHE" }),
  },
  devStorage: {
    kv: fs({ base: ".data/kv" }),
    cache: memory(),
  },
}))
