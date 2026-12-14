import { defineEnv } from "hamur"

export default defineEnv({
  SMOKE_UPSTREAM: { public: true, static: true, default: "https://example.com" },
})
