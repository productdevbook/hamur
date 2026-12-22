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

/** Folds from the right: a before step's undefined runs the rest, `NEXT_STAGE` goes to `end`; an around step gets the rest as `next`. */
export function compose<C>(steps: readonly PlanStep<C>[], end: Composed<C> = toTail): Composed<C> {
  return steps.reduceRight<Composed<C>>(
    (rest, step) => (step.kind === "around" ? aroundLink(step, rest) : beforeLink(step, rest, end)),
    end,
  )
}

function aroundLink<C>(step: AroundStep<C>, rest: Composed<C>): Composed<C> {
  return (ctx, tail) => step.run(ctx, () => rest(ctx, tail))
}

function beforeLink<C>(step: BeforeStep<C>, rest: Composed<C>, end: Composed<C>): Composed<C> {
  const go = (answer: Answer | typeof NEXT_STAGE, ctx: C, tail: Tail<C>) =>
    answer === undefined ? rest(ctx, tail) : answer === NEXT_STAGE ? end(ctx, tail) : answer
  return (ctx, tail) => {
    const answer = step.run(ctx)
    return isPromise(answer) ? answer.then((value) => go(value, ctx, tail)) : go(answer, ctx, tail)
  }
}

export const goOn = (
  answer: MaybePromise<Response>,
  next: (response: Response) => MaybePromise<Response>,
): MaybePromise<Response> => (isPromise(answer) ? answer.then(next) : next(answer))

export function composeAnswer<C>(steps: readonly AnswerStep<C>[]): AnswerHalf<C> {
  return steps.reduceRight<AnswerHalf<C>>(
    (rest, step) => (ctx, response) => goOn(step.run(ctx, response), (value) => rest(ctx, value)),
    (_ctx, response) => response,
  )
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
