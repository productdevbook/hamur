import { type JSXOutput, Pending, type Signal, component$, useComputed$, useServerData } from "@qwik.dev/core"
import { isServer } from "@qwik.dev/core/build"
import { settledOf } from "hamur/adapter"
import type { Context } from "./routing.tsx"
import { isScriptFree } from "./script-free.ts"

const settled = (value: unknown): boolean =>
  typeof (value as PromiseLike<unknown> | null)?.then !== "function" ||
  settledOf(value as PromiseLike<unknown>) !== undefined

export interface AwaitProps {
  /** The promise, usually a deferred value of the route's loader; the content shows once it settled. */
  value?: unknown
  /** Shown while `value` is pending. */
  fallback?: JSXOutput
  children?: JSXOutput
}

/** Renders what its promise resolves to; the promise is the content, which a settled `value` lets through. */
const Settled = component$((props: { content: Promise<JSXOutput> }) => <>{props.content}</>)

/**
 * Renders `fallback`, streams on, and swaps the content in when `value` settles; a rejected `value` throws into the nearest
 * boundary. The content reads the value with `useDeferred`. On the server a page with `meta.scripts: false` awaits `value` in place, with
 * no `Pending`, and so does a `value` that already settled (an answer sent whole, which the core renders once its deferred values settled).
 * A plain function, not a `component$`: the content of a `component$` is a slot, which Qwik renders where it is not claimed
 * and so waits for before the first flush.
 */
export function Await(props: AwaitProps): JSXOutput {
  const served = useServerData<Context>("hamur")
  const content = <Settled content={Promise.resolve(props.value).then(() => props.children)} />
  if (isServer && served && (isScriptFree(served) || settled(props.value))) return content
  const fallback = props.fallback ?? null
  return <Pending fallback$={() => fallback}>{content}</Pending>
}

/** `promise` as a signal that reads its value once it settled; read it inside `Await`. */
export function useDeferred<T>(promise: T): Readonly<Signal<Awaited<T>>> {
  return useComputed$(() => promise)
}
