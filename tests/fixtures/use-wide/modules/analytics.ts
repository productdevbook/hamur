import { defineModule } from "hamur/kit"

export default defineModule<{ enabled: boolean; level: number; tags: string[] }>({
  meta: { name: "analytics" },
  defaults: { enabled: true, level: 0, tags: [] },
  setup() {},
})
