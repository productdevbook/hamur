import { attributeNames, extend, slot as slotBuilder } from './define'
import { devError } from './dev'
import type { OptionDescriptors as Descriptors, ResolvedOptions as Resolved } from './options'
import type {
  AnyBehavior,
  AnySlotDef,
  Behavior,
  BehaviorApi,
  BehaviorOptions,
  BehaviorSlots,
  BehaviorState,
  Capability,
  Context,
  Primitive,
  PrimitiveApi,
  PrimitiveOptions,
  PrimitiveSlots,
  PrimitiveStateInit,
  SlotBuilder,
  SlotDef,
  SlotRecord,
  StateOf,
} from './types'
export {
  changeKey,
  defaultKey,
  defineOptions,
  opt,
  optionKeys,
  parseAttribute,
  isAttributeOption,
} from './options'
export type {
  ChangeDetails,
  ChangeDetailsOf,
  ChangeValueOf,
  ChangeSource,
  ControlledKeys,
  ControlledDefaults,
  ControlledState,
  DetailsType,
  JsonSchema,
  OptionDescriptor,
  OptionDescriptors,
  OptionKind,
  OptionsOf,
  ResolvedOptions,
} from './options'
export type { ActionDetails, ChangeAction } from '../action'
export { definePrimitive, extend, keyed, linked, names, ref, slot, slotMark } from './define'
export { realm, watchInstances } from './env'
export type { BoundPart, InstanceWatcher, PartBinding } from './env'
export { awakeApi, createInstance } from './instance'
export { samePart } from './part'
export type { InstanceInit } from './instance'
export type { PartChild, PartCondition, PartDerived, PartNode, PartTree, PartWhen } from './tree'
export type { Reactivity, Tracker } from './reactive'
export type * from './types'
export {
  FIELD_STATE,
  fieldControl,
  getHiddenInputEvent,
  hiddenInput,
  hiddenInputStyle,
} from './capabilities'
export type {
  FieldControlApi,
  FieldControlConfig,
  FieldControlElements,
  FieldState,
  HiddenInputApi,
  HiddenInputConfig,
  HiddenInputState,
} from './capabilities'
export { warnOnButtonMismatch } from './button-mismatch'
export { registeredActions } from './actionRegistry'
export { HELD } from './held'
export { pressable } from './pressable'
export type { PressableConfig } from './pressable'

/** What `defineBehavior` takes: a behavior whose slots may be built with the typed slot builder. */
export interface BehaviorDefinition<O extends Descriptors, S, A, SL> {
  readonly name: string
  readonly options?: O | undefined
  readonly state?: ((options: Resolved<O>) => S) | undefined
  readonly api?: ((context: Context<O, S>) => A) | undefined
  /**
   * The slot fragments, or a function of the slot builder that types them: the state a fragment
   * reads is the behavior's own, and any other key of the primitive it joins as `unknown`.
   */
  readonly slots?:
    | SL
    | ((
        slot: SlotBuilder<StateOf<O, S> & { readonly [key: string]: unknown }, Resolved<O>, A>,
      ) => SL)
    | undefined
  readonly capability?: Capability | undefined
}

/**
 * Defines a behavior (01 · The primitive, rule 6): options, state, api members, slots and per-slot
 * fragments that `uses` or `withBehavior` merge into a primitive. `hiddenInput` and `fieldControl`
 * return the same shape.
 */
export function defineBehavior<
  const O extends Descriptors = {},
  S extends object = {},
  A extends object = {},
  SL extends Record<string, AnySlotDef> = {},
>(definition: BehaviorDefinition<O, S, A, SL>): Behavior<O, S, A, SL> {
  const { slots } = definition
  return {
    ...definition,
    slots: typeof slots === 'function' ? slots(slotBuilder as never) : slots,
  } as Behavior<O, S, A, SL>
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] }

/**
 * A primitive with `behaviors` added (rule 14): the base's parts and options, and the behaviors'
 * options, state, api members, slots and per-slot fragments merged by rule 6, with the base as
 * the first behavior: on a slot of the base, a behavior's `on`, `press` and `bind` run after the
 * base's own, and an attribute the base already writes is a development error. The base is
 * unchanged.
 */
export function withBehavior<P extends Primitive, const B extends readonly AnyBehavior[]>(
  primitive: P,
  ...behaviors: B
): Primitive<
  PrimitiveOptions<P> & BehaviorOptions<B>,
  PrimitiveStateInit<P> & BehaviorState<B>,
  PrimitiveApi<P> & BehaviorApi<B>,
  PrimitiveSlots<P> & BehaviorSlots<B>
> {
  const extended = extend(primitive, behaviors)
  const base = primitive.slots as Record<string, SlotRecord>
  const slots = extended.slots as Record<string, Mutable<SlotRecord>>
  for (const name in base) {
    const fragments = behaviors.flatMap(
      (behavior) =>
        ((behavior.slots as Record<string, SlotDef> | undefined)?.[name] ?? []) as SlotDef[],
    )
    if (!fragments.length) continue
    const own = base[name]
    if (process.env.NODE_ENV !== 'production') {
      const written = new Set([...own.names, ...own.liveNames])
      for (const behavior of behaviors) {
        const fragment = (behavior.slots as Record<string, SlotDef> | undefined)?.[name]
        for (const map of [fragment?.attrs, fragment?.live]) {
          for (const attribute of attributeNames((map ?? {}) as never)) {
            if (written.has(attribute)) {
              devError(
                primitive.name,
                `the behavior "${behavior.name}" writes "${attribute}" on the ${name} slot, ` +
                  `which ${primitive.name} already writes. ` +
                  'Leave the attribute to the primitive, or write another one.',
              )
            }
          }
        }
      }
    }
    const record = slots[name]
    record.on = { ...own.on }
    for (const fragment of fragments) {
      for (const type in fragment.on) {
        record.on[type] = [...(record.on[type] ?? []), (fragment.on as never)[type]]
      }
    }
    record.press = [...own.press, ...fragments.flatMap((fragment) => fragment.press ?? [])]
    record.bind = [...own.bind, ...fragments.flatMap((fragment) => fragment.bind ?? [])]
  }
  Object.defineProperty(extended, '~base', {
    value: (primitive as { '~base'?: Primitive })['~base'] ?? primitive,
  })
  return extended as never
}
