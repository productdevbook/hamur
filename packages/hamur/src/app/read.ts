import type { ClientRuntimeConfig } from "./app.ts"
import type { Serialized, NotSerializable } from "./serialized.ts"
import type { Handler } from "./server-function.ts"

declare const value: unique symbol

/** A place in the URL a read's input takes a value from: what `param()` and `searchParam()` give. */
export interface ReadSource<out T> {
  /** Never set: carries the type of the value. */
  readonly [value]: T
}

/** An input of type `T` with a `ReadSource` of the same type allowed in place of any value in it. */
export type ReadInput<T> =
  | T
  | ReadSource<T>
  | (T extends readonly (infer E)[]
      ? readonly ReadInput<E>[]
      : T extends object
        ? { readonly [K in keyof T]: ReadInput<T[K]> }
        : never)

/** What a function of `app/` gets beside its input in `read`, and what the function of a keyed `useAsyncData` gets. */
export interface ReadContext {
  /** Aborted when a newer run replaces this one, or when nothing needs its value any more. */
  readonly signal: AbortSignal
  /** What `useRuntimeConfig()` returns. */
  readonly runtimeConfig: ClientRuntimeConfig
}

// `NoInfer` is around the whole union: inside `ReadInput` it would keep an input that may be `undefined` from distributing.
type ReadArgs<I, Lazy> = undefined extends I
  ? [input?: NoInfer<ReadInput<I>>, options?: { lazy?: Lazy }]
  : [input: NoInfer<ReadInput<I>>, options?: { lazy?: Lazy }]

/** A handler's answer is typed as serialized already, except the files and streams that only a direct call carries. */
type ReadValue<F, O> =
  O extends AsyncIterable<unknown>
    ? NotSerializable<"not serializable: data is a stream; the payload cannot carry it">
    : F extends Handler<any, any>
      ? O extends Blob | Response
        ? Serialized<O>
        : O
      : Serialized<O>

/** One read of a page: the function, its input and whether the page waits for it. */
export interface Read<O, Lazy extends boolean = false> {
  readonly fn: (...args: never[]) => unknown
  readonly input: unknown
  readonly lazy: Lazy
  /** Never set: carries the type of the data. */
  readonly [value]?: O
}

/** The `reads` export of a page or a layout: each read by its name. */
export type Reads = Readonly<Record<string, Read<any, boolean>>>

/** The data of a `reads` export; a lazy read is a promise. */
export type DataOf<R extends Reads> = {
  readonly [K in keyof R]: R[K] extends Read<infer O, infer Lazy> ? (Lazy extends true ? Promise<O> : O) : never
}

/** Declares that a page reads `fn`, a `GET` handler or a function of `app/`, with `input`. It calls nothing. */
export function read<I, O, F, const Lazy extends boolean = false>(
  fn: F & ((input: I, ctx: ReadContext) => O | Promise<O>),
  ...rest: ReadArgs<I, Lazy>
): Read<ReadValue<F, O>, Lazy> {
  const [input, options] = rest as unknown as [unknown?, { lazy?: boolean }?]
  return { fn, input, lazy: options?.lazy ?? false } as unknown as Read<ReadValue<F, O>, Lazy>
}

// An optional catch-all that matched nothing is an empty list, as the router gives it.
type ParamText<Name extends string> = Name extends `...${string}`
  ? string[]
  : Name extends `${string}?`
    ? string | undefined
    : string

/** What `useRoute().params` holds under this name, written as in the file name: `"id"`, `"...slug"`, `"lang?"`, `"...slug?"`. */
export function param<const Name extends string>(name: Name): ReadSource<ParamText<Name>>
/** After a `meta.params` schema that converts: `param<number>("id")`. */
export function param<T>(name: string): ReadSource<T>
export function param(name: string): unknown {
  return { "~p": name }
}

// The plain call is an overload of its own: a type parameter only the return has would be inferred from the input it is written in.
/** What `useRoute().search` holds under this name. A query that repeats it gives a list, which the input schema of a handler for one text answers with 400. */
export function searchParam(name: string): ReadSource<string | undefined>
/** The type the function takes, which its own input schema checks, or the one a `search` schema of the page gives: `searchParam<number>("page")`. */
export function searchParam<T>(name: string): ReadSource<T>
export function searchParam(name: string): unknown {
  return { "~s": name }
}
