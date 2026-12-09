<script lang="ts">
  import PopoverPositioner from '../popover/parts/PopoverPositioner.svelte'
  import type { TreeSelectPositionerProps } from './types'

  /** Positions the popup against the trigger. Renders a `<div>`. */
  let {
    align = 'start',
    ref = $bindable(null),
    children,
    ...rest
  }: TreeSelectPositionerProps = $props()
</script>

<PopoverPositioner {...rest} {align} bind:ref {children} />
