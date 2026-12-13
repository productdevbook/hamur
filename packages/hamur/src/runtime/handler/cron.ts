import type { StageName } from "../../pipeline/stages.ts"
import type { createCronEndpoint } from "../../server/cron-endpoint.ts"
import type { HamurEvent } from "../../server/event.ts"
import { stripBase } from "../../shared/url.ts"
import { handlerStep, type HandlerShared, type StepInput } from "./step.ts"

export interface CronContext {
  baseURL: string
  cronEndpoint: ReturnType<typeof createCronEndpoint> | undefined
  noStoreAnswers: WeakSet<HamurEvent>
  runsStage: (name: StageName, event?: HamurEvent) => boolean
}

export function buildCronContext({ baseURL, cronEndpoint, noStoreAnswers, runsStage }: HandlerShared): CronContext {
  return { baseURL, cronEndpoint, noStoreAnswers, runsStage }
}

export async function cronStep(
  context: CronContext,
  { event, url, pass, answersApi }: StepInput,
): Promise<Response | undefined> {
  const { baseURL, cronEndpoint, noStoreAnswers, runsStage } = context
  const cron =
    pass || !runsStage("serverRoutes", event)
      ? undefined
      : cronEndpoint?.(event, stripBase(url.pathname, baseURL) ?? "")
  if (cron) {
    answersApi(true)
    noStoreAnswers.add(event)
    return await cron
  }
  return undefined
}

export const cron = /* @__PURE__ */ handlerStep(buildCronContext, cronStep)
