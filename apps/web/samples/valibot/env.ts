import { defineEnv } from "hamur"
import * as v from "valibot"

export default defineEnv({
  API_URL: { schema: v.pipe(v.string(), v.url()) },
  PORT: { schema: v.pipe(v.string(), v.toNumber(), v.integer(), v.minValue(1)), default: "3000" },
  LOG_LEVEL: { schema: v.picklist(["debug", "info", "warn"]), default: "info" },
})
