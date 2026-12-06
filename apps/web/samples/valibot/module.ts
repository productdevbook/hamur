import { defineModule, useLogger } from "hamur/kit"
import * as v from "valibot"

export default defineModule({
  meta: { name: "sitemap", configKey: "sitemap" },
  schema: v.object({ hostname: v.pipe(v.string(), v.url()) }),
  setup(options) {
    useLogger("sitemap").info(`serving /sitemap.xml for ${options.hostname}`)
  },
})
