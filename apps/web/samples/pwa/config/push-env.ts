import { defineEnv } from "hamur"

export default defineEnv({
  VAPID_PUBLIC_KEY: { public: true, static: true },
  VAPID_PRIVATE_KEY: {},
})
