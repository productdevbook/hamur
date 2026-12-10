<script lang="ts">
  import { Popover } from '../../src/popover'
  import OpenCount from './OpenCount.svelte'
  import TrackedPopoverRoot from './TrackedPopoverRoot.svelte'

  let { onClick }: { onClick?: ((event: unknown) => void) | undefined } = $props()
</script>

<TrackedPopoverRoot>
  <Popover.Trigger onclick={onClick}>Open</Popover.Trigger>
  <OpenCount />
  <Popover.Portal>
    <Popover.Positioner>
      <Popover.Popup>Content</Popover.Popup>
    </Popover.Positioner>
  </Popover.Portal>
</TrackedPopoverRoot>
