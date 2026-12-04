import type { StandardSchemaV1 } from "../server/standard-schema.ts"

/** One variable of `app/env.ts`. */
export interface EnvEntry {
  public?: boolean
  static?: boolean
  schema?: StandardSchemaV1 | ((raw: string | undefined) => unknown)
  default?: string
  description?: string
}

export type EnvSchema = Record<string, EnvEntry>

/** The value a variable reads as: the schema's output, the function's return, else `string`. */
export type EnvOutput<E> = E extends { schema: infer S }
  ? S extends StandardSchemaV1
    ? StandardSchemaV1.InferOutput<S>
    : S extends (raw: string | undefined) => infer T
      ? T
      : string
  : string

/** The default export of `app/env.ts`: returns the entries unchanged, typed. */
export function defineEnv<const T extends EnvSchema>(env: T): T {
  return env
}
