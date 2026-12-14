import { defineEnv } from "hamur"

export default defineEnv({
  DOCS_URL: { public: true, static: true, default: "https://docs.example.com" },
})
