import { requestOf, type RequestInput } from "../../shared/request-input.ts"
import { compose, composeAnswer, type AnswerStep, type MaybePromise, type PlanStep } from "./compose.ts"
import type { Platform } from "./response.ts"

/** What the steps of a platform share for one request. */
export class PlatformContext {
  /** The request the app answers; an open step may put another in its place. */
  input: RequestInput
  /** The request as the platform gave it. */
  readonly native: RequestInput
  readonly platform: Platform

  constructor(input: RequestInput, platform: Platform) {
    this.input = input
    this.native = platform.native ?? input
    this.platform = platform
  }

  get request(): Request {
    return requestOf(this.input)
  }

  set request(request: Request) {
    this.input = request
  }
}

/** What a preset runs around every answer of its server; an in-process request and `renderPage` run none of it. */
export interface PlatformSteps {
  /** Bun may serve a checked literal below this byte length without platform steps. */
  literalThreshold?: number
  /** Before the app sees the request; an answer of one is sent as it is. */
  open?: readonly PlanStep<PlatformContext>[]
  /** On the finished answer, in order. */
  finish?: readonly AnswerStep<PlatformContext>[]
}

type Answer = (request: RequestInput, platform: Platform) => MaybePromise<Response>

/** `app` between the open and the finish steps of the platform. */
export function throughPlatform({ open = [], finish = [] }: PlatformSteps, app: Answer) {
  const opened = compose(open)
  const finished = composeAnswer(finish)
  // An answer of `fallthrough` is `undefined`, which no step reads.
  const sent = (ctx: PlatformContext, response: Response): MaybePromise<Response> =>
    response ? finished(ctx, response) : response
  const answered = (ctx: PlatformContext): MaybePromise<Response> => {
    const { input, native, platform } = ctx
    const answer = app(
      input,
      input === native || platform.native ? platform : { ...platform, native: requestOf(native) },
    )
    return answer instanceof Promise ? answer.then((response) => sent(ctx, response)) : sent(ctx, answer)
  }
  return (request: RequestInput, platform: Platform = {}): MaybePromise<Response> =>
    opened(new PlatformContext(request, platform), answered) as MaybePromise<Response>
}

type InputFetch = (input: RequestInput, platform?: Platform) => Promise<Response>

/** Only the app handler accepts a deferred input. A preset can also be given an ordinary Web fetch handler. */
export const inputFetch = /* @__PURE__ */ new WeakMap<
  (request: Request, platform?: Platform) => Promise<Response>,
  InputFetch
>()
