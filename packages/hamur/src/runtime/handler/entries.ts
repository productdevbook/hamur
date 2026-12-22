import { entriesAsk } from "../../shared/prerender.ts"
import { entriesAnswer, type LoadersContext } from "./loaders.ts"
import type { PlanFacts } from "./facts.ts"
import type { PlanContext } from "./plan.ts"

export interface EntriesContext {
  loadersContext: LoadersContext
}

export function buildEntriesContext({ loadersContext }: PlanFacts): EntriesContext {
  return { loadersContext }
}

export async function entriesStep(context: EntriesContext, { request }: PlanContext): Promise<Response | undefined> {
  const { loadersContext } = context
  const entriesAsked = entriesAsk(request)
  if (entriesAsked) return await entriesAnswer(loadersContext, entriesAsked)
  return undefined
}
