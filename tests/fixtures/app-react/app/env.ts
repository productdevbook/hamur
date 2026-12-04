import { defineEnv } from "hamur"

export default defineEnv({
  API_SECRET: { default: "TOP_SECRET_DEFAULT" },
  API_BASE: { public: true, default: "/api" },
  FEATURE: { public: true, default: "false", schema: (raw: string | undefined) => raw === "true" },
})
