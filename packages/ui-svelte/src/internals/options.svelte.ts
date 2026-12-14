/** What the parts of an options list (Listbox, Select) share: an item's value, a group's label id, an exit. */
import { getContext, setContext } from 'svelte'
import { createAttachmentKey } from 'svelte/attachments'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { watchPre } from './effects.svelte'
import { useInstance, useSelect } from './primitive.svelte'
import { useMountTransition } from './valuePopup.svelte'

type Props = Record<string | symbol, any>
export type Hooked = { slot: () => Props; rest: () => Props }
type GroupRegister = (
  next: string | undefined | ((id: string | undefined) => string | undefined),
) => void

const itemKey = Symbol('OptionItem')
const groupKey = Symbol('OptionGroup')
const elementKey = createAttachmentKey()

function context<T>(key: symbol, name: string, part: string, inside: string): T {
  const found = getContext<T | undefined>(key)
  if (found) return found
  const c = name.charAt(0).toUpperCase() + name.slice(1)
  throw new Error(
    `Base UI: ${c}${part}Context is missing. ${c}${part} parts must be placed within <${c}.${inside}>.`,
  )
}

/** The root's instance of the component `name`, or the error of a part outside its Root. */
export function requireRoot(name: string): AnyInstance {
  const instance = useInstance(name)
  if (instance) return instance
  const c = name.charAt(0).toUpperCase() + name.slice(1)
  throw new Error(
    `Base UI: ${c}RootContext is missing. ${c} parts must be placed within <${c}.Root>.`,
  )
}

export const provideOptionItem = (value: () => unknown) =>
  setContext(itemKey, {
    get value() {
      return value()
    },
  })

export const requireOptionItem = (name: string) =>
  context<{ readonly value: unknown }>(itemKey, name, 'Item', 'Item')

/** The value of the item a part is in, or `undefined` outside one. */
export const useOptionItem = () => getContext<{ readonly value: unknown } | undefined>(itemKey)

/** An element that stays mounted through its exit: its `keepMounted` and `transitionStatus`. */
export function useExit(visible: () => boolean, slotProps: () => Props, rest: () => Props): Hooked {
  let element = $state.raw<HTMLElement | null>(null)
  const transition = useMountTransition(visible, () => element)
  return {
    slot: () => ({
      ...slotProps(),
      keepMounted: Boolean(slotProps().keepMounted) || transition.mounted,
      transitionStatus: transition.transitionStatus,
    }),
    rest: () => ({
      ...rest(),
      [elementKey]: (node: Element) => {
        element = node as HTMLElement
        return () => (element = null)
      },
    }),
  }
}

/** An indicator exits after its item stops being selected; its slot gets the item's `value`. */
export function useOptionIndicator(
  name: string,
  isSelected: (state: any, options: any, value: unknown) => boolean,
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  const instance = requireRoot(name)
  const item = requireOptionItem(name)
  const selected = useSelect(instance, (state, options) => isSelected(state, options, item.value))
  return useExit(
    () => selected.value,
    () => ({ ...slotProps(), key: uid, value: item.value }),
    rest,
  )
}

/** A group's label registers its id with the group, which names itself by it. */
export function useOptionGroup(name: string, slotProps: () => Props, rest: () => Props): Hooked {
  requireRoot(name)
  let labelId = $state.raw<string | undefined>(undefined)
  // Kept outside the state as well: a label that unmounts in the update that mounts its
  // replacement clears its id from the cleanup, where the state can still read the earlier value.
  let current: string | undefined
  setContext<GroupRegister>(groupKey, (next) => {
    current = typeof next === 'function' ? next(current) : next
    labelId = current
  })
  return { slot: () => ({ ...slotProps(), labelId }), rest }
}

export function useOptionGroupLabel(name: string, rest: () => Props, uid: string): Hooked {
  requireRoot(name)
  const register = context<GroupRegister>(groupKey, name, 'Group', 'Group')
  const id = $derived((rest().id as string | undefined) ?? `base-ui-${uid}`)
  watchPre(
    () => id,
    (value) => {
      register(value)
      return () => register((current) => (current === value ? undefined : current))
    },
    { immediate: true },
  )
  return { slot: () => ({}), rest: () => ({ ...rest(), id }) }
}
