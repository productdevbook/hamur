import { DiagnosticError } from "hamur/server/internal"
import type { DatabaseName, DefaultDatabase, Insert, TableName } from "../index.ts"
import type { Fake } from "./fake.ts"
import { HAMUR_E5526 } from "../diagnostics/HAMUR_E5526.ts"

/** What `defineFactory` returns, the default export of `server/db/factories/<table>.ts`. */
export interface Factory<T extends TableName<C>, C extends DatabaseName = DefaultDatabase> {
  readonly make: (n: number, fake: Fake) => Insert<T, C>
}

const defined = new WeakSet<object>()

/** The rows of table `T` as `make(n, fake)` writes them, `n` counting from 1. */
export function defineFactory<T extends TableName<C>, C extends DatabaseName = DefaultDatabase>(
  make: (n: number, fake: Fake) => Insert<T, C>,
): Factory<T, C> {
  if (typeof make !== "function")
    throw new DiagnosticError(HAMUR_E5526, { text: "defineFactory takes a function (n, fake) => row" })
  const factory = Object.freeze({ make })
  defined.add(factory)
  return factory
}

export const isFactory = (value: unknown): value is Factory<never, never> =>
  typeof value === "object" && value !== null && defined.has(value)
