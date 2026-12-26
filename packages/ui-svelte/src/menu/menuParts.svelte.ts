import { getContext, setContext, untrack } from 'svelte'
import { mergeProps } from '@hamur/ui-core'
import { menuPrimitive } from '@hamur/ui-dom/menu-base'
import { isDevelopment } from '../internals/dev'
import { useCompositeItem, useCompositeRootContext } from '../internals/composite.svelte'
import { watchPre } from '../internals/effects.svelte'
import { requireRoot, useExit } from '../internals/options.svelte'
import {
  MenubarContextKey,
  checkboxItemKey,
  filterKey,
  groupKey,
  labelKey,
  radioGroupKey,
  radioItemKey,
  submenuKey,
} from './context.svelte'
import type { MenuGroupRegister as Register } from './context.svelte'
import type { Hooked } from '../internals/options.svelte'
import { detachedInstance, useInstance, useSelect } from '../internals/primitive.svelte'
import { useFloatingParentNodeId, useFloatingTree } from '../internals/tree.svelte'

type Props = Record<string | symbol, any>
type Identity = { readonly key: string; readonly disabled: boolean }

const MISSING = 'Base UI: MenuRootContext is missing. Menu parts must be placed within <Menu.Root>.'
const FILTER_ERROR = (part: string) =>
  `Base UI: <Menu.${part}> must be placed in a menu wrapped in <Menu.FilterProvider>. ` +
  'It reads the filter query and the matching items from the provider, which a plain menu ' +
  'does not have. Wrap the <Menu.Root> or <Menu.SubmenuRoot> it belongs to in ' +
  '<Menu.FilterProvider>. See https://base-ui.com/react/components/menu#filtering'

/** The Menubar a menu or a detached trigger renders in, as the runtime's `parent` link. */
const menubarLink = (context: Props) => ({
  type: 'menubar',
  context,
  tree: useFloatingTree(),
  parentNodeId: useFloatingParentNodeId(),
})

export const provideMenuFilter = (options: () => Props) =>
  setContext(filterKey, {
    get options() {
      return options()
    },
  })

/**
 * A Menu, ContextMenu or submenu root: the menu it is nested in and the filter of the
 * `Menu.FilterProvider` directly above it, as the options the popup layer's root adds.
 */
function useRootOptions(
  kind: 'menu' | 'submenu' | 'context-menu',
  uid: string,
  options?: () => Props,
) {
  const parent = useInstance('menu')
  const menubar = getContext<Props | undefined>(MenubarContextKey)
  const filter = getContext<{ options: Props } | null | undefined>(filterKey)
  const group = getContext<string | undefined>(groupKey)
  if (kind === 'submenu' && !parent) throw new Error(MISSING)
  const inMenubar = kind === 'menu' && menubar != null
  const link =
    kind === 'submenu'
      ? {
          type: 'menu',
          get runtime() {
            return parent!.api
          },
        }
      : inMenubar
        ? menubarLink(menubar)
        : null
  if (isDevelopment() && (inMenubar || kind === 'submenu') && options?.().modal !== undefined) {
    console.warn('Base UI: The `modal` prop is not supported on nested menus. It will be ignored.')
  }
  setContext(submenuKey, kind === 'submenu' ? { group } : null)
  setContext(groupKey, undefined)
  setContext(filterKey, null)
  return () => ({
    renderer: { parent: link, rootId: `base-ui-${uid}` },
    filter: filter?.options,
  })
}

export const useMenuRootOptions = (options: () => Props, uid: string) =>
  useRootOptions('menu', uid, options)
export const useSubmenuRootOptions = (options: () => Props, uid: string) =>
  useRootOptions('submenu', uid, options)
export const useContextMenuRootOptions = (_options: () => Props, uid: string) =>
  useRootOptions('context-menu', uid)

/** A trigger checks it has a root or a handle, and is an item of its Menubar's composite. */
export function useMenuTrigger(handle: () => unknown, disabled: () => boolean | undefined) {
  if (!useInstance('menu') && !untrack(handle)) {
    throw new Error(
      'Base UI: <Menu.Trigger> must be either used within a <Menu.Root> component or provided with a handle.',
    )
  }
  const menubar = getContext<Props | undefined>(MenubarContextKey)
  const relay = useCompositeRootContext()?.relayKeyboardEvent
  const link = menubar ? menubarLink(menubar) : undefined
  const item = menubar ? useCompositeItem() : undefined
  return {
    get disabled() {
      return Boolean(disabled() || menubar?.disabled)
    },
    slot: () => ({
      ...(link ? { menubar: link } : null),
      ...(relay ? { keyboardEventRelay: relay } : null),
    }),
    rest: (own: Props) => (item ? mergeProps(item.props, { role: 'menuitem' }, own) : own),
    ref: (node: HTMLElement | null) => item?.ref(node),
  }
}

/** A context menu's trigger: the area of the nearest ContextMenu root. */
export function requireContextMenu(contextMenu: object) {
  const instance = useInstance('menu')
  if (instance?.primitive !== contextMenu) {
    throw new Error(
      'Base UI: ContextMenuRootContext is missing. ContextMenu parts must be placed within <ContextMenu.Root>.',
    )
  }
}

/** An item of the menu's list, keyed by its `id` or one of its own, in the nearest group. */
function useItem(
  kind: 'item' | 'checkbox' | 'radio',
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  const radio = kind === 'radio' ? getContext<Identity | undefined>(radioGroupKey) : undefined
  if (kind === 'radio' && !radio) {
    throw new Error(
      'Base UI: MenuRadioGroupContext is missing. MenuRadioGroup parts must be placed within <Menu.RadioGroup>.',
    )
  }
  requireRoot('menu')
  const key = $derived((rest().id as string | undefined) ?? `base-ui-${uid}`)
  const filterGroup = getContext<string | undefined>(groupKey)
  const disabled = $derived(Boolean(slotProps().disabled) || Boolean(radio?.disabled))
  if (kind !== 'item') {
    setContext(kind === 'radio' ? radioItemKey : checkboxItemKey, {
      get key() {
        return key
      },
      get disabled() {
        return disabled
      },
    })
  }
  return {
    slot: () => ({
      ...slotProps(),
      key,
      filterGroup,
      ...(radio ? { disabled, group: radio.key } : null),
    }),
    rest,
  }
}

export const useMenuItem = (slotProps: () => Props, rest: () => Props, uid: string) =>
  useItem('item', slotProps, rest, uid)
export const useMenuLinkItem = useMenuItem
export const useMenuCheckboxItem = (slotProps: () => Props, rest: () => Props, uid: string) =>
  useItem('checkbox', slotProps, rest, uid)
export const useMenuRadioItem = (slotProps: () => Props, rest: () => Props, uid: string) =>
  useItem('radio', slotProps, rest, uid)

/** A checkbox or radio item's indicator, mounted until its exit ends. */
function useIndicator(
  kind: 'checkbox' | 'radio',
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
) {
  const item = getContext<Identity | undefined>(kind === 'radio' ? radioItemKey : checkboxItemKey)
  if (!item) {
    const name = kind === 'radio' ? 'Radio' : 'Checkbox'
    throw new Error(
      `Base UI: Menu${name}ItemContext is missing. Menu${name}Item parts must be placed within <Menu.${name}Item>.`,
    )
  }
  const checked = useSelect(requireRoot('menu'), (state) => state.checked.has(item.key))
  return useExit(
    () => checked.value,
    () => ({ ...slotProps(), key: uid, item: item.key, disabled: item.disabled }),
    rest,
  )
}

export const useMenuCheckboxItemIndicator = (
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
) => useIndicator('checkbox', slotProps, rest, uid)
export const useMenuRadioItemIndicator = (slotProps: () => Props, rest: () => Props, uid: string) =>
  useIndicator('radio', slotProps, rest, uid)

let standby: ReturnType<typeof detachedInstance<typeof menuPrimitive>> | undefined

/** A Group or RadioGroup: keyed, labelled by its GroupLabel, the group of the items inside. */
export function useMenuGroup(
  radio: boolean,
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
) {
  const instance = useInstance('menu') ?? (standby ??= detachedInstance(menuPrimitive))
  const key = `base-ui-${uid}`
  const filterGroup = getContext<string | undefined>(groupKey)
  let labelId = $state.raw<string | undefined>(undefined)
  let current: string | undefined
  setContext<Register>(labelKey, (next) => {
    current = typeof next === 'function' ? next(current) : next
    labelId = current
  })
  setContext(groupKey, key)
  if (radio) {
    setContext<Identity>(radioGroupKey, {
      key,
      get disabled() {
        return Boolean(slotProps().disabled)
      },
    })
  }
  return {
    instance: () => instance,
    slot: () => ({ ...slotProps(), key, filterGroup, labelId }),
    rest,
  }
}

/** A group's label registers its id with the group, which names itself by it. */
export function useMenuGroupLabel(rest: () => Props, uid: string) {
  const register = getContext<Register | undefined>(labelKey)
  if (!register) {
    throw new Error(
      'Base UI: MenuGroupContext is missing. Menu group parts must be used within <Menu.Group> or <Menu.RadioGroup>.',
    )
  }
  const instance = useInstance('menu') ?? (standby ??= detachedInstance(menuPrimitive))
  const id = $derived((rest().id as string | undefined) ?? `base-ui-${uid}`)
  watchPre(
    () => id,
    (value) => {
      register(value)
      return () => register((current) => (current === value ? undefined : current))
    },
    { immediate: true },
  )
  return { instance: () => instance, slot: () => ({ key: uid }), rest: () => ({ ...rest(), id }) }
}

/** A submenu trigger: an item of its parent's list, placed in a submenu root. */
export function useMenuSubmenuTrigger(slotProps: () => Props, rest: () => Props, uid: string) {
  const submenu = getContext<{ group: string | undefined } | null | undefined>(submenuKey)
  if (!submenu || !useInstance('menu')) {
    throw new Error('Base UI: <Menu.SubmenuTrigger> must be placed in <Menu.SubmenuRoot>.')
  }
  return {
    slot: () => ({
      ...slotProps(),
      key: (rest().id as string | undefined) ?? `base-ui-${uid}`,
      filterGroup: submenu.group,
    }),
    rest,
  }
}

/** The popup and the list are named by an `aria-label` of the author's, not by the trigger. */
export function useMenuPopup(slotProps: () => Props, rest: () => Props): Hooked {
  return { slot: () => ({ ...slotProps(), named: Boolean(rest()['aria-label']) }), rest }
}
export const useMenuList = useMenuPopup

/** A filter part renders in a menu wrapped in a `Menu.FilterProvider`. */
const filterPart =
  (part: string) =>
  (slotProps: () => Props, rest: () => Props): Hooked => {
    if (!untrack(() => useInstance('menu')?.options.filter)) throw new Error(FILTER_ERROR(part))
    return { slot: slotProps, rest }
  }
export const useMenuInput = filterPart('Input')
export const useMenuClear = filterPart('Clear')
export const useMenuEmpty = filterPart('Empty')
