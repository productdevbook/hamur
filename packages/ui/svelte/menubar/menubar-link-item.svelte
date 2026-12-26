<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { Menu as MenuPrimitive } from '@hamur/ui-svelte/menu'
  import { menubarItemClassName } from '../../styles/menubar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComponentProps<typeof MenuPrimitive.LinkItem> = $props()
</script>

<MenuPrimitive.LinkItem
  bind:ref
  data-slot="menubar-link-item"
  class={cn(menubarItemClassName, className)}
  {...restProps}
/>
