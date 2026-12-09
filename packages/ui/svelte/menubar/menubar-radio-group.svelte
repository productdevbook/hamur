<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { DropdownMenuRadioGroup } from '../dropdown-menu'

  let { ref = $bindable(null), ...restProps }: ComponentProps<typeof DropdownMenuRadioGroup> = $props()
</script>

<DropdownMenuRadioGroup bind:ref data-slot="menubar-radio-group" {...restProps} />
