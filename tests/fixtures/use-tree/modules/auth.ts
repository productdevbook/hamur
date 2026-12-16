import { defineModule } from "hamur/kit"

export default defineModule<{ providers: Array<"github" | "google">; session: { maxAge: number } }>({
  meta: { name: "auth" },
  defaults: { providers: [], session: { maxAge: 86400 } },
  setup() {},
})
