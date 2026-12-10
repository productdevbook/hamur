import type { ActionFailure } from "./action.ts"
import type { HamurError } from "./error.ts"
import type { HamurRedirect } from "./redirect.ts"
import type { HamurTransported } from "./registry.ts"

/** A value the wire cannot carry; no member and no call signature, so any use fails and the message is in the error. */
export interface NotSerializable<Message extends string> {
  readonly refused: Message
}

type Depths = [0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]
type Fresh = 16

type Primitive = string | number | boolean | bigint | null | undefined | void
type TypedArray =
  | Int8Array
  | Uint8Array
  | Uint8ClampedArray
  | Int16Array
  | Uint16Array
  | Int32Array
  | Uint32Array
  | Float32Array
  | Float64Array
  | BigInt64Array
  | BigUint64Array
type Named =
  | [Promise<unknown>, "Promise"]
  | [WeakMap<any, any>, "WeakMap"]
  | [WeakSet<any>, "WeakSet"]
  | [Blob, "Blob"]
  | [FormData, "FormData"]
  | [ReadableStream<any>, "ReadableStream"]
  | [Response, "Response"]
  | [Request, "Request"]
  | [Headers, "Headers"]
  | [DataView, "DataView"]
type NameOf<T> = Named extends infer N
  ? N extends [infer C, infer Name extends string]
    ? T extends C
      ? Name
      : never
    : never
  : never

type Transported = {
  [K in keyof HamurTransported]: unknown extends HamurTransported[K] ? never : HamurTransported[K]
}[keyof HamurTransported]
/** A registered type only when `T` is that type, so a wider object that happens to match one is still mapped. */
type IsTransported<T> = Transported extends infer M
  ? M extends unknown
    ? [T] extends [M]
      ? [M] extends [T]
        ? true
        : never
      : never
    : never
  : never

/** An `Error` or a subclass: `stack` is a member of the class, a plain object with `name` and `message` has none, and the serializer tells them apart by `instanceof Error`. */
export type IsError<T> = T extends Error ? ("stack" extends keyof T ? true : false) : false

type Key<K> = K extends string | number ? K : never
/** The path of a member; at the last counted level it becomes `…` and stays, so a recursive type maps on with one cached instantiation. */
type At<P extends string, D extends number, S extends string> = D extends 0 ? "…" : `${P}${S}`
type Item<P extends string, K> = K extends number ? `${P}[]` : `${P}[${Key<K>}]`

type Refused<P extends string, What extends string> = `not serializable: ${P} is ${What}; the payload cannot carry it`
type Unregistered<
  P extends string,
  Class extends string,
> = `not serializable: ${P} is an instance of ${Class}; register it in app/transport.ts`

type SerializedValue<T, P extends string, D extends number> = unknown extends T
  ? T
  : T extends unknown
    ? [IsTransported<T>] extends [never]
      ? SerializedData<T, P, D>
      : T
    : never

/** A mapped tuple is built eagerly and never ends on a recursive one, so a tuple of what the serializer keeps is returned as it is. */
type Plain =
  Primitive | Date | URL | RegExp | ArrayBuffer | TypedArray | readonly Plain[] | { readonly [key: string]: Plain }

type SerializedData<T, P extends string, D extends number> = T extends Primitive
  ? T
  : T extends Date | URL | RegExp | ArrayBuffer | TypedArray
    ? T
    : T extends symbol
      ? NotSerializable<Refused<P, "a symbol">>
      : T extends Function
        ? NotSerializable<Refused<P, "a function">>
        : T extends ReadonlyMap<infer K, infer V>
          ? Map<
              SerializedValue<K, At<P, Depths[D], ".<map key>">, Depths[D]>,
              SerializedValue<V, At<P, Depths[D], ".<map value>">, Depths[D]>
            >
          : T extends ReadonlySet<infer V>
            ? Set<SerializedValue<V, At<P, Depths[D], ".<set value>">, Depths[D]>>
            : T extends HamurError<infer E>
              ? Error & { status: number; data: SerializedValue<E, At<P, Depths[D], ".data">, Depths[D]> }
              : IsError<T> extends true
                ? Error
                : T extends ActionFailure<infer E>
                  ? ActionFailure<SerializedValue<E, At<P, Depths[D], ".data">, Depths[D]>>
                  : [NameOf<T>] extends [never]
                    ? T extends { toJSON(...args: never[]): unknown }
                      ? NotSerializable<Unregistered<P, "a class with toJSON">>
                      : T extends readonly unknown[]
                        ? T[number][] extends T
                          ? T extends unknown[]
                            ? SerializedValue<T[number], At<P, Depths[D], "[]">, Depths[D]>[]
                            : readonly SerializedValue<T[number], At<P, Depths[D], "[]">, Depths[D]>[]
                          : [T] extends [Plain]
                            ? T
                            : { [K in keyof T]: SerializedValue<T[K], D extends 0 ? "…" : Item<P, K>, D> }
                        : {
                            [K in keyof T as K extends symbol ? never : K]: SerializedValue<
                              T[K],
                              At<P, Depths[D], `.${Key<K>}`>,
                              Depths[D]
                            >
                          }
                    : NotSerializable<Unregistered<P, NameOf<T>>>

/**
 * What the serializer gives back for `T` (payload, handler call, `useAsyncData`); a value it throws on is a
 * `NotSerializable` naming its path. A type registered in `app/transport.ts` is kept. A class instance with data fields only
 * cannot be told from a plain object and passes; the serializer throws on it at run time. An object type is `Error` only
 * when it has the `stack` member of one, so a row with `name` and `message` stays an object.
 */
export type Serialized<T> = SerializedValue<T, "data", Fresh>

type HasDeferred<T> = true extends {
  [K in keyof T]-?: [Extract<T[K], Promise<any>>] extends [never] ? false : true
}[keyof T]
  ? true
  : false
type LoadMember<T, P extends string> =
  T extends Promise<infer V> ? Promise<SerializedValue<V, P, Depths[Fresh]>> : SerializedValue<T, P, Depths[Fresh]>

/** `Serialized` of a `load` result, whose top-level `Promise<V>` members are deferred values that arrive as `Promise<Serialized<V>>`; a `blocking = false` load's whole result is one. */
export type SerializedLoad<T> = T extends unknown
  ? T extends Promise<infer V>
    ? Promise<Serialized<V>>
    : T extends readonly unknown[] | Function
      ? Serialized<T>
      : unknown extends T
        ? T
        : HasDeferred<T> extends true
          ? {
              [K in keyof T as K extends symbol ? never : K]: LoadMember<T[K], At<"data", Depths[Fresh], `.${Key<K>}`>>
            }
          : Serialized<T>
  : never

type JsonRefusal<
  P extends string,
  What extends string,
> = `not serializable: ${P} is ${What}, which JSON cannot carry; return plain data on a route`

type JsonItem<T, P extends string, D extends number> = unknown extends T
  ? T
  : T extends undefined | void
    ? NotSerializable<JsonRefusal<P, "undefined as an array item">>
    : JsonValue<T, P, D>

type Defined<T> = T extends undefined | void ? never : T
type JsonObject<T, P extends string, D extends number> = {
  [K in keyof T as K extends symbol ? never : undefined extends T[K] ? never : K]: JsonValue<
    T[K],
    At<P, D, `.${Key<K>}`>,
    D
  >
} & {
  [
    K in keyof T as K extends symbol
      ? never
      : undefined extends T[K]
        ? [Defined<T[K]>] extends [never]
          ? never
          : K
        : never
  ]?: JsonValue<Defined<T[K]>, At<P, D, `.${Key<K>}`>, D>
} extends infer O
  ? { [K in keyof O]: O[K] }
  : never

type JsonPlain = string | number | boolean | null | readonly JsonPlain[] | { readonly [key: string]: JsonPlain }

type JsonValue<T, P extends string, D extends number> = unknown extends T
  ? T
  : T extends string | number | boolean | null
    ? T
    : T extends { toJSON(...args: never[]): infer R }
      ? JsonValue<R, P, Depths[D]>
      : T extends Response | Blob | HamurRedirect | ReadableStream<any> | AsyncIterable<unknown>
        ? T
        : T extends bigint
          ? NotSerializable<JsonRefusal<P, "a bigint">>
          : T extends symbol
            ? NotSerializable<JsonRefusal<P, "a symbol">>
            : T extends Function
              ? NotSerializable<JsonRefusal<P, "a function">>
              : T extends undefined | void
                ? NotSerializable<JsonRefusal<P, "undefined">>
                : T extends ReadonlyMap<any, any>
                  ? NotSerializable<JsonRefusal<P, "an instance of Map">>
                  : T extends ReadonlySet<any>
                    ? NotSerializable<JsonRefusal<P, "an instance of Set">>
                    : T extends WeakMap<any, any> | WeakSet<any>
                      ? NotSerializable<JsonRefusal<P, "an instance of WeakMap or WeakSet">>
                      : T extends RegExp
                        ? NotSerializable<JsonRefusal<P, "an instance of RegExp">>
                        : IsError<T> extends true
                          ? NotSerializable<JsonRefusal<P, "an instance of Error">>
                          : T extends ArrayBuffer | ArrayBufferView
                            ? NotSerializable<JsonRefusal<P, "an instance of a binary view">>
                            : T extends readonly unknown[]
                              ? T[number][] extends T
                                ? T extends unknown[]
                                  ? JsonItem<T[number], At<P, Depths[D], "[]">, Depths[D]>[]
                                  : readonly JsonItem<T[number], At<P, Depths[D], "[]">, Depths[D]>[]
                                : [T] extends [JsonPlain]
                                  ? T
                                  : { [K in keyof T]: JsonItem<T[K], D extends 0 ? "…" : Item<P, K>, D> }
                              : JsonObject<T, P, Depths[D]>

/**
 * What a route's JSON answer (`routeJson`) holds for `T`, as `$fetch` and `useFetch` read it: a `toJSON()` gives its
 * return (`Date` and `URL` a string), an `undefined` property is dropped and an optional one stays optional. What `JsonSafe`
 * refuses is a `NotSerializable`, never `JSON.stringify`'s `{}`. A route that returns nothing answers 204, so `undefined` stays.
 */
export type JsonSerialized<T> = T extends undefined | void ? T : JsonValue<T, "output", Fresh>
