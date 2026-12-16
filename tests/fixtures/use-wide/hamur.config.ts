import { defineConfig } from "hamur"
import base from "./layers/base/hamur.config.ts"
import analytics from "./modules/analytics.ts"
import cache from "./modules/cache.ts"
import cron from "./modules/cron.ts"
import csp from "./modules/csp.ts"

export default defineConfig(({ dev, mode }) => ({
  framework: "html",
  ssr: !dev,
  use: [
    base(),
    analytics({ enabled: !dev, level: 0, tags: [mode] }),
    cache({ enabled: !dev, level: 1, tags: [mode] }),
    cron({ enabled: !dev, level: 2, tags: [mode] }),
    csp({ enabled: !dev, level: 3, tags: [mode] }),
  ],
}))
