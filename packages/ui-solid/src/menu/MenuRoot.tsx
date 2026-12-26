import {
  createComponent,
  createContext,
  createUniqueId,
  merge,
  untrack,
  useContext,
} from 'solid-js'
import type { Component } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { menuPrimitive, menuTags } from '@hamur/ui-dom/menu-base'
import type { MenuFilterOptions, MenuHandle, MenuParentLink } from '@hamur/ui-dom/menu-base'
import { anchoredPopupParts } from '../internals/primitive-popup-anchored'
import { detachedInstance, instanceContext, useRootInstance } from '../internals/primitive'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { useFloatingParentNodeId, useFloatingTree } from '../internals/popups/tree'
import { useBaseUiId } from '../internals/ids'
import { MenubarContext } from './context'
import type { MenuChangeEventDetails } from './context'

export const parts = anchoredPopupParts(menuPrimitive, menuTags, 'Menu')

/** The nearest Menu, ContextMenu or submenu root: one family (`nest: 'menu'`). */
export const MenuInstanceContext = instanceContext(menuPrimitive)

export const useMenuInstance = () => useRootInstance(menuPrimitive, 'Menu')

let standby: AnyInstance | undefined
/** The menu a group part renders in, or one no root wakes when it renders alone. */
export const useMenuInstanceOrStandby = () =>
  useContext(MenuInstanceContext) ?? (standby ??= detachedInstance(menuPrimitive))

/** Set by a submenu root: the group its trigger sits in, in the parent's list. */
export const MenuSubmenuContext = createContext<{ group: string | null } | null>(null)

/** The key of the nearest group: what an item or a submenu names as its `filterGroup`. */
export const MenuGroupKeyContext = createContext<string | null>(null)

/** Provided by `Menu.FilterProvider` for the root directly below it. */
export const MenuFilterProviderContext = createContext<{
  options: () => MenuFilterOptions
} | null>(null)

const contexts = new WeakMap<object, Record<string, any>>()
/** The Menubar's context as the runtime reads it when it needs it: the current value, never a tracked read. */
export function menubarContext(menubar: Record<string, any>): Record<string, any> {
  let context = contexts.get(menubar)
  if (!context) {
    context = new Proxy(menubar, { get: (target, key) => untrack(() => target[key as string]) })
    contexts.set(menubar, context)
  }
  return context
}

const MISSING = 'Base UI: MenuRootContext is missing. Menu parts must be placed within <Menu.Root>.'

/** The key of a keyed part: its `id`, or one of its own. */
export function usePartKey(id: () => unknown): string {
  const generated = `base-ui-${createUniqueId()}`
  return (untrack(id) as string | undefined) ?? generated
}

type Kind = 'menu' | 'submenu' | 'context-menu'

/**
 * A Menu, ContextMenu or submenu root: the popup layer's Root with the menu it is nested in
 * (`renderer.parent`) and the filter of the `Menu.FilterProvider` directly above it.
 */
export function renderMenuRoot(
  props: Record<string, any>,
  Root: Component<any>,
  kind: Kind,
): JSX.Element {
  const parent = useContext(MenuInstanceContext)
  const menubar = useContext(MenubarContext)
  const filter = useContext(MenuFilterProviderContext)
  const group = useContext(MenuGroupKeyContext)
  if (kind === 'submenu' && !parent) throw new Error(MISSING)
  const inMenubar = kind === 'menu' && menubar != null
  const tree = useFloatingTree()
  const parentNodeId = useFloatingParentNodeId()
  let link: MenuParentLink | null = null
  if (kind === 'submenu') {
    // Read when the submenu's runtime is built: reading `api` wakes the parent, never in a render.
    link = {
      type: 'menu',
      get runtime() {
        return parent!.api as never
      },
    }
  } else if (inMenubar) {
    link = { type: 'menubar', context: menubarContext(menubar), tree, parentNodeId }
  }
  if (
    process.env.NODE_ENV !== 'production' &&
    (kind === 'submenu' || inMenubar) &&
    untrack(() => props.modal) !== undefined
  ) {
    console.warn('Base UI: The `modal` prop is not supported on nested menus. It will be ignored.')
  }
  const renderer = { parent: link, rootId: useBaseUiId()(), enclosing: () => parent?.api }
  return createComponent(MenuSubmenuContext, {
    value: kind === 'submenu' ? { group } : null,
    get children() {
      return createComponent(MenuGroupKeyContext, {
        value: null,
        get children() {
          return createComponent(MenuFilterProviderContext, {
            value: null,
            get children() {
              return createComponent(
                Root,
                merge(props, {
                  renderer,
                  get filter() {
                    return filter?.options()
                  },
                }),
              )
            },
          })
        },
      })
    },
  })
}

/**
 * Groups all parts of the menu.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuRoot<Payload = unknown>(props: MenuRootProps<Payload>): JSX.Element {
  return renderMenuRoot(props, parts.Root, 'menu')
}

export interface MenuRootActions {
  unmount: () => void
  close: () => void
}

export interface MenuRootProps<Payload = unknown> {
  /** Whether the menu is currently open. Controlled: pair with `onOpenChange`. */
  open?: boolean | undefined
  /**
   * Whether the menu is initially open.
   * To render a controlled menu, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /** Event handler called when the menu is opened or closed. */
  onOpenChange?: ((open: boolean, details: MenuChangeEventDetails) => void) | undefined
  /** Event handler called after any animations complete when the menu is closed. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Determines if the menu enters a modal state when open.
   * - `true`: user interaction is limited to the menu: document page scroll is locked and pointer
   *   interactions on outside elements are disabled.
   * - `false`: user interaction with the rest of the document is allowed.
   * @default true
   */
  modal?: boolean | undefined
  /**
   * Whether to loop keyboard focus back to the first item when the end of the list is reached
   * while using the arrow keys.
   * @default true
   */
  loopFocus?: boolean | undefined
  /**
   * Whether moving the pointer over items should highlight them.
   * Disabling this prop allows CSS `:hover` to be differentiated from the `:focus`
   * (`data-highlighted`) state.
   * @default true
   */
  highlightItemOnHover?: boolean | undefined
  /**
   * The visual orientation of the menu. Controls whether roving focus uses up/down or left/right
   * arrow keys.
   * @default 'vertical'
   */
  orientation?: 'horizontal' | 'vertical' | undefined
  /**
   * When in a submenu, determines whether pressing the Escape key closes the entire menu, or only
   * the current child menu.
   * @default false
   */
  closeParentOnEsc?: boolean | undefined
  /**
   * A ref to imperative actions.
   * - `unmount`: When specified, the menu will not be unmounted when closed. Instead, the
   *   `unmount` function must be called to unmount the menu manually. Useful when the menu's
   *   animation is controlled by an external library.
   * - `close`: Closes the menu imperatively when called.
   */
  actionsRef?: { current: MenuRootActions | null } | undefined
  /** A handle to associate the menu with a trigger. */
  handle?: MenuHandle<Payload> | undefined
  /** ID of the trigger that the menu is associated with. Controlled. */
  triggerId?: string | null | undefined
  /** ID of the trigger that the menu is associated with initially. */
  defaultTriggerId?: string | null | undefined
  /**
   * Callback fired when the highlighted menu item changes. The `reason` is `keyboard`,
   * `pointer` or `none`; `label` is the item's `label` prop or its text.
   */
  onItemHighlighted?:
    | ((
        item: HTMLElement | undefined,
        details: { reason: string; event: Event | undefined; label: string | undefined },
      ) => void)
    | undefined
  /** The content of the menu: nodes, or a function that receives the `payload` of the active trigger. */
  children?: JSX.Element | ((arg: { payload: Payload | undefined }) => JSX.Element)
}
