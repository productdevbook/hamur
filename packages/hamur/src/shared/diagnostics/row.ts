/** A row's message as a constant, imported by a run-time file in place of the table. */
export interface DiagnosticText {
  readonly code: `HAMUR_${"E" | "W"}${string}`
  readonly message: string
}

/** One row per diagnostic code; append-only, a row nothing writes any more is retired, never removed. */
export interface DiagnosticRow {
  readonly title: string
  /** The text every site writes after the code, `{name}` for a part that changes; `diagnostic(code, values)` fills it in. */
  readonly message?: string | DiagnosticText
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

type Unbraced<T extends string> = T extends `${infer Before}{{${infer After}`
  ? Unbraced<`${Before}${After}`>
  : T extends `${infer Before}}}${infer After}`
    ? Unbraced<`${Before}${After}`>
    : T

type Names<T extends string> = T extends `${string}{${infer Name}}${infer Rest}`
  ? (Name extends `${string} ${string}` ? never : Name) | Names<Rest>
  : never

type MessageOf<Row> = Row extends { readonly message: infer Message extends string }
  ? Message
  : Row extends { readonly message: { readonly message: infer Message extends string } }
    ? Message
    : never

/** The values the `message` of a row or of a constant names; `never` for a row without one. */
export type DiagnosticValues<Row> = [MessageOf<Row>] extends [never]
  ? never
  : { readonly [Name in Names<Unbraced<MessageOf<Row>>>]: string | number }

/** `message` with each `{name}` replaced by its value, and `{{` and `}}` by one brace. */
export function fill(
  code: string,
  message: string | undefined,
  values: Readonly<Record<string, string | number>>,
): string {
  if (message === undefined) throw new Error(`diagnostic ${code} has no message`)
  return message.replace(/\{\{|\}\}|\{(\w+)\}/g, (match, name: string | undefined) => {
    if (name === undefined) return match[0]!
    if (!Object.hasOwn(values, name)) throw new Error(`diagnostic ${code} needs "${name}"`)
    return String(values[name])
  })
}
