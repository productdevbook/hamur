// The part of zod the samples use; the repository does not install it.
declare module "zod" {
  import type { StandardSchemaV1 } from "hamur/server"

  interface Schema<T> extends StandardSchemaV1<unknown, T> {
    optional(): Schema<T | undefined>
  }
  interface StringSchema extends Schema<string> {
    min(length: number, error?: string): StringSchema
  }

  export function object<S extends Record<string, Schema<unknown>>>(
    shape: S,
  ): Schema<{ [K in keyof S]: StandardSchemaV1.InferOutput<S[K]> }>
  export function string(error?: string): StringSchema
  export function email(error?: string): Schema<string>
  export const coerce: { number(): Schema<number> }
}
