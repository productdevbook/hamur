import { defineModule } from "hamur/kit"
import { setupMail } from "./build/setup.ts"
import { resolveOptions } from "./options.ts"
import type { MailConfig } from "./types.ts"

export default defineModule<MailConfig>({
  meta: { name: "mail", configKey: "mail" },
  setup(input, hamur) {
    setupMail(resolveOptions(input), hamur)
  },
})
