<script lang="ts">
  import { withMenuFilter } from '@hamur/ui-dom/popups/menuRuntime'
  import { provideMenuFilter } from './menuParts.svelte'
  import type { MenuFilterProviderProps } from './types'

  /**
   * Enables filtering for the menu or submenu it wraps. Add `Menu.Input` to the popup and place
   * its items in `Menu.List`. Wrap each searchable submenu in its own provider.
   * Doesn't render its own HTML element.
   */
  let props: MenuFilterProviderProps = $props()
  provideMenuFilter(() => withMenuFilter(props))
</script>

{@render props.children?.()}
