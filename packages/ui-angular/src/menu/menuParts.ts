import {
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core'
import type { Provider, Signal } from '@angular/core'
import { getCompositeItemProps } from '@hamur/ui-dom/popups/compositeRoot'
import { menuPrimitive } from '@hamur/ui-dom/menu-base'
import type { MenuParentLink } from '@hamur/ui-dom/menu-base'
import type { MenuRuntime } from '@hamur/ui-dom/popups/menuRuntime'
import { applyProps, createAppliedProps, removeListeners } from '../internals/applyProps'
import { COMPOSITE_ROOT, useCompositeListItem } from '../internals/composite'
import { useEffectOn } from '../internals/effects'
import { createBaseUiId } from '../internals/ids'
import { createRoot, derived, injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { useTransitionStatus } from '../internals/transition'
import { FLOATING_NODE, injectFloatingParentNodeId } from '../internals/tree'
import {
  MENUBAR,
  MENU_FILTER_PROVIDER,
  MENU_GROUP,
  MENU_GROUP_KEY,
  MENU_GROUP_STATE,
  MENU_ITEM,
  MENU_RADIO_GROUP,
  MENU_ROOT_CONTEXT,
  MENU_SUBMENU,
} from './context'
import type {
  MenuGroupState,
  MenuItemIdentity,
  MenuRadioGroupContext,
  MenuRootContext,
} from './context'
import type { MenuStore } from './types'

type Owner = { [member: string]: any }
type Update = string | undefined | ((current: string | undefined) => string | undefined)

export const toOptionalBoolean = (value: unknown) =>
  value === undefined ? undefined : booleanAttribute(value)

const MISSING_ROOT =
  'Base UI: MenuRootContext is missing. Menu parts must be placed within <Menu.Root>.'

const hasName = (host: HTMLElement) =>
  host.hasAttribute('aria-label') || host.hasAttribute('aria-labelledby')

const apiOf = (root: ReturnType<typeof injectRoot>) => () =>
  instanceOf(root).api as unknown as MenuRuntime

/** What a reader outside the parts sees of the root (`MenuRoot.context`). */
function createRootContext(): MenuRootContext {
  const root = inject(tokenOf(menuPrimitive))
  const api = apiOf(root)
  const options = () => (root.options?.() ?? {}) as Record<string, any>
  return {
    get store(): MenuStore {
      return api().store
    },
    get parent() {
      return api().store.state.parent as MenuRootContext['parent']
    },
    get orientation() {
      return options().orientation ?? 'vertical'
    },
    get loopFocus() {
      return options().loopFocus ?? true
    },
    get virtualFocus() {
      return Boolean(options().filter)
    },
  }
}

/**
 * A root is a family of its own: nothing it holds belongs to the group or the filter provider
 * around it. A submenu's trigger sits in the group its root sits in, in the parent's list.
 */
export const provideMenuRoot: Provider[] = [
  { provide: MENU_ROOT_CONTEXT, useFactory: createRootContext },
  { provide: MENU_GROUP_KEY, useValue: null },
  { provide: MENU_FILTER_PROVIDER, useValue: null },
]

export const provideMenuSubmenu: Provider = {
  provide: MENU_SUBMENU,
  useFactory: () => ({
    group: inject(MENU_GROUP_KEY, { optional: true, skipSelf: true }) ?? undefined,
  }),
}

export const injectMenuRootContextValue = () => inject(MENU_ROOT_CONTEXT)

type Kind = 'menu' | 'submenu' | 'context-menu'
type RootPrimitive = Parameters<typeof injectRoot>[0]

/** The root's options a hook adds: the filter of the provider above it and the menu it is nested in. */
export function rootHooks(
  owner: Owner,
  kind: Kind,
  primitive: RootPrimitive = menuPrimitive,
): PartHooks {
  injectRoot(primitive)
  const parentRoot =
    kind === 'submenu' ? inject(tokenOf(menuPrimitive), { optional: true, skipSelf: true }) : null
  if (kind === 'submenu' && !parentRoot) throw new Error(MISSING_ROOT)
  const menubar = kind === 'menu' ? inject(MENUBAR, { optional: true }) : null
  const parentNode = injectFloatingParentNodeId()
  const provider = inject(MENU_FILTER_PROVIDER, { optional: true, skipSelf: true })
  const rootId = createBaseUiId()
  let link: MenuParentLink | null = null
  if (parentRoot) {
    link = {
      type: 'menu',
      get runtime() {
        return instanceOf(parentRoot).api as never
      },
    }
  } else if (menubar) {
    link = {
      type: 'menubar',
      context: menubar,
      tree: menubar.tree,
      get parentNodeId() {
        return parentNode()
      },
    }
  }
  return {
    options: () => ({
      filter: provider?.options,
      renderer: { parent: link, rootId },
      onItemHighlighted: (item: HTMLElement | undefined, details: unknown) =>
        owner.itemHighlighted.emit({ item, details }),
    }),
  }
}

export const injectMenuRoot = (owner: Owner) => rootHooks(owner, 'menu')
export const injectMenuSubmenuRoot = (owner: Owner) => rootHooks(owner, 'submenu')

/** The trigger of a Menubar's menu is an item of the menubar's composite, with the `menuitem` role. */
export function injectMenuTrigger(owner: Owner): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const menubar = inject(MENUBAR, { optional: true })
  const composite = inject(COMPOSITE_ROOT, { optional: true })
  const parentNode = injectFloatingParentNodeId()
  const index = menubar && composite ? useCompositeListItem(host) : undefined
  const link = menubar && {
    type: 'menubar' as const,
    context: menubar,
    tree: menubar.tree,
    get parentNodeId() {
      return parentNode()
    },
  }
  const item = () =>
    menubar && composite && index
      ? getCompositeItemProps({
          index: index(),
          highlightedIndex: composite.highlightedIndex,
          highlightItemOnHover: composite.highlightItemOnHover,
          onHighlightedIndexChange: composite.onHighlightedIndexChange,
          onItemFocus: composite.onItemFocus,
          getElement: () => host,
        })
      : undefined
  const applied = createAppliedProps()
  if (menubar) {
    effect(() => {
      const props = item()
      const handlers = { onFocus: props?.onFocus, onMouseMove: props?.onMouseMove }
      untracked(() => applyProps(host, handlers, applied))
    })
    inject(DestroyRef).onDestroy(() => removeListeners(host, applied))
  }
  return {
    props: () => ({
      ...(link && { menubar: link }),
      ...(composite && { keyboardEventRelay: composite.relayKeyboardEvent }),
      ...(menubar && { disabled: Boolean(owner.disabled()) || Boolean(menubar.disabled) }),
    }),
    attrs: () =>
      menubar
        ? { role: 'menuitem', tabindex: String(item()?.tabIndex ?? -1) }
        : composite
          ? // The composite's own item (a toolbar button on the same element) writes these.
            {
              tabindex: host.getAttribute('tabindex') ?? undefined,
              'aria-disabled': host.getAttribute('aria-disabled') ?? undefined,
            }
          : {},
  }
}

export const injectMenuPortalContext = (owner: Owner) => ({
  get keepMounted(): boolean {
    return Boolean(owner.keepMounted())
  },
})

/** The floating node the Positioner provides to what it holds, read once the positioner exists. */
export function injectMenuPositionerNode() {
  const injector = inject(Injector)
  return {
    get id(): string | undefined {
      return injector.get(FLOATING_NODE).id
    },
  }
}

export function injectMenuPopup(_owner?: object): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  return { props: () => ({ named: hasName(host) }) }
}

export function injectMenuList(_owner?: object): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  return { props: () => ({ named: hasName(host) }) }
}

/** A group part renders alone as well: it then reads an instance no root wakes. */
const standby = () =>
  inject(tokenOf(menuPrimitive), { optional: true }) ?? createRoot(menuPrimitive, 'standby')

const filterGroupOf = () => inject(MENU_GROUP_KEY, { optional: true }) ?? undefined

/** An item of the menu's list, in the nearest group. */
export function injectMenuItem(owner: Owner): PartHooks {
  const root = injectRoot(menuPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const destroyRef = inject(DestroyRef)
  const filterGroup = filterGroupOf()
  // A hidden item has no element in the document: its text changes re-filter it through the runtime.
  afterNextRender(() => {
    if (!root.options?.()['filter']) return
    const report = () => apiOf(root)().itemChildrenText(owner['part'].id(), host.textContent ?? '')
    report()
    const observer = new MutationObserver(report)
    observer.observe(host, { characterData: true, childList: true, subtree: true })
    destroyRef.onDestroy(() => observer.disconnect())
  })
  return { props: () => ({ filterGroup }) }
}

export const provideMenuItemContext: Provider = {
  provide: MENU_ITEM,
  useFactory: () => ({}) as MenuItemIdentity,
}

/** The item the indicators inside read: its key and its own `disabled`. */
function identify(owner: Owner, disabled: () => boolean) {
  Object.assign(inject(MENU_ITEM), {
    key: () => owner['part'].id() as string,
    disabled,
  } satisfies MenuItemIdentity)
}

export function injectMenuCheckboxItem(owner: Owner): PartHooks {
  identify(owner, () => Boolean(owner.disabled()))
  const hooks = injectMenuItem(owner)
  return {
    props: () => ({
      ...hooks.props?.(),
      onCheckedChange: (checked: boolean, details: unknown) =>
        owner.checkedChange.emit({ checked, details }),
    }),
  }
}

export function injectMenuRadioItem(owner: Owner): PartHooks {
  const group = inject(MENU_RADIO_GROUP, { optional: true })
  if (!group) {
    throw new Error(
      'Base UI: MenuRadioGroupContext is missing. MenuRadioGroup parts must be placed within <Menu.RadioGroup>.',
    )
  }
  const disabled = () => Boolean(owner.disabled()) || group.disabled
  identify(owner, disabled)
  const hooks = injectMenuItem(owner)
  return { props: () => ({ ...hooks.props?.(), disabled: disabled(), group: group.key }) }
}

/** A checkbox or radio item's indicator: it keeps its element until its exit animation ends. */
function indicatorOf(owner: Owner, item: 'Checkbox' | 'Radio'): PartHooks {
  const identity = inject(MENU_ITEM, { optional: true })
  if (!identity) {
    throw new Error(
      `Base UI: Menu${item}ItemContext is missing. Menu${item}Item parts must be placed within <Menu.${item}Item>.`,
    )
  }
  const root = injectRoot(menuPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const key = createBaseUiId()
  const checked = derived(root, (instance, tracker) =>
    Boolean(
      (instance.view(tracker).state as { checked: { has(key: unknown): boolean } }).checked.has(
        identity.key(),
      ),
    ),
  )
  const { mounted, transitionStatus } = useTransitionStatus(
    () => checked().value,
    () => host,
  )
  return {
    props: () => ({
      key,
      item: identity.key(),
      disabled: identity.disabled(),
      keepMounted: Boolean(owner.keepMounted()) || mounted(),
      transitionStatus: transitionStatus(),
    }),
  }
}

export const injectMenuCheckboxItemIndicator = (owner: Owner) => indicatorOf(owner, 'Checkbox')
export const injectMenuRadioItemIndicator = (owner: Owner) => indicatorOf(owner, 'Radio')

/** A group and a radio group: keyed, labelled by their GroupLabel, the group of the items inside. */
export const provideMenuGroup: Provider[] = [
  {
    provide: MENU_GROUP_STATE,
    useFactory: (): MenuGroupState => {
      const labelId = signal<string | undefined>(undefined)
      return {
        key: createBaseUiId(),
        labelId: labelId.asReadonly(),
        setLabelId: (update: Update) =>
          labelId.update((current) => (typeof update === 'function' ? update(current) : update)),
        disabled: () => false,
      }
    },
  },
  { provide: MENU_GROUP_KEY, useFactory: () => inject(MENU_GROUP_STATE).key },
  { provide: MENU_GROUP, useFactory: () => inject(MENU_GROUP_STATE).setLabelId },
  {
    provide: MENU_RADIO_GROUP,
    useFactory: (): MenuRadioGroupContext => {
      const state = inject(MENU_GROUP_STATE)
      return {
        key: state.key,
        get disabled() {
          return state.disabled()
        },
      }
    },
  },
]

export function injectMenuGroup(_owner?: object): PartHooks {
  const state = inject(MENU_GROUP_STATE)
  const outer = inject(MENU_GROUP_KEY, { optional: true, skipSelf: true }) ?? undefined
  return {
    root: standby(),
    props: () => ({ key: state.key, filterGroup: outer, labelId: state.labelId() }),
  }
}

export function injectMenuRadioGroup(owner: Owner): PartHooks {
  const state = inject(MENU_GROUP_STATE)
  state.disabled = () => Boolean(owner.disabled())
  const hooks = injectMenuGroup()
  return {
    root: hooks.root,
    props: () => ({
      ...hooks.props?.(),
      onValueChange: (value: unknown, details: unknown) =>
        owner.valueChange.emit({ value, details }),
    }),
  }
}

export function injectMenuGroupLabel(_owner?: object): PartHooks {
  if (!inject(MENU_GROUP, { optional: true })) {
    throw new Error(
      'Base UI: MenuGroupContext is missing. Menu group parts must be used within <Menu.Group> or <Menu.RadioGroup>.',
    )
  }
  const key = createBaseUiId()
  return { root: standby(), props: () => ({ key }) }
}

/** The id of a group's label, which the group's `aria-labelledby` names. */
export function injectMenuGroupLabelId(owner: Owner): Signal<string> {
  const register = inject(MENU_GROUP, { optional: true })
  const generated = createBaseUiId()
  const id = computed(() => owner.id() ?? generated)
  useEffectOn(
    () => [id()],
    () => {
      const current = id()
      register?.(current)
      return () => register?.((labelId) => (labelId === current ? undefined : labelId))
    },
  )
  return id
}

/** A submenu's trigger is an item of its parent's list, in the group its root sits in. */
export function injectMenuSubmenuTrigger(_owner?: object): PartHooks {
  const submenu = inject(MENU_SUBMENU, { optional: true })
  if (!submenu || !inject(tokenOf(menuPrimitive), { optional: true })) {
    throw new Error('Base UI: <Menu.SubmenuTrigger> must be placed in <Menu.SubmenuRoot>.')
  }
  return { props: () => ({ filterGroup: submenu.group }) }
}

const FILTER_ERROR = (part: string) =>
  `Base UI: <Menu.${part}> must be placed in a menu wrapped in <Menu.FilterProvider>. ` +
  'It reads the filter query and the matching items from the provider, which a plain menu ' +
  'does not have. Wrap the <Menu.Root> or <Menu.SubmenuRoot> it belongs to in ' +
  '<Menu.FilterProvider>. See https://base-ui.com/angular/components/menu#filtering'

function filterPart(part: string): PartHooks {
  const root = inject(tokenOf(menuPrimitive), { optional: true })
  if (!root?.options?.()['filter']) throw new Error(FILTER_ERROR(part))
  return {}
}

export const injectMenuInput = (_owner?: object) => filterPart('Input')
export const injectMenuClear = (_owner?: object) => filterPart('Clear')
export const injectMenuEmpty = (_owner?: object) => filterPart('Empty')
