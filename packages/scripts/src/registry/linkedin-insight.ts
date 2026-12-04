import { globals, inputSchema, numericId } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface LinkedinInsightInput {
  /** The partner id of the Insight Tag. */
  id: string | number
}

export interface LinkedinInsightApi {
  lintrk: (command: "track", parameters: { conversion_id: number }) => void
}

type LintrkShim = ((command: string, parameters?: unknown) => void) & { q: unknown[] }

/** The Insight Tag's `insight.min.js` with `_linkedin_partner_id`, `_linkedin_data_partner_ids` and the `lintrk` queue of its snippet. */
const linkedinInsight: ScriptRegistryEntry<LinkedinInsightInput, LinkedinInsightApi> = {
  name: "linkedinInsight",
  schema: /* @__PURE__ */ inputSchema<LinkedinInsightInput>({
    id: { required: true, check: numericId },
  }),
  script: () => ({ src: "https://snap.licdn.com/li.lms-analytics/insight.min.js", crossorigin: false }),
  setup({ id }, window) {
    const page = globals(window)
    page._linkedin_partner_id = String(id)
    ;(page._linkedin_data_partner_ids ??= []).push(String(id))
    if (!page.lintrk) {
      const lintrk = function (command: string, parameters?: unknown) {
        lintrk.q.push([command, parameters])
      } as unknown as LintrkShim
      lintrk.q = []
      page.lintrk = lintrk
    }
  },
  use() {
    const lintrk = globals(window).lintrk
    return typeof lintrk === "function" ? { lintrk } : undefined
  },
  trigger: "client",
  hosts: ["snap.licdn.com", "px.ads.linkedin.com"],
}

export default linkedinInsight
