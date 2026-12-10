<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { DropdownMenuSub } from '../dropdown-menu'

  let restProps: ComponentProps<typeof DropdownMenuSub> = $props()
</script>

<DropdownMenuSub {...restProps} />
