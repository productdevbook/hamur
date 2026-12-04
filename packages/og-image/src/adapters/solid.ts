import { useApp, useRoute, useSeoMeta } from "@hamur/adapter-solid"
import type { OgImageInput, OgTemplates } from "../template.ts"
import { appOfCall, recordCall, stateSeo } from "../runtime/call.ts"

export type { OgImageInput, OgTemplates }

export function defineOgImage<N extends keyof OgTemplates = "Default">(input?: OgImageInput<N>): void {
  const app = appOfCall(useApp)
  const route = useRoute()
  useSeoMeta(recordCall(app, input) ? {} : () => stateSeo(app, route().path))
}
