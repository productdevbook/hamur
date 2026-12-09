<script lang="ts">
  import PopoverPositioner from '../popover/parts/PopoverPositioner.svelte'
  import type { CascaderPositionerProps } from './types'

  /** Positions the popup against the trigger; it moves as columns are added. Renders a `<div>`. */
  let {
    align = 'start',
    ref = $bindable(null),
    children,
    ...rest
  }: CascaderPositionerProps = $props()
</script>

<PopoverPositioner {...rest} {align} bind:ref {children} />
