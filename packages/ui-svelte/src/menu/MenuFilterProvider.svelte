<script lang="ts">
  import { provideMenuFilter } from './menuParts.svelte'
  import type { MenuFilterProviderProps } from './types'

  /**
   * Enables filtering for the menu or submenu it wraps. Add `Menu.Input` to the popup and place
   * its items in `Menu.List`. Wrap each searchable submenu in its own provider.
   * Doesn't render its own HTML element.
   */
  let {
    filter,
    value,
    defaultValue,
    onValueChange,
    autoHighlight,
    locale,
    children,
  }: MenuFilterProviderProps = $props()
  provideMenuFilter(() => ({ filter, value, defaultValue, onValueChange, autoHighlight, locale }))
</script>

{@render children?.()}
