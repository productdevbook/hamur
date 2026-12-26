import { issuePath, type ValidationFailure } from "./action.ts"
import { restoredResult, type RestoredResult, type WithoutRedirect } from "./action-runner.ts"
import { pendingRuns, storeKey, subscribeRuns, type RunChange } from "./optimistic.ts"
import type { Handler } from "./server-function.ts"
import { holds, textOf } from "./form-values.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3024 } from "../shared/diagnostics/client/HAMUR_E3024.ts"

type Key = string | number

export type FormIssue = ValidationFailure["issues"][number]

/** `T` is the type given to `as()`: libraries tell the attributes of an `<input>` apart by the literal, and `select` and `textarea` have no `type`. */
export type FieldAttributes<T extends string = string> = {
  name: string
  value?: string
  checked?: boolean
  /** Instead of `value` and `checked` when the form is made with `uncontrolled` (React). */
  defaultValue?: string
  defaultChecked?: boolean
  "aria-invalid"?: "true"
} & (string extends T ? { type?: string } : T extends "select" | "textarea" ? {} : { type: T })

export interface Field {
  /** The attributes of an `<input>`, `<select>` or `<textarea>` for this field; spread them into the element. */
  as<T extends string>(type: T, value?: string): FieldAttributes<T>
  /** Issues whose path equals this field's path. */
  issues(): FormIssue[]
  /** Issues at or below this field's path. */
  allIssues(): FormIssue[]
  value(): unknown
  set(value: unknown): void
}

/** A path proxy: `fields.info.height`, `fields.tags[0]`. */
export type Fields = Field & { [name: string]: Fields }

type FieldLeaf = string | number | bigint | boolean | Date | Blob

/** The field paths of a handler's `input`; a name of `Field` is the helper and a name the proxy leaves alone is undefined, so neither is a field. */
export type FieldsOf<T> = unknown extends T
  ? Fields
  : [NonNullable<T>] extends [FieldLeaf]
    ? Field
    : [NonNullable<T>] extends [ReadonlyArray<infer U>]
      ? Field & { readonly [index: number]: FieldsOf<U> }
      : Field & {
          readonly [
            K in Exclude<
              keyof NonNullable<T>,
              keyof Field | "then" | "toJSON" | "constructor" | `__${string}` | `$$${string}`
            >
          ]-?: FieldsOf<NonNullable<T>[K]>
        }

/** The part of `useForm(fn)` an adapter wraps. */
export interface HandlerFormInstance<I, O> {
  readonly fields: FieldsOf<I>
  /** True while a run of this handler and instance is in `pendingRuns`. */
  readonly pending: boolean
  /** What the last run returned, a `fail()` included; a `redirect()` is followed and leaves it. */
  readonly result: WithoutRedirect<O> | undefined
}

export interface HandlerForm<I, O> extends HandlerFormInstance<I, O> {
  /** The store of `useAction(fn, { instance: key })`. */
  for(key: string | number): HandlerFormInstance<I, O>
  subscribe(listener: () => void): () => void
  /** Moves with every change `subscribe` reports, so it can be a store snapshot. */
  version(): number
}

export interface HandlerFormOptions {
  /** The app whose runs this form reads. */
  app: object | null | undefined
  /** Where `payload.handlerState` is read; a no-JS result seeds the store. */
  submitted?(): { handlerState?: unknown }
  /** Called on every read, so an adapter's reactive scope can depend on `subscribe`'s changes. */
  track?(): void
  /** `as()` gives `defaultValue` and `defaultChecked` where it gives `value` and `checked`: React reads `value` without `onChange` as a read-only field. */
  uncontrolled?: boolean
}

/** What a form field posts as: `number` and `boolean` fields get the `n:` and `b:` name prefixes. */
export type FieldKind = "string" | "number" | "boolean"

/** `info.height`, `tags[0]`, prefixed `n:` for a number field and `b:` for a boolean one. */
export function nameOf(path: ReadonlyArray<Key>, kind?: FieldKind): string {
  let name = ""
  for (const segment of path) name += typeof segment === "number" ? `[${segment}]` : name ? `.${segment}` : segment
  return kind === "number" ? `n:${name}` : kind === "boolean" ? `b:${name}` : name
}

const NO_VALUE = new Set(["file", "password"])
const GIVEN_VALUE = new Set(["submit", "button", "reset", "image"])
const NOT_FIELDS = new Set(["then", "toJSON", "constructor"])

const sameKey = (a: Key | undefined, b: Key | undefined) => String(a) === String(b)

function walk(value: unknown, path: readonly Key[]): unknown {
  let current = value
  for (const key of path) {
    if (typeof current !== "object" || current === null || !Object.hasOwn(current, String(key))) return undefined
    current = (current as Record<string, unknown>)[String(key)]
  }
  return current
}

type FieldFailure = { issues: readonly FormIssue[]; values?: unknown }

interface FieldSource {
  failure(): FieldFailure | undefined
  uncontrolled?: boolean | undefined
  changed?(): void
}

function fieldTree(source: FieldSource): Fields {
  const overrides = new Map<string, unknown>()
  const fields = new Map<string, Fields>()

  const kindOf = (path: readonly Key[], type: string, value: string | undefined): FieldKind => {
    if (type === "number" || type === "range") return "number"
    return type === "checkbox" && value === undefined ? "boolean" : "string"
  }

  function fieldAt(path: Key[]): Fields {
    const id = nameOf(path)
    const cached = fields.get(id)
    if (cached) return cached
    const issues = (below: boolean) =>
      (source.failure()?.issues ?? []).filter(
        (issue) =>
          issue.path.length >= path.length &&
          (below || issue.path.length === path.length) &&
          path.every((segment, index) => sameKey(segment, issue.path[index])),
      )
    const value = () => (overrides.has(id) ? overrides.get(id) : walk(source.failure()?.values, path))
    const members: Field = {
      as(type, given) {
        const attributes: FieldAttributes = { name: nameOf(path, kindOf(path, type, given)) }
        if (type !== "select" && type !== "textarea") attributes.type = type
        const current = value()
        if (type === "checkbox" || type === "radio") {
          if (given !== undefined) attributes.value = given
          attributes[source.uncontrolled ? "defaultChecked" : "checked"] =
            given === undefined ? current === true : holds(current, given)
        } else if (GIVEN_VALUE.has(type)) {
          if (given !== undefined) attributes.value = given
        } else if (!NO_VALUE.has(type)) {
          const shown = textOf(current)
          if (shown !== undefined) attributes[source.uncontrolled ? "defaultValue" : "value"] = shown
        }
        if (issues(false).length) attributes["aria-invalid"] = "true"
        return attributes as never
      },
      issues: () => issues(false),
      allIssues: () => issues(true),
      value,
      set(next) {
        overrides.set(id, next)
        source.changed?.()
      },
    }
    const proxy = new Proxy(members as Fields, {
      get(target, name) {
        if (typeof name === "symbol") return undefined
        if (Object.hasOwn(target, name)) return (target as unknown as Record<string, unknown>)[name]
        if (NOT_FIELDS.has(name) || name.startsWith("__") || name.startsWith("$$")) return undefined
        return fieldAt([...path, /^\d+$/.test(name) ? Number(name) : name])
      },
    })
    fields.set(id, proxy)
    return proxy
  }

  return fieldAt([])
}

/** A stub's 400 carries a schema's issues as they came, a no-JS post's `{ issues, values }` with plain paths. */
function issuesIn(data: unknown): FieldFailure | undefined {
  if (typeof data !== "object" || data === null) return undefined
  const { issues, values } = data as { issues?: unknown; values?: unknown }
  if (!Array.isArray(issues)) return undefined
  return {
    issues: (issues as ReadonlyArray<{ path?: Parameters<typeof issuePath>[0]; message: string }>).map(
      ({ path, message }) => ({ path: issuePath(path), message }),
    ),
    values,
  }
}

/** `useForm(fn)`: the field helpers and the store of a handler's runs. */
export function createForm<I, O>(fn: Handler<I, O>, options: HandlerFormOptions): HandlerForm<I, O> {
  const { app } = options
  const results = new Map<string, RestoredResult<O>>()
  const instances = new Map<string, HandlerFormInstance<I, O>>()
  const listeners = new Set<() => void>()
  let version = 0
  let stop: (() => void) | undefined

  const notify = () => {
    version++
    for (const listener of [...listeners]) listener()
  }

  const apply = (change?: RunChange) => {
    if (change?.id === fn.id) {
      const name = storeKey(change.id, change.instance)
      const state = results.get(name)?.state
      const { result } = change
      if (result?.error) results.set(name, { state, error: result.error })
      else if (result?.failure) results.set(name, { state, failure: result.failure })
      else results.set(name, { state: result && "state" in result ? (result.state as O) : state })
    }
    notify()
  }

  function instance(key: string | number | undefined): HandlerFormInstance<I, O> {
    const name = storeKey(fn.id, key)
    if (!results.has(name)) {
      const restored = restoredResult<O>(options.submitted?.().handlerState, fn.id, key)
      if (restored) results.set(name, restored)
    }
    const current = () => {
      options.track?.()
      return results.get(name)
    }
    const fields = fieldTree({
      failure() {
        const result = current()
        return issuesIn(result?.error?.data ?? result?.failure?.data)
      },
      uncontrolled: options.uncontrolled,
      changed: notify,
    })
    return {
      fields: fields as FieldsOf<I>,
      get pending() {
        options.track?.()
        return app ? pendingRuns(app).some((run) => storeKey(run.fn.id, run.instance) === name) : false
      },
      get result() {
        const result = current()
        return ((result?.failure as O | undefined) ?? result?.state) as WithoutRedirect<O> | undefined
      },
    }
  }

  const form = instance(undefined)
  return Object.defineProperties(form, {
    for: {
      enumerable: true,
      value(key: string | number) {
        const name = String(key)
        if (name === "") throw new DiagnosticError(HAMUR_E3024, {})
        let found = instances.get(name)
        if (!found) instances.set(name, (found = instance(key)))
        return found
      },
    },
    subscribe: {
      value(listener: () => void) {
        listeners.add(listener)
        if (app) stop ??= subscribeRuns(app, apply)
        return () => {
          listeners.delete(listener)
          if (listeners.size === 0) {
            stop?.()
            stop = undefined
          }
        }
      },
    },
    version: { value: () => version },
  }) as HandlerForm<I, O>
}
