import { defineConfig, env } from "hamur"
import blob from "@hamur/blob"

export default defineConfig(() => ({
  framework: "react",
  use: [
    blob({
      driver: "s3",
      bucket: "uploads",
      endpoint: "https://ACCOUNT.r2.cloudflarestorage.com",
      region: "auto",
      accessKeyId: env("S3_KEY"),
      secretAccessKey: env("S3_SECRET"),
      dev: { driver: "fs", base: ".data/blob" },
    }),
  ],
}))
