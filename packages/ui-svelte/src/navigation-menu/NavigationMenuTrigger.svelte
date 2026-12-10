<script lang="ts">
  import { navigationMenuPrimitive } from '@hamur/ui-dom/navigation-menu'
  import Part from '../internals/Part.svelte'
  import { usePopupTrigger } from '../internals/primitive-popup.svelte'
  import { useNavigationMenuItemContext } from './navigationMenuParts.svelte'
  import type { NavigationMenuTriggerProps } from './types'

  /** Opens the navigation menu popup when hovered or clicked. Renders a `<button>` element. */
  let { disabled, nativeButton, ref = $bindable(null), ...rest }: NavigationMenuTriggerProps = $props()
  const item = useNavigationMenuItemContext()
  const part = usePopupTrigger(
    navigationMenuPrimitive,
    () => undefined,
    () => ({ key: item.value, disabled, nativeButton }),
    () => rest,
    { ref: (node) => (ref = node as typeof ref) },
  )
</script>

<Part {part} tag="button" />
