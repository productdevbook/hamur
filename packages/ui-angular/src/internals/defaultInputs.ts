import { InjectionToken, booleanAttribute, inject } from '@angular/core'
import type { Provider, Type } from '@angular/core'
import type {
  Align,
  Boundary,
  CollisionAvoidance,
  OffsetFunction,
  Side,
} from '@hamur/ui-dom/popups/anchorPositioning'

interface DefaultInputsEntry {
  part: Type<unknown>
  inputs: Record<string, unknown>
}

/** The default inputs given on an element, for each part on it (`provideDefaultInputs`). */
export const DEFAULT_INPUTS = new InjectionToken<readonly DefaultInputsEntry[]>(
  'BaseUiDefaultInputs',
)

/** A part that takes default inputs: the inputs it reads from `provideDefaultInputs`. */
type TakesDefaultInputs = { readonly ɵdefaultInputs: object }

/**
 * Sets the defaults of some of a part's inputs, for a directive that hosts the part through
 * `hostDirectives`: `providers: [provideDefaultInputs(SelectPositioner, { sideOffset: 4 })]`.
 * It applies to the part on the same element only, and an input the app binds wins over it unless
 * the bound value is `undefined` (as a React wrapper's `sideOffset = 4` default parameter). The
 * inputs a part takes are typed by the part; a part without any does not compile here.
 */
export function provideDefaultInputs<T extends TakesDefaultInputs>(
  part: Type<T>,
  inputs: T['ɵdefaultInputs'],
): Provider {
  return { provide: DEFAULT_INPUTS, multi: true, useValue: { part, inputs } }
}

const EMPTY: Readonly<Record<string, never>> = Object.freeze({})

/** The default inputs given for any of the parts `p`, or for a part they extend, on its own element; an empty object without any. */
export function injectDefaultInputs<D extends object>(...p: Type<unknown>[]): Readonly<Partial<D>> {
  const entries = inject(DEFAULT_INPUTS, { self: true, optional: true })
  if (!entries) return EMPTY as Partial<D>
  let result: Record<string, unknown> | undefined
  for (const entry of entries) {
    if (p.some((part) => part === entry.part || part.prototype instanceof entry.part)) {
      result = { ...result, ...entry.inputs }
    }
  }
  return (result ?? EMPTY) as Partial<D>
}

/** The inputs of an anchored positioner that a wrapping directive can give a default. */
export interface PositionerDefaultInputs {
  positionerProps?: () => Type<{ positionerProps: () => object | undefined }>
  side?: Side
  sideOffset?: number | OffsetFunction
  align?: Align
  alignOffset?: number | OffsetFunction
  collisionBoundary?: Boundary
  collisionPadding?: number | Record<string, number>
  arrowPadding?: number
  collisionAvoidance?: CollisionAvoidance
  positionMethod?: 'absolute' | 'fixed'
}

type InputReaders<D> = { [K in keyof D]-?: () => D[K] | undefined }

/**
 * Reads each of `keys` as the part's input, or its default when the input is `undefined`:
 * `const inputs = withDefaultInputs(this, this.ɵdefaultInputs, ['side', …])`, then `inputs.side()`.
 */
export function withDefaultInputs<D extends object, K extends keyof D & string>(
  part: { [P in K]: () => D[P] | undefined },
  defaults: Readonly<Partial<D>>,
  keys: readonly K[],
): InputReaders<Pick<D, K>> {
  const readers = {} as InputReaders<Pick<D, K>>
  for (const key of keys) {
    readers[key] = () => part[key]() ?? defaults[key]
  }
  return readers
}

export const POSITIONER_DEFAULT_INPUT_KEYS = [
  'side',
  'sideOffset',
  'align',
  'alignOffset',
  'collisionBoundary',
  'collisionPadding',
  'arrowPadding',
  'collisionAvoidance',
  'positionMethod',
] as const satisfies readonly (keyof PositionerDefaultInputs)[]

/** The transform of a number input with no default: `undefined` stays, a bare attribute is read as a number. */
export const optionalNumber = (value: unknown) => (value == null ? undefined : Number(value))

/** An input that is `undefined` until the consumer sets it. */
export const optionalBoolean = (value: unknown) =>
  value === undefined || value === null ? undefined : value !== false && value !== 'false'

/** A boolean input whose default is `true`: `undefined` reads as the default, as an attribute does not. */
export const toTrueBoolean = (value: unknown) =>
  value === undefined ? true : booleanAttribute(value)

/** A boolean input with a default: `undefined` reads as the default, as an attribute does not. */
export const booleanOr = (fallback: boolean) => (value: unknown) =>
  value === undefined ? fallback : booleanAttribute(value)
