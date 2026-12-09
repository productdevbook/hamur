<script lang="ts">
  import ScrollArrow from './parts/SelectScrollDownArrow.svelte'
  import type { SelectScrollArrowProps } from './types'
  import { provideScrollArrowDirection } from './selectParts.svelte'

  let { ref = $bindable(null), ...rest }: SelectScrollArrowProps = $props()
  provideScrollArrowDirection('down')
</script>

<ScrollArrow {...rest} bind:ref />
