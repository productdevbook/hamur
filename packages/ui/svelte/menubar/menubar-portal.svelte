<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { DropdownMenuPortal } from '../dropdown-menu'

  let { ref = $bindable(null), ...restProps }: ComponentProps<typeof DropdownMenuPortal> = $props()
</script>

<DropdownMenuPortal bind:ref data-slot="menubar-portal" {...restProps} />
