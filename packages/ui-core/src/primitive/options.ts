import type { ChangeEventDetails } from '../events'

export type OptionKind =
  | 'string'
  | 'number'
  | 'boolean'
  | 'enum'
  | 'value'
  | 'callback'
  | 'element'
  | 'id'

/** Who made a change: the page's user, or an agent through `instance.as('agent')` (rule 15). */
export type ChangeSource = 'user' | 'agent'

/** What `on<Key>Change` receives: core's event details, with the change's source. */
export type ChangeDetails<
  Reason extends string = string,
  Extra = {},
> = ChangeEventDetails<Reason> & {
  readonly source: ChangeSource
} & Extra

/** Type-only marker for the extra fields a controlled key's change details carry. */
export interface DetailsType<Extra> {
  readonly '~details'?: Extra
}

/** What a descriptor is, at the type level. */
export interface DescriptorFlags {
  controlled: boolean
  defaulted: boolean
  required: boolean
  reason: string
  details: unknown
}

export interface OptionDescriptor<T = any, F extends DescriptorFlags = DescriptorFlags> {
  readonly kind: OptionKind
  readonly default?: T | undefined
  readonly doc?: string | undefined
  readonly controlled?: boolean | undefined
  /**
   * A value the primitive keeps itself with its own `defaultX` and `onXChange` options, as a
   * popup's `open`: not a kernel controlled key, but one a renderer offers two-way binding for.
   */
  readonly model?: boolean | undefined
  /** The parent part's option a nested part takes. */
  readonly from?: string | undefined
  /** The renderer fills it from its contexts: it is not a prop of the component. */
  readonly internal?: boolean | undefined
  /** A `value` that takes `true`: a renderer reads the attribute without a value as `true`. */
  readonly bare?: boolean | undefined
  readonly required?: boolean | undefined
  /** A `<key>ChangeAction` (`opt.action`): a function a renderer passes as given, never an event. */
  readonly action?: boolean | undefined
  /** The change reasons of a controlled key. */
  readonly reasons?: readonly string[] | undefined
  readonly nullDefault?: boolean | undefined
  /** The values of an `enum`. */
  readonly values?: readonly T[] | undefined
  /** `boolean` and `enum`: the value of an attribute (`null` when absent). */
  readonly parse?: ((attribute: string | null) => T) | undefined
  /** A `value`'s JSON Schema, for an agent action that takes it (rule 15). */
  readonly schema?: JsonSchema | undefined
  readonly '~type'?: { type: T; flags: F }
}

export type OptionDescriptors = Record<string, OptionDescriptor>

/** The JSON Schema subset an agent action's argument is checked against (rule 15). */
export interface JsonSchema {
  readonly type?: 'string' | 'number' | 'integer' | 'boolean' | 'object' | 'array' | 'null'
  readonly enum?: readonly unknown[]
  readonly properties?: Readonly<Record<string, JsonSchema>>
  readonly required?: readonly string[]
  readonly items?: JsonSchema
  readonly description?: string
}

export interface BaseConfig<T> {
  readonly doc?: string
  readonly action?: boolean
  readonly schema?: JsonSchema
  readonly model?: boolean
  readonly from?: string
  readonly internal?: boolean
  readonly bare?: boolean
  readonly default?: T
}

type Flags<C extends boolean, D extends boolean, Q extends boolean, R extends string, X> = {
  controlled: C
  defaulted: D
  required: Q
  reason: R
  details: X
}

export type Plain<T> = OptionDescriptor<T, Flags<false, false, false, string, {}>>
export type Defaulted<T> = OptionDescriptor<T, Flags<false, true, false, string, {}>>
export type Needed<T> = OptionDescriptor<T, Flags<false, false, true, string, {}>>
/** `V` is what `on<Key>Change` receives, when it is not the value `T` of the key. */
export type Controlled<T, R extends string, X, V = T> = OptionDescriptor<
  T,
  Flags<true, true, false, R, X> & { change: V }
>

export interface ControlledConfig<T, R extends string, X> extends BaseConfig<T> {
  readonly controlled: true
  readonly reasons?: readonly R[]
  readonly details?: DetailsType<X>
  /** A `defaultX` of `null` takes `default` too. */
  readonly nullDefault?: boolean
}

/**
 * One builder per kind. A config with `controlled: true` gives the `x`, `defaultX` and
 * `onXChange` triple, one with a `default` a value that is never `undefined`, and one with
 * `required: true` a required option.
 */
export interface Builder<T, K extends OptionKind> {
  <const R extends string = string, X = {}>(
    config: ControlledConfig<T, R, X>,
  ): Controlled<T, R, X> & { readonly kind: K }
  (config: BaseConfig<T> & { readonly default: T }): Defaulted<T> & { readonly kind: K }
  (config: BaseConfig<T> & { readonly required: true }): Needed<T> & { readonly kind: K }
  (config?: BaseConfig<T>): Plain<T> & { readonly kind: K }
}

export type Literal = string | number | boolean

// A namespace, so a bundler keeps only the builders a primitive calls.
export * as opt from './opt'

/** Returns the descriptors as given; their types make the options type (`OptionsOf`). */
export function defineOptions<const O extends OptionDescriptors>(options: O): O {
  return options
}

type FlagsOf<D> = D extends { readonly '~type'?: { flags: infer F } } ? F : never
export type TypeOf<D> = D extends { readonly '~type'?: { type: infer T } } ? T : never
type IsControlled<D> = FlagsOf<D> extends { controlled: true } ? true : false
type IsRequired<D> = FlagsOf<D> extends { required: true } ? true : false
type IsDefaulted<D> = FlagsOf<D> extends { defaulted: true } ? true : false
export type ChangeValueOf<D> = FlagsOf<D> extends { change: infer V } ? V : TypeOf<D>
export type ReasonOf<D> = FlagsOf<D> extends { reason: infer R extends string } ? R : string
export type ExtraOf<D> = FlagsOf<D> extends { details: infer X } ? X : {}

export type Simplify<T> = { [K in keyof T]: T[K] } & {}

export type ControlledKeys<O> = {
  [K in keyof O]: IsControlled<O[K]> extends true ? K : never
}[keyof O] &
  string

export type DefaultKey<K extends string> = `default${Capitalize<K>}`
export type ChangeKey<K extends string> = `on${Capitalize<K>}Change`

/** The change details of a controlled key. */
export type ChangeDetailsOf<D> = ChangeDetails<ReasonOf<D>, ExtraOf<D>>

/** The options a primitive takes, made from its descriptors (rule 1). */
export type OptionsOf<O> = Simplify<
  {
    -readonly [K in keyof O as IsRequired<O[K]> extends true ? never : K]?: TypeOf<O[K]> | undefined
  } & {
    -readonly [K in keyof O as IsRequired<O[K]> extends true ? K : never]: TypeOf<O[K]>
  } & {
    -readonly [K in keyof O as IsControlled<O[K]> extends true ? DefaultKey<K & string> : never]?:
      | TypeOf<O[K]>
      | undefined
  } & {
    -readonly [K in keyof O as IsControlled<O[K]> extends true ? ChangeKey<K & string> : never]?:
      | ((value: ChangeValueOf<O[K]>, details: ChangeDetailsOf<O[K]>) => void)
      | undefined
  }
>

/**
 * The options as attribute functions, `state`, `present` and `asleep` read them: a defaulted
 * option is never `undefined`; a controlled key is the raw prop (its value is in the state).
 */
export type ResolvedOptions<O> = Simplify<{
  readonly [K in keyof O]: IsDefaulted<O[K]> extends true
    ? IsControlled<O[K]> extends true
      ? TypeOf<O[K]> | undefined
      : TypeOf<O[K]>
    : IsRequired<O[K]> extends true
      ? TypeOf<O[K]>
      : TypeOf<O[K]> | undefined
}>

/** The state keys the controlled descriptors make. */
export type ControlledState<O> = { [K in ControlledKeys<O>]: TypeOf<O[K]> }

/** The state keys a `<key>ChangeAction` or `<key>CommittedAction` option adds (`opt.action`, decision 210). */
export type ActionState<O> = {
  [
    K in keyof O as K extends `${string}${'ChangeAction' | 'CommittedAction'}` ? 'pending' : never
  ]: boolean
} & {
  [
    K in keyof O as K extends `${string}${'ChangeAction' | 'CommittedAction'}`
      ? 'actionError'
      : never
  ]: unknown
}

/** The `defaultX` of each controlled key, as `asleep` reads them. */
export type ControlledDefaults<O> = {
  readonly [K in ControlledKeys<O> as `default${Capitalize<K & string>}`]?: TypeOf<O[K]> | undefined
}

export const capitalize = (key: string) => key.charAt(0).toUpperCase() + key.slice(1)
export const defaultKey = (key: string) => `default${capitalize(key)}`
export const changeKey = (key: string) => `on${capitalize(key)}Change`

/**
 * An attribute's value as its descriptor reads it (a custom element's), `undefined` while it is
 * absent. Here, not in each descriptor, so a renderer that reads no attributes does not bundle it.
 */
export function parseAttribute(descriptor: OptionDescriptor, value: string | null): unknown {
  if (value === null) return undefined
  if (descriptor.parse) return descriptor.parse(value)
  if (descriptor.kind === 'boolean') return value !== 'false'
  if (descriptor.kind === 'enum')
    return descriptor.values?.find((each) => String(each) === (value === '' ? 'true' : value))
  return descriptor.kind === 'number' ? Number(value) : value
}

/** Whether an attribute holds the option: a scalar, or a value that parses one. */
export const isAttributeOption = (descriptor: OptionDescriptor) =>
  /^(?:string|number|boolean|enum)$/.test(descriptor.kind) || descriptor.parse !== undefined

/** The props a root takes as options: each descriptor key, and `defaultX`, `onXChange` of a controlled one. */
export function optionKeys(primitive: { readonly options: Record<string, OptionDescriptor> }) {
  const keys: string[] = []
  for (const [key, descriptor] of Object.entries(primitive.options)) {
    keys.push(key)
    if (descriptor.controlled) keys.push(defaultKey(key), changeKey(key))
  }
  return keys
}
