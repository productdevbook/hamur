<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Menubar as MenubarPrimitive, type MenubarProps } from '@hamur/ui-svelte/menubar'
  import { menubarClassName } from '../../styles/menubar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MenubarProps & { class?: ClassValue } = $props()
</script>

<MenubarPrimitive
  bind:ref
  data-slot="menubar"
  class={cn(menubarClassName, className)}
  {...restProps}
/>
