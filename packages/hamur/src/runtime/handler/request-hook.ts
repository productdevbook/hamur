import type { AppHooks } from "../../app/hooks.ts"
import type { Hooks } from "../../hooks/index.ts"
import type { ServerHooks } from "../../server/plugin.ts"
import type { PlanContext, PlanFacts } from "./plan.ts"

export interface RequestHookContext {
  hooks: Hooks<ServerHooks & AppHooks>
}

export function buildRequestHookContext({ hooks }: PlanFacts): RequestHookContext {
  return { hooks }
}

export async function requestHookStep(context: RequestHookContext, { event, pass }: PlanContext): Promise<undefined> {
  const { hooks } = context
  if (!pass) await hooks.callHook("request", event)
  return undefined
}
