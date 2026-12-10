<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { menubarShortcutClassName } from '../../styles/menubar.ts'
  import { cn } from '../../styles/utils.ts'
  import { DropdownMenuShortcut } from '../dropdown-menu'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComponentProps<typeof DropdownMenuShortcut> = $props()
</script>

<DropdownMenuShortcut
  bind:ref
  data-slot="menubar-shortcut"
  class={cn(menubarShortcutClassName, className)}
  {...restProps}
/>
