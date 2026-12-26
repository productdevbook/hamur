import type { Segment } from "../../server/answer-mask.ts"
import type { MaybePromise } from "../../shared/ready.ts"
import type { PlanContext } from "./plan.ts"

export type Answer = Response | undefined
export type { MaybePromise }

/** What a step gives to end its stage and go on to the stage after it, as the stage's `next()` does. */
export const NEXT_STAGE: unique symbol = Symbol("next stage")

/** Ends the request with a Response, or lets it go on with undefined. */
export interface BeforeStep<C = PlanContext> {
  name: string
  kind: "before"
  run(ctx: C): MaybePromise<Answer | typeof NEXT_STAGE>
}

/** Wraps what follows it. */
export interface AroundStep<C = PlanContext> {
  name: string
  kind: "around"
  run(ctx: C, next: () => MaybePromise<Answer>): MaybePromise<Answer>
}

export type PlanStep<C = PlanContext> = BeforeStep<C> | AroundStep<C>

export type AnswerHalf<C> = (ctx: C, response: Response) => MaybePromise<Response>

export interface AnswerStep<C = PlanContext> {
  name: string
  segment: Segment
  run(ctx: C, response: Response): MaybePromise<Response>
}

/** What runs when every step let the request go on. */
export type Tail<C> = (ctx: C) => MaybePromise<Answer>
export type Composed<C> = (ctx: C, tail: Tail<C>) => MaybePromise<Answer>

const isPromise = <T>(value: MaybePromise<T>): value is Promise<T> => value instanceof Promise

export const toTail = <C>(ctx: C, tail: Tail<C>): MaybePromise<Answer> => tail(ctx)

/** Run consecutive before steps in one frame. Each around step gets its own repeatable continuation. */
export function compose<C>(steps: readonly PlanStep<C>[], end: Composed<C> = toTail): Composed<C> {
  if (!steps.length) return end
  const chain = steps.slice()
  function resume(ctx: C, tail: Tail<C>, start: number): MaybePromise<Answer> {
    for (let i = start; i < chain.length; i++) {
      const step = chain[i]!
      if (step.kind === "around") return step.run(ctx, () => resume(ctx, tail, i + 1))
      const answer = step.run(ctx)
      if (isPromise(answer))
        return answer.then((value) =>
          value === undefined ? resume(ctx, tail, i + 1) : value === NEXT_STAGE ? end(ctx, tail) : value,
        )
      if (answer !== undefined) return answer === NEXT_STAGE ? end(ctx, tail) : answer
    }
    return end(ctx, tail)
  }
  return (ctx, tail) => resume(ctx, tail, 0)
}

/** Only a pending step needs a continuation. A synchronous chain stays in one stack frame. */
export function composeAnswer<C>(steps: readonly AnswerStep<C>[]): AnswerHalf<C> {
  const chain = steps.slice()
  function resume(ctx: C, response: Response, start: number): MaybePromise<Response> {
    for (let i = start; i < chain.length; i++) {
      const answer = chain[i]!.run(ctx, response)
      if (isPromise(answer)) return answer.then((value) => resume(ctx, value, i + 1))
      response = answer
    }
    return response
  }
  return (ctx, response) => resume(ctx, response, 0)
}

export const noAnswer = (): Answer => undefined

/** Runs a composed list with one catch: a synchronous throw and a rejection both reach `caught`. */
export function run<C>(
  composed: Composed<C>,
  ctx: C,
  caught: (ctx: C, error: unknown) => MaybePromise<Answer>,
  tail: Tail<C> = noAnswer,
): MaybePromise<Answer> {
  let answer: MaybePromise<Answer>
  try {
    answer = composed(ctx, tail)
  } catch (error) {
    return caught(ctx, error)
  }
  return isPromise(answer) ? answer.catch((error: unknown) => caught(ctx, error)) : answer
}
