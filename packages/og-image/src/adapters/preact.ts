import { useApp, useRoute, useSeoMeta } from "@hamur/adapter-preact"
import type { OgImageInput, OgTemplates } from "../template.ts"
import { appOfCall, recordCall, stateSeo } from "../runtime/call.ts"

export type { OgImageInput, OgTemplates }

export function defineOgImage<N extends keyof OgTemplates = "Default">(input?: OgImageInput<N>): void {
  const app = appOfCall(useApp)
  const path = useRoute().path
  useSeoMeta(recordCall(app, input) ? {} : stateSeo(app, path))
}
