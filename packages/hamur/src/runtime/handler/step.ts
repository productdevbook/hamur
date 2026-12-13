import type { RouteRule } from "../../config/types.ts"
import type { HamurEvent } from "../../server/event.ts"
import type { DispatchContext } from "./dispatch.ts"

export type HandlerShared = Omit<DispatchContext, "handlerSteps">

export interface StepInput {
  request: Request
  event: HamurEvent
  url: URL
  rule: RouteRule
  pass: boolean
  answersApi: (value: boolean) => void
}

export type StepAnswer = (input: StepInput) => Promise<Response | undefined> | Response | undefined

export type HandlerStep = (shared: HandlerShared) => StepAnswer

export function handlerStep<C>(
  build: (shared: HandlerShared) => C,
  step: (context: C, input: StepInput) => Promise<Response | undefined> | Response | undefined,
): HandlerStep {
  return (shared) => {
    const context = build(shared)
    return (input) => step(context, input)
  }
}
