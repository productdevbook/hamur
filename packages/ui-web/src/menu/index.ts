import { getFilter } from '@hamur/ui-dom'
import { createMenuHandle, MenuHandle, menuPrimitive, menuTags } from '@hamur/ui-dom/menu-base'
import { definePopup } from '../internals/popup'
import type { PopupEntry } from '../internals/popup'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { Separator } from '../separator/index'
import { menuHooks, menuRenderer, refreshFilter, SUBMENU_ROOT } from './parts'

const FILTER_PROVIDER = `${ELEMENT_PREFIX}-menu-filter-provider`
const Base = (typeof HTMLElement === 'undefined' ? Object : HTMLElement) as typeof HTMLElement

/** Enables filtering for the menu or submenu it wraps: `<hamur-menu-filter-provider>`. */
class MenuFilterProvider extends Base {
  static nativeTag = undefined
  filter: unknown
  value: string | undefined
  defaultValue: string | undefined
  autoHighlight: boolean | 'always' | undefined
  locale: Intl.LocalesArgument | undefined
  onValueChange: ((value: string, details: unknown) => void) | undefined

  constructor() {
    super()
    for (const key of ['filter', 'value', 'defaultValue', 'autoHighlight', 'locale']) {
      let current: unknown
      Object.defineProperty(this, key, {
        configurable: true,
        enumerable: true,
        get: () => current,
        set: (value) => {
          if (Object.is(current, value)) return
          current = value
          refreshFilter(this)
        },
      })
    }
  }

  connectedCallback() {
    this.style.display = 'contents'
  }
}

const menu = definePopup(menuPrimitive, menuTags, {
  renderer: menuRenderer('menu'),
  roots: [SUBMENU_ROOT],
  parts: menuHooks,
})

/** A menu root nested in a menu's popup: `<hamur-menu-submenu-root>`. */
class MenuSubmenuRoot extends menu.Root {}

if (typeof customElements !== 'undefined') {
  if (!customElements.get(SUBMENU_ROOT)) customElements.define(SUBMENU_ROOT, MenuSubmenuRoot)
  if (!customElements.get(FILTER_PROVIDER))
    customElements.define(FILTER_PROVIDER, MenuFilterProvider)
}

/** A list of actions in a popup: `<hamur-menu>` and its parts. */
export const Menu: PopupEntry<
  typeof menuPrimitive,
  typeof menuTags,
  typeof MenuHandle,
  typeof createMenuHandle
> & {
  SubmenuRoot: typeof MenuSubmenuRoot
  FilterProvider: typeof MenuFilterProvider
  Separator: typeof Separator
  useFilter: typeof getFilter
} = {
  ...menu,
  SubmenuRoot: MenuSubmenuRoot,
  FilterProvider: MenuFilterProvider,
  Separator,
  Handle: MenuHandle,
  createHandle: createMenuHandle,
  useFilter: getFilter,
}

export { MenuHandle, createMenuHandle }

declare global {
  interface HTMLElementTagNameMap {
    'hamur-menu-submenu-root': InstanceType<typeof MenuSubmenuRoot>
    'hamur-menu-filter-provider': MenuFilterProvider
  }
}
