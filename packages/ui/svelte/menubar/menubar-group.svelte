<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { DropdownMenuGroup } from '../dropdown-menu'

  let { ref = $bindable(null), ...restProps }: ComponentProps<typeof DropdownMenuGroup> = $props()
</script>

<DropdownMenuGroup bind:ref data-slot="menubar-group" {...restProps} />
