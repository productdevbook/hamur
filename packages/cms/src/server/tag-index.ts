/// <reference path="../env.d.ts" />
import { tagIndex } from "#hamur/cms/tag-index"
import { definePlugin, useLogger } from "hamur/server"
import { diagnostic } from "hamur/server/internal"
import { HAMUR_W7117 } from "../diagnostics/HAMUR_W7117.ts"

/** The server plugin that warns at start of a tag index kept in one process. */
export const warnTagIndex = definePlugin(() => {
  if (import.meta.dev || import.meta.prerender) return
  if (tagIndex.inProcess !== undefined)
    useLogger()
      .child({ name: "cms" })
      .warn(diagnostic(HAMUR_W7117, { driver: tagIndex.inProcess }))
})
