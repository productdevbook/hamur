import { defineModule, useLogger, useHamur } from "hamur/kit"
import type { Logger } from "hamur/kit"

const log: Logger = useLogger("my-module")

export default defineModule({
  setup() {
    log.info("preset chosen", { preset: useHamur().options.preset })
    log.warn("this module is experimental")
  },
})
