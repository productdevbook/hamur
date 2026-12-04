import { defineModule } from "hamur/kit"
import { setupNotifications } from "./build/setup.ts"
import { resolveOptions } from "./options.ts"
import type { NotificationsConfig } from "./types.ts"

export default defineModule<NotificationsConfig>({
  meta: { name: "notifications", configKey: "notifications" },
  setup(input, hamur) {
    setupNotifications(resolveOptions(input), hamur)
  },
})
