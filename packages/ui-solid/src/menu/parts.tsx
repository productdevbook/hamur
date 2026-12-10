import {
  createComponent,
  createContext,
  createSignal,
  createUniqueId,
  merge,
  useContext,
} from 'solid-js'
import type { Context } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { isServer } from '@solidjs/web'
import { menuTags } from '@hamur/ui-dom/menu'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { useMountTransition } from '../internals/popups/valuePopup'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import {
  MenuGroupKeyContext,
  MenuInstanceContext,
  useMenuInstance,
  useMenuInstanceOrStandby,
  usePartKey,
} from './MenuRoot'

type Props = Record<string, any>
type Slot = keyof typeof menuTags

/** The item the indicators inside read: its key and its own `disabled`. */
export interface MenuItemIdentity {
  readonly key: string
  readonly disabled: boolean
}

export type MenuGroupRegister = (
  id: string | undefined | ((id: string | undefined) => string | undefined),
) => void

export const MenuGroupContext = createContext<{ register: MenuGroupRegister } | null>(null)

export interface MenuRadioGroupContextValue {
  readonly key: string
  readonly disabled: boolean
}

export const MenuRadioGroupContext = createContext<MenuRadioGroupContextValue | null>(null)

/**
 * An item of the menu's list (`item`, `linkItem`, `checkboxItem`, `radioItem`), keyed by its id,
 * in the nearest group; `Identity` gives the indicators inside the item's key.
 */
export function useMenuItemPart(
  slot: Slot,
  props: Props,
  tag: string,
  Identity?: Context<MenuItemIdentity | null>,
): JSX.Element {
  const instance = useMenuInstance()
  const key = usePartKey(() => props.id)
  const filterGroup = useContext(MenuGroupKeyContext) ?? undefined
  const own = merge(props, { key, filterGroup })
  const identity: MenuItemIdentity = {
    key,
    get disabled() {
      return Boolean(props.disabled)
    },
  }
  const part = () => usePart(instance, slot, own as UsePartProps, tag)
  return Identity
    ? createComponent(Identity, {
        value: identity,
        get children() {
          return part()
        },
      })
    : part()
}

/** A checkbox or radio item's indicator, mounted until its exit animation ends. */
export function useMenuIndicatorPart(
  slot: Slot,
  props: Props,
  item: MenuItemIdentity,
): JSX.Element {
  const instance = useMenuInstance()
  const checked = useSelect(instance, (state: { checked: { has(key: unknown): boolean } }) =>
    state.checked.has(item.key),
  )
  const ref = { current: null as HTMLElement | null }
  const { mounted, transitionStatus } = useMountTransition(checked, ref)
  return usePart(
    instance,
    slot,
    merge(props, {
      partKey: `base-ui-${createUniqueId()}`,
      get ref() {
        return [(element: HTMLElement) => (ref.current = element), props.ref]
      },
      item: item.key,
      get disabled() {
        return item.disabled
      },
      get keepMounted() {
        return Boolean(props.keepMounted) || mounted()
      },
      get transitionStatus() {
        return transitionStatus()
      },
    }) as UsePartProps,
    menuTags[slot],
  )
}

/** A Group or RadioGroup: keyed, labelled by its GroupLabel, the group of the items inside. */
export function useMenuGroupPart(slot: 'group' | 'radioGroup', props: Props): JSX.Element {
  const instance = useMenuInstanceOrStandby()
  const key = usePartKey(() => undefined)
  const filterGroup = useContext(MenuGroupKeyContext) ?? undefined
  const [labelId, setLabelId] = createSignal<string | undefined>(undefined, { ownedWrite: true })
  // Kept outside the signal too: a label that unmounts in the update that mounts its replacement
  // clears its id from the cleanup, where the signal can still read the earlier value.
  let current: string | undefined
  const register: MenuGroupRegister = (next) => {
    if (isServer) return
    current = typeof next === 'function' ? next(current) : next
    const value = current
    setLabelId(() => value)
  }
  const radio: MenuRadioGroupContextValue = {
    key,
    get disabled() {
      return Boolean(props.disabled)
    },
  }
  const part = () =>
    usePart(
      instance,
      slot,
      merge(props, {
        key,
        filterGroup,
        get labelId() {
          return labelId()
        },
      }) as UsePartProps,
      'div',
    )
  return createComponent(MenuGroupContext, {
    value: { register },
    get children() {
      return createComponent(MenuGroupKeyContext, {
        value: key,
        get children() {
          return slot === 'radioGroup'
            ? createComponent(MenuRadioGroupContext, {
                value: radio,
                get children() {
                  return part()
                },
              })
            : part()
        },
      })
    },
  })
}

const FILTER_ERROR = (part: string) =>
  `Base UI: <Menu.${part}> must be placed in a menu wrapped in <Menu.FilterProvider>. ` +
  'It reads the filter query and the matching items from the provider, which a plain menu ' +
  'does not have. Wrap the <Menu.Root> or <Menu.SubmenuRoot> it belongs to in ' +
  '<Menu.FilterProvider>. See https://base-ui.com/react/components/menu#filtering'

/** The menu a filter part renders in, which must be filterable. */
export function useMenuFilterInstance(part: string): AnyInstance {
  const instance = useContext(MenuInstanceContext)
  if (!instance?.options.filter) throw new Error(FILTER_ERROR(part))
  return instance
}

export const MenuCheckboxItemContext = createContext<MenuItemIdentity | null>(null)
export const MenuRadioItemContext = createContext<MenuItemIdentity | null>(null)

/** The item an indicator sits in, or the error upstream's indicator throws outside one. */
export function useMenuItemIdentity(kind: 'checkbox' | 'radio'): MenuItemIdentity {
  const item = useContext(kind === 'checkbox' ? MenuCheckboxItemContext : MenuRadioItemContext)
  if (!item) {
    const name = kind === 'checkbox' ? 'MenuCheckboxItem' : 'MenuRadioItem'
    throw new Error(
      `Base UI: ${name}Context is missing. ${name} parts must be placed within <Menu.${name.slice(4)}>.`,
    )
  }
  return item
}

/** The radio group a radio item sits in. */
export function useMenuRadioGroup(): MenuRadioGroupContextValue {
  const group = useContext(MenuRadioGroupContext)
  if (!group) {
    throw new Error(
      'Base UI: MenuRadioGroupContext is missing. MenuRadioGroup parts must be placed within <Menu.RadioGroup>.',
    )
  }
  return group
}
