import { withMenuFilter, type MenuFilterOptions } from '@hamur/ui-dom/popups/menuRuntime'
import { Directive, booleanAttribute, inject, input, output } from '@angular/core'
import type {
  FilterDropdownChangeEventDetails,
  FilterDropdownFilter,
} from '@hamur/ui-dom/popups/filterDropdown'
import { MENU_FILTER_PROVIDER } from './context'

export interface MenuFilterValueChangeEvent {
  value: string
  details: FilterDropdownChangeEventDetails
}

/** `true`, `false` or `'always'`; a bare attribute is `true`. */
function autoHighlightAttribute(value: unknown): boolean | 'always' {
  return value === 'always' ? 'always' : booleanAttribute(value)
}

/**
 * Enables filtering for the menu or submenu it wraps. Add `hamurMenuInput` to the popup and place
 * its items in `hamurMenuList`. Wrap each searchable submenu in its own provider. Doesn't render its
 * own HTML element: `<ng-container hamurMenuFilterProvider>`.
 */
@Directive({
  selector: '[hamurMenuFilterProvider]',
  exportAs: 'hamurMenuFilterProvider',
  providers: [{ provide: MENU_FILTER_PROVIDER, useFactory: () => inject(MenuFilterProvider) }],
})
export class MenuFilterProvider {
  /** Matches an item's text against the query. `null` turns filtering off (external filtering). */
  readonly filter = input<FilterDropdownFilter | null | undefined>(undefined)
  /** The query. Controlled: pair with `valueChange`. */
  readonly value = input<string | undefined>(undefined)
  /** The initial query. */
  readonly defaultValue = input<string | undefined>(undefined)
  /** Whether the first matching item is highlighted while typing, or always. */
  readonly autoHighlight = input<boolean | 'always', unknown>(false, {
    transform: autoHighlightAttribute,
  })
  /** The locale the default filter compares with. */
  readonly locale = input<Intl.LocalesArgument | undefined>(undefined)

  readonly valueChange = output<MenuFilterValueChangeEvent>()

  /** The options of the root directly inside this provider. */
  get options(): MenuFilterOptions {
    return withMenuFilter({
      filter: this.filter(),
      value: this.value(),
      defaultValue: this.defaultValue(),
      autoHighlight: this.autoHighlight(),
      locale: this.locale(),
      onValueChange: (value, details) => this.valueChange.emit({ value, details }),
    })
  }
}
