import { compose, composeAnswer, type AnswerStep, type MaybePromise, type PlanStep } from "./plan.ts"
import type { Platform } from "./response.ts"

/** What the steps of a platform share for one request. */
export interface PlatformContext {
  /** The request the app answers; an open step may put another in its place. */
  request: Request
  /** The request as the platform gave it. */
  readonly native: Request
  readonly platform: Platform
}

/** What a preset runs around every answer of its server; an in-process request and `renderPage` run none of it. */
export interface PlatformSteps {
  /** Before the app sees the request; an answer of one is sent as it is. */
  open?: readonly PlanStep<PlatformContext>[]
  /** On the finished answer, in order. */
  finish?: readonly AnswerStep<PlatformContext>[]
}

type Serve = (request: Request, platform: Platform) => MaybePromise<Response>

/** `serve` between the open and the finish steps of the platform. */
export function throughPlatform({ open = [], finish = [] }: PlatformSteps, serve: Serve) {
  const opened = compose(open)
  const finished = composeAnswer(finish)
  // An answer of `fallthrough` is `undefined`, which no step reads.
  const sent = (ctx: PlatformContext, response: Response): MaybePromise<Response> =>
    response ? finished(ctx, response) : response
  const answered = (ctx: PlatformContext): MaybePromise<Response> => {
    const { request, native, platform } = ctx
    const answer = serve(request, request === native || platform.native ? platform : { ...platform, native })
    return answer instanceof Promise ? answer.then((response) => sent(ctx, response)) : sent(ctx, answer)
  }
  return (request: Request, platform: Platform = {}): MaybePromise<Response> =>
    opened({ request, native: platform.native ?? request, platform }, answered) as MaybePromise<Response>
}
