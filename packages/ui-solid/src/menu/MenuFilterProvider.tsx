import { createComponent, createMemo } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  FilterDropdownChangeEventDetails,
  FilterDropdownFilter,
} from '@hamur/ui-dom/popups/filterDropdown'
import type { MenuFilterOptions } from '@hamur/ui-dom/menu'
import { MenuFilterProviderContext } from './MenuRoot'

export interface MenuFilterProviderProps {
  /**
   * Matches an item's text against the query. `null` turns filtering off (external filtering).
   */
  filter?: FilterDropdownFilter | null | undefined
  /** The query. Controlled: pair with `onValueChange`. */
  value?: string | undefined
  /** The initial query. */
  defaultValue?: string | undefined
  /** Event handler called when the query changes. */
  onValueChange?: ((value: string, details: FilterDropdownChangeEventDetails) => void) | undefined
  /**
   * Whether the first matching item is highlighted while typing, or always.
   * @default false
   */
  autoHighlight?: boolean | 'always' | undefined
  /** The locale the default filter compares with. */
  locale?: Intl.LocalesArgument | undefined
  /** The `<Menu.Root>` or `<Menu.SubmenuRoot>` to make filterable. */
  children?: JSX.Element
}

const same = (a: MenuFilterOptions, b: MenuFilterOptions) =>
  a.filter === b.filter &&
  a.value === b.value &&
  a.defaultValue === b.defaultValue &&
  a.onValueChange === b.onValueChange &&
  a.autoHighlight === b.autoHighlight &&
  a.locale === b.locale

/**
 * Enables filtering for the menu or submenu it wraps. Add `Menu.Input` to the popup and place
 * its items in `Menu.List`.
 * Wrap each searchable submenu in its own provider.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuFilterProvider(props: MenuFilterProviderProps): JSX.Element {
  const options = createMemo<MenuFilterOptions>(
    () => ({
      filter: props.filter,
      value: props.value,
      defaultValue: props.defaultValue,
      onValueChange: props.onValueChange,
      autoHighlight: props.autoHighlight,
      locale: props.locale,
    }),
    { equals: same },
  )
  return createComponent(MenuFilterProviderContext, {
    value: { options },
    get children() {
      return props.children
    },
  })
}
