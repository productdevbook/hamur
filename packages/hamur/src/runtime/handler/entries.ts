import { entriesAsk } from "../../shared/prerender.ts"
import { entriesAnswer, type LoadersContext } from "./loaders.ts"
import { handlerStep, type HandlerShared, type StepInput } from "./step.ts"

export interface EntriesContext {
  loadersContext: LoadersContext
}

export function buildEntriesContext({ loadersContext }: HandlerShared): EntriesContext {
  return { loadersContext }
}

export async function entriesStep(context: EntriesContext, { request }: StepInput): Promise<Response | undefined> {
  const { loadersContext } = context
  const entriesAsked = entriesAsk(request)
  if (entriesAsked) return await entriesAnswer(loadersContext, entriesAsked)
  return undefined
}

export const entries = /* @__PURE__ */ handlerStep(buildEntriesContext, entriesStep)
