import { pending } from "../shared/ready.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2125, HAMUR_E2126, HAMUR_E2127, HAMUR_E2128, HAMUR_E2129 } from "../shared/diagnostics/texts/server.ts"
import type { StandardJSONSchemaV1, StandardSchemaV1 } from "./standard-schema.ts"

type Json = Record<string, unknown>
type Schema<I, O> = StandardSchemaV1<I, O> & StandardJSONSchemaV1<I, O>
type Issue = StandardSchemaV1.Issue
type Result<O> = StandardSchemaV1.Result<O>
type Member = StandardSchemaV1
type In<S extends Member> = StandardSchemaV1.InferInput<S>
type Out<S extends Member> = StandardSchemaV1.InferOutput<S>
type Shape = Record<string, Member>
type Flat<T> = { [K in keyof T]: T[K] } & {}
type OptionalKey<S extends Shape, Side extends "input" | "output"> = {
  [K in keyof S]: undefined extends (Side extends "input" ? In<S[K]> : Out<S[K]>) ? K : never
}[keyof S]
type Built<S extends Shape, Side extends "input" | "output"> = Flat<
  {
    [K in Exclude<keyof S, OptionalKey<S, Side>>]: Side extends "input" ? In<S[K]> : Out<S[K]>
  } & {
    [K in OptionalKey<S, Side>]?: Side extends "input" ? In<S[K]> : Out<S[K]>
  }
>

export interface LengthOptions {
  min?: number
  max?: number
}

export interface StringOptions extends LengthOptions {
  pattern?: RegExp
}

export interface CoerceOptions {
  coerce?: boolean
}

export interface NumberOptions {
  min?: number
  max?: number
}

const TARGET = "draft-2020-12"
const REQUIRED: Result<never> = Object.freeze({ issues: Object.freeze([{ message: "Required", path: [] }]) })

const fail = (message: string, path: Issue["path"] = []): Result<never> => ({ issues: [{ message, path }] })

const isPromise = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as { then?: unknown } | null)?.then === "function"

function isStandard(value: unknown): value is Member {
  if (typeof value !== "object" && typeof value !== "function") return false
  const standard = (value as { "~standard"?: { version?: unknown; validate?: unknown } } | null)?.["~standard"]
  return standard?.version === 1 && typeof standard.validate === "function"
}

function definition(builder: string, rule: string, value: unknown): asserts value is Member {
  if (!isStandard(value)) throw new DiagnosticError(HAMUR_E2128, { builder, rule })
}

function pick(json: Json): Json {
  return Object.fromEntries(Object.entries(json).filter(([, value]) => value !== undefined))
}

function make<I, O>(
  validate: (value: unknown) => Result<O> | Promise<Result<O>>,
  input: (options: StandardJSONSchemaV1.Options) => Json,
  output: (options: StandardJSONSchemaV1.Options) => Json = input,
): Schema<I, O> {
  const guard = (build: (options: StandardJSONSchemaV1.Options) => Json) => (options: StandardJSONSchemaV1.Options) => {
    if (options?.target !== TARGET)
      throw new DiagnosticError(HAMUR_E2129, { target: String(options?.target), supported: TARGET })
    return build(options)
  }
  return Object.freeze({
    "~standard": Object.freeze({
      version: 1 as const,
      vendor: "hamur",
      validate,
      jsonSchema: Object.freeze({ input: guard(input), output: guard(output) }),
    }),
  })
}

function jsonOf(schema: Member, side: "input" | "output", options: StandardJSONSchemaV1.Options): Json {
  const converter = (schema as unknown as { "~standard": { jsonSchema?: StandardJSONSchemaV1.Converter } })["~standard"]
    .jsonSchema
  return converter ? converter[side](options) : {}
}

/**
 * The schema `build` makes around member schemas. A member with a `$ref` into its own root moves to a definition in the
 * root of the result, under a free name made of `key`, where its references are rewritten to still resolve.
 */
function nesting(build: (embed: (key: string, member: Json) => Json) => Json): Json {
  const definitions = new Map<string, unknown>()
  const json = build((key, member) => {
    const base = key.replace(/[^\w.-]/g, "_")
    let name = base
    for (let n = 2; definitions.has(name); n++) name = `${base}_${n}`
    let refers = false
    const text = JSON.stringify(member, (field, value: unknown) => {
      if (field !== "$ref" || typeof value !== "string" || !/^#(\/|$)/.test(value)) return value
      refers = true
      return `#/$defs/${name}${value.slice(1)}`
    })
    if (!refers) return member
    definitions.set(name, JSON.parse(text))
    return { $ref: `#/$defs/${name}` }
  })
  return definitions.size ? { ...json, $defs: Object.fromEntries(definitions) } : json
}

function whole(name: string, key: string, value: number | undefined): void {
  if (value !== undefined && !(Number.isInteger(value) && value >= 0))
    throw new DiagnosticError(HAMUR_E2125, {
      builder: name,
      option: key,
      kind: "a whole number of 0 or more",
      value: String(value),
    })
}

function finite(name: string, key: string, value: number | undefined): void {
  if (value !== undefined && !Number.isFinite(value))
    throw new DiagnosticError(HAMUR_E2125, {
      builder: name,
      option: key,
      kind: "a finite number",
      value: String(value),
    })
}

function prefixed(key: PropertyKey, issues: ReadonlyArray<Issue>): Issue[] {
  return issues.map((issue) => ({ message: issue.message, path: [key, ...(issue.path ?? [])] }))
}

function settle<T, O>(
  results: Array<T | Promise<T>>,
  finish: (results: T[]) => Result<O>,
): Result<O> | Promise<Result<O>> {
  let waits = false
  for (let i = 0; i < results.length; i++) {
    const wait = pending(results[i]!)
    if (wait) {
      results[i] = wait
      waits = true
    }
  }
  return waits ? Promise.all(results).then(finish) : finish(results as T[])
}

function characters(value: string): number {
  let count = 0
  for (const _ of value) count++
  return count
}

function string(options: StringOptions = {}): Schema<string, string> {
  const { min, max, pattern } = options
  whole("string", "min", min)
  whole("string", "max", max)
  if (pattern !== undefined) {
    if (!(pattern instanceof RegExp)) throw new DiagnosticError(HAMUR_E2126, { rule: "be a RegExp" })
    if (pattern.global || pattern.sticky) throw new DiagnosticError(HAMUR_E2126, { rule: "not use the g or y flag" })
  }
  // JSON Schema has no flags: with one that widens what matches, the source alone would refuse accepted strings.
  const source = pattern && !/[ims]/.test(pattern.flags) ? pattern.source : undefined
  const json = () => pick({ type: "string", minLength: min, maxLength: max, pattern: source })
  return make<string, string>((value) => {
    if (value === undefined) return REQUIRED
    if (typeof value !== "string") return fail("Expected a string")
    const issues: Issue[] = []
    if (min !== undefined || max !== undefined) {
      const length = characters(value)
      if (min !== undefined && length < min) issues.push({ message: `Must be at least ${min} characters`, path: [] })
      if (max !== undefined && length > max) issues.push({ message: `Must be at most ${max} characters`, path: [] })
    }
    if (pattern !== undefined && !pattern.test(value))
      issues.push({ message: `Must match ${String(pattern)}`, path: [] })
    return issues.length ? { issues } : { value }
  }, json)
}

function numeric(name: "number" | "integer", options: NumberOptions & CoerceOptions = {}): Schema<unknown, number> {
  const { min, max, coerce } = options
  finite(name, "min", min)
  finite(name, "max", max)
  const output = () => pick({ type: name, minimum: min, maximum: max })
  const input = coerce === true ? () => ({ type: ["string", "number"] }) : output
  return make<unknown, number>(
    (value) => {
      if (value === undefined) return REQUIRED
      const given = coerce === true && typeof value === "string" ? (value.trim() === "" ? NaN : Number(value)) : value
      if (typeof given !== "number" || !Number.isFinite(given)) return fail("Expected a number")
      const issues: Issue[] = []
      if (name === "integer" && !Number.isSafeInteger(given)) issues.push({ message: "Expected an integer", path: [] })
      if (min !== undefined && given < min) issues.push({ message: `Must be at least ${min}`, path: [] })
      if (max !== undefined && given > max) issues.push({ message: `Must be at most ${max}`, path: [] })
      return issues.length ? { issues } : { value: given }
    },
    input,
    output,
  )
}

function number(options: NumberOptions & { coerce: true }): Schema<number | string, number>
function number(options?: NumberOptions & { coerce?: false }): Schema<number, number>
function number(options?: NumberOptions & CoerceOptions) {
  return numeric("number", options)
}

function integer(options: NumberOptions & { coerce: true }): Schema<number | string, number>
function integer(options?: NumberOptions & { coerce?: false }): Schema<number, number>
function integer(options?: NumberOptions & CoerceOptions) {
  return numeric("integer", options)
}

const TRUE = ["true", "on", "1"]
const FALSE = ["false", "off", "0"]

function boolean(options: { coerce: true }): Schema<boolean | string, boolean>
function boolean(options?: { coerce?: false }): Schema<boolean, boolean>
function boolean(options: CoerceOptions = {}) {
  const coerce = options.coerce === true
  return make<unknown, boolean>(
    (value) => {
      if (value === undefined) return REQUIRED
      if (typeof value === "boolean") return { value }
      if (coerce && typeof value === "string") {
        if (TRUE.includes(value)) return { value: true }
        if (FALSE.includes(value)) return { value: false }
      }
      return fail("Expected a boolean")
    },
    coerce ? () => ({ type: ["string", "boolean"] }) : () => ({ type: "boolean" }),
    () => ({ type: "boolean" }),
  )
}

function literal<const V extends string | number | boolean | null>(value: V): Schema<V, V> {
  if (
    !(value === null || typeof value === "string" || typeof value === "boolean") &&
    !(typeof value === "number" && Number.isFinite(value))
  )
    throw new DiagnosticError(HAMUR_E2127, { builder: "literal", rule: "takes a string, number, boolean or null" })
  return make<V, V>(
    (given) => {
      if (given === undefined) return REQUIRED
      return given === value ? { value } : fail(`Expected ${JSON.stringify(value)}`)
    },
    () => ({ const: value }),
  )
}

function enumOf<const V extends ReadonlyArray<string | number>>(values: V): Schema<V[number], V[number]> {
  if (!Array.isArray(values) || values.length === 0)
    throw new DiagnosticError(HAMUR_E2127, { builder: "enum", rule: "needs at least one value" })
  if (!values.every((value) => typeof value === "string" || (typeof value === "number" && Number.isFinite(value))))
    throw new DiagnosticError(HAMUR_E2127, { builder: "enum", rule: "takes strings or numbers" })
  const message = `Expected one of ${values.map((value) => JSON.stringify(value)).join(", ")}`
  const list: Array<string | number> = [...values]
  return make<V[number], V[number]>(
    (value) => {
      if (value === undefined) return REQUIRED
      return list.includes(value as string | number) ? { value: value as V[number] } : fail(message)
    },
    () => ({ enum: [...list] }),
  )
}

function array<S extends Member>(item: S, options: LengthOptions & { coerce: true }): Schema<In<S> | In<S>[], Out<S>[]>
function array<S extends Member>(item: S, options?: LengthOptions & { coerce?: false }): Schema<In<S>[], Out<S>[]>
function array(item: Member, options: LengthOptions & CoerceOptions = {}) {
  definition("array", "item is not a Standard Schema", item)
  const { min, max } = options
  whole("array", "min", min)
  whole("array", "max", max)
  const coerce = options.coerce === true
  const list = (items: Json) => pick({ type: "array", items, minItems: min, maxItems: max })
  return make<unknown, unknown[]>(
    (value) => {
      if (value === undefined) return REQUIRED
      const items = Array.isArray(value) ? value : coerce ? [value] : undefined
      if (!items) return fail("Expected an array")
      const issues: Issue[] = []
      if (min !== undefined && items.length < min) issues.push({ message: `Must have at least ${min} items`, path: [] })
      if (max !== undefined && items.length > max) issues.push({ message: `Must have at most ${max} items`, path: [] })
      return settle<Result<unknown>, unknown[]>(
        items.map((element) => item["~standard"].validate(element)),
        (results) => {
          const values: unknown[] = []
          results.forEach((result, index) => {
            if (result.issues) issues.push(...prefixed(index, result.issues))
            else values.push(result.value)
          })
          return issues.length ? { issues } : { value: values }
        },
      )
    },
    (target) =>
      nesting((embed) => {
        const items = embed("item", jsonOf(item, "input", target))
        return coerce ? { anyOf: [list(items), items] } : list(items)
      }),
    (target) => nesting((embed) => list(embed("item", jsonOf(item, "output", target)))),
  )
}

function optional<S extends Member>(schema: S): Schema<In<S> | undefined, Out<S> | undefined> {
  definition("optional", "takes a Standard Schema", schema)
  return make<unknown, unknown>(
    (value) => (value === undefined ? { value: undefined } : schema["~standard"].validate(value)),
    (target) => jsonOf(schema, "input", target),
    (target) => jsonOf(schema, "output", target),
  ) as Schema<In<S> | undefined, Out<S> | undefined>
}

function nullable<S extends Member>(schema: S): Schema<In<S> | null, Out<S> | null> {
  definition("nullable", "takes a Standard Schema", schema)
  return make<unknown, unknown>(
    (value) => (value === null ? { value: null } : schema["~standard"].validate(value)),
    (target) => nesting((embed) => ({ anyOf: [embed("value", jsonOf(schema, "input", target)), { type: "null" }] })),
    (target) => nesting((embed) => ({ anyOf: [embed("value", jsonOf(schema, "output", target)), { type: "null" }] })),
  ) as Schema<In<S> | null, Out<S> | null>
}

function object<S extends Shape>(shape: S): Schema<Built<S, "input">, Built<S, "output">> {
  if (typeof shape !== "object" || shape === null || Array.isArray(shape))
    throw new DiagnosticError(HAMUR_E2128, { builder: "object", rule: "takes an object of Standard Schemas" })
  const entries = Object.entries(shape)
  for (const [key, member] of entries) definition("object", `member "${key}" is not a Standard Schema`, member)
  const required = entries
    .filter(([, member]) => {
      const result = member["~standard"].validate(undefined)
      return isPromise(result) || result.issues !== undefined
    })
    .map(([key]) => key)
  const properties = (side: "input" | "output", target: StandardJSONSchemaV1.Options) =>
    nesting((embed) => ({
      type: "object",
      properties: Object.fromEntries(entries.map(([key, member]) => [key, embed(key, jsonOf(member, side, target))])),
      required: [...required],
    }))
  return make<unknown, Record<string, unknown>>(
    (value) => {
      if (value === undefined) return REQUIRED
      if (typeof value !== "object" || value === null || Array.isArray(value)) return fail("Expected an object")
      const source = value as Record<string, unknown>
      return settle<Result<unknown>, Record<string, unknown>>(
        entries.map(([key, member]) =>
          member["~standard"].validate(Object.hasOwn(source, key) ? source[key] : undefined),
        ),
        (results) => {
          const issues: Issue[] = []
          const output: Record<string, unknown> = {}
          results.forEach((result, index) => {
            const key = entries[index]![0]
            if (result.issues) issues.push(...prefixed(key, result.issues))
            else if (result.value !== undefined)
              Object.defineProperty(output, key, {
                value: result.value,
                enumerable: true,
                writable: true,
                configurable: true,
              })
          })
          return issues.length ? { issues } : { value: output }
        },
      )
    },
    (target) => properties("input", target),
    (target) => properties("output", target),
  ) as Schema<Built<S, "input">, Built<S, "output">>
}

export const std = Object.freeze({
  object,
  string,
  number,
  integer,
  boolean,
  literal,
  enum: enumOf,
  array,
  optional,
  nullable,
})
