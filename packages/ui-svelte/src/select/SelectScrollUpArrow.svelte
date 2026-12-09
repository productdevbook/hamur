<script lang="ts">
  import ScrollArrow from './parts/SelectScrollUpArrow.svelte'
  import type { SelectScrollArrowProps } from './types'
  import { provideScrollArrowDirection } from './selectParts.svelte'

  let { ref = $bindable(null), ...rest }: SelectScrollArrowProps = $props()
  provideScrollArrowDirection('up')
</script>

<ScrollArrow {...rest} bind:ref />
