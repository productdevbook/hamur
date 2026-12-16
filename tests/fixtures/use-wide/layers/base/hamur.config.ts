import { defineConfig } from "hamur"
import shared from "../shared/hamur.config.ts"
import fonts from "../../modules/fonts.ts"
import icons from "../../modules/icons.ts"
import mail from "../../modules/mail.ts"
import metrics from "../../modules/metrics.ts"

export default defineConfig(({ mode }) => ({
  use: [
    shared(),
    fonts({ level: 4, tags: [mode] }),
    icons({ level: 5, tags: [mode] }),
    mail({ level: 6, tags: [mode] }),
    metrics({ level: 7, tags: [mode] }),
  ],
}))
