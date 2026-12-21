import type { StageName } from "../../pipeline/stages.ts"
import type { createCronEndpoint } from "../../server/cron-endpoint.ts"
import type { HamurEvent } from "../../server/event.ts"
import { stripBase } from "../../shared/url.ts"
import type { PlanContext, PlanFacts } from "./plan.ts"

export interface CronContext {
  baseURL: string
  cronEndpoint: ReturnType<typeof createCronEndpoint> | undefined
  noStoreAnswers: WeakSet<HamurEvent>
  runsStage: (name: StageName, event?: HamurEvent) => boolean
}

export function buildCronContext({ baseURL, cronEndpoint, noStoreAnswers, runsStage }: PlanFacts): CronContext {
  return { baseURL, cronEndpoint, noStoreAnswers, runsStage }
}

export async function cronStep(context: CronContext, ctx: PlanContext): Promise<Response | undefined> {
  const { event, url, pass } = ctx
  const { baseURL, cronEndpoint, noStoreAnswers, runsStage } = context
  const cron =
    pass || !runsStage("serverRoutes", event)
      ? undefined
      : cronEndpoint?.(event, stripBase(url.pathname, baseURL) ?? "")
  if (cron) {
    ctx.api = true
    noStoreAnswers.add(event)
    return await cron
  }
  return undefined
}
