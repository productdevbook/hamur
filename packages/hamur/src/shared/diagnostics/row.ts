/** One row per diagnostic code; append-only, a row nothing writes any more is retired, never removed. */
export interface DiagnosticRow {
  readonly title: string
  /** The text each site writes after the code, `<name>` for a part that changes; left out where no site writes a fixed text. */
  readonly messages?: readonly string[]
  /** The command's own arguments cause it: the call must change, so the CLI exits with 2. Errors only. */
  readonly usage?: true
  readonly cause: string
  readonly fix: string
  readonly retired?: true
}

type Intersection<T> = (T extends unknown ? (value: T) => void : never) extends (value: infer I) => void ? I : never

/** Called as `/* @__PURE__ *\/ join(…)`, so a build that uses no row drops the table. */
export const join = <T extends object[]>(...blocks: T): Intersection<T[number]> => Object.assign({}, ...blocks)
