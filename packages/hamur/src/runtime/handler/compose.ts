import { hookList, type Hooks, type HooksShape } from "../../hooks/index.ts"
import type { EventInternals } from "../../server/event.ts"
import type { Segment } from "../../server/answer-mask.ts"
import { attempt, pending, whenReady, type MaybePromise } from "../../shared/ready.ts"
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

export { attempt, pending, whenReady }

/** A server hook consumes its snapshot in order, suspending only on a listener that has work left. */
export function runHook<T extends HooksShape<T>, K extends keyof T>(
  hooks: Hooks<T>,
  name: K,
  ...args: Parameters<T[K]>
): MaybePromise<undefined> {
  const list = hookList(hooks, name)
  if (!list) return hooks.callHook(name, ...args).then(() => undefined)
  let index = 0
  const resume = (): MaybePromise<undefined> => {
    while (index < list.length) {
      const wait = pending(list[index++]!.fn(...args))
      if (wait) return wait.then(resume)
    }
    return undefined
  }
  return resume()
}

/** A caller may drop next(), even when the rest threw before giving it a promise. */
export function nextPromise<T>(state: EventInternals, work: () => MaybePromise<T>): Promise<T> {
  let result: Promise<T>
  const nested = state.insideNext === true
  state.insideNext = true
  try {
    result = Promise.resolve(work()) as Promise<T>
  } catch (error) {
    result = Promise.reject(error)
  } finally {
    state.insideNext = nested
  }
  void result.catch(ignore)
  return result
}

const ignore = () => {}

export const toTail = <C>(ctx: C, tail: Tail<C>): MaybePromise<Answer> => tail(ctx)

/** Run consecutive before steps in one frame. Each around step gets its own repeatable continuation. */
export function compose<C>(steps: readonly PlanStep<C>[], end: Composed<C> = toTail): Composed<C> {
  if (!steps.length) return end
  const chain = steps.slice()
  function resume(ctx: C, tail: Tail<C>, start: number): MaybePromise<Answer> {
    for (let i = start; i < chain.length; i++) {
      const step = chain[i]!
      if (step.kind === "around") {
        const answer = step.run(ctx, () => resume(ctx, tail, i + 1))
        return pending(answer) ?? answer
      }
      const answer = step.run(ctx)
      if (answer === undefined) continue
      if (answer === NEXT_STAGE) return end(ctx, tail)
      const wait = pending(answer)
      if (wait)
        return wait.then((value) =>
          value === undefined ? resume(ctx, tail, i + 1) : value === NEXT_STAGE ? end(ctx, tail) : value,
        )
      return answer as Response
    }
    return end(ctx, tail)
  }
  return (ctx, tail) => resume(ctx, tail, 0)
}

export const goOn = <C>(ctx: C, answer: MaybePromise<Response>, next: AnswerHalf<C>): MaybePromise<Response> => {
  return answer instanceof Promise ? answer.then((value) => next(ctx, value)) : next(ctx, answer)
}

/** Only a pending step needs a continuation. A synchronous chain stays in one stack frame. */
export function composeAnswer<C>(steps: readonly AnswerStep<C>[]): AnswerHalf<C> {
  const chain = steps.slice()
  function resume(ctx: C, response: Response, start: number): MaybePromise<Response> {
    for (let i = start; i < chain.length; i++) {
      const answer = chain[i]!.run(ctx, response)
      const wait = pending(answer)
      if (wait) return wait.then((value) => resume(ctx, value, i + 1))
      response = answer as Response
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
  return answer instanceof Promise ? answer.catch((error: unknown) => caught(ctx, error)) : answer
}
