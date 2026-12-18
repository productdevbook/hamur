/// <reference path="../env.d.ts" />
import { tagIndex } from "#hamur/cms/tag-index"
import { definePlugin, defineServer, useLogger } from "hamur/server"
import { diagnostic } from "hamur/server/internal"
import { HAMUR_W7117 } from "../diagnostics/HAMUR_W7117.ts"

export default defineServer({
  plugins: [
    definePlugin(() => {
      if (import.meta.dev || import.meta.prerender) return
      if (tagIndex.inProcess !== undefined)
        useLogger()
          .child({ name: "cms" })
          .warn(diagnostic(HAMUR_W7117, { driver: tagIndex.inProcess }))
    }),
  ],
})
