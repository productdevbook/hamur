import type { HamurEvent } from "../server/event.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2103 } from "../shared/diagnostics/server/HAMUR_E2103.ts"

/** The stages of the default pipeline, in its order. */
export const STAGE_NAMES = ["staticFiles", "routeRules", "middleware", "serverRoutes", "pages", "notFound"] as const
export type StageName = (typeof STAGE_NAMES)[number]

/** What the server passes to `defineServer`'s `fetch` with each request. */
export interface PipelineContext {
  event: HamurEvent
  waitUntil(promise: Promise<unknown>): void
}

/** One step of a pipeline; `next()` runs the stages after it and resolves to their answer. */
export type Stage = (request: Request, ctx: PipelineContext, next: () => Promise<Response>) => Promise<Response>

/** `defineServer`'s `fetch`. */
export type PipelineFetch = (request: Request, ctx: PipelineContext) => Response | Promise<Response>

/** The app handler's own steps for one pass of a request, run by name. */
export type StepRunner = (name: StageName, next: () => Promise<Response>) => Promise<Response>

const runners = new WeakMap<HamurEvent, StepRunner>()
const stageNames = new WeakMap<Stage, StageName>()
const composed = new WeakMap<object, ReadonlySet<StageName>>()

/** Binds the steps of the pass that runs now; the returned function brings back the pass it interrupted, for a rewrite's target pass. */
export function bindSteps(event: HamurEvent, runner: StepRunner): () => void {
  const previous = runners.get(event)
  runners.set(event, runner)
  return () => void (previous ? runners.set(event, previous) : runners.delete(event))
}

function stepsOf(event: HamurEvent, name: StageName): StepRunner {
  const runner = runners.get(event)
  if (!runner)
    throw new TypeError(
      `${name}() of hamur/pipeline runs only in the fetch of defineServer, with the ctx the server passed it`,
    )
  return runner
}

export function builtInStage(name: StageName): Stage {
  const stage: Stage = (_request, ctx, next) => stepsOf(ctx.event, name)(name, next)
  stageNames.set(stage, name)
  return stage
}

const unreachable = (): Promise<Response> => Promise.reject(new Error("notFound() of hamur/pipeline has no next stage"))

export function compose(stages: Stage[]): (request: Request, ctx: PipelineContext) => Promise<Response> {
  for (const [index, stage] of stages.entries()) {
    if (typeof stage !== "function")
      throw new TypeError(
        `pipeline() argument ${index} must be a stage, a function of (request, ctx, next) (got ${stage === null ? "null" : typeof stage})`,
      )
  }
  const fetch = (request: Request, ctx: PipelineContext): Promise<Response> => {
    const from = async (index: number): Promise<Response> => {
      const stage = stages[index]
      if (!stage) return stepsOf(ctx.event, "notFound")("notFound", unreachable)
      let called = false
      return stage(request, ctx, () => {
        if (called) return Promise.reject(new DiagnosticError(HAMUR_E2103, {}))
        called = true
        return from(index + 1)
      })
    }
    return from(0)
  }
  composed.set(fetch, new Set(stages.flatMap((stage) => stageNames.get(stage) ?? [])))
  return fetch
}

/** The built-in stages a `pipeline(...)` holds; `undefined` for a `fetch` written by hand, which cannot be read without running it. */
export function composedStages(fetch: unknown): ReadonlySet<StageName> | undefined {
  return typeof fetch === "function" ? composed.get(fetch) : undefined
}
