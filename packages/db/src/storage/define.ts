import { fileURLToPath } from "node:url"
import { defineStorageDriver } from "hamur/storage"
import type { DbStorageOptions } from "./driver.ts"

/** The presets of every connector; each connection's connector is checked against the preset by the db module. */
const PRESETS = ["bun", "node", "static", "vercel", "netlify", "cloudflare"]

/** A storage mount on a `db.connections` table: `storage: { sessions: dbStorage({ connection: "main" }) }`. */
export const dbStorage = defineStorageDriver<DbStorageOptions>({
  driver: fileURLToPath(new URL("./index.ts", import.meta.url)),
  presets: PRESETS,
})
