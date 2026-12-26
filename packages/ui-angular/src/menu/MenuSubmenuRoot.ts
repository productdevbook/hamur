import { Directive, type OnInit, booleanAttribute, effect, input, output } from '@angular/core'
import { menuPrimitive } from '@hamur/ui-dom/menu-base'
import { providePrimitive } from '../internals/primitive'
import { injectPopupPart, providePopupRoot } from '../internals/primitive-popup'
import {
  injectMenuRootContextValue,
  injectMenuSubmenuRoot,
  provideMenuRoot,
  provideMenuSubmenu,
} from './menuParts'
import type {
  MenuItemHighlightedEvent,
  MenuOpenChangeEvent,
  MenuRootActions,
  MenuStore,
} from './types'

/**
 * The root of a menu nested in another menu: its trigger is an item of the parent's list. Doesn't
 * render its own HTML element: `<ng-container hamurMenuSubmenuRoot>`. Takes the inputs of
 * `hamurMenuRoot` except `handle`, `triggerId` and `defaultTriggerId`, and ignores `modal`.
 */
@Directive({
  selector: '[hamurMenuSubmenuRoot]',
  exportAs: 'hamurMenuSubmenuRoot',
  providers: [
    providePrimitive(menuPrimitive),
    providePopupRoot(menuPrimitive),
    provideMenuRoot,
    provideMenuSubmenu,
  ],
})
export class MenuSubmenuRoot implements OnInit {
  readonly open = input<boolean | undefined>(undefined)
  readonly defaultOpen = input<boolean, unknown>(false, {
    transform: booleanAttribute,
  })
  readonly actionsRef = input<{ current: MenuRootActions | null } | undefined>(undefined)
  readonly disabled = input<boolean, unknown>(false, {
    transform: booleanAttribute,
  })
  /** Not supported on a nested menu: ignored. */
  readonly modal = input<boolean | undefined, unknown>(undefined, {
    transform: (value) => (value === undefined ? undefined : booleanAttribute(value)),
  })
  readonly loopFocus = input<boolean, unknown>(true, {
    transform: booleanAttribute,
  })
  readonly orientation = input<'horizontal' | 'vertical'>('vertical')
  readonly closeParentOnEsc = input<boolean, unknown>(false, {
    transform: booleanAttribute,
  })
  readonly highlightItemOnHover = input<boolean, unknown>(true, { transform: booleanAttribute })
  readonly openChange = output<MenuOpenChangeEvent>()
  readonly openChangeComplete = output<boolean>()
  readonly itemHighlighted = output<MenuItemHighlightedEvent>()
  protected readonly part = injectPopupPart(menuPrimitive, null, this, injectMenuSubmenuRoot(this))
  readonly context = injectMenuRootContextValue()
  /** The payload of the trigger that opened the popup. */
  readonly payload = this.part.payload
  /** The popup's store; reading it wakes a closed popup. */
  get store(): MenuStore {
    return this.part.store() as MenuStore
  }

  constructor() {
    if (process.env.NODE_ENV !== 'production') {
      effect(() => {
        if (this.modal() !== undefined) {
          console.warn(
            'Base UI: The `modal` prop is not supported on nested menus. It will be ignored.',
          )
        }
      })
    }
  }

  ngOnInit() {
    this.part.init()
  }
}
