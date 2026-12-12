import { join } from "node:path"
import { writeAppKey } from "../../build/app-key.ts"
import { createAppKey } from "../../server/crypto/app-key.ts"
import { defineCommand } from "../types.ts"

export const createKey = defineCommand({
  name: "create-key",
  summary: "Print a new app key (HAMUR_KEY), or write it to .env with --env",
  usage: "hamur create-key [root] [--env]",
  positional: "root",
  options: { env: { type: "boolean" } },
  async run({ root, values, out }) {
    if (values.env !== true) {
      out.line(createAppKey())
      return
    }
    const file = join(root, ".env")
    out.line(
      writeAppKey(root).status === "written" ? `Wrote HAMUR_KEY to ${file}` : `HAMUR_KEY is already set in ${file}`,
    )
  },
})
