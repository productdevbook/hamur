/** The option descriptors (01 · The primitive, rule 1), imported as the namespace `opt`. */
import { actionKey } from '../action'
import { registeredActions } from './actionRegistry'
import { controlledKey } from './controlled'
import type { ControlledInit } from './controlled'
import type {
  BaseConfig,
  Builder,
  Controlled,
  ControlledConfig,
  Defaulted,
  DetailsType,
  Literal,
  Needed,
  OptionDescriptor,
  OptionKind,
  Plain,
} from './options'

// A controlled descriptor carries the controlled key's code, so a primitive with none ships none.
const make = (kind: OptionKind, config?: { controlled?: boolean }, extra?: object) => ({
  kind,
  ...extra,
  ...config,
  ...(config?.controlled && { '~controlled': controlledKey }),
})

const builder = <T, K extends OptionKind>(kind: K, extra?: Partial<OptionDescriptor<T>>) =>
  ((config?: object) => make(kind, config, extra)) as Builder<T, K>

export const string = builder<string, 'string'>('string')
export const number = builder<number, 'number'>('number')
export const boolean = builder<boolean, 'boolean'>('boolean')

function enumBuilder<const V extends readonly Literal[]>(
  values: V,
  config: BaseConfig<V[number]> & { readonly default: V[number] },
): Defaulted<V[number]> & { readonly kind: 'enum' }
function enumBuilder<const V extends readonly Literal[]>(
  values: V,
  config?: BaseConfig<V[number]>,
): Plain<V[number]> & { readonly kind: 'enum' }
function enumBuilder(values: readonly Literal[], config?: object) {
  return {
    kind: 'enum' as const,
    values,
    ...config,
  }
}
export { enumBuilder as enum }

export function value<T, const R extends string = string, X = {}, V = T>(
  config: ControlledConfig<T, R, X>,
): Controlled<T, R, X, V> & { readonly kind: 'value' }
export function value<T>(
  config: BaseConfig<T> & { readonly default: T },
): Defaulted<T> & { readonly kind: 'value' }
export function value<T>(
  config: BaseConfig<T> & { readonly required: true },
): Needed<T> & { readonly kind: 'value' }
export function value<T>(config?: BaseConfig<T>): Plain<T> & { readonly kind: 'value' }
export function value(config?: object) {
  return make('value', config)
}

export const callback = <F extends (...args: any[]) => any>(config?: BaseConfig<F>) =>
  ({ kind: 'callback', ...config }) as Plain<F> & { readonly kind: 'callback' }

export const element = <E = Element>(config?: BaseConfig<E>) =>
  ({ kind: 'element', ...config }) as Plain<E> & { readonly kind: 'element' }

export function id(
  config: BaseConfig<string | null> & { readonly nullable: true },
): Plain<string | null> & { readonly kind: 'id' }
export function id(config?: BaseConfig<string>): Plain<string> & { readonly kind: 'id' }
export function id(config?: object) {
  return { kind: 'id' as const, ...config }
}

/**
 * A controlled key with an async action (decision 210): the option `<key>ChangeAction`, declared
 * beside it with `action: true`, runs after `on<Key>Change`. With `'committed'`, the option
 * `<key>CommittedAction` runs when the value is committed, and the key changes as it does without
 * one. The descriptor carries the action runner's code, so a primitive with no action ships none.
 */
export const action = <D extends OptionDescriptor>(descriptor: D): D =>
  ({ ...descriptor, '~controlled': actionKey }) as D

/**
 * `action` for a primitive that other components embed: the runner is not in its descriptor, it is
 * looked up when an instance is made, so only an app that enabled the actions (`enableActions` in
 * the adapter's component entry) ships it. Without it the key is the plain controlled one. With
 * `'committed'`, the option `<key>CommittedAction` runs when the value is committed, and the key
 * changes as it does without one.
 */
export const lazyAction = <D extends OptionDescriptor>(descriptor: D, when?: 'committed'): D =>
  ({
    ...descriptor,
    '~controlled': (init: ControlledInit) => {
      const base = controlledKey(init)
      return (
        registeredActions()?.[when ?? 'change'](init) ?? {
          view: (tracker) => base.view(tracker),
          set: (value) => base.set(value),
          change: (value, change, source, callback) =>
            change.commit ? undefined : base.change(value, change, source, callback),
        }
      )
    },
  }) as D

/** The extra fields a controlled key's change details carry (type only). */
export const details = <Extra>(): DetailsType<Extra> => ({})
