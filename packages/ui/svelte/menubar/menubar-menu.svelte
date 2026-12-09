<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { DropdownMenu } from '../dropdown-menu'

  let restProps: ComponentProps<typeof DropdownMenu> = $props()
</script>

<DropdownMenu {...restProps} />
