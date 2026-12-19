import { useBlob } from "@hamur/blob/server"
import { enqueue, type TaskName } from "hamur/server"
import type { SiteExports } from "./export.ts"

/** The archives of the app's sites, made by `cms:export`. */
export const siteExports: SiteExports = {
  store: useBlob,
  start: (run) => enqueue("cms:export" as TaskName, run as never),
}
