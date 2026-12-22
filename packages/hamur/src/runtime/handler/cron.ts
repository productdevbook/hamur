import type { StageName } from "../../pipeline/stages.ts"
import type { createCronEndpoint } from "../../server/cron-endpoint.ts"
import type { HamurEvent } from "../../server/event.ts"
import { stripBase } from "../../shared/url.ts"
import type { PlanFacts } from "./facts.ts"
import type { PlanContext } from "./plan.ts"

export interface CronContext {
  baseURL: string
  cronEndpoint: ReturnType<typeof createCronEndpoint> | undefined
  runsStage: (name: StageName, event?: HamurEvent) => boolean
}

export function buildCronContext({ baseURL, cronEndpoint, runsStage }: PlanFacts): CronContext {
  return { baseURL, cronEndpoint, runsStage }
}

export async function cronStep(context: CronContext, ctx: PlanContext): Promise<Response | undefined> {
  const { event, url } = ctx
  const { baseURL, cronEndpoint, runsStage } = context
  const cron = runsStage("serverRoutes", event)
    ? cronEndpoint?.(event, stripBase(url.pathname, baseURL) ?? "")
    : undefined
  if (cron) {
    ctx.api = true
    ctx.state.ownCacheControl = true
    return await cron
  }
  return undefined
}
