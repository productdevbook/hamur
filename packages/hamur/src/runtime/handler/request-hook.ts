import type { AppHooks } from "../../app/hooks.ts"
import type { Hooks } from "../../hooks/index.ts"
import type { ServerHooks } from "../../server/plugin.ts"
import { handlerStep, type HandlerShared, type StepInput } from "./step.ts"

export interface RequestHookContext {
  hooks: Hooks<ServerHooks & AppHooks>
}

export function buildRequestHookContext({ hooks }: HandlerShared): RequestHookContext {
  return { hooks }
}

export async function requestHookStep(context: RequestHookContext, { event, pass }: StepInput): Promise<undefined> {
  const { hooks } = context
  if (!pass) await hooks.callHook("request", event)
  return undefined
}

export const requestHook = /* @__PURE__ */ handlerStep(buildRequestHookContext, requestHookStep)
